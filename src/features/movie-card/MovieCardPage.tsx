import { useAuth } from '@/features/auth/useAuth'
import { CreditCard, FileText, TicketCheck } from 'lucide-react'
import { Link } from 'react-router'
import { Page } from '@/components/layout/Page'
import { ButtonLink, Eyebrow, IconTile, Panel } from '@/components/ui'
import { paths } from '@/config/routes'
import { CardArt } from '@/features/home/Sections'
import styles from './MovieCardPage.module.css'

export default function MovieCardPage() {
  const { isAuthenticated } = useAuth()
  return (
    <Page title="Movie Card" bare>
      <h1>Movie Card</h1>

      <Panel tone="warm" edge="gold" className={styles.hero}>
        <CardArt />
        <div>
          <Eyebrow>Start getting free tickets</Eyebrow>
          <h2>Enhancing your entertainment every day!</h2>
          <ul>
            <li>
              Movie Card is an innovative and exciting offer from the house of SKY Cinemas. Book the best seats in the
              theatre to the movies and special event screenings you've been waiting for!
            </li>
            <li>Purchase your Movie Card for 20 KWD at the Box Office and receive a credit balance for the same amount</li>
            <li>You have to register on our website to use the Movie Card at SKY Cinemas!</li>
          </ul>
          <div className={styles.actions}>
            <ButtonLink to={paths.myCard}>Register Movie Card</ButtonLink>
            {isAuthenticated ? (
              <ButtonLink variant="secondary" to={paths.account}>
                My Account
              </ButtonLink>
            ) : (
              <ButtonLink variant="secondary" to={paths.login}>
                Sign In to Manage
              </ButtonLink>
            )}
          </div>
        </div>
      </Panel>

      <Panel tone="cool" edge="cyan" className={styles.rewards}>
        <div>
        <h2>Reclaiming Rewards &amp; Renewal</h2>
        <p className={styles.muted}>Redeem your loyalty points and get a free ticket at the Box Office.</p>
        <p className={styles.muted}>
          Movie Cards can only be recharged at the Box Office, with a maximum recharge amount of 150 KWD per card.
        </p>
        </div>
        <div className={styles.pair}>
          <p className={styles.blue}>
            <strong>1 KD spent</strong> Get 10 points on Movie Card
          </p>
          <p className={styles.gold}>
            <strong>Earn 500 points</strong> Get 1 free ticket
          </p>
        </div>
      </Panel>

      <div className={styles.pair}>
        <Panel edge="violet">
          <IconTile>
            <CreditCard size={18} />
          </IconTile>
          <h2>Misplaced movie cards</h2>
          <strong>Don't miss out on movies!</strong>
          <p className={styles.muted}>
            For misplaced, stolen or damaged Movie Cards, contact the Box Office immediately. Get a replacement Card for
            5 KWD.
          </p>
          <p className={styles.muted}>Link your new Card to your registered account to enjoy an uninterrupted cinema experience.</p>
        </Panel>
        <Panel edge="violet">
          <IconTile tone="info">
            <FileText size={18} />
          </IconTile>
          <h2>Stipulations of SKY</h2>
          <strong>Terms and conditions</strong>
          <p className={styles.muted}>
            <TicketCheck size={14} aria-hidden="true" /> Use your Movie Card to purchase tickets at the Box Office,
            Website, Kiosk and Mobile Apps. This card cannot be used at the concession.
          </p>
          <Link to={paths.terms}>Read the terms</Link>
        </Panel>
      </div>
    </Page>
  )
}
