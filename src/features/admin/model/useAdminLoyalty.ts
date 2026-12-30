import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useState } from 'react'
import { createPointsAdjustment } from './pointsAdjustment'
import { adminLoyaltyService } from '@/features/admin/api/admin-loyalty.service'

export const useAdminLoyalty = (userId?: string | null) => {
  const queryClient = useQueryClient()

  const balanceQuery = useQuery({
    queryKey: ['admin-loyalty-balance', userId],
    queryFn: userId ? () => adminLoyaltyService.getUserBalance(userId) : skipToken,
    enabled: !!userId,
  })

  const historyQuery = useQuery({
    queryKey: ['admin-loyalty-history', userId],
    queryFn: userId ? () => adminLoyaltyService.getTransactionHistory(userId) : skipToken,
    enabled: !!userId,
  })

  const [adjust] = useState(() =>
    createPointsAdjustment(adminLoyaltyService.modifyPoints),
  )
  const modifyMutation = useMutation({
    mutationFn: adjust,
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ['admin-loyalty-balance', variables.userId],
      })
      queryClient.invalidateQueries({
        queryKey: ['admin-loyalty-history', variables.userId],
      })
    },
  })

  return {
    balance: balanceQuery.data,
    isLoadingBalance: balanceQuery.isLoading,
    isBalanceError: balanceQuery.isError,
    refetchBalance: balanceQuery.refetch,
    history: historyQuery.data,
    isLoadingHistory: historyQuery.isLoading,
    isHistoryError: historyQuery.isError,
    refetchHistory: historyQuery.refetch,
    modifyPoints: modifyMutation.mutateAsync,
    isModifying: modifyMutation.isPending,
  }
}
