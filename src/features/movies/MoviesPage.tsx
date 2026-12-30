import { venue } from '@/content/site'
import { useQuery } from '@tanstack/react-query'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { comingSoonQuery, nowShowingQuery, vipQuery } from '@/api/queries'
import banner from '@/assets/design/movies-banner.jpg'
import { Page } from '@/components/layout/Page'
import { Chips, EmptyState, PageBanner, Panel, QueryState, SelectField, TextField } from '@/components/ui'
import { paths } from '@/config/routes'
import { MovieGrid, MovieGridSkeleton } from './MovieGrid'
import styles from './MoviesPage.module.css'
import { SnapshotNotice } from './SnapshotNotice'

const options = (values: string[]) => [...new Set(values)].filter(Boolean).sort().map((value) => ({ value, label: value }))

export default function MoviesPage() {
  const { pathname } = useLocation()
  const [params, setParams] = useSearchParams()
  const soon = params.get('tab') === 'soon' || (!params.has('tab') && pathname === paths.comingSoon)
  const query = useQuery(soon ? comingSoonQuery : nowShowingQuery)
  const vip = useQuery(vipQuery)
  const [search, setSearch] = useState('')
  const [genre, setGenre] = useState('')
  const [language, setLanguage] = useState('')
  const [format, setFormat] = useState('')

  const movies = query.data?.movies ?? []
  const vipIds = new Set(vip.data?.movies.map((movie) => movie.id))

  return (
    <Page title={soon ? 'Coming Soon' : 'Movies'} bare>
      <PageBanner
        image={banner}
        eyebrow={venue.eyebrow}
        title={soon ? 'Coming Soon' : 'Movies'}
        aside={
          <Chips
            label="Listing"
            value={soon ? 'soon' : 'now'}
            options={[
              { value: 'now', label: 'Now Showing' },
              { value: 'soon', label: 'Coming Soon' },
            ]}
            onChange={(tab) => setParams({ tab }, { replace: true })}
          />
        }
      >
        Explore Now Showing and Coming Soon titles in Barco Laser, Dolby Atmos, and VIP Luxury Lounge.
      </PageBanner>

      <Panel edge="gold" className={styles.filters}>
        <TextField label="Search" type="search" icon={<Search size={16} />} placeholder="Search movies..." value={search} onChange={(e) => setSearch(e.target.value)} />
        <SelectField label="Genre" placeholder="All Genres" value={genre} options={options(movies.flatMap((m) => m.genre.split(', ')))} onChange={(e) => setGenre(e.target.value)} />
        <SelectField label="Language" placeholder="All Languages" value={language} options={options(movies.map((m) => m.language))} onChange={(e) => setLanguage(e.target.value)} />
        <SelectField label="Format" placeholder="All Formats" value={format} options={[{ value: 'vip', label: 'VIP' }]} disabled={soon} onChange={(e) => setFormat(e.target.value)} />
      </Panel>

      <QueryState
        query={query}
        loading={<MovieGridSkeleton />}
        isEmpty={(data) => data.movies.length === 0}
        empty={<EmptyState title={soon ? 'No upcoming movies announced' : 'No movies are showing right now'} />}
      >
        {(data) => {
          const matches = data.movies.filter(
            (m) =>
              m.title.toLowerCase().includes(search.trim().toLowerCase()) &&
              (!genre || m.genre.split(', ').includes(genre)) &&
              (!language || m.language === language) &&
              (soon || !format || vipIds.has(m.id)),
          )
          return (
            <>
              <SnapshotNotice asOf={data.snapshotAsOf} />
              {matches.length ? <MovieGrid movies={matches} upcoming={soon} /> : <EmptyState title="No movies match your filters" />}
            </>
          )
        }}
      </QueryState>
    </Page>
  )
}
