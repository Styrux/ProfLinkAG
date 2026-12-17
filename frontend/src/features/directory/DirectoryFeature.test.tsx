import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'

import { ToastProvider } from '../../components/Toast'
import DirectoryFeature from './DirectoryFeature'

const plannerMocks = vi.hoisted(() => ({
  user: { id: 'student-account-id', role: 'user' as const } as
    | { id: string; role: 'user' | 'admin' }
    | null,
}))

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: plannerMocks.user }),
}))

vi.mock('../../hooks/useAccountPlannerData', async () => {
  const { useRef, useState } = await import('react')
  return {
    useAccountPlannerData: (_dataType: string, storageKey: string) => {
      const [data, setData] = useState(() => {
        const raw = window.localStorage.getItem(storageKey)
        return raw ? JSON.parse(raw) : []
      })
      const current = useRef(data)
      current.current = data
      return {
        data,
        loading: false,
        error: null,
        setData: async (value: unknown) => {
          const next = typeof value === 'function' ? value(current.current) : value
          current.current = next as typeof data
          setData(current.current)
          window.localStorage.setItem(storageKey, JSON.stringify(next))
          return true
        },
      }
    },
  }
})

vi.mock('../../api/plannerData', () => ({
  fetchAccountPlannerData: vi.fn(),
  saveAccountPlannerData: vi.fn(),
}))

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: {
      getSession: async () => ({
        data: { session: { access_token: 'test-access-token' } },
        error: null,
      }),
      getUser: async () => ({
        data: { user: { id: 'student-account-id' } },
        error: null,
      }),
    },
  }),
}))

const professors = [
  {
    id: 1,
    department_code: 'CS',
    department_name: 'College of Science',
    college_department_id: 10,
    college_department_name: 'Computer Science',
    last_name: 'Rivera',
    given_names: 'Professor',
  },
  {
    id: 2,
    department_code: 'CE',
    department_name: 'College of Engineering',
    college_department_id: 20,
    college_department_name: 'Civil Engineering',
    last_name: 'Santos',
    given_names: 'Professor',
  },
]
const departments = [
  { id: 20, college_code: 'CE', name: 'Civil Engineering' },
  { id: 10, college_code: 'CS', name: 'Computer Science' },
]

const consentedContacts = {
  email: [
    {
      department_code: 'CS',
      last_name: 'Rivera',
      given_names: 'Professor',
      email: 'rivera@example.invalid',
      email_consent: true,
    },
  ],
  facebook: [
    {
      department_code: 'CS',
      last_name: 'Rivera',
      given_names: 'Professor',
      facebook: 'facebook.invalid/professor-rivera',
      facebook_consent: true,
    },
  ],
  linkedin: [
    {
      department_code: 'CS',
      last_name: 'Rivera',
      given_names: 'Professor',
      linkedin: 'linkedin.invalid/in/professor-rivera',
      linkedin_consent: true,
    },
  ],
  phone: [
    {
      department_code: 'CS',
      last_name: 'Rivera',
      given_names: 'Professor',
      phone: '09123456789',
      phone_consent: true,
    },
  ],
}

function directoryResponse(input: unknown) {
  const url = new URL(String(input))
  if (url.pathname.endsWith('/college_departments')) {
    return { ok: true, json: async () => departments }
  }

  const selected = url.searchParams.get('select')?.split(',') ?? []
  const contactField = (['email', 'facebook', 'linkedin', 'phone'] as const).find(field =>
    selected.includes(field),
  )

  return {
    ok: true,
    json: async () => (contactField ? consentedContacts[contactField] : professors),
  }
}

function renderDirectory() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <MemoryRouter>
          <DirectoryFeature />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  )
}

function setWheelValue(label: string, value: number, itemCount: number, loop = true) {
  const wheel = screen.getByRole('spinbutton', { name: label })
  Object.defineProperty(wheel, 'scrollTop', {
    configurable: true,
    value: (loop ? itemCount + value : value) * 48,
  })
  fireEvent.scroll(wheel)
  act(() => vi.advanceTimersByTime(100))
}

function fillSubjectDetails() {
  fireEvent.change(screen.getByRole('textbox', { name: 'Subject code' }), {
    target: { value: 'CS 101' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Subject description' }), {
    target: { value: 'Introduction to Computer Science' },
  })
}

describe('DirectoryFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
    plannerMocks.user = { id: 'student-account-id', role: 'user' }
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
    vi.stubGlobal('fetch', vi.fn().mockImplementation(directoryResponse))
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
  })

  it('shows professor card skeletons while the directory is loading', () => {
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))
    renderDirectory()

    const loadingState = screen.getByRole('status', { name: 'Loading professors' })
    expect(loadingState.querySelectorAll('[aria-hidden="true"]')).toHaveLength(15)
    expect(screen.queryByText('Loading professors...')).not.toBeInTheDocument()
  })

  it('requires sign-in before adding a professor to a personal schedule', async () => {
    plannerMocks.user = null
    renderDirectory()

    const addButton = await screen.findByRole('button', { name: 'Add Professor Rivera to schedule' })
    expect(addButton).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('loads professors and consented contact details and lets a student add a weekly reminder', async () => {
    renderDirectory()

    expect(
      await screen.findByRole('option', { name: 'College of Science (CS)' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'College of Engineering (CE)' })).toBeInTheDocument()
    expect(screen.getByTitle('College of Science')).toHaveTextContent('CS')
    expect(screen.getByTitle('Computer Science')).toHaveTextContent('Computer Science')
    fireEvent.click(await screen.findByRole('button', { name: 'Add Professor Rivera to schedule' }))
    const dialog = screen.getByRole('dialog')
    expect(screen.getByRole('heading', { name: 'Professor Rivera' })).toBeInTheDocument()
    expect(dialog.querySelector('.modal-body .modal-foot')).toBeNull()
    expect(dialog.parentElement?.parentElement).toBe(document.body)
    fillSubjectDetails()
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Wed' }))
    fireEvent.click(screen.getByRole('button', { name: 'Thu' }))
    setWheelValue('Start hour', 11, 12)
    setWheelValue('Start AM or PM', 1, 2, false)
    setWheelValue('End hour', 0, 12)
    setWheelValue('End minute', 30, 60)
    setWheelValue('End AM or PM', 1, 2, false)
    fireEvent.click(screen.getByRole('radio', { name: 'Online' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))
    vi.useRealTimers()

    const savedClasses = JSON.parse(
      window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]',
    ) as Array<{ professorName: string; dayOfWeek: number; modality: string }>
    expect(savedClasses).toEqual([
      expect.objectContaining({
        professorName: 'Professor Rivera',
        subjectCode: 'CS 101',
        subjectDescription: 'Introduction to Computer Science',
        dayOfWeek: 3,
        startTime: '12:00',
        endTime: '13:30',
        modality: 'online',
      }),
      expect.objectContaining({
        professorName: 'Professor Rivera',
        subjectCode: 'CS 101',
        subjectDescription: 'Introduction to Computer Science',
        dayOfWeek: 4,
        startTime: '12:00',
        endTime: '13:30',
        modality: 'online',
      }),
    ])
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Professor Rivera (CS 101) was added to your recurring schedule.',
    )
    const editScheduleButton = screen.getByRole('button', {
      name: 'Edit Professor Rivera in schedule',
    })
    expect(editScheduleButton).toHaveAttribute('title', 'In your schedule')
    fireEvent.click(editScheduleButton)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')).toHaveLength(0),
    )
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(0)

    const requestUrls = vi.mocked(fetch).mock.calls.map(([url]) => new URL(String(url)))
    for (const [, request] of vi.mocked(fetch).mock.calls) {
      expect((request?.headers as Record<string, string>).Authorization).toBe(
        'Bearer test-access-token',
      )
    }
    const baseRequestUrl = requestUrls.find(
      url =>
        url.pathname.endsWith('/public_professors') &&
        url.searchParams.get('select')?.includes('college_department_id'),
    )
    expect(baseRequestUrl).toBeDefined()
    expect(baseRequestUrl.searchParams.get('select')).toBe(
      'id,department_code,department_name,college_department_id,college_department_name,last_name,given_names',
    )
    const departmentRequest = requestUrls.find(url => url.pathname.endsWith('/college_departments'))
    expect(departmentRequest?.searchParams.get('select')).toBe('id,college_code,name')
    expect(departmentRequest?.searchParams.get('order')).toBe('name.asc')
    const contactRequests = requestUrls.filter(url =>
      ['email_consent', 'facebook_consent', 'linkedin_consent', 'phone_consent'].some(field =>
        url.searchParams.has(field),
      ),
    )
    expect(contactRequests).toHaveLength(4)
    for (const requestUrl of contactRequests) {
      const selected = requestUrl.searchParams.get('select')?.split(',') ?? []
      const contactField = (['email', 'facebook', 'linkedin', 'phone'] as const).find(field =>
        selected.includes(field),
      )
      expect(contactField).toBeTruthy()
      expect(requestUrl.searchParams.get(`${contactField}_consent`)).toBe('eq.true')
    }
    const emailButton = screen.getByRole('button', { name: 'Copy professor email' })
    expect(emailButton).toHaveAttribute('title', 'Copy email address')
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    fireEvent.click(emailButton)
    expect(writeText).toHaveBeenCalledTimes(1)
    expect(writeText).toHaveBeenCalledWith('rivera@example.invalid')
    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveAttribute(
      'href',
      'https://facebook.invalid/professor-rivera',
    )
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveAttribute(
      'href',
      'https://linkedin.invalid/in/professor-rivera',
    )
    const phoneButton = screen.getByRole('button', { name: 'Copy phone number 09123456789' })
    fireEvent.click(phoneButton)
    expect(writeText).toHaveBeenCalledTimes(2)
    expect(writeText).toHaveBeenLastCalledWith('09123456789')
    expect(emailButton).toHaveTextContent('Email')
    expect(screen.getByRole('link', { name: 'Facebook' })).toHaveTextContent('Facebook')
    expect(screen.getByRole('link', { name: 'LinkedIn' })).toHaveTextContent('LinkedIn')
    expect(screen.queryByText(/Not shared/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Facebook:/)).not.toBeInTheDocument()
    expect(screen.queryByText(/LinkedIn:/)).not.toBeInTheDocument()
  })

  it('rejects a class timeframe where the end is before the start', async () => {
    renderDirectory()
    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))
    fillSubjectDetails()
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Mon' }))
    setWheelValue('Start hour', 9, 12)
    setWheelValue('End hour', 8, 12)
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))
    vi.useRealTimers()

    expect(await screen.findByRole('status')).toHaveTextContent(
      'End time must be later than start time.',
    )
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
    fillSubjectDetails()
    vi.useFakeTimers()
    fireEvent.click(screen.getByRole('button', { name: 'Mon' }))
    setWheelValue('Start minute', 30, 60)
    setWheelValue('End minute', 30, 60)
    fireEvent.click(screen.getByRole('button', { name: 'Add to schedule' }))
    vi.useRealTimers()

    expect(await screen.findByRole('status')).toHaveTextContent(
      'This timeframe overlaps another class on the selected day.',
    )
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(1)
  })

  it('requires a subject code and description before adding a class', async () => {
    renderDirectory()
    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))
    fireEvent.click(screen.getByRole('button', { name: 'Mon' }))

    const form = screen.getByRole('textbox', { name: 'Subject code' }).closest('form')
    if (!form) throw new Error('Subject form was not found.')
    fireEvent.submit(form)

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Enter both a subject code and subject description.',
    )
    expect(screen.getByRole('textbox', { name: 'Subject code' })).toBeRequired()
    expect(screen.getByRole('textbox', { name: 'Subject description' })).toBeRequired()
    expect(window.localStorage.getItem('proflink.weekly-classes.v1')).toBeNull()
  })

  it('prevents Enter in a typed time field from submitting the schedule form', async () => {
    renderDirectory()
    fireEvent.click(await screen.findByRole('button', { name: 'View Professor Rivera' }))

    const timeField = screen.getByRole('textbox', {
      name: 'Start time. Type a time like 7:30 PM',
    })
    const enter = new KeyboardEvent('keydown', {
      key: 'Enter',
      bubbles: true,
      cancelable: true,
    })
    timeField.dispatchEvent(enter)

    expect(enter.defaultPrevented).toBe(true)
    expect(window.localStorage.getItem('proflink.weekly-classes.v1')).toBeNull()
  })

  it('shows a loading error rather than demo data when Supabase is unavailable', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 401 }))
    renderDirectory()

    expect(
      await screen.findByText('Could not load professors from Supabase (HTTP 401)'),
    ).toBeInTheDocument()
    expect(screen.getByText('The professor directory is unavailable.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'View Professor Rivera' })).not.toBeInTheDocument()
  })

  it('shows only professors whose college code matches the selected college', async () => {
    renderDirectory()

    expect(await screen.findByTitle('College of Science')).toBeInTheDocument()
    expect(screen.getByTitle('College of Engineering')).toBeInTheDocument()
    expect(screen.getByRole('option', { name: 'College of Science (CS)' })).toHaveValue('CS')

    fireEvent.change(screen.getByRole('combobox', { name: 'College' }), {
      target: { value: 'CS' },
    })

    expect(screen.getByTitle('College of Science')).toBeInTheDocument()
    expect(screen.queryByTitle('College of Engineering')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Department' })).toHaveValue('')

    fireEvent.change(screen.getByRole('combobox', { name: 'Department' }), {
      target: { value: '10' },
    })
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search professors' }), {
      target: { value: 'RIVERA@EXAMPLE.INVALID' },
    })
    expect(screen.getByTitle('College of Science')).toBeInTheDocument()

    fireEvent.change(screen.getByRole('combobox', { name: 'College' }), {
      target: { value: 'CE' },
    })
    expect(screen.queryByTitle('College of Science')).not.toBeInTheDocument()
    expect(screen.queryByTitle('College of Engineering')).not.toBeInTheDocument()
    expect(screen.getByRole('combobox', { name: 'Department' })).toHaveValue('')
  })
})
