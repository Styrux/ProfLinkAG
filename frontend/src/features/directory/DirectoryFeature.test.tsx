import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

import DirectoryFeature from './DirectoryFeature'

const professors = [
  {
    id: 'professor-1',
    name: 'Professor Rivera',
    college: 'College of Science',
    department: 'Mathematics',
    office: 'Room 101',
  },
  {
    id: 'professor-2',
    name: 'Professor Santos',
    college: 'College of Engineering',
    department: 'Computer Engineering',
    office: null,
  },
]

function renderDirectory() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <DirectoryFeature />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('DirectoryFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => professors,
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('loads professors from the public view and lets a student add a weekly reminder', async () => {
    renderDirectory()

    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Add professor to your schedule?')
    fireEvent.change(screen.getByLabelText('Class day'), { target: { value: '3' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '09:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '10:30' } })
    fireEvent.click(screen.getByLabelText('Online'))
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))

    const savedClasses = JSON.parse(
      window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]',
    ) as Array<{ professorName: string; dayOfWeek: number; modality: string }>
    expect(savedClasses).toEqual([
      expect.objectContaining({
        professorName: 'Professor Rivera',
        dayOfWeek: 3,
        modality: 'online',
      }),
    ])
    expect(screen.getByRole('status')).toHaveTextContent(
      'Professor Rivera was added to your weekly schedule.',
    )

    const [requestUrl] = vi.mocked(fetch).mock.calls[0]
    expect(String(requestUrl)).toContain('public_professors')
    expect(String(requestUrl)).toContain('id%2Cname%2Ccollege%2Cdepartment%2Coffice')
    expect(String(requestUrl)).not.toContain('email')
    expect(String(requestUrl)).not.toContain('phone')
  })

  it('rejects a class timeframe where the end is before the start', async () => {
    renderDirectory()
    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '10:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))

    expect(screen.getByRole('alert')).toHaveTextContent('End time must be later than start time.')
    expect(window.localStorage.getItem('proflink.weekly-classes.v1')).toBeNull()
  })

  it('rejects a timeframe that overlaps another class on the same day', async () => {
    window.localStorage.setItem(
      'proflink.weekly-classes.v1',
      JSON.stringify([
        {
          id: 'existing-class',
          professorId: 'demo-professor-2',
          professorName: 'Sample Professor 2',
          dayOfWeek: 1,
          startTime: '09:00',
          endTime: '10:00',
          modality: 'in-person',
        },
      ]),
    )
    renderDirectory()
    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '09:30' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '10:30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This timeframe overlaps another class on the selected day.',
    )
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(1)
  })

  it('shows a loading error rather than demo data when Supabase is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    renderDirectory()

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load professors from Supabase (HTTP 401).',
    )
    expect(screen.queryByRole('button', { name: 'View Professor Rivera' })).not.toBeInTheDocument()
  })
})
