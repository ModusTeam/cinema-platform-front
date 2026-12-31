import { expect, test } from 'bun:test'
import { AxiosError } from 'axios'
import {
  confirmedPayment,
  isActiveReservation,
  replacementQuote,
} from '@/features/booking/model/reservation'

const orderId = crypto.randomUUID()
const quoteId = crypto.randomUUID()
const now = Date.now()
const quote = {
  orderId,
  quoteId,
  canCheckout: true,
  expiresAtUtc: new Date(now + 60000).toISOString(),
  finalAmountToPay: 450,
  currency: 'UAH',
  goldUpgrade: { requested: false },
  loyaltyPoints: { requested: true },
}
function conflict(code: string, body: object) {
  return Object.assign(new AxiosError('conflict'), {
    response: { status: 409, data: { code, quote: body } },
  })
}

test('C001: a GOLD refusal may only be confirmed without GOLD', () => {
  const next = replacementQuote(
    conflict('Order.GoldUpgradeFailed', quote),
    orderId,
  )
  expect(next?.quote.finalAmountToPay).toBe(450)
  expect(confirmedPayment(quote)).toEqual({
    quoteId,
    applyGoldUpgrade: false,
    useLoyaltyPoints: true,
    paymentToken: 'test_token',
  })
  expect(
    replacementQuote(
      conflict('Order.GoldUpgradeFailed', {
        ...quote,
        goldUpgrade: { requested: true },
      }),
    ),
  ).toBeNull()
})
test('C002: only a fresh quote for the same order is accepted', () => {
  const error = conflict('Order.QuoteChanged', quote)
  expect(replacementQuote(error, orderId)?.quote.quoteId).toBe(quoteId)
  expect(replacementQuote(error, crypto.randomUUID())).toBeNull()
  expect(
    replacementQuote(conflict('Order.IdempotencyConflict', quote)),
  ).toBeNull()
  expect(
    replacementQuote(
      conflict('Order.QuoteChanged', { ...quote, orderId: null }),
    ),
  ).toBeNull()
})
test('C003: a paid, uncertain, released or expired reservation cannot be resumed', () => {
  const order = {
    status: 'Pending',
    createdAt: new Date(now).toISOString(),
    sessionDate: quote.expiresAtUtc,
    ticketStatuses: ['Reserved'],
  }
  expect(isActiveReservation(order, now)).toBe(true)
  for (const status of [
    'PaymentOutcomeUnknown',
    'PaymentProcessing',
    'Paid',
    'Expired',
    'Cancelled',
  ]) {
    expect(isActiveReservation({ ...order, status }, now)).toBe(false)
  }
  expect(
    isActiveReservation({ ...order, ticketStatuses: ['Released'] }, now),
  ).toBe(false)
  expect(
    isActiveReservation(
      { ...order, createdAt: new Date(now - 900000).toISOString() },
      now,
    ),
  ).toBe(false)
  expect(isActiveReservation(order, now + 60000)).toBe(false)
})

test('C003: cancellation closes ten minutes before the show while checkout remains possible', async () => {
  const { canCancelReservation } = await import(
    '@/features/booking/model/reservation'
  )
  const start = new Date(now + 600000).toISOString()
  expect(canCancelReservation(start, now - 1)).toBe(true)
  expect(canCancelReservation(start, now)).toBe(false)
})
test('C002: a rejected GOLD option is not shown as applied', () => {
  const next = replacementQuote(
    conflict('Order.QuoteChanged', {
      ...quote,
      canCheckout: false,
      goldUpgrade: { requested: true, applied: false },
    }),
    orderId,
  )
  expect(next?.quote.goldUpgrade.applied).toBe(false)
})
