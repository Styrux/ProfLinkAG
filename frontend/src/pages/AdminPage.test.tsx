import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../components/Toast'

const mocks = vi.hoisted(() => ({
  createProfessor: vi.fn(),
  deleteProfessor: vi.fn(),
  fetchDepartments: vi.fn(),
  fetchColleges: vi.fn(),
  fetchProfessors: vi.fn(),
  from: vi.fn(),
  invoke: vi.fn(),
}))
const authMock = vi.hoisted(() => ({
  isDeveloper: false,
  user: null as null | { id: string },
}))

vi.mock('../api/professors', () => mocks)
vi.mock('../hooks/useAuth', () => ({ useAuth: () => authMock }))
vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: mocks.from,
    functions: { invoke: mocks.invoke },
  }),
}))

import { AdminPage } from './AdminPage'

const signupCodesQuery = {
  select: vi.fn(),
  order: vi.fn(),
  limit: vi.fn(),
  update: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
}
const profileQuery = {
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
}

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authMock.isDeveloper = false
    authMock.user = null
    signupCodesQuery.select.mockReturnValue(signupCodesQuery)
    signupCodesQuery.order.mockReturnValue(signupCodesQuery)
    signupCodesQuery.limit.mockResolvedValue({ data: [], error: null })
    signupCodesQuery.update.mockReturnValue(signupCodesQuery)
    signupCodesQuery.eq.mockReturnValue(signupCodesQuery)
    signupCodesQuery.is.mockResolvedValue({ error: null })
    profileQuery.select.mockReturnValue(profileQuery)
    profileQuery.eq.mockReturnValue(profileQuery)
    profileQuery.maybeSingle.mockResolvedValue({
      data: { student_id: '2025-99999-MN-9' },
      error: null,
    })
    mocks.from.mockImplementation((table: string) =>
      table === 'profiles' ? profileQuery : signupCodesQuery,
    )
    mocks.invoke.mockResolvedValue({ data: { codes: ['PUP-ONE-TIME'] }, error: null })
    mocks.fetchColleges.mockResolvedValue([
      { code: 'CS', name: 'College of Science' },
      { code: 'CE', name: 'College of Engineering' },
    ])
    mocks.fetchDepartments.mockResolvedValue([
      { id: 20, collegeCode: 'CE', name: 'Civil Engineering' },
      { id: 10, collegeCode: 'CS', name: 'Computer Science' },
    ])
    mocks.fetchProfessors.mockResolvedValue([])
    mocks.deleteProfessor.mockResolvedValue(undefined)
  })

  it('shows only departments belonging to the selected college', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Create a new professor record/ }))
    const college = await screen.findByRole('combobox', { name: 'College' })
    await screen.findByRole('option', { name: 'College of Science (CS)' })
    const department = screen.getByRole('combobox', { name: 'Department' })
    expect(department).toBeDisabled()

    fireEvent.change(college, { target: { value: 'CS' } })
    expect(college).toHaveValue('CS')
    await waitFor(() => expect(department).toBeEnabled())
    expect(within(department).getByRole('option', { name: 'Computer Science' })).toBeInTheDocument()
    expect(within(department).queryByRole('option', { name: 'Civil Engineering' })).toBeNull()

    fireEvent.change(college, { target: { value: 'CE' } })
    expect(
      within(department).getByRole('option', { name: 'Civil Engineering' }),
    ).toBeInTheDocument()
    expect(within(department).queryByRole('option', { name: 'Computer Science' })).toBeNull()
  })

  it('asks for confirmation before permanently removing the selected professor', async () => {
    const professor = {
      id: 'CS-Lovelace-Ada',
      databaseId: 42,
      name: 'Ada Lovelace',
      givenNames: 'Ada',
      lastName: 'Lovelace',
      collegeCode: 'CS',
      collegeName: 'College of Science',
      departmentId: 10,
      departmentName: 'Computer Science',
      office: null,
      email: null,
      facebook: null,
      linkedin: null,
      phone: null,
      phone_consent: false,
    }
    mocks.fetchProfessors.mockResolvedValueOnce([professor]).mockResolvedValue([])
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: /Search for professors and permanently delete their records/,
      }),
    )
    const search = await screen.findByRole('searchbox', {
      name: 'Search professors to remove',
    })
    fireEvent.change(search, { target: { value: 'ada' } })
    await screen.findByText('1 found.')
    fireEvent.click(screen.getByRole('button', { name: 'View Ada Lovelace' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ada Lovelace' }))
    expect(screen.getByText('Remove Ada Lovelace permanently?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Remove$/ }))

    await waitFor(() =>
      expect(mocks.deleteProfessor).toHaveBeenCalledWith(professor, expect.anything()),
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Ada Lovelace was removed.')
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'View Ada Lovelace' })).not.toBeInTheDocument(),
    )
  })

  it('searches accent-insensitively, paginates results, and supports multi-select', async () => {
    const professors = Array.from({ length: 9 }, (_, index) => ({
      id: `CS-Jose-${index}`,
      databaseId: index + 1,
      name: `José Professor ${index}`,
      givenNames: 'José',
      lastName: `Professor ${index}`,
      collegeCode: 'CS',
      collegeName: 'College of Science',
      departmentId: 10,
      departmentName: 'Computer Science',
      office: null,
      email: null,
      facebook: null,
      linkedin: null,
      phone: null,
      phone_consent: false,
    }))
    mocks.fetchProfessors.mockResolvedValueOnce(professors)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: /Search for professors and permanently delete their records/,
      }),
    )
    const search = await screen.findByRole('searchbox', {
      name: 'Search professors to remove',
    })
    expect(screen.queryByRole('button', { name: 'View José Professor 0' })).toBeNull()
    fireEvent.change(search, { target: { value: 'jose' } })

    expect(await screen.findByText('9 found, showing 8.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^View José Professor/ })).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: 'Show 1 more' }))
    expect(screen.getAllByRole('button', { name: /^View José Professor/ })).toHaveLength(9)

    fireEvent.click(screen.getByRole('button', { name: 'View José Professor 0' }))
    fireEvent.click(screen.getByRole('button', { name: 'View José Professor 1' }))
    expect(screen.getByRole('region', { name: 'Selected professors' })).toHaveTextContent('2 selected')
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }))
    expect(screen.getByText('Remove 2 professors permanently?')).toBeInTheDocument()
  })

  it('keeps form values when switching panels and closes with Escape', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('textbox', { name: 'Given names' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Create a new professor record/ }))
    const givenNames = await screen.findByRole('textbox', { name: 'Given names' })
    fireEvent.change(givenNames, { target: { value: 'Ada' } })
    const dock = screen.getByRole('navigation', { name: 'Other admin tools' })
    expect(document.documentElement.style.getPropertyValue('--toast-bottom')).toBe(
      `${dock.offsetHeight + 40}px`,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Remove a professor' }))
    expect(
      screen.getByRole('searchbox', { name: 'Search professors to remove' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Add a professor' }))
    expect(screen.getByRole('textbox', { name: 'Given names' })).toHaveValue('Ada')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'Given names' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create a new professor record/ })).toBeInTheDocument()
    expect(document.documentElement.style.getPropertyValue('--toast-bottom')).toBe('')
  })

  it('generates one-time invite codes, revokes unused codes, and clears codes on close', async () => {
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    signupCodesQuery.limit.mockResolvedValue({
      data: [
        { id: 'unused', created_at: tomorrow, expires_at: tomorrow, used_at: null, revoked_at: null, note: 'New hires' },
        { id: 'used', created_at: tomorrow, expires_at: tomorrow, used_at: tomorrow, revoked_at: null, note: null },
        { id: 'revoked', created_at: tomorrow, expires_at: tomorrow, used_at: null, revoked_at: tomorrow, note: null },
        { id: 'expired', created_at: yesterday, expires_at: yesterday, used_at: null, revoked_at: null, note: null },
      ],
      error: null,
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(
      screen.getByRole('button', {
        name: /Generate one-time verification codes for new accounts/,
      }),
    )
    expect(await screen.findByText('Unused')).toBeInTheDocument()
    expect(screen.getByText('Used')).toBeInTheDocument()
    expect(screen.getByText('Revoked')).toBeInTheDocument()
    expect(screen.getByText('Expired')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }))
    await waitFor(() => {
      expect(signupCodesQuery.update).toHaveBeenCalledWith({
        revoked_at: expect.any(String),
      })
      expect(signupCodesQuery.eq).toHaveBeenCalledWith('id', 'unused')
      expect(signupCodesQuery.is).toHaveBeenCalledWith('used_at', null)
    })

    fireEvent.change(screen.getByRole('combobox', { name: 'How many' }), {
      target: { value: '5' },
    })
    fireEvent.change(screen.getByRole('combobox', { name: 'Expires in' }), {
      target: { value: '14' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Note (optional)' }), {
      target: { value: 'New hires' },
    })
    const timeoutSpy = vi.spyOn(window, 'setTimeout')
    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))

    expect(await screen.findByText('PUP-ONE-TIME')).toBeInTheDocument()
    expect(mocks.invoke).toHaveBeenCalledWith('auth-api', {
      body: { action: 'create-code', count: 5, days: 14, note: 'New hires' },
    })
    await waitFor(() =>
      expect(timeoutSpy.mock.calls.some(([, delay]) => delay === 60_000)).toBe(true),
    )
    const clearCodes = timeoutSpy.mock.calls.find(([, delay]) => delay === 60_000)?.[0]
    expect(typeof clearCodes).toBe('function')
    if (typeof clearCodes === 'function') act(() => clearCodes())
    expect(screen.queryByText('PUP-ONE-TIME')).not.toBeInTheDocument()
    timeoutSpy.mockRestore()

    fireEvent.click(screen.getByRole('button', { name: 'Generate' }))
    expect(await screen.findByText('PUP-ONE-TIME')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.getByText('PUP-ONE-TIME')).toBeInTheDocument()

    fireEvent.click(
      screen.getByRole('button', {
        name: /Generate one-time verification codes for new accounts/,
      }),
    )
    expect(screen.getByText('PUP-ONE-TIME')).toBeInTheDocument()
  })

  it('only shows Appoint admins for developer sessions and refreshes the admin list after role changes', async () => {
    mocks.fetchColleges.mockResolvedValue([
      { code: 'CS', name: 'College of Science' },
      { code: 'CCIS', name: 'College of Computer and Information Sciences' },
      { code: 'CS', name: 'Duplicate Science College' },
    ])
    const renderPage = () => {
      const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
      return render(
        <QueryClientProvider client={queryClient}>
          <ToastProvider>
            <AdminPage />
          </ToastProvider>
        </QueryClientProvider>,
      )
    }

    const { unmount } = renderPage()
    expect(screen.queryByRole('button', { name: /Appoint admins/ })).not.toBeInTheDocument()
    unmount()

    authMock.isDeveloper = true
    authMock.user = { id: 'dev-user' }
    mocks.invoke.mockImplementation((_functionName, { body }: { body: { action: string } }) =>
      Promise.resolve(
        body.action === 'list-admins'
          ? {
              data: {
                admins: [
                  {
                    studentId: '2025-22222-MN-2',
                    fullName: null,
                    department: '',
                  },
                  {
                    student_id: '2025-99999-MN-9',
                    full_name: 'Current Admin',
                    department: null,
                  },
                ],
              },
              error: null,
            }
          : { data: null, error: null },
      ),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Appoint admins/ }))
    expect(await screen.findByText('No name on file')).toBeInTheDocument()
    expect(screen.getAllByText(/All colleges/)).toHaveLength(2)
    expect(screen.getByText('Current Admin')).toBeInTheDocument()
    const collegeSelect = await screen.findByRole('combobox', { name: 'College (optional)' })
    const options = within(collegeSelect).getAllByRole('option')
    expect(options.map(option => option.textContent?.trim())).toEqual([
      'No specific college',
      'College of Computer and Information Sciences (CCIS)',
      'College of Science (CS)',
    ])
    expect(options.map(option => option.getAttribute('value'))).toEqual(['', 'CCIS', 'CS'])
    await waitFor(() => expect(profileQuery.maybeSingle).toHaveBeenCalled())

    fireEvent.change(screen.getByRole('textbox', { name: 'Student ID' }), {
      target: { value: '2025-11111-mn-1' },
    })
    fireEvent.change(collegeSelect, { target: { value: 'CCIS' } })
    fireEvent.click(screen.getByRole('button', { name: 'Appoint as admin' }))

    expect(
      await screen.findByRole('status'),
    ).toHaveTextContent('2025-11111-MN-1 is now an admin. They must sign out and back in.')
    expect(mocks.invoke).toHaveBeenCalledWith('auth-api', {
      body: {
        action: 'set-role',
        studentId: '2025-11111-MN-1',
        role: 'admin',
        department: 'CCIS',
      },
    })
    await waitFor(() =>
      expect(
        mocks.invoke.mock.calls.filter(([, request]) => request.body.action === 'list-admins'),
      ).toHaveLength(2),
    )

    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Revoke' })).toHaveLength(1))
    fireEvent.click(screen.getByRole('button', { name: 'Revoke' }))
    expect(screen.getByRole('alertdialog')).toHaveTextContent('No name on file')
    fireEvent.click(screen.getByRole('button', { name: 'Revoke admin' }))
    await waitFor(() =>
      expect(mocks.invoke).toHaveBeenCalledWith('auth-api', {
        body: { action: 'set-role', studentId: '2025-22222-MN-2', role: 'user' },
      }),
    )
    await waitFor(() =>
      expect(
        mocks.invoke.mock.calls.filter(([, request]) => request.body.action === 'list-admins'),
      ).toHaveLength(3),
    )
  })
})
