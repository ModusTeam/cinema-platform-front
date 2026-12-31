import type { adminLoyaltyService } from '../api/admin-loyalty.service'

interface Adjustment {
  userId: string
  points: number
  reason: string
}

export function createPointsAdjustment(
  send: typeof adminLoyaltyService.modifyPoints,
) {
  const pending = new Map<string, string>()
  return async ({ userId, points, reason }: Adjustment) => {
    const signature = JSON.stringify([userId, points, reason])
    const key = pending.get(signature) ?? crypto.randomUUID()
    pending.set(signature, key)
    const result = await send(userId, points, reason, key)
    if (pending.get(signature) === key) pending.delete(signature)
    return result
  }
}
