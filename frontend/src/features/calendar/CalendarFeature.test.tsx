import { fireEvent, render, screen } from '@testing-library/react'

import CalendarFeature from './CalendarFeature'

const mocks = vi.hoisted(() => ({
  user: null as { id: string; role: 'admin' | 'user' } | null,
  fetchSharedCalendarEvents: vi.fn(),
  createSharedCalendarEvent: vi.fn(),
  deleteSharedCalendarEvent: vi.fn(),
  channel: {
    on: vi.fn(),
    subscribe: vi.fn(),
  },
  removeChannel: vi.fn(),
}))

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: mocks.user }),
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
  deleteSharedCalendarEvent: mocks.deleteSharedCalendarEvent,
}))

describe('CalendarFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
    mocks.user = null
    mocks.fetchSharedCalendarEvents.mockResolvedValue([])
    mocks.createSharedCalendarEvent.mockReset()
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

  it('saves and displays a university event on the selected day', async () => {
    mocks.user = { id: 'student-account-id', role: 'user' }
    render(<CalendarFeature />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    const dialog = screen.getByRole('dialog')
    expect(dialog.parentElement).toHaveClass('popup-backdrop', 'backdrop-blur-sm')
    expect(dialog.parentElement?.parentElement).toBe(document.body)
    fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: 'university' } })
    fireEvent.change(screen.getByLabelText('Event name'), {
      target: { value: 'Sample University Event' },
    })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(await screen.findByText('Sample University Event')).toBeInTheDocument()
    const savedEvents = JSON.parse(
      window.localStorage.getItem('proflink.calendar-events.v1') ?? '[]',
    ) as Array<{ category: string; title: string; modality: string | null }>
    expect(savedEvents).toEqual([
      expect.objectContaining({
        category: 'university',
        title: 'Sample University Event',
        modality: null,
      }),
    ])
  })

  it('requires sign-in before adding a personal calendar entry', async () => {
    render(<CalendarFeature />)

    expect(await screen.findByRole('button', { name: 'Add entry' })).toBeDisabled()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/login')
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
      category: 'university' as const,
      date,
      title: 'Campus Forum',
      startTime: '08:00',
      endTime: '09:00',
      modality: null,
      isShared: true as const,
    }

    mocks.user = { id: 'admin-user-id', role: 'admin' }
    mocks.createSharedCalendarEvent.mockResolvedValue(sharedEvent)
    const { unmount } = render(<CalendarFeature />)
    fireEvent.click(await screen.findByRole('button', { name: 'Add entry' }))
    fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: 'university' } })
    fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Campus Forum' } })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(await screen.findByText('Campus Forum')).toBeInTheDocument()
    expect(mocks.createSharedCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Campus Forum', date }),
      'admin-user-id',
    )
    expect(window.localStorage.getItem('proflink.calendar-events.v1')).toBeNull()
    unmount()

    mocks.user = { id: 'regular-user-id', role: 'user' }
    mocks.fetchSharedCalendarEvents.mockResolvedValue([sharedEvent])
    render(<CalendarFeature />)

    expect(await screen.findByText('Campus Forum')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Remove Campus Forum' })).not.toBeInTheDocument()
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
