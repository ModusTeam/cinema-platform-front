import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ordersService } from '@/entities/order/api/orders.service'
import type { OrderItem } from '@/entities/order/model/order.types'
import {
  bookingService,
  checkoutMutation,
  checkoutPreviewApi,
} from '../api/booking.service'
import {
  isActiveReservation,
  canCancelReservation,
  cancellationDeadline,
  reservationDeadline,
  replacementQuote,
  reservationQuote,
  type ReservationQuote,
} from '../model/reservation'

type Props = { sessionStart?: string } & (
  | { order: OrderItem; initial?: never }
  | { order?: never; initial: NonNullable<ReturnType<typeof replacementQuote>> }
)
export default function ReservationPayment({
  order,
  initial,
  sessionStart,
}: Props) {
  const client = useQueryClient()
  const [quote, setQuote] = useState<ReservationQuote | null>(
    initial?.quote ?? null,
  )
  const [goldRejected, setGoldRejected] = useState(
    initial?.code === 'Order.GoldUpgradeFailed',
  )
  const [message, setMessage] = useState('')
  const [finished, setFinished] = useState(false)
  const [now, setNow] = useState(Date.now)
  const busy = useRef(false)
  const orderId = order ? order.id : initial.quote.orderId
  const start = order?.sessionDate ?? sessionStart ?? ''
  const expiresAt = quote
    ? Date.parse(quote.expiresAtUtc)
    : order
      ? reservationDeadline(order)
      : undefined
  const nextDeadline = canCancelReservation(start, now)
    ? Math.min(cancellationDeadline(start), expiresAt ?? Infinity)
    : expiresAt

  useEffect(() => {
    if (!nextDeadline || nextDeadline <= now || finished) return
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.max(0, nextDeadline - Date.now() + 1),
    )
    return () => window.clearTimeout(timer)
  }, [nextDeadline, now, finished])

  const payment = useMutation({
    mutationFn: bookingService.payReservation,
    retry: checkoutMutation.retry,
  })
  const preview = useMutation({
    mutationFn: async () => {
      if (
        !order?.sessionId ||
        !order.seatIds?.length ||
        !isActiveReservation(order)
      )
        throw new Error('Бронювання недоступне')
      const result = reservationQuote.parse(
        await checkoutPreviewApi({
          orderId,
          sessionId: order.sessionId,
          seatIds: order.seatIds,
          applyGoldUpgrade: false,
          useLoyaltyPoints: false,
        }),
      )
      if (result.orderId !== orderId)
        throw new Error('Пропозиція для іншого замовлення')
      return result
    },
    retry: false,
  })
  const cancel = useMutation({
    mutationFn: ordersService.cancelReservation,
    retry: false,
  })
  const pending = payment.isPending || preview.isPending || cancel.isPending

  async function run(action: 'preview' | 'pay' | 'cancel') {
    if (busy.current || finished) return
    if (
      (action === 'cancel' && !canCancelReservation(start)) ||
      (order && !isActiveReservation(order)) ||
      (expiresAt && expiresAt <= Date.now())
    ) {
      setNow(Date.now())
      return
    }
    busy.current = true
    setMessage('')
    try {
      if (action === 'preview') {
        setQuote(await preview.mutateAsync())
        setNow(Date.now())
        return
      }
      if (action === 'pay') {
        if (
          !quote?.canCheckout ||
          Date.parse(quote.expiresAtUtc) <= Date.now()
        ) {
          setNow(Date.now())
          return
        }
        await payment.mutateAsync(quote)
        setMessage('Оплата успішна. Квитки доступні в кабінеті.')
        void client.invalidateQueries({ queryKey: ['loyalty-profile'] })
        void client.invalidateQueries({ queryKey: ['loyalty-transactions'] })
      } else {
        await cancel.mutateAsync(orderId)
        setMessage('Бронювання скасовано.')
      }
      setFinished(true)
      void client.invalidateQueries({ queryKey: ['session-seat-availability'] })
      void client.invalidateQueries({ queryKey: ['my-orders'] })
    } catch (error) {
      const next = action === 'pay' && replacementQuote(error, orderId)
      if (next && next.quote.quoteId !== quote?.quoteId) {
        setQuote(next.quote)
        setGoldRejected(next.code === 'Order.GoldUpgradeFailed')
        setNow(Date.now())
        return
      }
      setMessage(
        action === 'pay'
          ? 'Оплату не підтверджено. Перевірте стан замовлення в кабінеті.'
          : 'Не вдалося оновити бронювання. Перевірте його стан у кабінеті.',
      )
      if (action === 'pay') {
        setFinished(true)
        if (order) {
          const fresh = await ordersService.getMyOrders().catch(() => [])
          const current = fresh.find(item => item.id === orderId)
          if (current && isActiveReservation(current)) {
            setQuote(null)
            setNow(Date.now())
            setFinished(false)
            setMessage(
              'Бронювання ще активне. Перед новою оплатою перевірте суму.',
            )
          }
        }
      }
      void client.invalidateQueries({ queryKey: ['my-orders'] })
    } finally {
      busy.current = false
    }
  }

  if (finished) return <output>{message}</output>
  if (
    order &&
    (!order.sessionId ||
      !order.seatIds?.length ||
      !isActiveReservation(order, now))
  )
    return null
  const expired = expiresAt !== undefined && expiresAt <= now
  return (
    <section className='space-y-3 rounded-xl bg-white/5 p-4 text-sm text-white'>
      {quote && (
        <div aria-live='polite' className='space-y-1'>
          {goldRejected && (
            <p>GOLD недоступний. Бронювання збережено без підвищення класу.</p>
          )}
          <p>
            {expired
              ? 'Час бронювання минув.'
              : 'Перевірте суму перед підтвердженням.'}
          </p>
          <p>
            GOLD {quote.goldUpgrade.applied ? 'застосовано' : 'не застосовано'}{' '}
            · Балів до списання {quote.loyaltyPoints.pointsToDeduct ?? 0}
          </p>
          <p className='text-lg font-bold'>
            До сплати {quote.finalAmountToPay} {quote.currency}
          </p>
          {!quote.canCheckout && (
            <p>
              Цю пропозицію не можна оплатити. Оновіть бронювання в кабінеті.
            </p>
          )}
        </div>
      )}
      {message && <p role='alert'>{message}</p>}
      {!expired && (
        <div className='flex flex-wrap gap-3'>
          <button
            type='button'
            className='rounded-lg bg-white px-4 py-2 font-semibold text-black disabled:opacity-50'
            disabled={pending || (quote !== null && !quote.canCheckout)}
            onClick={() => void run(quote ? 'pay' : 'preview')}
          >
            {quote ? 'Підтвердити оплату' : 'Продовжити оплату'}
          </button>
          {canCancelReservation(start, now) && (
            <button
              type='button'
              className='rounded-lg border border-white/30 px-4 py-2'
              disabled={pending}
              onClick={() => void run('cancel')}
            >
              Скасувати бронювання
            </button>
          )}
        </div>
      )}
    </section>
  )
}
