/**
 * The app is served from a sub-path ("/test/"), set once in vite.config.ts as `base`. The router basename is that same value
 * without its trailing slash, so links, redirects and reloads all stay under it and never become "/test/test/...".
 */
export const routerBasename = import.meta.env.BASE_URL.replace(/\/+$/, '') || undefined
