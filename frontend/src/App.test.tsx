import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import App from './App'

const authMock = vi.hoisted(() => ({
  user: { id: 'test-admin', email: 'admin@proflink.app', role: 'admin' as const },
  isAuthenticated: true,
  isLoading: false,
  signIn: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('./contexts/AuthContext', () => ({ useAuth: () => authMock }))
vi.mock('./lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'test-access-token' } },
        error: null,
      }),
    },
  }),
}))

describe('App', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          {
            department_code: 'CS',
            last_name: 'Rivera',
            given_names: 'Professor',
          },
        ],
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('renders the main app shell and a professor from Supabase', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'ProfLink home' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('searchbox', { name: 'Search professors' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View my schedule/ })).toHaveAttribute(
      'href',
      '/schedule',
    )
    expect(await screen.findByRole('button', { name: 'View Professor Rivera' })).toBeInTheDocument()
  })
})
