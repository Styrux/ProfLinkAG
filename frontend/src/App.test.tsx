import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'

import App from './App'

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
            id: 'professor-1',
            name: 'Professor Rivera',
            college: 'College of Science',
            department: 'Mathematics',
            office: 'Room 101',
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
