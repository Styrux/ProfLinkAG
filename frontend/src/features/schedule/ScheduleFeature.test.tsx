import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

import { ToastProvider } from '../../components/Toast'
import ScheduleFeature from './ScheduleFeature'

const plannerMocks = vi.hoisted(() => ({
  user: { id: 'student-account-id', role: 'user' as const } as
    | { id: string; role: 'user' | 'admin' }
    | null,
  scheduleLoading: false,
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
        loading: plannerMocks.scheduleLoading,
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

describe('ScheduleFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
    plannerMocks.user = { id: 'student-account-id', role: 'user' }
    plannerMocks.scheduleLoading = false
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

  it('shows a schedule-shaped skeleton while account data loads', () => {
    plannerMocks.scheduleLoading = true
    renderSchedule()

    expect(
      screen.getByRole('status', { name: 'Loading weekly class schedule' }),
    ).toBeInTheDocument()
    expect(screen.queryByText('Loading your saved schedule…')).not.toBeInTheDocument()
  })

  it('can undo skipping a class for this week only', async () => {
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
    const dialog = screen.getByRole('dialog')
    expect(dialog).toHaveTextContent('Remove this class?')
    expect(dialog.parentElement).toHaveClass('popup-backdrop', 'backdrop-blur-sm')
    expect(dialog.parentElement?.parentElement).toBe(document.body)
    fireEvent.click(screen.getByRole('button', { name: 'Remove for this week' }))

    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument())
    const savedClasses = JSON.parse(
      window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]',
    ) as Array<{ skippedDates: string[] }>
    expect(savedClasses).toHaveLength(1)
    expect(savedClasses[0].skippedDates).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }))
    expect(await screen.findByRole('article', {
      name: 'CS 101 — Introduction to Computer Science, Sample Professor 1, 09:00 to 09:15, Online',
    })).toBeInTheDocument()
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

    await waitFor(() => expect(screen.queryByRole('article')).not.toBeInTheDocument())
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

    expect(await screen.findByRole('article', {
      name: 'CS 101 — Introduction to Computer Science, Ian Kenneth Domingo Abad, 09:00 to 09:15, Online',
    })).toBeInTheDocument()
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
    await screen.findByText('History Test Professor (CS 101) was removed from your recurring schedule.')
    fireEvent.click(screen.getByRole('button', { name: /History/ }))

    const history = screen.getByRole('region', { name: 'Schedule history' })
    expect(within(history).getByText('History Test Professor (CS 101)')).toBeInTheDocument()
    fireEvent.click(within(history).getByRole('button', { name: 'Undo' }))

    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem('proflink.weekly-classes.v1') ?? '[]')).toHaveLength(1),
    )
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
