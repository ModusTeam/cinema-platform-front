import { AxiosError, isAxiosError } from 'axios'
import { confirmedPayment, type ReservationQuote } from '../model/reservation'
import { api } from '@/shared/api/axios'

// The legacy POST /orders endpoint returns a GUID on successful checkout.
export type CreateOrderResponse = string

export interface CreateOrderPayload {
  sessionId: string
  seatIds: string[]
  useLoyaltyPoints: boolean
  applyGoldUpgrade: boolean
  quoteId: string
  paymentToken?: string
}

export interface CheckoutPreviewRequest {
  orderId?: string
  sessionId: string
  seatIds: string[]
  useLoyaltyPoints: boolean
  applyGoldUpgrade: boolean
}

export interface CheckoutPreviewResponse {
  orderId?: string | null
  expiresAtUtc?: string | null
  quoteId: string | null
  currency: string
  canCheckout: boolean
  originalAmount: number
  amountAfterGoldUpgrade: number
  finalAmountToPay: number
  totalDiscountAmount: number
  goldUpgrade: {
    requested: boolean
    canApply: boolean
    applied: boolean
    discountAmount: number
    seatId: string | null
    priceBefore: number | null
    priceAfter: number | null
    reasonCode: string | null
    reason: string | null
  }
  loyaltyPoints: {
    requested: boolean
    canApply: boolean
    applied: boolean
    pointsToDeduct: number
    discountAmount: number
    amountToPay: number
    reasonCode: string | null
    reason: string | null
  }
  tickets: Array<{
    seatId: string
    seatType: string
    originalPrice: number
    finalPriceAfterGoldUpgrade: number
    goldDiscountAmount: number
    isGoldUpgraded: boolean
  }>
  warnings: string[]
}

export const checkoutPreviewApi = async (
  payload: CheckoutPreviewRequest,
): Promise<CheckoutPreviewResponse> => {
  const { data } = await api.post<CheckoutPreviewResponse>(
    '/orders/checkout-preview',
    payload,
  )
  return data
}

export const bookingService = {
  payReservation: async (quote: ReservationQuote) => {
    const { data } = await api.post<string>(
      `/orders/${quote.orderId}/checkout`,
      confirmedPayment(quote),
      { headers: { 'Idempotency-Key': quote.quoteId } },
    )
    return data
  },

  unlockSeat: async (sessionId: string, seatId: string): Promise<void> => {
    await api.post('/seats/unlock', { sessionId, seatId })
  },

  lockSeat: async (sessionId: string, seatId: string): Promise<void> => {
    await api.post('/seats/lock', { sessionId, seatId })
  },

  createOrder: async ({
    sessionId,
    seatIds,
    useLoyaltyPoints,
    applyGoldUpgrade,
    quoteId,
    paymentToken = 'dummy_token',
  }: CreateOrderPayload): Promise<CreateOrderResponse> => {
    const { data } = await api.post<CreateOrderResponse>(
      '/orders',
      {
        sessionId,
        seatIds,
        useLoyaltyPoints,
        applyGoldUpgrade,
        paymentToken,
        quoteId,
      },
      { headers: { 'Idempotency-Key': quoteId } },
    )
    return data
  },
}

// Repeat the same confirmation before seat reconciliation can discard sold seats.
export const checkoutMutation = {
  mutationFn: bookingService.createOrder,
  retry: (failures: number, error: unknown) =>
    failures === 0 &&
    isAxiosError(error) &&
    !error.response &&
    (error.code === AxiosError.ERR_NETWORK ||
      error.code === AxiosError.ECONNABORTED ||
      error.code === AxiosError.ETIMEDOUT),
}
