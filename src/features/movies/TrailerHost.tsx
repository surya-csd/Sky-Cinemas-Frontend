import { Pause, Play } from 'lucide-react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Modal } from '@/components/ui'
import { cx } from '@/components/ui/cx'
import styles from './TrailerButton.module.css'
import { closeTrailer, subscribeTrailer, trailerSnapshot } from './trailerStore'

const origin = 'https://www.youtube-nocookie.com'

/** The picture only, with the film's title above it and one play / pause button. YouTube's own controls are switched off. */
function TrailerPlayer({ id, title }: { id: string; title: string }) {
  const frame = useRef<HTMLIFrameElement>(null)
  const [playing, setPlaying] = useState(true) // it starts playing by itself
  // The player sizes its picture from the frame it loads into. Loaded before the dialog is on screen, that frame has no size and the
  // picture can stay small in the top corner on phones, so the frame is added one paint after the dialog has opened.
  const [onScreen, setOnScreen] = useState(false)
  useEffect(() => {
    const next = requestAnimationFrame(() => setOnScreen(true))
    return () => cancelAnimationFrame(next)
  }, [])
  const toggle = () => {
    // YouTube's player listens for these messages when `enablejsapi=1` is set; no script from YouTube is loaded.
    frame.current?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func: playing ? 'pauseVideo' : 'playVideo', args: '' }), origin)
    setPlaying(!playing)
  }
  return (
    <div className={styles.stage}>
      {/* Taller than the stage and centred, so any text YouTube draws at the top or bottom edge is cropped away. */}
      {onScreen && (
        <iframe
          ref={frame}
          className={styles.video}
          src={`${origin}/embed/${id}?autoplay=1&controls=0&rel=0&modestbranding=1&playsinline=1&iv_load_policy=3&fs=0&disablekb=1&enablejsapi=1`}
          title={`${title} trailer`}
          allow="autoplay; encrypted-media; picture-in-picture"
        />
      )}
      <button type="button" className={cx(styles.surface, !playing && styles.paused)} aria-label={playing ? 'Pause the trailer' : 'Play the trailer'} onClick={toggle}>
        <span className={styles.toggle} aria-hidden="true">
          {playing ? <Pause size={32} /> : <Play size={32} />}
        </span>
      </button>
    </div>
  )
}

export function TrailerHost() {
  const current = useSyncExternalStore(subscribeTrailer, trailerSnapshot)
  if (current.status === 'closed') return null
  if (current.status === 'loading') {
    return (
      <p role="status" className={styles.loading}>
        Loading trailer…
      </p>
    )
  }
  return (
    <Modal open plain wide={current.status === 'playing'} title={current.title} onClose={closeTrailer}>
      {current.status === 'playing' && current.id ? <TrailerPlayer id={current.id} title={current.title} /> : <p>The trailer for this film is not available right now.</p>}
    </Modal>
  )
}
