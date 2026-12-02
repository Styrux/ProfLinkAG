import { render, screen } from '@testing-library/react'

import ContactListDemo from './ContactListDemo'

describe('ContactListDemo', () => {
  it('shows clearly labeled fictional contact details', () => {
    render(<ContactListDemo />)

    expect(screen.getByText(/Fictional sample only/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'sample.professor@example.invalid' })).toHaveAttribute(
      'href',
      'mailto:sample.professor@example.invalid',
    )
    expect(screen.getByRole('link', { name: 'facebook.invalid/sample-professor' })).toHaveAttribute(
      'href',
      'https://facebook.invalid/sample-professor',
    )
    expect(
      screen.getByRole('link', { name: 'linkedin.invalid/in/sample-professor' }),
    ).toHaveAttribute('href', 'https://linkedin.invalid/in/sample-professor')
  })
})
