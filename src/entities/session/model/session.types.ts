export const SessionStatus = {
  Scheduled: 'Scheduled',
  OpenForSales: 'OpenForSales',
  Cancelled: 'Cancelled',
} as const

export interface Session {
  id: string
  salesOpenAt?: string | null
  startTime: string
  endTime: string
  status: string
  movieId: string
  movieTitle: string
  hallId: string
  hallName: string
  priceBase?: number
  pricingId?: string
  occupiedSeatIds?: string[]
}

export function canBookSession(session: Session, now = Date.now()) {
  return (
    (session.status === SessionStatus.Scheduled ||
      session.status === SessionStatus.OpenForSales) &&
    Date.parse(session.startTime) > now &&
    (!session.salesOpenAt || Date.parse(session.salesOpenAt) <= now)
  )
}

export interface SessionSeatAvailability {
  id: string
  row: number
  number: number
  rowLabel: string
  gridX: number
  gridY: number
  type: string
  price: number
  isAvailable: boolean
  isSold: boolean
  isLocked: boolean
  isLockedByCurrentUser: boolean
}

export interface SessionAvailability {
  sessionId: string
  hallId: string
  movieTitle: string
  salesOpenAt?: string | null
  startTime: string
  seats: SessionSeatAvailability[]
}
