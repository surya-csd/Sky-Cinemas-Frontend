// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it } from 'vitest'

it('every skeleton animation stops under prefers-reduced-motion', () => {
  const css = readFileSync(join(import.meta.dirname, '..', 'src', 'components', 'ui', 'Skeleton.module.css'), 'utf8')
  expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*animation: none/)
  // The only keyframes are transform/opacity ones, which stay on the compositor.
  expect(css).not.toMatch(/@keyframes[^{]*\{[^}]*\b(width|height|top|left|margin)\s*:/)
})
