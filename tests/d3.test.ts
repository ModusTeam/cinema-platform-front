import { afterEach, beforeEach, expect, mock, spyOn, test } from 'bun:test'
import { AxiosError } from 'axios'
import { MutationObserver, QueryClient } from '@tanstack/react-query'

import { api } from '@/shared/api/axios'

const calls: { path: string; body: object; key?: string }[] = []
let offline = false
let lostResponse = false
beforeEach(() => {
  spyOn(api, 'post').mockImplementation(
    async (
      path: string,
      body: object,
      config?: { headers: Record<string, string> },
    ) => {
      calls.push({ path, body, key: config?.headers['Idempotency-Key'] })
      if (lostResponse) {
        lostResponse = false
        throw new AxiosError('response lost', AxiosError.ERR_NETWORK)
      }
      if (offline) throw new Error('offline')
      return { data: 'ok' }
    },
  )
})
afterEach(() => {
  mock.restore()
  offline = false
  lostResponse = false
})
const { bookingService } = await import(
  '@/features/booking/api/booking.service'
)
const { adminLoyaltyService } = await import(
  '@/features/admin/api/admin-loyalty.service'
)

test('checkout confirms the displayed quote and retries with its original key', async () => {
  const order = {
    sessionId: 's',
    seatIds: ['a'],
    useLoyaltyPoints: false,
    applyGoldUpgrade: false,
    quoteId: crypto.randomUUID(),
  }
  await bookingService.createOrder(order)
  await bookingService.createOrder(order)
  await bookingService.createOrder({ ...order, quoteId: crypto.randomUUID() })
  const [first, retry, next] = calls.slice(-3)
  expect(first.body).toMatchObject(order)
  expect(first.key).toBeTruthy()
  expect(first.key).toBe(retry.key)
  expect(next.key).not.toBe(first.key)
})

test('lost checkout response is replayed before seat ownership is rechecked', async () => {
  const { checkoutMutation } = await import(
    '@/features/booking/api/booking.service'
  )
  const observer = new MutationObserver(new QueryClient(), {
    ...checkoutMutation,
    retryDelay: 0,
  })
  const order = {
    sessionId: 's',
    seatIds: ['a'],
    useLoyaltyPoints: false,
    applyGoldUpgrade: false,
    quoteId: crypto.randomUUID(),
  }
  lostResponse = true
  const start = calls.length
  expect(await observer.mutate(order)).toBe('ok')
  expect(calls.length - start).toBe(2)
  expect(calls[start]).toEqual(calls[start + 1])
})

test('admin retries a lost response with the same key and can repeat after success', async () => {
  const { createPointsAdjustment } = await import(
    '@/features/admin/model/pointsAdjustment'
  )
  const adjust = createPointsAdjustment(adminLoyaltyService.modifyPoints)
  const command = { userId: 'a', points: 10, reason: 'correction' }
  offline = true
  await expect(adjust(command)).rejects.toThrow('offline')
  offline = false
  await adjust({ ...command, points: 11 })
  await adjust(command)
  await adjust(command)
  const [first, changed, retry, next] = calls.slice(-4)
  expect(first.key).toBeTruthy()
  expect(first.body).toEqual(command)
  expect(changed.key).not.toBe(first.key)
  expect(retry.key).toBe(first.key)
  expect(next.key).not.toBe(first.key)
})
