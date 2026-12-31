import { type Session, canBookSession } from '../model/session.types'

export function getUpcomingSessions(
  sessions: Session[],
  movieId: string,
  now = Date.now(),
): Session[] {
  return sessions
    .filter(
      session => session.movieId === movieId && canBookSession(session, now),
    )
    .sort((a, b) => Date.parse(a.startTime) - Date.parse(b.startTime))
}
