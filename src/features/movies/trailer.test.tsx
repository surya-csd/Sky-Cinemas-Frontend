import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HoverPop } from './HoverPop'
import { TrailerHost } from './TrailerHost'
import { MemoryRouter } from 'react-router'

afterEach(() => vi.unstubAllGlobals())

// jsdom has no <dialog> modal support.
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.setAttribute('open', '')
}

describe('trailer from a hover card', () => {
  it('still opens the modal after the card that held the button has unmounted', async () => {
    vi.stubGlobal('fetch', async () => new Response('<embed src="https://www.youtube.com/v/Y1lOKNpWZb8">'))
    const card = render(
      <MemoryRouter>
        <HoverPop title="Film" facts="" rating="" posterUrl="" movieId="9999001580" />
      </MemoryRouter>,
    )
    render(<TrailerHost />)
    fireEvent.click(screen.getByRole('button', { name: /watch trailer: film/i }))
    card.unmount() // the pointer left the poster while the id was loading
    await act(async () => {
      await Promise.resolve()
    })
    expect(await screen.findByTitle('Film trailer')).toHaveAttribute('src', expect.stringContaining('Y1lOKNpWZb8'))
  })
})
