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

  it('highlights today and lets the user navigate between months', () => {
    render(<CalendarFeature />)

    const today = new Date()
    const todayLabel = today.toLocaleDateString(undefined, {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    })
    expect(screen.getByRole('button', { name: todayLabel })).toHaveAttribute('aria-pressed', 'true')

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

  it('saves and displays a university event on the selected day', () => {
    render(<CalendarFeature />)
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
    fireEvent.change(screen.getByLabelText('Entry type'), { target: { value: 'university' } })
    fireEvent.change(screen.getByLabelText('Event name'), {
      target: { value: 'Sample University Event' },
    })
    fireEvent.change(screen.getByLabelText('Starts'), { target: { value: '08:00' } })
    fireEvent.change(screen.getByLabelText('Ends'), { target: { value: '09:00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save entry' }))

    expect(screen.getByText('Sample University Event')).toBeInTheDocument()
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
    fireEvent.click(screen.getByRole('button', { name: 'Add entry' }))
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

  it('does not show a weekly class occurrence skipped for this date', () => {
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
    expect(screen.getByText('Nothing planned for this day yet.')).toBeInTheDocument()
  })
})
