import { expect, test } from 'bun:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import SessionSelector from '@/features/booking/ui/SessionSelector'

const session = {
  id: 's',
  movieId: 'm',
  hallId: 'h',
  movieTitle: 'Movie',
  hallName: 'Hall',
  startTime: '2030-01-01T18:00:00Z',
  endTime: '2030-01-01T20:00:00Z',
  status: 'OpenForSales',
}

test('a session without a quoted price does not advertise a fixed tariff', () => {
  const render = (priceBase?: number) =>
    renderToStaticMarkup(
      createElement(SessionSelector, {
        sessions: [{ ...session, priceBase }],
        selectedSession: null,
        onSelect: () => {},
      }),
    )
  expect(render()).not.toContain('150 ₴')
  expect(render()).toContain('Ціна після вибору місця')
  expect(render(160)).toContain('160 ₴')
})

test('selection excludes closed sales, sold out, cancelled and started sessions', async () => {
  const { canBookSession } = await import(
    '@/entities/session/model/session.types'
  )
  const now = Date.parse('2030-01-01T17:00:00Z')
  expect(canBookSession(session, now)).toBe(true)
  for (const status of ['Cancelled', 'Ended', 'SoldOut']) {
    expect(canBookSession({ ...session, status }, now)).toBe(false)
  }
  expect(
    canBookSession({ ...session, salesOpenAt: '2030-01-01T17:01:00Z' }, now),
  ).toBe(false)
  expect(canBookSession(session, Date.parse(session.startTime))).toBe(false)
})
