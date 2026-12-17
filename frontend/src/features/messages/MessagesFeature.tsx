import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { ArrowLeft, Send, X } from 'lucide-react'

import { useToast } from '../../components/toastContext'
import { getSupabaseClient } from '../../lib/supabase'
import type { AppUser } from '../../types/auth'

type Message = {
  id: string
  sender_id: string
  recipient_id: string
  body: string
  created_at: string
  read_at: string | null
}

type Profile = {
  id: string
  student_id: string | null
}

type Conversation = {
  otherId: string
  latest: Message
  unreadCount: number
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'Could not load messages. Please try again.'
}

export default function MessagesFeature({ user }: { user: AppUser }) {
  const { notify } = useToast()
  const [messages, setMessages] = useState<Message[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [canStartChat, setCanStartChat] = useState(false)
  const [recipientPickerOpen, setRecipientPickerOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const messageListRef = useRef<HTMLDivElement>(null)
  const selectedIdRef = useRef<string | null>(null)
  const realtimeMessagesRef = useRef<Message[]>([])

  const profileById = useMemo(
    () => new Map(profiles.map(profile => [profile.id, profile])),
    [profiles],
  )
  const conversations = useMemo(() => {
    const byPerson = new Map<string, Conversation>()
    for (const message of messages) {
      const otherId = message.sender_id === user.id ? message.recipient_id : message.sender_id
      if (otherId === user.id) continue
      const conversation = byPerson.get(otherId)
      if (!conversation || conversation.latest.created_at < message.created_at) {
        byPerson.set(otherId, {
          otherId,
          latest: message,
          unreadCount: conversation?.unreadCount ?? 0,
        })
      }
      if (message.recipient_id === user.id && !message.read_at) {
        const current = byPerson.get(otherId)!
        current.unreadCount += 1
      }
    }
    return [...byPerson.values()].sort((a, b) =>
      b.latest.created_at.localeCompare(a.latest.created_at),
    )
  }, [messages, user.id])

  const selectedMessages = useMemo(
    () =>
      selectedId
        ? messages.filter(
            message =>
              (message.sender_id === user.id && message.recipient_id === selectedId) ||
              (message.sender_id === selectedId && message.recipient_id === user.id),
          )
        : [],
    [messages, selectedId, user.id],
  )
  const recipientLabel = (id: string) => profileById.get(id)?.student_id || id

  const markThreadRead = useCallback(
    async (senderId: string) => {
      const { error } = await getSupabaseClient()
        .from('messages')
        .update({ read_at: new Date().toISOString() })
        .eq('recipient_id', user.id)
        .eq('sender_id', senderId)
        .is('read_at', null)

      if (error) {
        notify({ message: getErrorMessage(error) })
        return
      }

      setMessages(current =>
        current.map(message =>
          message.recipient_id === user.id && message.sender_id === senderId && !message.read_at
            ? { ...message, read_at: new Date().toISOString() }
            : message,
        ),
      )
      window.dispatchEvent(new Event('proflink:messages-read'))
    },
    [notify, user.id],
  )

  useEffect(() => {
    selectedIdRef.current = selectedId
  }, [selectedId])

  useEffect(() => {
    let active = true
    const supabase = getSupabaseClient()
    const channel = supabase
      .channel(`messages-${user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, payload => {
        if (!active) return
        const incoming = payload.new as Message
        if (incoming.sender_id === user.id && incoming.recipient_id === user.id) return
        setMessages(current =>
          current.some(message => message.id === incoming.id)
            ? current
            : [...current, incoming].sort((a, b) => a.created_at.localeCompare(b.created_at)),
        )
        realtimeMessagesRef.current = [
          ...realtimeMessagesRef.current.filter(message => message.id !== incoming.id),
          incoming,
        ]

        const otherId = incoming.sender_id === user.id ? incoming.recipient_id : incoming.sender_id
        if (!selectedIdRef.current) {
          selectedIdRef.current = otherId
          setSelectedId(otherId)
        }
        void supabase
          .from('profiles')
          .select('id,student_id')
          .eq('id', otherId)
          .then(({ data, error }) => {
            if (!active) return
            if (error) {
              notify({ message: getErrorMessage(error) })
              return
            }
            if (data?.length) {
              setProfiles(current => [
                ...current.filter(profile => profile.id !== otherId),
                ...(data as Profile[]),
              ])
            }
          })

        if (
          incoming.recipient_id === user.id &&
          incoming.sender_id === selectedIdRef.current &&
          !incoming.read_at
        ) {
          void markThreadRead(incoming.sender_id)
        }
      })
      .subscribe((status, error) => {
        if (active && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT')) {
          notify({ message: error?.message ?? 'Live message updates are unavailable.' })
        }
      })

    async function loadMessages() {
      setIsLoading(true)
      try {
        const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
        if (sessionError) throw sessionError
        const metadata = sessionData.session?.user.app_metadata
        const mayStartChat =
          metadata?.role === 'user' ||
          (metadata?.role === 'admin' && metadata?.department === 'ITECH')
        if (active) setCanStartChat(mayStartChat)

        const { data: rows, error } = await supabase
          .from('messages')
          .select('*')
          .order('created_at', { ascending: true })
        if (error) throw error
        const loadedMessages = (rows ?? []) as Message[]
        if (!active) return
        const mergedMessages = [
          ...new Map(
            [...loadedMessages, ...realtimeMessagesRef.current].map(message => [
              message.id,
              message,
            ]),
          ).values(),
        ].sort((a, b) => a.created_at.localeCompare(b.created_at))
        setMessages(mergedMessages)

        const otherIds = [
          ...new Set(
            loadedMessages.flatMap(message => [
              message.sender_id === user.id ? message.recipient_id : message.sender_id,
            ]),
          ),
        ].filter(id => id !== user.id)
        let profileQuery = supabase.from('profiles').select('id,student_id')
        if (!mayStartChat) {
          if (otherIds.length) profileQuery = profileQuery.in('id', otherIds)
          else {
            setProfiles([])
            setIsLoading(false)
            return
          }
        }
        const { data: profileRows, error: profileError } = await profileQuery
        if (profileError) throw profileError
        if (!active) return
        setProfiles((profileRows ?? []).filter(profile => profile.id !== user.id) as Profile[])

        const latestConversation = [...mergedMessages].reverse().find(message => {
          const otherId = message.sender_id === user.id ? message.recipient_id : message.sender_id
          return otherId !== user.id
        })
        if (latestConversation) {
          const latestOtherId =
            latestConversation.sender_id === user.id
              ? latestConversation.recipient_id
              : latestConversation.sender_id
          if (!selectedIdRef.current) {
            selectedIdRef.current = latestOtherId
            setSelectedId(latestOtherId)
          }
          const selectedOtherId = selectedIdRef.current
          if (
            selectedOtherId &&
            mergedMessages.some(
              message =>
                message.sender_id === selectedOtherId &&
                message.recipient_id === user.id &&
                !message.read_at,
            )
          ) {
            await markThreadRead(selectedOtherId)
          }
        }
      } catch (error) {
        if (active) notify({ message: getErrorMessage(error) })
      } finally {
        if (active) setIsLoading(false)
      }
    }

    void loadMessages()
    return () => {
      active = false
      void supabase.removeChannel(channel)
    }
  }, [markThreadRead, notify, user.id])

  useEffect(() => {
    if (messageListRef.current) {
      messageListRef.current.scrollTop = messageListRef.current.scrollHeight
    }
  }, [selectedId, selectedMessages.length])

  async function sendMessage() {
    const body = draft.trim()
    if (!selectedId || !body || isSending) return

    setIsSending(true)
    try {
      const { data, error } = await getSupabaseClient()
        .from('messages')
        .insert({ sender_id: user.id, recipient_id: selectedId, body })
        .select('*')
        .single()
      if (error) throw error
      const sentMessage = data as Message
      setMessages(current =>
        current.some(message => message.id === sentMessage.id)
          ? current
          : [...current, sentMessage].sort((a, b) => a.created_at.localeCompare(b.created_at)),
      )
      setDraft('')
    } catch (error) {
      notify({ message: getErrorMessage(error) })
    } finally {
      setIsSending(false)
    }
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      void sendMessage()
    }
  }

  function selectRecipient(id: string) {
    selectedIdRef.current = id
    setSelectedId(id)
    setRecipientPickerOpen(false)
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <section className="app-glass-panel grid min-h-0 flex-1 grid-cols-1 grid-rows-1 overflow-hidden shadow-panel md:grid-cols-[minmax(250px,320px)_1fr]">
        <aside
          className={`min-h-0 flex-col border-b border-stone-200 md:flex md:border-b-0 md:border-r ${
            selectedId ? 'hidden' : 'flex'
          }`}
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-stone-200 px-4 py-4">
            <h2 className="font-semibold text-slate-900">Conversations</h2>
            {canStartChat ? (
              <button
                type="button"
                onClick={() => setRecipientPickerOpen(true)}
                className="app-primary-button rounded-md px-3 py-2 text-xs font-medium text-white"
              >
                New message
              </button>
            ) : null}
          </div>
          <nav aria-label="Conversations" className="min-h-0 flex-1 overflow-y-auto">
            {conversations.map(conversation => {
              const label = recipientLabel(conversation.otherId)
              const isSelected = selectedId === conversation.otherId
              return (
                <button
                  type="button"
                  key={conversation.otherId}
                  aria-label={`${label} conversation${conversation.unreadCount ? ', unread' : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => {
                    selectRecipient(conversation.otherId)
                    if (conversation.unreadCount) void markThreadRead(conversation.otherId)
                  }}
                  className={`flex w-full items-center gap-3 border-b border-stone-100 px-4 py-3 text-left transition ${
                    isSelected
                      ? 'bg-[#f2f2e8]'
                      : conversation.unreadCount
                        ? 'bg-sky-50 hover:bg-sky-100'
                        : 'hover:bg-stone-50'
                  }`}
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-semibold text-stone-700">
                    {label.slice(0, 2)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-slate-800">
                      {label}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-stone-500">
                      {conversation.latest.body}
                    </span>
                  </span>
                  {conversation.unreadCount ? (
                    <span
                      aria-label={`${conversation.unreadCount} unread messages`}
                      className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-600"
                    />
                  ) : null}
                </button>
              )
            })}
            {!isLoading && !conversations.length ? (
              <p className="px-4 py-6 text-sm text-stone-500">
                {canStartChat ? 'Start a new conversation.' : 'No conversations yet.'}
              </p>
            ) : null}
          </nav>
        </aside>

        <section
          aria-label="Message thread"
          className={`min-h-0 min-w-0 flex-col ${selectedId ? 'flex' : 'hidden md:flex'}`}
        >
          {selectedId ? (
            <>
              <header className="flex shrink-0 items-center gap-3 border-b border-stone-200 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  aria-label="Back to conversations"
                  className="rounded-md p-2 text-slate-600 hover:bg-stone-100 md:hidden"
                >
                  <ArrowLeft aria-hidden="true" className="h-5 w-5" />
                </button>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-stone-200 text-xs font-semibold text-stone-700">
                  {recipientLabel(selectedId).slice(0, 2)}
                </span>
                <h2 className="truncate text-sm font-semibold text-slate-900">
                  {recipientLabel(selectedId)}
                </h2>
              </header>

              <div
                ref={messageListRef}
                aria-live="polite"
                className="min-h-0 flex-1 overflow-y-auto bg-[#fafaf7] p-4"
              >
                <div className="flex min-h-full flex-col gap-3">
                  {selectedMessages.map(message => {
                    const isMine = message.sender_id === user.id
                    return (
                      <article
                        key={message.id}
                        className={`max-w-[85%] rounded-xl px-3 py-2 shadow-sm ${
                          isMine
                            ? 'self-end rounded-br-sm bg-pup-maroon text-white'
                            : 'self-start rounded-bl-sm border border-stone-200 bg-[#F1F5F9] text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                        <time
                          dateTime={message.created_at}
                          className={`mt-1 block text-[10px] ${
                            isMine ? 'text-right text-white/75' : 'text-stone-500'
                          }`}
                        >
                          {new Date(message.created_at).toLocaleString()}
                        </time>
                      </article>
                    )
                  })}
                  {!selectedMessages.length ? (
                    <p className="m-auto max-w-sm text-center text-sm text-stone-500">
                      Start the conversation by sending a message.
                    </p>
                  ) : null}
                </div>
              </div>

              <form
                onSubmit={event => {
                  event.preventDefault()
                  void sendMessage()
                }}
                className="flex shrink-0 items-end gap-2 border-t border-stone-200 bg-white p-3"
              >
                <label htmlFor="message-composer" className="sr-only">
                  Write a message
                </label>
                <textarea
                  id="message-composer"
                  rows={2}
                  maxLength={2000}
                  value={draft}
                  onChange={event => setDraft(event.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  placeholder="Write a message..."
                  className="min-h-10 min-w-0 flex-1 resize-y rounded-md border border-stone-300 px-3 py-2 text-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || isSending}
                  className="app-primary-button flex shrink-0 items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send aria-hidden="true" className="h-4 w-4" />
                  <span className="sr-only sm:not-sr-only">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="m-auto px-6 text-center text-sm text-stone-500">
              {isLoading ? 'Loading messages...' : 'Select a conversation to view messages.'}
            </div>
          )}
        </section>
      </section>

      {recipientPickerOpen ? (
        <div className="popup-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-message-title"
            className="popup-panel modal-panel"
            onKeyDown={event => {
              if (event.key === 'Escape') {
                event.preventDefault()
                setRecipientPickerOpen(false)
              }
            }}
          >
            <div className="modal-head">
              <h2 id="new-message-title" className="text-xl font-semibold text-slate-900">
                New message
              </h2>
              <button
                type="button"
                className="modal-close"
                aria-label="Close"
                onClick={() => setRecipientPickerOpen(false)}
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="modal-body">
              <label className="block">
                <span className="block text-sm font-medium text-slate-700">Recipient</span>
                <select
                  autoFocus
                  aria-label="Recipient"
                  defaultValue=""
                  onChange={event => {
                    if (event.target.value) selectRecipient(event.target.value)
                  }}
                  className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-pup-maroon focus:outline-none focus:ring-2 focus:ring-pup-maroon/20"
                >
                  <option value="" disabled>
                    Select a person
                  </option>
                  {profiles
                    .filter(profile => profile.id !== user.id)
                    .map(profile => (
                      <option key={profile.id} value={profile.id}>
                        {profile.student_id || profile.id}
                      </option>
                    ))}
                </select>
              </label>
            </div>
            <div className="modal-foot">
              <button
                type="button"
                onClick={() => setRecipientPickerOpen(false)}
                className="app-secondary-button rounded-md px-4 py-2 text-sm"
              >
                Cancel
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </div>
  )
}
