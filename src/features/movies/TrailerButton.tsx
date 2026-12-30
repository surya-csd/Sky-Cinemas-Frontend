import type { ReactNode } from 'react'
import { Button } from '@/components/ui'
import { openTrailer } from './trailerStore'

interface Props {
  trailerId: string | null
  title: string
  /** When the service gave no trailer id, it is looked up from the film page when the button is used. */
  movieId?: string
  children?: ReactNode
  className?: string
}

/** Opens the trailer in the app's single modal, never in a new tab. The modal is not part of this button, so it survives a hover card closing. */
export function TrailerButton({ trailerId, title, movieId, children = 'Watch Trailer', className }: Props) {
  if (!trailerId && !movieId) return null
  return (
    <Button variant="secondary" className={className} onClick={() => openTrailer({ title, trailerId, movieId })} aria-label={`Watch trailer: ${title}`}>
      {children}
    </Button>
  )
}
