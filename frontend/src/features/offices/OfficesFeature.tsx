import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'

import { useToast } from '../../components/toastContext'
import { getSupabaseClient } from '../../lib/supabase'
import type { AppUser } from '../../types/auth'
import { studentServicesDepartments } from './studentServicesDepartments'

type Message = {
  id: string
  sender_id: string
  recipient_id: string
  body: string
  created_at: string
  read_at: string | null
}

type DepartmentAdmin = {
  id: string
  student_id: string | null
  department: string
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'Could not load department messages. Please try again.'
}

function mergeMessages(...groups: Message[][]) {
  return [...new Map(groups.flat().map(message => [message.id, message])).values()].sort((a, b) =>
    a.created_at.localeCompare(b.created_at),
  )
}

export default function OfficesFeature({ user }: { user: AppUser }) {
  const { notify } = useToast()
  const [admins, setAdmins] = useState<DepartmentAdmin[]>([])
  const [messages, setMessages] = useState<Message[]>([])
  const [selectedCode, setSelectedCode] = useState<string>('ITECH')
  const [draft, setDraft] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const realtimeMessagesRef = useRef<Message[]>([])
  const selectedCodeRef = useRef(selectedCode)

  const adminByDepartment = useMemo(
    () => new Map(admins.map(admin => [admin.department, admin])),
    [admins],
  )
  const selectedDepartment = studentServicesDepartments.find(
    department => department.code === selectedCode,
  )
  const selectedAdmin = adminByDepartment.get(selectedCode)
  const selectedAdminIdRef = useRef<string | null>(null)
  const selectedMessages = useMemo(
    () =>
      selectedAdmin
        ? messages.filter(
            message =>
              (message.sender_id === user.id && message.recipient_id === selectedAdmin.id) ||
              (message.sender_id === selectedAdmin.id && message.recipient_id === user.id),
          )
        : [],
    [messages, selectedAdmin, user.id],
  )

  const markThreadRead = useCallback(
    async (adminId: string) => {
      const { error: updateError } = await getSupabaseClient()
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', user.id)
        .eq('sender_id', adminId)
        .is('read_at', null)

      if (updateError) {
        notify({ message: getErrorMessage(updateError) })
        return
      }

      setMessages(current =>
        current.map(message =>
          message.recipient_id === user.id && message.sender_id === adminId && !message.read_at
            ? { ...message, read_at: new Date().toISOString() }
            : message,
        ),
      )
      window.dispatchEvent(new Event('proflink:messages-read'))
    },
    [notify, user.id],
  )

  useEffect(() => {
    const messageList = messageListRef.current
    if (messageList) messageList.scrollTop = messageList.scrollHeight
  }, [selectedCode, selectedMessages.length])

  useEffect(() => {
    let active = true
    const supabase = getSupabaseClient()
    realtimeMessagesRef.current = []
    const channel = supabase
      .channel(`office-messages-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        const incoming = payload.new as Message
        if (incoming.sender_id !== user.id && incoming.recipient_id !== user.id) return
        realtimeMessagesRef.current = mergeMessages(realtimeMessagesRef.current, [incoming])
        setMessages(current => mergeMessages(current, [incoming]))
        if (
          incoming.recipient_id === user.id &&
          incoming.sender_id === selectedAdminIdRef.current &&
          !incoming.read_at
        ) {
          void markThreadRead(incoming.sender_id)
        }
      })
      .subscribe((status, subscriptionError) => {
        if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
          notify({
            message:
              subscriptionError?.message ?? 'Live department message updates are unavailable.',
          })
        }
      })

    async function loadConversationData() {
      setIsLoading(true)
      try {
        const [{ data: adminRows, error: adminError }, { data: messageRows, error: messageError }] =
          await Promise.all([
            supabase.rpc('get_department_admins'),
            supabase
              .from('messages')
              .select('id,sender_id,recipient_id,body,created_at,read_at')
              .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
              .order('created_at', { ascending: true }),
          ])

        if (adminError) throw adminError
        if (messageError) throw messageError
        if (!active) return

        const departmentCodes = new Set<string>(
          studentServicesDepartments.map(department => department.code),
        )
        const loadedAdmins = ((adminRows ?? []) as DepartmentAdmin[]).filter(admin =>
          departmentCodes.has(admin.department),
        )
        const loadedMessages = (messageRows ?? []) as Message[]
        const mergedMessages = mergeMessages(loadedMessages, realtimeMessagesRef.current)
        setAdmins(loadedAdmins)
        setMessages(mergedMessages)
        const activeAdmin = loadedAdmins.find(admin => admin.department === selectedCodeRef.current)
        selectedAdminIdRef.current = activeAdmin?.id ?? null
        if (
          activeAdmin &&
          mergedMessages.some(
            message =>
              message.sender_id === activeAdmin.id &&
              message.recipient_id === user.id &&
              !message.read_at,
          )
        ) {
          void markThreadRead(activeAdmin.id)
        }
      } catch (loadError) {
        if (active) notify({ message: getErrorMessage(loadError) })
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadConversationData()
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [markThreadRead, notify, user.id])

  const departmentConversations = useMemo(
    () =>
      new Map(
        studentServicesDepartments.map(department => {
          const admin = adminByDepartment.get(department.code)
          const thread = admin
            ? messages.filter(
                message =>
                  (message.sender_id === user.id && message.recipient_id === admin.id) ||
                  (message.sender_id === admin.id && message.recipient_id === user.id),
              )
            : []
          const unreadCount = thread.filter(
            message =>
              message.sender_id === admin?.id &&
              message.recipient_id === user.id &&
              !message.read_at,
          ).length
          const lastIncomingAt =
            [...thread].reverse().find(message => message.sender_id === admin?.id)?.created_at ?? ''

          return [department.code, { thread, unreadCount, lastIncomingAt }] as const
        }),
      ),
    [adminByDepartment, messages, user.id],
  )
  const orderedDepartments = studentServicesDepartments
    .map((department, index) => ({ department, index }))
    .sort((first, second) => {
      const firstConversation = departmentConversations.get(first.department.code)
      const secondConversation = departmentConversations.get(second.department.code)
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

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!selectedAdmin || !body || isSending) return

    setIsSending(true)
    try {
      const { data, error: sendError } = await getSupabaseClient()
        .from('messages')
        .insert({ sender_id: user.id, recipient_id: selectedAdmin.id, body })
        .select('id,sender_id,recipient_id,body,created_at,read_at')
        .single()
      if (sendError) throw sendError
      setMessages(current => mergeMessages(current, [data as Message]))
      setDraft('')
    } catch (sendError) {
      notify({ message: getErrorMessage(sendError) })
    } finally {
      setIsSending(false)
    }
  }

  function openConversation(code: string) {
    selectedCodeRef.current = code
    const admin = adminByDepartment.get(code)
    selectedAdminIdRef.current = admin?.id ?? null
    setSelectedCode(code)
    const hasUnread = admin
      ? messages.some(
          message =>
            message.sender_id === admin.id && message.recipient_id === user.id && !message.read_at,
        )
      : false
    if (admin && hasUnread) void markThreadRead(admin.id)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <section className="app-glass-panel grid min-h-0 flex-1 grid-rows-[minmax(120px,0.35fr)_minmax(0,1fr)] overflow-hidden shadow-panel md:grid-cols-[minmax(250px,320px)_1fr] md:grid-rows-1">
        <aside className="flex min-h-0 flex-col border-b border-stone-200 md:border-b-0 md:border-r">
          <div className="shrink-0 border-b border-stone-200 px-4 py-4">
            <h2 className="font-semibold text-slate-900">Department admins</h2>
            <p className="mt-1 text-xs text-stone-500">
              {studentServicesDepartments.length} colleges and academic units
            </p>
          </div>
          <nav aria-label="Department admin chats" className="min-h-0 flex-1 overflow-y-auto">
            {orderedDepartments.map(({ department }) => {
              const conversation = departmentConversations.get(department.code)
              const lastMessage = conversation?.thread.at(-1)
              const unreadCount =
                department.code === selectedCode ? 0 : (conversation?.unreadCount ?? 0)
              const isSelected = department.code === selectedCode
              const admin = adminByDepartment.get(department.code)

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
                      {lastMessage?.body ??
                        (isLoading
                          ? 'Loading conversation...'
                          : (admin?.student_id ?? 'No admin account connected'))}
                    </span>
                  </span>
                  {unreadCount ? (
                    <span
                      aria-label={`${unreadCount} unread messages`}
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
              {isLoading ? (
                <p role="status" className="m-auto text-center text-sm text-stone-500">
                  Loading messages...
                </p>
              ) : !selectedAdmin ? (
                <p className="m-auto max-w-sm text-center text-sm text-stone-500">
                  No department admin account is connected for this unit yet.
                </p>
              ) : selectedMessages.length ? (
                selectedMessages.map(message => {
                  const isIncoming = message.sender_id === selectedAdmin.id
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
                        dateTime={message.created_at}
                        className={`mt-1 block text-[10px] ${
                          isIncoming ? 'text-stone-500' : 'text-right text-white/75'
                        }`}
                      >
                        {isIncoming ? 'Department admin' : 'You'} ·{' '}
                        {new Date(message.created_at).toLocaleString()}
                      </time>
                    </article>
                  )
                })
              ) : (
                <p className="m-auto max-w-sm text-center text-sm text-stone-500">
                  No messages yet. Send a message to the department admin to start the conversation.
                </p>
              )}
            </div>
          </div>

          <form
            onSubmit={event => void sendMessage(event)}
            className="flex shrink-0 items-end gap-2 border-t border-stone-200 bg-white p-3"
          >
            <label htmlFor="department-message" className="sr-only">
              Write a message
            </label>
            <textarea
              id="department-message"
              rows={2}
              maxLength={2000}
              value={draft}
              onChange={event => setDraft(event.target.value)}
              placeholder="Write a message..."
              disabled={!selectedAdmin || isLoading || isSending}
              className="min-h-10 min-w-0 flex-1 resize-y rounded-md border border-stone-300 px-3 py-2 text-sm outline-none focus:border-pup-maroon disabled:bg-stone-50"
            />
            <button
              type="submit"
              disabled={!selectedAdmin || !draft.trim() || isSending}
              className="app-primary-button rounded-md px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSending ? 'Sending...' : 'Send'}
            </button>
          </form>
        </section>
      </section>
    </div>
  )
}
