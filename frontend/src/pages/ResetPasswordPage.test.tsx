import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

import { ToastProvider } from '../components/Toast'
import { ResetPassword } from './ResetPassword'

type RecoveryListener = (event: string) => void

const supabaseMock = vi.hoisted(() => ({
  exchangeCodeForSession: vi.fn(),
  getSession: vi.fn(),
  onAuthStateChange: vi.fn(),
  signOut: vi.fn(),
  updateUser: vi.fn(),
}))
let recoveryListener: RecoveryListener | undefined

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      exchangeCodeForSession: supabaseMock.exchangeCodeForSession,
      getSession: supabaseMock.getSession,
      onAuthStateChange: supabaseMock.onAuthStateChange,
      signOut: supabaseMock.signOut,
      updateUser: supabaseMock.updateUser,
    },
  }),
}))

describe('ResetPasswordPage', () => {
  beforeEach(() => {
    recoveryListener = undefined
    supabaseMock.exchangeCodeForSession.mockResolvedValue({ error: null })
    supabaseMock.getSession.mockResolvedValue({ data: { session: null }, error: null })
    supabaseMock.onAuthStateChange.mockImplementation((listener: RecoveryListener) => {
      recoveryListener = listener
      return { data: { subscription: { unsubscribe: vi.fn() } } }
    })
    supabaseMock.updateUser.mockResolvedValue({ error: null })
    supabaseMock.signOut.mockResolvedValue({ error: null })
  })

  it('only shows reset fields after recovery and updates the password before signing out', async () => {
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/reset-password']}>
          <Routes>
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    )

    expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
    act(() => recoveryListener?.('PASSWORD_RECOVERY'))
    fireEvent.change(await screen.findByLabelText('New password'), {
      target: { value: 'newpassword123' },
    })
    fireEvent.change(screen.getByLabelText('Confirm password'), {
      target: { value: 'newpassword123' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }))

    expect(await screen.findByText('Login page')).toBeInTheDocument()
    expect(supabaseMock.updateUser).toHaveBeenCalledWith({ password: 'newpassword123' })
    expect(supabaseMock.signOut).toHaveBeenCalledOnce()
    expect(await screen.findByRole('status')).toHaveTextContent('Password updated.')
  })
})
