import { isAxiosError } from 'axios'
import { z } from 'zod'
import {
  OrderStatus,
  TicketStatus,
  type OrderItem,
} from '@/entities/order/model/order.types'

const reservationLifetime = 15 * 60 * 1000

export function reservationDeadline(
  order: Pick<OrderItem, 'createdAt' | 'sessionDate'>,
) {
  return Math.min(
    Date.parse(order.createdAt) + reservationLifetime,
    Date.parse(order.sessionDate),
  )
}

export function cancellationDeadline(sessionDate: string) {
  return Date.parse(sessionDate) - 10 * 60 * 1000
}

export function canCancelReservation(sessionDate: string, now = Date.now()) {
  return cancellationDeadline(sessionDate) > now
}

export function isActiveReservation(
  order: Pick<
    OrderItem,
    'status' | 'ticketStatuses' | 'createdAt' | 'sessionDate'
  >,
  now = Date.now(),
) {
  return (
    order.status === OrderStatus.Pending &&
    order.ticketStatuses.length > 0 &&
    order.ticketStatuses.every(status => status === TicketStatus.Reserved) &&
    reservationDeadline(order) > now
  )
}

export const reservationQuote = z.object({
  orderId: z.string().uuid(),
  quoteId: z.string().uuid(),
  canCheckout: z.boolean(),
  expiresAtUtc: z.string().refine(value => Number.isFinite(Date.parse(value))),
  currency: z.string().min(1),
  finalAmountToPay: z.number().nonnegative(),
  goldUpgrade: z.object({
    requested: z.boolean(),
    applied: z.boolean().optional(),
  }),
  loyaltyPoints: z.object({
    requested: z.boolean(),
    pointsToDeduct: z.number().optional(),
  }),
})
export type ReservationQuote = z.infer<typeof reservationQuote>

const conflict = z.object({
  code: z.enum(['Order.GoldUpgradeFailed', 'Order.QuoteChanged']),
  quote: reservationQuote,
})

export function replacementQuote(error: unknown, orderId?: string) {
  if (!isAxiosError<unknown>(error) || error.response?.status !== 409)
    return null
  const parsed = conflict.safeParse(error.response.data)
  if (!parsed.success) return null
  const { code, quote } = parsed.data
  if (orderId && quote.orderId !== orderId) return null
  if (code === 'Order.GoldUpgradeFailed' && quote.goldUpgrade.requested)
    return null
  return parsed.data
}

export function confirmedPayment(quote: ReservationQuote) {
  return {
    quoteId: quote.quoteId,
    applyGoldUpgrade: quote.goldUpgrade.requested,
    useLoyaltyPoints: quote.loyaltyPoints.requested,
    paymentToken: 'test_token',
  }
}
