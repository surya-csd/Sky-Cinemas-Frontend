# SKY Cinemas – React front end

React 19 + TypeScript + Vite 8. Replaces the old MVC website's pages, reusing the old site's own web services and MVC
endpoints. Deployed under `https://www.skycinemaskw.com/test/` (Vite `base: "/test/"`); the legacy site at `/` is untouched.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server (`scripts/dev.mjs`); or `npx vite --port 5174 --strictPort` |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | oxlint |
| `npm test` | vitest (offline, fetch is mocked). Use `--testTimeout=60000` for the full run |
| `npm run build` | type-check + production build into `dist/` (upload `dist` to `/test/`) |

## Folder map

```
src/
  main.tsx              entry
  app/                  providers, router (router.tsx), error pages, basename
  config/
    env.ts              THE ONLY place that reads VITE_* variables (base URLs, feature flags)
    routes.ts           every React path (`paths`)
    navigation.ts       header / footer menu items
  api/
    client.ts           axios client for the ASMX web services (baseURL = env.wsBaseUrl)
    endpoints.ts        ASMX operation names
    wsParsers.ts        ASMX response -> typed models
    queries.ts          TanStack Query hooks (movies, sessions, session cookie ...)
    banners.ts          hero banners read from the legacy home page
    mvc/                calls to the legacy MVC pages (form POSTs, HTML parsing)
      endpoints.ts      MVC routes + form field names
      account.ts myAccount.ts recharge.ts topTen.ts paymentPage.ts ...
  components/
    layout/             header, footer, page shell (`Page`, `Container`)
    ui/                 design-system pieces (Button, Modal, Tabs, BrandLoader ...); import from `@/components/ui`
  features/<area>/      one folder per screen area: account, booking, home, movies, movie-card,
                        concessions, showtimes, vip, content, auth, dev (previews)
  content/              static copy: site.ts (contact/social), legal.ts (terms/privacy), copy.ts
  lib/                  small pure helpers (format, language, sessions)
  styles/               tokens.css (the only place for colours/fonts), global.css, breakpoints.css
  assets/               images bundled by Vite
public/                 files copied as-is
tests/                  style guard (no hard-coded colours/fonts outside tokens.css)
```

Conventions
- A component and its styles sit together: `Thing.tsx` + `Thing.module.css`; tests next to the code (`*.test.ts(x)`).
- Import with the `@/` alias (`@/components/ui`, `@/api/queries`), not long `../../` paths.
- Colours, fonts and sizes only come from `src/styles/tokens.css` (`var(--palette-*)`, `color-mix(...)`); `tests/styleGuard.test.ts` enforces it.
- Breakpoints are custom media: `@media (--tablet-up)` (48rem) and `@media (--desktop-up)` (68rem).
- Screens fetch with `useQuery` and render through `QueryState` / `BrandLoader`; never show a blank while loading.
- Money is never computed in React: amounts come from the server's payment page.

## Base URLs and environment

All config is in `src/config/env.ts`; values come from `.env*` files (copy `.env.example`). Everything `VITE_*` is public.

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_LIVE_ORIGIN` | One place for the live server address; drives the three rows below | `https://www.skycinemaskw.com` |
| `VITE_WS_BASE_URL` | ASMX web service | dev: `/WSVistaWebClientJSON/DataServiceJson.asmx` (proxied); build: live URL |
| `VITE_SITE_ORIGIN` | Origin that serves Admin Panel images (posters, banners) | `https://www.skycinemaskw.com` |
| `VITE_MVC_BASE_URL` | Legacy MVC origin | empty = same origin |
| `VITE_CINEMA_ID` | Vista cinema code | `0000000001` |
| `VITE_MVC_BOOKING_HANDOFF` | Use the legacy booking chain, sign-in and payment | `true` for `/test` |
| `VITE_SEAT_PLAN_API` / `VITE_LIVE_SEAT_HOLD` | Read-only seat plan; real seat hold | `true` for `/test` |
| `VITE_LIVE_SEAT_LAYOUT` / `VITE_LIVE_MVC_SEATS` | Alternative seat sources (open a Vista order) | `false` |
| `MVC_PROXY_TARGET` (dev only) | Live site the dev proxy forwards to | `https://www.skycinemaskw.com` |
| `DEV_ALLOW_INVALID_CERT` (dev only) | Let the dev proxy accept an expired https certificate | unset |

Flags are on only for the exact string `"true"`. Dev proxy rules live in `vite.config.ts`.

## Top 10 U.S. Movies (weekly)
The chart comes from `public/top10.json`, built by `scripts/build-top10.mjs`: the ranking from Box Office Mojo's latest weekend chart
(IMDb's own chart page no longer answers automated requests), and each film's poster, genre, rating and plot from OMDb.
The OMDb key is read from the environment of the person running the script and is **never** in the app or the JSON, so it is not exposed.

```
$env:OMDB_API_KEY = "your-key"      # PowerShell   (bash:  OMDB_API_KEY=your-key npm run top10)
npm run top10                      # writes public/top10.json   ( npm run top10 -- --dry  only prints the chart )
npm run build                      # then upload dist/ (or just dist/top10.json) to /test/
```
Run it every Monday. The old server's own chart (`/toptenmovies`) is used instead whenever it has rows. Films that are also in the SKY
listings are marked "Playing at SKY" and can be booked.

## Deploying

`npm run build`, then upload the contents of `dist/` to the `/test/` folder on the server. IIS return rules for the
payment gateways are in `../deploy/test/RETURN_FROM_PAYMENT.md`. More background is in `../docs/`.
