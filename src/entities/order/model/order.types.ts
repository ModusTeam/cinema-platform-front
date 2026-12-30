export const OrderStatus = {
  Pending: 'Pending',
  Paid: 'Paid',
  Failed: 'Failed',
  Cancelled: 'Cancelled',
  PaymentProcessing: 'PaymentProcessing',
  PaymentOutcomeUnknown: 'PaymentOutcomeUnknown',
  Expired: 'Expired',
} as const

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus]

export interface OrderStatusDto {
  id: string
  status: OrderStatus | string
}

export const TicketStatus = {
  Valid: 'Valid',
  Used: 'Used',
  Refunded: 'Refunded',
  Reserved: 'Reserved',
  Released: 'Released',
} as const

export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus]

export interface TicketDto {
  id: string
  movieTitle: string
  posterUrl: string
  hallName: string
  rowLabel: string
  seatNumber: number
  seatType: string
  price: number
  sessionStart: string
  status: TicketStatus | string
  secretCode: string
}

export interface OrderDto {
  sessionId?: string
  seatIds?: string[]
  id: string
  createdAt: string
  totalAmount: number
  amountPaid: number
  pointsUsed: number
  status: OrderStatus | string
  tickets: TicketDto[]
}

export interface MyOrdersVm {
  activeOrders: OrderDto[]
  pastOrders: OrderDto[]
}

export interface OrderItem {
  sessionId?: string
  seatIds?: string[]
  createdAt: string
  id: string
  bookingId: string
  totalPrice: number
  status: OrderStatus | string
  ticketStatuses: (TicketStatus | string)[]
  ticketIds: string[]
  isPastSession: boolean
  sessionDate: string
  movieTitle: string
  posterUrl: string
  cinemaHall: string
  seats: string[]
}
