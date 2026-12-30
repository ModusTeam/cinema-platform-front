import { isAxiosError } from 'axios'

export function adminErrorMessage(error: unknown, fallback: string) {
  if (!isAxiosError<unknown>(error)) return fallback
  const data = error.response?.data
  if (typeof data === 'string') return data || fallback
  if (!data || typeof data !== 'object') return fallback
  if ('detail' in data && typeof data.detail === 'string' && data.detail)
    return data.detail
  if ('title' in data && typeof data.title === 'string' && data.title)
    return data.title
  return fallback
}
