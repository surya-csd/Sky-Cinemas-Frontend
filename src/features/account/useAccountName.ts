import { useMyAccount } from './useMyAccount'

export function useAccountName() {
  return useMyAccount().data?.name || 'SKY Member'
}
