import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CategoryPicker } from '@/features/booking/CategoryPicker'

const base = { category: 'general' as const, quantity: 2, onCategory: () => {}, onQuantity: () => {} }

describe('CategoryPicker with live category answers', () => {
  it('shows the service message instead of offering categories it refused', () => {
    render(<CategoryPicker {...base} notice={{ tone: 'error', text: 'Sorry there are no seats available.' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Sorry there are no seats available.')
    expect(screen.queryByRole('radio')).not.toBeInTheDocument()
  })

  it('offers only the categories the service returned, with its own names', () => {
    render(<CategoryPicker {...base} offered={{ general: 'Bachelor' }} />)
    expect(screen.getAllByRole('radio')).toHaveLength(1)
    expect(screen.getByText('Bachelor')).toBeInTheDocument()
  })
})
