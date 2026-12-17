import { fireEvent, render, screen } from '@testing-library/react'

import { SignOutDialog } from './SignOutDialog'

describe('SignOutDialog', () => {
  it('shows the sign-out copy and focuses Cancel by default', () => {
    const { container } = render(<SignOutDialog open onCancel={vi.fn()} onConfirm={vi.fn()} />)

    expect(screen.getByRole('alertdialog', { name: 'Sign out?' })).toHaveAttribute(
      'aria-describedby',
      'signout-desc',
    )
    expect(screen.getByText('Are you sure you want to sign out of ProfLink?')).toBeInTheDocument()
    expect(container.querySelector('img')).toHaveAttribute('src', '/signout-mascot.png')
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
  })

  it('closes on Escape or backdrop click without closing on panel clicks', () => {
    const onCancel = vi.fn()
    render(<SignOutDialog open onCancel={onCancel} onConfirm={vi.fn()} />)

    const dialog = screen.getByRole('alertdialog')
    fireEvent.click(dialog)
    expect(onCancel).not.toHaveBeenCalled()

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onCancel).toHaveBeenCalledTimes(1)

    fireEvent.click(dialog.parentElement!)
    expect(onCancel).toHaveBeenCalledTimes(2)
  })

  it('calls the confirmation handler from the Sign out button', () => {
    const onConfirm = vi.fn()
    render(<SignOutDialog open onCancel={vi.fn()} onConfirm={onConfirm} />)

    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })
})
