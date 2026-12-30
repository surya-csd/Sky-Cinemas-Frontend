// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const src = join(import.meta.dirname, '..', 'src')
const read = (file: string) => readFileSync(join(src, file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const stylesheets = readdirSync(src, { recursive: true, encoding: 'utf8' }).filter(
  (file) => file.endsWith('.css') && !file.endsWith('tokens.css'),
)
const tokens = read('styles/tokens.css')

describe('design tokens', () => {
  it.each(stylesheets)('%s takes colours and typography from the tokens', (file) => {
    const css = read(file)
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|\b(rgb|rgba|hsl|hsla)\(/i)
    expect(css).not.toMatch(/font-(size|weight|family):(?!\s*(var\(|inherit))/)
  })

  it.each(stylesheets)('%s only references defined custom properties', (file) => {
    const css = read(file)
    const defined = new Set([...(tokens + css).matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1]))
    const missing = [...css.matchAll(/var\((--[\w-]+)/g)].map((match) => match[1]).filter((name) => !defined.has(name))
    expect(missing).toEqual([])
  })
})
