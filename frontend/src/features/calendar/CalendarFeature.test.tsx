import { fireEvent, render, screen } from '@testing-library/react'

import CalendarFeature from './CalendarFeature'

describe('CalendarFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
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
