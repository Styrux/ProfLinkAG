import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { LoginForm } from './LoginForm'
import { LoginPlaceholderPage } from './LoginPlaceholderPage'

const authMock = vi.hoisted(() => ({
  authError: null,
  isAuthenticated: false,
  isLoading: false,
  signIn: vi.fn(),
  user: null,
}))

vi.mock('../contexts/AuthContext', () => ({ useAuth: () => authMock }))

function renderLogin(path = '/') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<LoginForm />} />
        <Route
          path="/forgot-password"
          element={<LoginPlaceholderPage title="Forgot Password?" />}
        />
        <Route
          path="/privacy-terms"
          element={<LoginPlaceholderPage title="Privacy Statement & Terms and Condition" />}
        />
        <Route path="/directory" element={<p>Directory destination</p>} />
        <Route path="/admin" element={<p>Admin destination</p>} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('LoginForm', () => {
  beforeEach(() => {
    authMock.signIn.mockReset()
  })

  it('shows required sign-in fields and account links', () => {
    renderLogin()

    expect(screen.getByRole('heading', { name: 'Log into ProfLink!' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Student ID' })).toBeRequired()
    expect(screen.getByLabelText('Password')).toBeRequired()
    expect(screen.getByRole('link', { name: 'Forgot Password?' })).toHaveAttribute(
      'href',
      '/forgot-password',
    )
    expect(
      screen.getByRole('link', { name: 'Privacy Statement & Terms and Condition' }),
    ).toHaveAttribute('href', '/privacy-terms')
  })

  it('routes forgot-password and privacy links to their placeholder pages', () => {
    const { unmount } = renderLogin()
    fireEvent.click(screen.getByRole('link', { name: 'Forgot Password?' }))
    expect(screen.getByRole('heading', { name: 'Forgot Password?' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('This page is still in progress.')

    unmount()
    renderLogin()
    fireEvent.click(screen.getByRole('link', { name: 'Privacy Statement & Terms and Condition' }))
    expect(
      screen.getByRole('heading', { name: 'Privacy Statement & Terms and Condition' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('This page is still in progress.')
    expect(screen.getByRole('link', { name: 'Back to ProfLink' })).toHaveAttribute('href', '/')
  })

  it.each([
    { role: 'user', destination: 'Directory destination' },
    { role: 'admin', destination: 'Admin destination' },
  ] as const)('sends the $role to the correct page after login', async ({ role, destination }) => {
    authMock.signIn.mockResolvedValueOnce(role)
    renderLogin()

    fireEvent.change(screen.getByRole('textbox', { name: 'Student ID' }), {
      target: { value: '2025-09915-MN-0' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(await screen.findByText(destination)).toBeInTheDocument()
  })

  it('rejects invalid IDs without attempting sign-in', () => {
    renderLogin()
    const studentIdInput = screen.getByRole('textbox', { name: 'Student ID' })

    fireEvent.change(studentIdInput, {
      target: { value: 'not-an-id' },
    })
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret' } })
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }))

    expect(studentIdInput).toBeInvalid()
    expect(authMock.signIn).not.toHaveBeenCalled()
  })
})
