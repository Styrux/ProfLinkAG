import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

import OfficesFeature from './OfficesFeature'
import { studentServicesDepartments } from './studentServicesDepartments'

const supabaseMocks = vi.hoisted(() => ({
  adminRows: [] as Array<Record<string, unknown>>,
  from: vi.fn(),
  insertPayloads: [] as Array<Record<string, unknown>>,
  insertedMessage: {} as Record<string, unknown>,
  messageRows: [] as Array<Record<string, unknown>>,
  realtimeCallback: undefined as ((payload: { new: unknown }) => void) | undefined,
  updatedRead: false,
}))

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: supabaseMocks.from,
    rpc: async () => ({ data: supabaseMocks.adminRows, error: null }),
    channel: () => ({
      on: (_event: string, _filter: unknown, callback: (payload: { new: unknown }) => void) => {
        supabaseMocks.realtimeCallback = callback
        return {
          subscribe: () => ({}),
        }
      },
    }),
    removeChannel: async () => undefined,
  }),
}))

type QueryResult = {
  data: Array<Record<string, unknown>> | Record<string, unknown> | null
  error: null
}

function createQuery(table: string) {
  let result: QueryResult = {
    data: table === 'messages' ? supabaseMocks.messageRows : [],
    error: null,
  }
  const query = {
    select: () => query,
    or: () => query,
    order: () => query,
    eq: () => query,
    is: () => {
      supabaseMocks.updatedRead = true
      return query
    },
    update: () => query,
    insert: (payload: Record<string, unknown>) => {
      supabaseMocks.insertPayloads.push(payload)
      result = { data: supabaseMocks.insertedMessage, error: null }
      supabaseMocks.messageRows.push(supabaseMocks.insertedMessage)
      return query
    },
    single: () => Promise.resolve(result),
    then: (resolve: (value: QueryResult) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return query
}

const user = { id: 'student-user', email: 'user@proflink.app', role: 'user' as const }

describe('OfficesFeature', () => {
  beforeEach(() => {
    supabaseMocks.adminRows = [
      { id: 'itech-admin', student_id: '2025-09915-MN-0', department: 'ITECH' },
    ]
    supabaseMocks.from.mockImplementation((table: string) => createQuery(table))
    supabaseMocks.insertPayloads = []
    supabaseMocks.messageRows = []
    supabaseMocks.realtimeCallback = undefined
    supabaseMocks.updatedRead = false
    supabaseMocks.insertedMessage = {
      id: 'message-new',
      sender_id: user.id,
      recipient_id: 'itech-admin',
      body: 'Question about student services',
      created_at: '2026-12-05T10:00:00.000Z',
      read_at: null,
    }
  })

  it('lists departments and sends the selected department message to its real admin account', async () => {
    render(<OfficesFeature user={user} />)

    expect(
      await screen.findByText(
        'No messages yet. Send a message to the department admin to start the conversation.',
      ),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /admin chat/ })).toHaveLength(20)
    expect(studentServicesDepartments).toHaveLength(20)

    fireEvent.change(screen.getByLabelText('Write a message'), {
      target: { value: 'Question about student services' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    const conversation = screen.getByRole('region', { name: 'Selected department conversation' })
    expect(
      await within(conversation).findByText('Question about student services'),
    ).toBeInTheDocument()
    expect(supabaseMocks.insertPayloads).toEqual([
      {
        sender_id: 'student-user',
        recipient_id: 'itech-admin',
        body: 'Question about student services',
      },
    ])
  })

  it('shows incoming admin messages from the shared realtime messages table and marks them read', async () => {
    render(<OfficesFeature user={user} />)
    await screen.findByText(
      'No messages yet. Send a message to the department admin to start the conversation.',
    )

    supabaseMocks.realtimeCallback?.({
      new: {
        id: 'admin-message',
        sender_id: 'itech-admin',
        recipient_id: user.id,
        body: 'Please share your concern.',
        created_at: '2026-12-05T10:01:00.000Z',
        read_at: null,
      },
    })

    expect(
      await within(
        screen.getByRole('region', { name: 'Selected department conversation' }),
      ).findByText('Please share your concern.'),
    ).toBeInTheDocument()
    await waitFor(() => expect(supabaseMocks.updatedRead).toBe(true))
  })

  it('disables sending when a department has no connected admin account', async () => {
    supabaseMocks.adminRows = []
    render(<OfficesFeature user={user} />)

    expect(
      await screen.findByText('No department admin account is connected for this unit yet.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Write a message' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled()
  })
})
