// Finds a film's official trailer on YouTube without an API key: the public search page lists videos as JSON inside its HTML.
// Run by the weekly Top 10 build (and scripts/add-trailers.mjs), never by the website, so no visitor's browser talks to YouTube search.
// The first matching video whose title mentions "trailer" is used; films with no such result get no trailer (the site shows no button).
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

export async function findTrailer(title, year = '') {
  const query = `${title} ${year} official trailer`.replace(/\s+/g, ' ').trim()
  const response = await fetch(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`, {
    headers: { 'user-agent': UA, 'accept-language': 'en-US,en;q=0.9' },
  })
  if (!response.ok) return null
  const html = await response.text()
  for (const match of html.matchAll(/"videoRenderer":\{"videoId":"([\w-]{11})"[\s\S]{0,1500}?"title":\{"runs":\[\{"text":"([^"]+)"/g)) {
    if (/trailer/i.test(match[2])) return { id: match[1], title: match[2] }
  }
  return null
}
