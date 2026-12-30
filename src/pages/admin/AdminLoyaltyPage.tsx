import { clsx } from 'clsx'
import { Award, ChevronRight, History, User } from 'lucide-react'
import { useState } from 'react'

import EmptyState from '@/shared/ui/EmptyState'
import UnavailableState from '@/shared/ui/UnavailableState'
import { GridLoader } from '@/shared/ui/GridLoader'
import { useToast } from '@/shared/ui/toast/ToastContext'
import ModifyLoyaltyModal from '@/features/admin/ui/ModifyLoyaltyModal'
import { useAdminLoyalty } from '@/features/admin/model/useAdminLoyalty'
import { useUsers } from '@/features/admin/model/useUsers'
import type { UserDto } from '@/features/admin/api/admin-users.service'

const AdminLoyaltyPage = () => {
  const toast = useToast()
  const {
    users: usersData,
    isLoading: isLoadingUsers,
    isError: isUsersError,
    refetch: refetchUsers,
  } = useUsers()
  const [selectedUser, setSelectedUser] = useState<UserDto | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const {
    balance,
    history,
    isLoadingBalance,
    isLoadingHistory,
    isBalanceError,
    isHistoryError,
    refetchBalance,
    refetchHistory,
    modifyPoints,
  } = useAdminLoyalty(selectedUser?.id)

  const handleModify = async (points: number, reason: string) => {
    if (!selectedUser) return false
    try {
      await modifyPoints({ userId: selectedUser.id, points, reason })
      toast.success('Баланс успішно оновлено')
      return true
    } catch (error) {
      toast.error((error as Error).message)
      return false
    }
  }

  const userList: UserDto[] = usersData || []

  return (
    <div className='flex h-[calc(100vh-4rem)] flex-col gap-6 lg:flex-row animate-in fade-in slide-in-from-bottom-4 duration-500'>
      <div className='flex h-full w-full flex-col rounded-2xl border border-white/5 bg-[var(--bg-card)] lg:w-1/3'>
        <div className='border-b border-white/5 p-6'>
          <h2 className='text-xl font-medium text-white'>Користувачі</h2>
          <p className='text-sm text-neutral-500 mt-1'>
            Оберіть для керування лояльністю
          </p>
        </div>

        <div className='flex-1 overflow-y-auto p-4 no-scrollbar'>
          {isLoadingUsers ? (
            <div className='flex justify-center py-10'>
              <GridLoader className='h-6 w-6 animate-spin text-[var(--color-primary)]' />
            </div>
          ) : isUsersError && userList.length === 0 ? (
            <UnavailableState
              onRetry={() => void refetchUsers()}
              className='border-0 bg-transparent px-3 py-10'
            />
          ) : userList.length === 0 ? (
            <EmptyState
              icon={<User className='h-10 w-10' />}
              title='Користувачів ще немає'
              description='Після реєстрації гостей їхні акаунти зʼявляться в цьому списку.'
              className='border-0 bg-transparent px-3 py-10'
            />
          ) : (
            <div className='flex flex-col gap-1'>
              {userList.map(user => (
                <button
                  type='button'
                  key={user.id}
                  onClick={() => setSelectedUser(user)}
                  className={clsx(
                    'flex items-center justify-between rounded-xl p-3 text-left transition-colors',
                    selectedUser?.id === user.id
                      ? 'bg-white/10'
                      : 'hover:bg-white/5',
                  )}
                >
                  <div className='flex flex-col gap-0.5'>
                    <span className='text-sm font-medium text-white'>
                      {user.firstName} {user.lastName}
                    </span>
                    <span className='text-xs text-neutral-500'>
                      {user.email}
                    </span>
                  </div>
                  <ChevronRight
                    size={16}
                    className={clsx(
                      'transition-transform',
                      selectedUser?.id === user.id
                        ? 'text-white'
                        : 'text-neutral-600',
                    )}
                  />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Права панель: Деталі лояльності */}
      <div className='flex h-full flex-1 flex-col rounded-2xl border border-white/5 bg-[var(--bg-card)]'>
        {!selectedUser ? (
          <EmptyState
            icon={<Award className='h-12 w-12' />}
            title='Оберіть користувача'
            description='Баланс, рівень лояльності та історія операцій зʼявляться після вибору акаунту.'
            className='h-full border-0 bg-transparent'
          />
        ) : isBalanceError && !balance ? (
          <UnavailableState
            title='Баланс тимчасово недоступний'
            onRetry={() => void refetchBalance()}
            className='h-full border-0 bg-transparent'
          />
        ) : (
          <>
            <div className='flex items-center justify-between border-b border-white/5 p-6'>
              <div className='flex flex-col gap-1'>
                <h2 className='text-xl font-medium text-white'>
                  {selectedUser.firstName} {selectedUser.lastName}
                </h2>
                <div className='flex items-center gap-2 text-sm text-neutral-500'>
                  <span>ID: {selectedUser.id.split('-')[0]}</span>
                  {isLoadingBalance ? (
                    <span className='h-4 w-16 animate-pulse rounded bg-white/10' />
                  ) : (
                    <span className='rounded bg-white/5 px-2 py-0.5 text-xs tracking-widest text-white uppercase'>
                      {balance?.tier || 'N/A'}
                    </span>
                  )}
                </div>
              </div>

              <div className='flex items-center gap-6'>
                <div className='flex flex-col items-end gap-1'>
                  <span className='text-xs tracking-widest text-neutral-500 uppercase'>
                    Баланс
                  </span>
                  {isLoadingBalance ? (
                    <div className='h-8 w-20 animate-pulse rounded bg-white/10' />
                  ) : (
                    <span className='text-2xl font-medium text-white'>
                      {balance?.balance ?? 0}
                    </span>
                  )}
                </div>
                <div className='h-10 w-px bg-white/10' />
                <button
                  type='button'
                  onClick={() => setIsModalOpen(true)}
                  className='rounded-lg bg-white/10 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-white/20'
                >
                  Змінити баланс
                </button>
              </div>
            </div>

            <div className='flex-1 overflow-y-auto p-6 no-scrollbar'>
              <h3 className='mb-6 text-sm font-medium text-neutral-400'>
                Історія транзакцій
              </h3>

              {isLoadingHistory ? (
                <div className='flex flex-col gap-4'>
                  {['first', 'second', 'third', 'fourth'].map(slot => (
                    <div
                      key={slot}
                      className='h-16 w-full animate-pulse rounded-lg bg-white/5'
                    />
                  ))}
                </div>
              ) : isHistoryError && !history ? (
                <UnavailableState
                  title='Історія тимчасово недоступна'
                  onRetry={() => void refetchHistory()}
                  className='border-0 bg-transparent py-12'
                />
              ) : !history || history.length === 0 ? (
                <EmptyState
                  icon={<History className='h-12 w-12' />}
                  title='Транзакцій ще немає'
                  description='Нарахування, списання та ручні коригування балансу відображатимуться тут.'
                  className='border-0 bg-transparent py-12'
                />
              ) : (
                <div className='flex flex-col'>
                  {history.map(tx => (
                    <div
                      key={tx.id}
                      className='flex items-center justify-between border-b border-white/5 py-4 last:border-0'
                    >
                      <div className='flex flex-col gap-1'>
                        <span className='text-sm font-medium text-white'>
                          {tx.description}
                        </span>
                        <span className='text-xs text-neutral-500'>
                          {new Date(tx.createdAt).toLocaleString('uk-UA')} ·{' '}
                          {tx.type}
                        </span>
                      </div>
                      <div className='flex flex-col items-end gap-1'>
                        <span
                          className={clsx(
                            'text-sm font-medium',
                            tx.points > 0
                              ? 'text-emerald-400'
                              : 'text-rose-400',
                          )}
                        >
                          {tx.points > 0 ? '+' : ''}
                          {tx.points}
                        </span>
                        <span className='text-xs text-neutral-500'>
                          Залишок: {tx.balanceAfter}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      <ModifyLoyaltyModal
        key={selectedUser?.id}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleModify}
        userName={`${selectedUser?.firstName} ${selectedUser?.lastName}`}
      />
    </div>
  )
}

export default AdminLoyaltyPage
