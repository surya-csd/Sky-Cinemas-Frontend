import { configure } from '@testing-library/react'
import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

if (typeof window !== 'undefined') window.scrollTo = () => {}
afterEach(cleanup)

// The first render of a lazy screen can exceed the 1s default when all suites run together.
configure({ asyncUtilTimeout: 5000 })
