import { act, fireEvent, render, screen } from '@testing-library/react'

import CalendarFeature from './CalendarFeature'

const mocks = vi.hoisted(() => ({
  user: null as { id: string; role: 'admin' | 'user' } | null,
  supabaseUser: null as { id: string; app_metadata: { role: string } } | null,
  notify: vi.fn(),
  fetchSharedCalendarEvents: vi.fn(),
  createSharedCalendarEvent: vi.fn(),
  updateSharedCalendarEvent: vi.fn(),
  deleteSharedCalendarEvent: vi.fn(),
  channel: {
    on: vi.fn(),
    subscribe: vi.fn(),
  },
  removeChannel: vi.fn(),
}))

vi.mock('../../components/toastContext', () => ({
  useToast: () => ({ notify: mocks.notify }),
}))

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: mocks.user, supabaseUser: mocks.supabaseUser }),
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

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: () => ({
    channel: () => mocks.channel,
    removeChannel: mocks.removeChannel,
  }),
}))

vi.mock('../../api/calendar', () => ({
  fetchSharedCalendarEvents: mocks.fetchSharedCalendarEvents,
  createSharedCalendarEvent: mocks.createSharedCalendarEvent,
  updateSharedCalendarEvent: mocks.updateSharedCalendarEvent,
  deleteSharedCalendarEvent: mocks.deleteSharedCalendarEvent,
}))

describe('CalendarFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mocks.user = null
    mocks.supabaseUser = null
    mocks.notify.mockReset()
    mocks.fetchSharedCalendarEvents.mockResolvedValue([])
    mocks.createSharedCalendarEvent.mockReset()
    mocks.updateSharedCalendarEvent.mockReset()
    mocks.deleteSharedCalendarEvent.mockReset()
    mocks.channel.on.mockImplementation(() => mocks.channel)
    mocks.channel.subscribe.mockImplementation(() => mocks.channel)
    mocks.removeChannel.mockReset()
  })

  it('highlights today and lets the user navigate between months', async () => {
    render(<CalendarFeature />)

    const today = new Date()
    const todayLabel = today.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    expect(await screen.findByRole('button', { name: todayLabel })).toHaveAttribute(
      'aria-pressed',
      'true',
    )

    const currentMonth = today.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }))
    const nextMonth = new Date(today.getFullYear(), today.getMonth() + 1, 1).toLocaleDateString(
      undefined,
      { month: 'long', year: 'numeric' },
    )
    expect(screen.getByRole('heading', { name: nextMonth })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(screen.getByRole('heading', { name: currentMonth })).toBeInTheDocument()
  })

  it('shows a calendar skeleton until shared and account data finish loading', () => {
    mocks.fetchSharedCalendarEvents.mockReturnValue(new Promise(() => {}))
    render(<CalendarFeature />)

    expect(
      screen.getByRole('status', { name: 'Loading university calendar' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Add entry' })).not.toBeInTheDocument()
  })

  it('saves a private personal entry for the signed-in student', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    const personalEvent = {
      id: 'personal-event-1',
      startDate: date,
      endDate: date,
      entryType: 'personal' as const,
      isAllDay: false,
      title: 'Study session',
      startTime: '08:00',
      endTime: '09:00',
      notes: null,
      modality: null,
      createdBy: 'student-account-id',
      owner: 'student-account-id',
      canEdit: true,
      isShared: true as const,
    }
    mocks.user = { id: 'student-account-id', role: 'user' }
    mocks.supabaseUser = { id: 'student-account-id', app_metadata: { role: 'user' } }
    mocks.createSharedCalendarEvent.mockResolvedValue(personalEvent)
    render(<CalendarFeature />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    expect(screen.queryByLabelText('Entry type')).not.toBeInTheDocument()
    expect(screen.getByText('Personal')).toBeInTheDocument()
    const dialog = screen.getByRole('dialog')
    expect(dialog.parentElement).toHaveClass('popup-backdrop', 'backdrop-blur-sm')
    expect(dialog.parentElement?.parentElement).toBe(document.body)
    fireEvent.change(screen.getByLabelText('Entry name'), {
      target: { value: 'Study session' },
    })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(await screen.findByText('Study session')).toBeInTheDocument()
    expect(screen.getByText('Only you')).toBeInTheDocument()
    expect(mocks.createSharedCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        entryType: 'personal',
        startDate: date,
        endDate: date,
        title: 'Study session',
        startTime: '08:00',
        endTime: '09:00',
      }),
      'student-account-id',
      false,
    )
    expect(window.localStorage.getItem('proflink.calendar-events.v1')).toBeNull()
  })

  it('requires sign-in before adding a personal calendar entry', async () => {
    render(<CalendarFeature />)

    expect(await screen.findByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
  })

  it('keeps legacy account planner entries private and personal', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    window.localStorage.setItem(
      'proflink.calendar-events.v1',
      JSON.stringify([
        {
          id: 'legacy-class',
          category: 'class',
          date,
          title: 'Legacy Class',
          startTime: '08:00',
          endTime: '09:00',
          modality: 'online',
        },
        {
          id: 'legacy-unknown',
          category: 'future-category',
          date,
          title: 'Legacy Unknown',
          startTime: '10:00',
          endTime: '11:00',
          modality: null,
        },
      ]),
    )

    render(<CalendarFeature />)

    expect(await screen.findByText('Legacy Class')).toBeInTheDocument()
    expect(screen.getByText('Legacy Class').previousElementSibling).toHaveTextContent('Personal')
    expect(screen.getByText('Legacy Unknown')).toBeInTheDocument()
    expect(screen.getByText('Legacy Unknown').previousElementSibling).toHaveTextContent('Personal')
    expect(screen.getAllByText('Only you')).toHaveLength(2)
  })

  it('shares entries created by an admin and displays shared entries to regular users', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    const sharedEvent = {
      id: 'shared-event-1',
      startDate: date,
      endDate: date,
      entryType: 'university' as const,
      isAllDay: false,
      title: 'Campus Forum',
      startTime: '08:00',
      endTime: '09:00',
      notes: null,
      modality: null,
      owner: 'admin-user-id',
      canEdit: true,
      isShared: true as const,
    }

    mocks.user = { id: 'admin-user-id', role: 'admin' }
    mocks.supabaseUser = { id: 'admin-user-id', app_metadata: { role: 'admin' } }
    mocks.createSharedCalendarEvent.mockResolvedValue(sharedEvent)
    const { unmount } = render(<CalendarFeature />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    expect(screen.getByRole('combobox', { name: 'Entry type' })).toBeInTheDocument()
    expect(screen.queryByRole('option', { name: 'Personal' })).not.toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: 'university' } })
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Campus Forum' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(await screen.findByText('Campus Forum')).toBeInTheDocument()
    expect(mocks.createSharedCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Campus Forum',
        startDate: date,
        endDate: date,
        entryType: 'university',
      }),
      'admin-user-id',
      true,
    )
    expect(window.localStorage.getItem('proflink.calendar-events.v1')).toBeNull()
    unmount()

    mocks.user = { id: 'regular-user-id', role: 'user' }
    mocks.supabaseUser = { id: 'regular-user-id', app_metadata: { role: 'user' } }
    mocks.fetchSharedCalendarEvents.mockResolvedValue([sharedEvent])
    render(<CalendarFeature />)

    expect(await screen.findByText('Campus Forum')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Edit Campus Forum' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove Campus Forum' })).not.toBeInTheDocument()
  })

  it('saves all-day multi-day events without times', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    mocks.user = { id: 'admin-user-id', role: 'admin' }
    mocks.supabaseUser = { id: 'admin-user-id', app_metadata: { role: 'admin' } }
    mocks.createSharedCalendarEvent.mockResolvedValue({})

    render(<CalendarFeature />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: 'holiday' } })
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Campus Holiday' } })
    fireEvent.change(screen.getByLabelText('End date'), { target: { value: '2099-12-31' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    })

    expect(mocks.createSharedCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        startDate: date,
        endDate: '2099-12-31',
        isAllDay: true,
        startTime: null,
        endTime: null,
      }),
      'admin-user-id',
      true,
    )
  })

  it('allows admins to edit shared events and caps title and notes', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    const sharedEvent = {
      id: 'shared-event-1',
      startDate: date,
      endDate: date,
      entryType: 'university' as const,
      isAllDay: false,
      title: 'Campus Forum',
      startTime: '09:00:00',
      endTime: '10:00:00',
      notes: null,
      modality: null,
      owner: 'admin-user-id',
      createdBy: 'admin-user-id',
      canEdit: true,
      isShared: true as const,
    }

    mocks.user = { id: 'admin-user-id', role: 'admin' }
    mocks.supabaseUser = { id: 'admin-user-id', app_metadata: { role: 'admin' } }
    mocks.fetchSharedCalendarEvents.mockResolvedValue([sharedEvent])
    mocks.updateSharedCalendarEvent.mockResolvedValue({
      ...sharedEvent,
      title: 'Updated Forum',
    })
    render(<CalendarFeature />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Campus Forum' }))
    expect(await screen.findByText(/9:00 AM–10:00 AM/)).toBeInTheDocument()
    const title = screen.getByLabelText('Event name')
    const notes = screen.getByLabelText('Notes')
    expect(title).toHaveAttribute('maxLength', '100')
    expect(notes).toHaveAttribute('maxLength', '500')
    fireEvent.change(title, { target: { value: 'Updated Forum' } })
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    })

    expect(mocks.updateSharedCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'shared-event-1',
        title: 'Updated Forum',
        startDate: date,
        endDate: date,
      }),
      'admin-user-id',
      true,
    )
    expect(await screen.findByText('Updated Forum')).toBeInTheDocument()
  })

  it('notifies admins when an update matches no rows', async () => {
    const today = new Date()
    const date = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    const sharedEvent = {
      id: 'shared-event-1',
      startDate: date,
      endDate: date,
      entryType: 'university' as const,
      isAllDay: false,
      title: 'Campus Forum',
      startTime: '09:00',
      endTime: '10:00',
      notes: null,
      modality: null,
      owner: 'admin-user-id',
      canEdit: true,
      isShared: true as const,
    }

    mocks.user = { id: 'admin-user-id', role: 'admin' }
    mocks.supabaseUser = { id: 'admin-user-id', app_metadata: { role: 'admin' } }
    mocks.fetchSharedCalendarEvents.mockResolvedValue([sharedEvent])
    mocks.updateSharedCalendarEvent.mockResolvedValue(null)
    render(<CalendarFeature />)

    fireEvent.click(await screen.findByRole('button', { name: 'Edit Campus Forum' }))
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))
    })

    expect(mocks.notify).toHaveBeenCalledWith({
      message: 'Nothing was changed. Check your permissions.',
    })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('does not show a weekly class occurrence skipped for this date', async () => {
    mocks.user = { id: 'student-account-id', role: 'user' }
    const today = new Date()
    const dateKey = [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0'),
    ].join('-')
    window.localStorage.setItem(
      'proflink.weekly-classes.v1',
      JSON.stringify([
        {
          id: 'class-1',
          professorId: 'demo-professor-1',
          professorName: 'Sample Professor 1',
          dayOfWeek: today.getDay(),
          startTime: '09:00',
          endTime: '10:30',
          modality: 'online',
          skippedDates: [dateKey],
        },
      ]),
    )

    render(<CalendarFeature />)

    expect(screen.queryByText('Sample Professor 1')).not.toBeInTheDocument()
    expect(await screen.findByText('Nothing planned for this day yet.')).toBeInTheDocument()
  })
})
