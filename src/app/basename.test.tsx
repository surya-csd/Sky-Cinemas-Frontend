import { render, screen } from '@testing-library/react'
import { createMemoryRouter, Link, RouterProvider, useLocation } from 'react-router'
import { describe, expect, it } from 'vitest'
import { routes } from './router'

function Where() {
  const location = useLocation()
  return <p>at {location.pathname}</p>
}

describe('sub-path /test', () => {
  const make = (path: string) =>
    createMemoryRouter(
      [
        { path: '/', element: (<><Where /><Link to="/movies">movies link</Link></>) },
        { path: '/movies', element: <Where /> },
      ],
      { basename: '/test', initialEntries: [path] },
    )

  it('resolves the home page at /test/ and builds links under /test', () => {
    const router = make('/test/')
    render(<RouterProvider router={router} />)
    expect(screen.getByText('at /')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'movies link' })).toHaveAttribute('href', '/test/movies')
  })

  it('resolves a nested route directly', () => {
    render(<RouterProvider router={make('/test/movies')} />)
    expect(screen.getByText('at /movies')).toBeInTheDocument()
  })

  it('declares the short URL aliases as redirects to the live website paths', () => {
    const children = routes[0]?.children?.[0]?.children ?? []
    const paths = children.map((route) => route.path)
    for (const alias of ['/showtimes', '/movie-card', '/contact', '/vip']) expect(paths).toContain(alias)
  })
})
