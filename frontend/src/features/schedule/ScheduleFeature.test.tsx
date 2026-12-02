import { fireEvent, render, screen } from '@testing-library/react'

import ScheduleFeature from './ScheduleFeature'

describe('ScheduleFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  function saveWednesdayClass() {
    window.localStorage.setItem(
      'proflink.weekly-classes.v1',
      JSON.stringify([
        {
          id: 'class-1',
          professorId: 'demo-professor-1',
          professorName: 'Sample Professor 1',
          dayOfWeek: 3,
          startTime: '09:00',
          endTime: '10:30',
          modality: 'online',
        },
      ]),
    )
  }

  it('can undo skipping a class for this week only', () => {
    saveWednesdayClass()
    render(<ScheduleFeature />)

    expect(
      screen.getByRole('article', {
        name: 'Sample Professor 1, 09:00 to 10:30',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Online')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Sample Professor 1 on Wednesday' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Remove this class?')
    fireEvent.click(screen.getByRole('button', { name: 'Remove for this week' }))

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    const savedClasses = JSON.parse(
      window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]',
    ) as Array<{ skippedDates: string[] }>
    expect(savedClasses).toHaveLength(1)
    expect(savedClasses[0].skippedDates).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(
      screen.getByRole('article', { name: 'Sample Professor 1, 09:00 to 10:30' }),
    ).toBeInTheDocument()
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')[0].skippedDates,
    ).toEqual([])
  })

  it('can undo removing a recurring class for the academic year', () => {
    saveWednesdayClass()
    render(<ScheduleFeature />)

    fireEvent.click(screen.getByRole('button', { name: 'Remove Sample Professor 1 on Wednesday' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove for the rest of the academic year' }),
    )

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')).toEqual(
      [],
    )
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))

    expect(
      screen.getByRole('article', { name: 'Sample Professor 1, 09:00 to 10:30' }),
    ).toBeInTheDocument()
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(1)
  })
})
