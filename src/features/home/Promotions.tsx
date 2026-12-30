import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { homeBannersQuery } from '@/api/queries'
import { Modal } from '@/components/ui'
import styles from './Promotions.module.css'

export function SideBanners() {
  const { data } = useQuery(homeBannersQuery)
  if (!data?.side.length) return null

  return (
    <ul className={styles.grid} aria-label="Offers">
      {data.side.map((banner) => {
        const image = <img src={banner.imageUrl} alt="" className={styles.image} />
        return (
          <li key={banner.imageUrl}>
            {banner.linkUrl ? (
              <a href={banner.linkUrl} target="_blank" rel="noreferrer" aria-label="Open offer">
                {image}
              </a>
            ) : (
              image
            )}
          </li>
        )
      })}
    </ul>
  )
}

const SEEN_KEY = 'sky.popupSeen'

function seen(url: string) {
  try {
    return sessionStorage.getItem(SEEN_KEY) === url
  } catch {
    return false
  }
}

/** The Admin Panel popup, shown once per browser session. */
export function PopupBanner() {
  const { data } = useQuery(homeBannersQuery)
  const [dismissed, setDismissed] = useState(false)
  const url = data?.popup?.imageUrl
  if (!url || dismissed || seen(url)) return null

  const close = () => {
    try {
      sessionStorage.setItem(SEEN_KEY, url)
    } catch {
      // Storage can be unavailable; the popup is still dismissed for this view.
    }
    setDismissed(true)
  }

  return (
    <Modal open title="Announcement" onClose={close}>
      <img src={url} alt="" className={styles.image} />
    </Modal>
  )
}
