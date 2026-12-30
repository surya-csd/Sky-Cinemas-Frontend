import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { ToastProvider } from '@/components/ui'
import { TrailerHost } from '@/features/movies/TrailerHost'

export function AppProviders({ client, children }: { client: QueryClient; children: ReactNode }) {
  return (
    <QueryClientProvider client={client}>
      <ToastProvider>
        {children}
        <TrailerHost />
      </ToastProvider>
    </QueryClientProvider>
  )
}
