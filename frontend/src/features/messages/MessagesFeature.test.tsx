import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import MessagesFeature from './MessagesFeature'

const supabaseMocks = vi.hoisted(() => ({
  from: vi.fn(),
  getSession: vi.fn(),
  insertPayloads: [] as Array<Record<string, unknown>>,
  realtimeCallback: undefined as ((payload: { new: unknown }) => void) | undefined,
  messageRows: [] as Array<Record<string, unknown>>,
  profileRows: [] as Array<Record<string, unknown>>,
  insertedMessage: {} as Record<string, unknown>,
  updatedRead: false,
}))

vi.mock('../../lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: supabaseMocks.from,
    auth: { getSession: supabaseMocks.getSession },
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
    data: table === 'messages' ? supabaseMocks.messageRows : supabaseMocks.profileRows,
    error: null,
  }
  const query = {
    select: () => query,
    order: (_column: string, options?: { ascending?: boolean }) => {
      if (table === 'messages' && Array.isArray(result.data) && options?.ascending) {
        result = {
          ...result,
          data: [...result.data].sort((a, b) =>
            String(a.created_at).localeCompare(String(b.created_at)),
          ),
        }
      }
      return query
    },
    eq: () => query,
    is: () => query,
    in: () => query,
    update: () => {
      supabaseMocks.updatedRead = true
      return query
    },
    insert: (payload: Record<string, unknown>) => {
      supabaseMocks.insertPayloads.push(payload)
      result = { data: supabaseMocks.insertedMessage, error: null }
      if (table === 'messages' && Array.isArray(supabaseMocks.messageRows)) {
        supabaseMocks.messageRows.push(supabaseMocks.insertedMessage)
      }
      return query
    },
    single: () => Promise.resolve(result),
    then: (resolve: (value: QueryResult) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return query
}

describe('MessagesFeature', () => {
  beforeEach(() => {
    supabaseMocks.insertPayloads = []
    supabaseMocks.updatedRead = false
    supabaseMocks.realtimeCallback = undefined
    supabaseMocks.messageRows = []
    supabaseMocks.profileRows = [
      { id: 'student-1', student_id: '2024-11111' },
      { id: 'student-2', student_id: '2024-22222' },
    ]
    supabaseMocks.insertedMessage = {
      id: 'message-new',
      sender_id: 'student-1',
      recipient_id: 'student-2',
      body: 'Hello there',
      created_at: '2026-12-05T10:00:00.000Z',
      read_at: null,
    }
    supabaseMocks.from.mockImplementation((table: string) => createQuery(table))
    supabaseMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            app_metadata: { role: 'admin', department: 'ITECH' },
          },
        },
      },
      error: null,
    })
  })

  it('lets an ITECH admin start a conversation with their own sender ID', async () => {
    render(
      <MessagesFeature user={{ id: 'student-1', email: 'admin@proflink.app', role: 'admin' }} />,
    )

    fireEvent.click(await screen.findByRole('button', { name: 'New message' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Recipient' }), {
      target: { value: 'student-2' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Write a message' }), {
      target: { value: 'Hello there' },
    })
    const composer = screen.getByRole('textbox', { name: 'Write a message' })
    fireEvent.keyDown(composer, { key: 'Enter', code: 'Enter', shiftKey: true })
    expect(supabaseMocks.insertPayloads).toHaveLength(0)
    fireEvent.keyDown(composer, { key: 'Enter', code: 'Enter' })

    expect(await screen.findByText('Hello there')).toBeInTheDocument()
    expect(supabaseMocks.insertPayloads).toEqual([
      { sender_id: 'student-1', recipient_id: 'student-2', body: 'Hello there' },
    ])
  })

  it('lets a user start a conversation with an ITECH admin and reflects it for the admin', async () => {
    const userMessage = {
      id: 'user-message',
      sender_id: 'student-user',
      recipient_id: 'itech-admin',
      body: 'Hello, I need help.',
      created_at: '2026-12-05T10:00:00.000Z',
      read_at: null,
    }
    supabaseMocks.getSession.mockResolvedValue({
      data: { session: { user: { app_metadata: { role: 'user' } } } },
      error: null,
    })
    supabaseMocks.profileRows = [{ id: 'itech-admin', student_id: '2025-09915-MN-0' }]
    supabaseMocks.insertedMessage = userMessage

    const userView = render(
      <MessagesFeature user={{ id: 'student-user', email: 'user@proflink.app', role: 'user' }} />,
    )
    fireEvent.click(await screen.findByRole('button', { name: 'New message' }))
    fireEvent.change(screen.getByRole('combobox', { name: 'Recipient' }), {
      target: { value: 'itech-admin' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Write a message' }), {
      target: { value: userMessage.body },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findAllByText(userMessage.body)).not.toHaveLength(0)
    expect(supabaseMocks.insertPayloads).toEqual([
      { sender_id: 'student-user', recipient_id: 'itech-admin', body: userMessage.body },
    ])

    userView.unmount()
    supabaseMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            app_metadata: { role: 'admin', department: 'ITECH' },
          },
        },
      },
      error: null,
    })
    supabaseMocks.profileRows = [{ id: 'student-user', student_id: '2020-01111-MN-0' }]
    render(
      <MessagesFeature user={{ id: 'itech-admin', email: 'admin@proflink.app', role: 'admin' }} />,
    )

    expect(await screen.findAllByRole('article')).toHaveLength(1)
    expect(screen.getByRole('article')).toHaveTextContent(userMessage.body)
  })

  it('loads threads oldest-first and marks the selected sender messages read', async () => {
    supabaseMocks.getSession.mockResolvedValue({
      data: {
        session: {
          user: {
            app_metadata: { role: 'user' },
          },
        },
      },
      error: null,
    })
    supabaseMocks.messageRows = [
      {
        id: 'newer',
        sender_id: 'student-2',
        recipient_id: 'student-1',
        body: 'Newest message',
        created_at: '2026-12-05T10:01:00.000Z',
        read_at: null,
      },
      {
        id: 'older',
        sender_id: 'student-1',
        recipient_id: 'student-2',
        body: 'Older message',
        created_at: '2026-12-05T10:00:00.000Z',
        read_at: null,
      },
    ]

    render(
      <MessagesFeature user={{ id: 'student-1', email: 'student@proflink.app', role: 'user' }} />,
    )

    await screen.findByText('Older message')
    const [older, newest] = screen.getAllByRole('article')
    await waitFor(() => expect(supabaseMocks.updatedRead).toBe(true))
    expect(older).toHaveTextContent('Older message')
    expect(newest).toHaveTextContent('Newest message')
    expect(screen.getByRole('button', { name: 'New message' })).toBeInTheDocument()
  })
})
