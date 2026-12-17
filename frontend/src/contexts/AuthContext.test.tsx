import { fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'

import { AuthProvider, useAuth } from './AuthContext'

const supabaseMock = vi.hoisted(() => ({
  getSession: vi.fn(),
  invoke: vi.fn(),
  onAuthStateChange: vi.fn(),
  setSession: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    functions: { invoke: supabaseMock.invoke },
    auth: {
      getSession: supabaseMock.getSession,
      onAuthStateChange: supabaseMock.onAuthStateChange,
      setSession: supabaseMock.setSession,
      signOut: supabaseMock.signOut,
    },
  }),
}))

function SignInTester() {
  const { isDeveloper, signIn } = useAuth()
  const [result, setResult] = useState('')

  return (
    <>
      <button
        type="button"
        onClick={() => {
          void signIn('2025-12345-MN-7', 'password123')
            .then(setResult)
            .catch(error => setResult(error.message))
        }}
      >
        Sign in
      </button>
      <p role="status">{result}</p>
      <p>Developer session: {isDeveloper ? 'yes' : 'no'}</p>
    </>
  )
}

describe('AuthProvider sign-in', () => {
  beforeEach(() => {
    supabaseMock.getSession.mockResolvedValue({ data: { session: null }, error: null })
    supabaseMock.onAuthStateChange.mockReturnValue({
      data: { subscription: { unsubscribe: vi.fn() } },
    })
    supabaseMock.invoke.mockReset().mockResolvedValue({
      data: { access_token: 'access-token', refresh_token: 'refresh-token' },
      error: null,
    })
    supabaseMock.setSession.mockReset().mockResolvedValue({
      data: {
        session: {
          access_token: 'access-token',
          refresh_token: 'refresh-token',
          user: { app_metadata: { role: 'admin', dev: true } },
        },
        user: { app_metadata: { role: 'admin', dev: true } },
      },
      error: null,
    })
    supabaseMock.signOut.mockResolvedValue({ error: null })
  })

  it('uses auth-api and establishes the returned Supabase session', async () => {
    supabaseMock.getSession.mockResolvedValueOnce({
      data: {
        session: {
          user: { app_metadata: { role: 'admin', dev: true } },
        },
      },
      error: null,
    })
    render(
      <AuthProvider>
        <SignInTester />
      </AuthProvider>,
    )
    expect(await screen.findByText('Developer session: yes')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('status')).toHaveTextContent('admin')
    expect(supabaseMock.invoke).toHaveBeenCalledWith('auth-api', {
      body: { action: 'login', studentId: '2025-12345-MN-7', password: 'password123' },
    })
    expect(supabaseMock.setSession).toHaveBeenCalledWith({
      access_token: 'access-token',
      refresh_token: 'refresh-token',
    })
  })
})
