import { fireEvent, render, screen } from '@testing-library/react'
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
      exchangeCodeForSession: async () => ({ error: null }),
      getSession: async () => ({
        data: { session: { access_token: 'test-access-token' } },
        error: null,
      }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
    from: () => {
      const query = {
        select: () => query,
        eq: () => query,
        is: () => query,
        then: (resolve: (value: { count: number; error: null }) => unknown) =>
          Promise.resolve({ count: 0, error: null }).then(resolve),
      }
      return query
    },
    channel: () => ({
      on() {
        return this
      },
      subscribe() {
        return this
      },
    }),
    removeChannel: async () => undefined,
  }),
}))

describe('App', () => {
  beforeEach(() => {
    authMock.isAuthenticated = true
    authMock.isLoading = false
    window.history.replaceState({}, '', '/')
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

  it('shows the public landing page and opens a blurred login dialog', async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'ProfLink', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Centralized Professor Directory and Schedule Builder System')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /ProfLink's yellow star mascot/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Login' }))

    expect(screen.getByRole('dialog', { name: 'Log into ProfLink!' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Student ID' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Close login' })).toBeInTheDocument()
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(screen.getByRole('dialog', { name: 'Create account' })).toBeInTheDocument()
    expect(screen.getByText('Enter the code from your admin')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Full name' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'Student ID' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'Program' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'Section' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'Email' })).toHaveAttribute('type', 'email')
    expect(screen.getByRole('textbox', { name: 'Verification code' })).toHaveAttribute(
      'maxLength',
      '6',
    )
  })

  it('opens the landing-page login dialog when a protected route requires authentication', () => {
    authMock.isAuthenticated = false
    window.history.replaceState({}, '', '/directory')

    render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'Log into ProfLink!' })).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Student ID' })).toBeRequired()
  })

  it('keeps the password-reset route public for unauthenticated users', async () => {
    authMock.isAuthenticated = false
    window.history.replaceState({}, '', '/reset-password')

    render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    )

    expect(await screen.findByRole('heading', { name: 'Set a new password' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'ProfLink', level: 1 })).not.toBeInTheDocument()
  })

  it('routes legacy /login URLs to the landing page', () => {
    authMock.isAuthenticated = false
    window.history.replaceState({}, '', '/login')

    render(
      <QueryClientProvider client={new QueryClient()}>
        <App />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('heading', { name: 'ProfLink', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Log into ProfLink!' })).not.toBeInTheDocument()
  })

  it('renders the main app shell and a professor from Supabase', async () => {
    window.history.replaceState({}, '', '/directory')
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>,
    )

    expect(screen.getByRole('link', { name: 'ProfLink home' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Home' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Messages' })).toHaveAttribute('href', '/messages')
    expect(screen.getByRole('searchbox', { name: 'Search professors' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View my schedule/ })).toHaveAttribute(
      'href',
      '/schedule',
    )
    expect(await screen.findByRole('button', { name: 'View Professor Rivera' })).toBeInTheDocument()
  })
})
