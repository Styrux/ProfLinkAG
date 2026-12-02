import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'

import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import { studentServicesDepartments } from './studentServicesDepartments'

interface LocalMessage {
  id: string
  body: string
  sentAt: string
  sender: 'student' | 'admin'
}

interface DepartmentConversation {
  messages: LocalMessage[]
  unreadCount: number
  lastIncomingAt: string | null
}

type ConversationStorage = Record<string, DepartmentConversation | LocalMessage[]>
type DepartmentConversations = Record<string, DepartmentConversation>

const conversationsStorageKey = 'proflink.student-services-conversations.v1'
const emptyMessages: LocalMessage[] = []

function normalizeConversations(storage: ConversationStorage): DepartmentConversations {
  return Object.fromEntries(
    Object.entries(storage).map(([code, value]) => {
      if (Array.isArray(value)) {
        return [
          code,
          {
            messages: value.map(message => ({
              ...message,
              sender: message.sender === 'admin' ? 'admin' : 'student',
            })),
            unreadCount: 0,
            lastIncomingAt: null,
          },
        ]
      }

      return [
        code,
        {
          messages: value.messages ?? [],
          unreadCount: value.unreadCount ?? 0,
          lastIncomingAt: value.lastIncomingAt ?? null,
        },
      ]
    }),
  )
}

export default function OfficesFeature() {
  const [storedConversations, setConversations, storageError] =
    useLocalStorageState<ConversationStorage>(conversationsStorageKey, {})
  const conversations = useMemo(
    () => normalizeConversations(storedConversations),
    [storedConversations],
  )
  const [selectedCode, setSelectedCode] = useState<string>(studentServicesDepartments[0].code)
  const [draft, setDraft] = useState('')
  const messageListRef = useRef<HTMLDivElement>(null)

  const selectedDepartment = studentServicesDepartments.find(
    department => department.code === selectedCode,
  )
  const selectedMessages = conversations[selectedCode]?.messages ?? emptyMessages
  const orderedDepartments = studentServicesDepartments
    .map((department, index) => ({ department, index }))
    .sort((first, second) => {
      const firstConversation = conversations[first.department.code]
      const secondConversation = conversations[second.department.code]
      const unreadDifference =
        (secondConversation?.unreadCount ?? 0) - (firstConversation?.unreadCount ?? 0)
      if (unreadDifference !== 0) return unreadDifference

      if (firstConversation?.unreadCount && secondConversation?.unreadCount) {
        const incomingDifference = (secondConversation.lastIncomingAt ?? '').localeCompare(
          firstConversation.lastIncomingAt ?? '',
        )
        if (incomingDifference !== 0) return incomingDifference
      }

      return first.index - second.index
    })

  useEffect(() => {
    const messageList = messageListRef.current
    if (messageList) messageList.scrollTop = messageList.scrollHeight
  }, [selectedCode, selectedMessages])

  function openConversation(code: string) {
    setSelectedCode(code)
    const conversation = conversations[code]
    if (conversation?.unreadCount) {
      setConversations({
        ...conversations,
        [code]: { ...conversation, unreadCount: 0 },
      })
    }
  }

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body) return

    const message: LocalMessage = {
      id: crypto.randomUUID(),
      body,
      sentAt: new Date().toISOString(),
      sender: 'student',
    }
    const conversation = conversations[selectedCode] ?? {
      messages: [],
      unreadCount: 0,
      lastIncomingAt: null,
    }
    if (
      setConversations({
        ...conversations,
        [selectedCode]: { ...conversation, messages: [...conversation.messages, message] },
      })
    ) {
      setDraft('')
    }
  }

  function simulateIncomingMessage() {
    const closedDepartments = studentServicesDepartments.filter(
      department => department.code !== selectedCode,
    )
    if (!closedDepartments.length) return

    const incomingDepartment =
      closedDepartments[Math.floor(Math.random() * closedDepartments.length)]
    const incomingAt = new Date().toISOString()
    const incomingMessage: LocalMessage = {
      id: crypto.randomUUID(),
      body: `New message from the ${incomingDepartment.code} department admin.`,
      sentAt: incomingAt,
      sender: 'admin',
    }
    const conversation = conversations[incomingDepartment.code] ?? {
      messages: [],
      unreadCount: 0,
      lastIncomingAt: null,
    }

    setConversations({
      ...conversations,
      [incomingDepartment.code]: {
        ...conversation,
        messages: [...conversation.messages, incomingMessage],
        unreadCount: conversation.unreadCount + 1,
        lastIncomingAt: incomingAt,
      },
    })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        <p>
          Prototype only: department admin names and accounts are not connected. Messages are stored
          in this browser and will not be delivered to an admin.
        </p>
        <button
          type="button"
          onClick={simulateIncomingMessage}
          className="shrink-0 rounded border border-amber-300 bg-white px-2.5 py-1.5 font-medium text-amber-900 hover:bg-amber-100"
        >
          Simulate incoming message
        </button>
      </div>

      {storageError ? (
        <p role="alert" className="shrink-0 text-sm text-red-700">
          {storageError}
        </p>
      ) : null}

      <section className="grid min-h-0 flex-1 grid-rows-[minmax(120px,0.35fr)_minmax(0,1fr)] overflow-hidden rounded-xl border border-stone-200/80 bg-white shadow-panel md:grid-cols-[minmax(250px,320px)_1fr] md:grid-rows-1">
        <aside className="flex min-h-0 flex-col border-b border-stone-200 md:border-b-0 md:border-r">
          <div className="shrink-0 border-b border-stone-200 px-4 py-4">
            <h2 className="font-semibold text-slate-900">Department admins</h2>
            <p className="mt-1 text-xs text-stone-500">
              {studentServicesDepartments.length} colleges and academic units
            </p>
          </div>
          <nav aria-label="Department admin chats" className="min-h-0 flex-1 overflow-y-auto">
            {orderedDepartments.map(({ department }) => {
              const conversation = conversations[department.code]
              const messages = conversation?.messages ?? []
              const lastMessage = messages[messages.length - 1]
              const unreadCount =
                department.code === selectedCode ? 0 : (conversation?.unreadCount ?? 0)
              const isSelected = department.code === selectedCode

              return (
                <button
                  type="button"
                  key={department.code}
                  aria-label={`${department.name} admin chat${
                    unreadCount ? `, ${unreadCount} unread` : ''
                  }`}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => openConversation(department.code)}
                  className={`flex w-full items-center gap-3 border-b border-stone-100 px-4 py-3 text-left transition ${
                    isSelected
                      ? 'bg-[#f2f2e8]'
                      : unreadCount
                        ? 'bg-sky-50 hover:bg-sky-100'
                        : 'hover:bg-stone-50'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-300 text-xs font-semibold text-stone-700"
                  >
                    {department.code.slice(0, 2)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block truncate text-sm ${
                        unreadCount ? 'font-bold text-slate-950' : 'font-medium text-slate-800'
                      }`}
                    >
                      Department Admin · {department.code}
                    </span>
                    <span
                      className={`mt-0.5 block truncate text-xs ${
                        unreadCount ? 'font-semibold text-slate-800' : 'text-stone-500'
                      }`}
                    >
                      {lastMessage?.body ?? department.name}
                    </span>
                  </span>
                  {unreadCount ? (
                    <span
                      aria-hidden="true"
                      className="flex shrink-0 items-center gap-1.5 text-xs font-semibold text-sky-800"
                    >
                      <span className="h-2 w-2 rounded-full bg-sky-600" />
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-sky-100 px-1.5">
                        {unreadCount}
                      </span>
                    </span>
                  ) : null}
                </button>
              )
            })}
          </nav>
        </aside>

        <section
          aria-label="Selected department conversation"
          className="flex min-h-0 min-w-0 flex-col"
        >
          <header className="flex shrink-0 items-center gap-3 border-b border-stone-200 px-4 py-4">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-300 text-xs font-semibold text-stone-700"
            >
              {selectedDepartment?.code.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <h2 className="truncate text-sm font-semibold text-slate-900">
                Department Admin · {selectedDepartment?.code}
              </h2>
              <p className="truncate text-xs text-stone-500">{selectedDepartment?.name}</p>
            </div>
          </header>

          <div
            ref={messageListRef}
            aria-live="polite"
            className="min-h-0 flex-1 overflow-y-auto bg-[#fafaf7] p-4"
          >
            <div className="flex min-h-full flex-col gap-3">
              {selectedMessages.length ? (
                selectedMessages.map(message => {
                  const isIncoming = message.sender === 'admin'
                  return (
                    <article
                      key={message.id}
                      className={`max-w-[85%] rounded-xl px-3 py-2 shadow-sm ${
                        isIncoming
                          ? 'self-start rounded-bl-sm border border-stone-200 bg-white text-slate-800'
                          : 'self-end rounded-br-sm bg-pup-maroon text-white'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                      <time
                        dateTime={message.sentAt}
                        className={`mt-1 block text-[10px] ${
                          isIncoming ? 'text-stone-500' : 'text-right text-white/75'
                        }`}
                      >
                        {isIncoming ? 'Department admin' : 'You'} ·{' '}
                        {new Date(message.sentAt).toLocaleString()}
                      </time>
                    </article>
                  )
                })
              ) : (
                <p className="m-auto max-w-sm text-center text-sm text-stone-500">
                  No notes for this department yet. Write a message to add a local note to this
                  prototype conversation.
                </p>
              )}
            </div>
          </div>

          <form
            onSubmit={sendMessage}
            className="flex shrink-0 items-end gap-2 border-t border-stone-200 bg-white p-3"
          >
            <label htmlFor="department-message" className="sr-only">
              Write a message
            </label>
            <textarea
              id="department-message"
              rows={2}
              maxLength={1000}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Write a local note..."
              className="min-h-10 min-w-0 flex-1 resize-y rounded-md border border-stone-300 px-3 py-2 text-sm outline-none focus:border-pup-maroon"
            />
            <button
              type="submit"
              disabled={!draft.trim()}
              className="rounded-md bg-pup-maroon px-4 py-2 text-sm font-medium text-white hover:bg-[#690000] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Send
            </button>
          </form>
        </section>
      </section>
    </div>
  )
}
