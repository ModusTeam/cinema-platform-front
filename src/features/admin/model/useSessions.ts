import { isAxiosError } from 'axios'
import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query'
import { adminSessionsService } from '@/features/admin/api/admin-sessions.service'

export const useSessions = () => {
  const queryClient = useQueryClient()

  const {
    data: sessions = [],
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['admin-sessions'],
    queryFn: () => adminSessionsService.getAll(1, 100),
    placeholderData: keepPreviousData,
    staleTime: 60 * 1000,
    select: data =>
      [...data].sort(
        (a, b) =>
          new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
      ),
  })

  const deleteMutation = useMutation({
    mutationFn: adminSessionsService.cancel,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] })
      queryClient.invalidateQueries({ queryKey: ['movie-sessions'] })
    },
  })

  const rescheduleMutation = useMutation({
    mutationFn: ({ id, newDateIso }: { id: string; newDateIso: string }) =>
      adminSessionsService.reschedule(id, newDateIso),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] })
      queryClient.invalidateQueries({ queryKey: ['movie-sessions'] })
    },
  })

  const deleteSession = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id)
      return true
    } catch {
      return false
    }
  }

  const rescheduleSession = async (id: string, newDateIso: string) => {
    try {
      await rescheduleMutation.mutateAsync({ id, newDateIso })
      return { success: true }
    } catch (e) {
      const description = isAxiosError<{ errors?: { Description?: unknown } }>(
        e,
      )
        ? e.response?.data?.errors?.Description
        : undefined
      const msg =
        typeof description === 'string'
          ? description
          : e instanceof Error
            ? e.message
            : 'Не вдалося перенести сеанс'
      return { success: false, error: msg }
    }
  }

  return {
    sessions,
    isLoading,
    isError,
    refetch,
    fetchSessions: () =>
      queryClient.invalidateQueries({ queryKey: ['admin-sessions'] }),
    deleteSession,
    rescheduleSession,
  }
}
