import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import '@fontsource/manrope/400.css'
import '@fontsource/manrope/500.css'
import '@fontsource/manrope/700.css'
import '@fontsource/manrope/800.css'
import '@fontsource/sora/700.css'
import '@fontsource/playfair-display/700.css'
import '@/styles/global.css'
import { createQueryClient } from '@/api/queryClient'
import { AppProviders } from '@/app/AppProviders'
import { routerBasename } from '@/app/basename'
import { routes } from '@/app/router'

const queryClient = createQueryClient()
const router = createBrowserRouter(routes, { basename: routerBasename })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProviders client={queryClient}>
      <RouterProvider router={router} />
    </AppProviders>
  </StrictMode>,
)
