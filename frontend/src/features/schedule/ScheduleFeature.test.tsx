import { fireEvent, render, screen } from '@testing-library/react'

import ScheduleFeature from './ScheduleFeature'

describe('ScheduleFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('places a saved class on its weekday and timeframe', () => {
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

    render(<ScheduleFeature />)

    expect(
      screen.getByRole('article', {
        name: 'Sample Professor 1, 09:00 to 10:30',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Online')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Remove Sample Professor 1 on Wednesday' }))
    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')).toEqual(
      [],
    )
  })
})
