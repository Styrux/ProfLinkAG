import { fireEvent, render, screen, within } from '@testing-library/react'

import { ToastProvider } from '../../components/Toast'
import ScheduleFeature from './ScheduleFeature'

describe('ScheduleFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  function renderSchedule() {
    return render(
      <ToastProvider>
        <ScheduleFeature />
      </ToastProvider>,
    )
  }

  function saveWednesdayClass(
    includeSubjectDetails = true,
    modality: 'online' | 'in-person' = 'online',
    professorName = 'Sample Professor 1',
  ) {
    window.localStorage.setItem(
      'proflink.weekly-classes.v1',
      JSON.stringify([
        {
          id: 'class-1',
          professorId: 'demo-professor-1',
          professorName,
          ...(includeSubjectDetails
            ? {
                subjectCode: 'CS 101',
                subjectDescription: 'Introduction to Computer Science',
              }
            : {}),
          dayOfWeek: 3,
          startTime: '09:00',
          endTime: '09:15',
          modality,
        },
      ]),
    )
  }

  it('can undo skipping a class for this week only', () => {
    saveWednesdayClass()
    renderSchedule()

    expect(
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Sample Professor 1, 09:00 to 09:15, Online',
      }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Sample Professor 1, 09:00 to 09:15, Online',
      }),
    ).toHaveClass('border-blue-200', 'bg-blue-50')
    expect(screen.getByText('CS 101 — Introduction to Computer Science')).toBeInTheDocument()
    expect(screen.queryByText('Sample Professor 1 · Online')).not.toBeInTheDocument()

    const removeButton = screen.getByRole('button', {
      name: 'Remove Sample Professor 1 on Wednesday',
    })
    expect(removeButton).toBeVisible()
    expect(removeButton.querySelector('svg')).toBeInTheDocument()
    fireEvent.click(removeButton)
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
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Sample Professor 1, 09:00 to 09:15, Online',
      }),
    ).toBeInTheDocument()
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')[0].skippedDates,
    ).toEqual([])
  })

  it('can undo removing a recurring class for the academic year', async () => {
    saveWednesdayClass(true, 'online', 'IAN KENNETH DOMINGO ABAD')
    renderSchedule()

    expect(
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Ian Kenneth Domingo Abad, 09:00 to 09:15, Online',
      }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/was removed from your recurring schedule/)).not.toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove Ian Kenneth Domingo Abad on Wednesday' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove for the rest of the academic year' }),
    )

    expect(screen.queryByRole('article')).not.toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')).toEqual(
      [],
    )
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Ian Kenneth Domingo Abad (CS 101) was removed from your recurring schedule.',
    )
    expect(
      screen.queryByText('Sample Professor 1 was removed from your recurring schedule.'),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))

    expect(
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Ian Kenneth Domingo Abad, 09:00 to 09:15, Online',
      }),
    ).toBeInTheDocument()
    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(1)
  })

  it('can undo a recurring removal from schedule history', async () => {
    saveWednesdayClass(true, 'online', 'HISTORY TEST PROFESSOR')
    renderSchedule()

    fireEvent.click(
      screen.getByRole('button', { name: 'Remove History Test Professor on Wednesday' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Remove for the rest of the academic year' }),
    )
    fireEvent.click(screen.getByRole('button', { name: /History/ }))

    const history = screen.getByRole('region', { name: 'Schedule history' })
    expect(within(history).getByText('History Test Professor (CS 101)')).toBeInTheDocument()
    fireEvent.click(within(history).getByRole('button', { name: 'Undo' }))

    expect(
      JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]'),
    ).toHaveLength(1)
    const historyRow = within(history).getByText('History Test Professor (CS 101)').parentElement
      ?.parentElement
    expect(historyRow).toHaveTextContent('Undone')
    expect(
      (await screen.findAllByRole('status')).some(status =>
        status.textContent?.includes('Undone: History Test Professor (CS 101).'),
      ),
    ).toBe(true)
  })

  it('keeps a short legacy class readable without subject details', () => {
    saveWednesdayClass(false)
    renderSchedule()

    expect(screen.getByText('Sample Professor 1')).toBeInTheDocument()
    expect(screen.queryByText('Face to face')).not.toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Remove Sample Professor 1 on Wednesday' }),
    ).toBeVisible()
  })

  it('uses green styling for face-to-face classes', () => {
    saveWednesdayClass(true, 'in-person')
    renderSchedule()

    expect(
      screen.getByRole('article', {
        name: 'CS 101 — Introduction to Computer Science, Sample Professor 1, 09:00 to 09:15, Face to face',
      }),
    ).toHaveClass('border-green-200', 'bg-green-50')
  })
})
