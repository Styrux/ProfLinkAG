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
  const { signIn } = useAuth()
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
        session: { access_token: 'access-token', refresh_token: 'refresh-token' },
        user: { app_metadata: { role: 'admin' } },
      },
      error: null,
    })
    supabaseMock.signOut.mockResolvedValue({ error: null })
  })

  it('uses auth-api and establishes the returned Supabase session', async () => {
    render(
      <AuthProvider>
        <SignInTester />
      </AuthProvider>,
    )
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
