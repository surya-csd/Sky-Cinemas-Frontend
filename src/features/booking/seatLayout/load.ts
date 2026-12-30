import { useQuery } from '@tanstack/react-query'
import { parseSeatLayout } from './parse'
import { SeatLayoutError, isSeatLayout, type SeatLayout, type SeatLayoutRequest, type SeatLayoutSource } from './types'

export const SEAT_LAYOUT_TIMEOUT_MS = 15_000

/** Runs the source with a deadline and returns the parsed layout, or throws a SeatLayoutError. */
export async function loadSeatLayout(
  source: SeatLayoutSource | null,
  request: SeatLayoutRequest,
  options: { timeoutMs?: number; signal?: AbortSignal; prices?: Record<string, number> } = {},
): Promise<SeatLayout> {
  if (!source) throw new SeatLayoutError('unavailable', 'Live seat availability is not connected yet.')
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, options.timeoutMs ?? SEAT_LAYOUT_TIMEOUT_MS)
  options.signal?.addEventListener('abort', () => controller.abort(), { once: true })
  try {
    const raw = await new Promise<unknown>((resolve, reject) => {
      controller.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true })
      source(request, controller.signal).then(resolve, reject)
    })
    return isSeatLayout(raw) ? raw : parseSeatLayout(raw, options.prices)
  } catch (error) {
    if (error instanceof SeatLayoutError) throw error
    if (timedOut) throw new SeatLayoutError('timeout', 'The seat map took too long to load.')
    throw new SeatLayoutError('api', 'The seat map could not be loaded.')
  } finally {
    clearTimeout(timer)
  }
}

export type SeatLayoutState =
  | { status: 'loading' }
  | { status: 'ready'; layout: SeatLayout }
  | { status: 'error'; kind: SeatLayoutError['kind']; message: string; retry: () => void }

/**
 * Seat layout for a session. With no source the state is an explicit error; nothing is faked.
 * The source must be read-only: GetSeatLayout / GetSeatLayoutNew create a Vista order and must not be wired here.
 */
export function useSeatLayout(request: SeatLayoutRequest | null, source: SeatLayoutSource | null, prices?: Record<string, number>): SeatLayoutState {
  const query = useQuery({
    queryKey: ['seat-layout', request?.cinemaId, request?.sessionId, request?.categoryId, request?.quantity],
    enabled: Boolean(request && source),
    retry: false,
    queryFn: ({ signal }) => loadSeatLayout(source, request as SeatLayoutRequest, { signal, prices }),
  })
  if (!request || !source) return { status: 'error', kind: 'unavailable', message: 'Live seat availability is not connected yet.', retry: () => undefined }
  if (query.data) return { status: 'ready', layout: query.data }
  if (query.error) {
    const error = query.error instanceof SeatLayoutError ? query.error : new SeatLayoutError('api', 'The seat map could not be loaded.')
    return { status: 'error', kind: error.kind, message: friendlySeatMessage(error), retry: () => void query.refetch() }
  }
  return { status: 'loading' }
}

/** The service's own wording (for example a refusal text or a parse problem) is never shown; only these plain sentences are. */
export function friendlySeatMessage(error: SeatLayoutError): string {
  switch (error.kind) {
    case 'empty':
    case 'unavailable':
      return error.message
    case 'timeout':
      return 'The seat map is taking too long to load. Please try again.'
    default:
      return 'We could not load the seat map right now. Please try again in a moment.'
  }
}
