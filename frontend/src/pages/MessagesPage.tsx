import MessagesFeature from '../features/messages/MessagesFeature'
import { useAuth } from '../hooks/useAuth'

export function MessagesPage() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <div className="flex h-[calc(100dvh-5.25rem)] min-h-0 flex-col gap-3 sm:h-[calc(100dvh-6.25rem)]">
      <header className="shrink-0 space-y-2">
        <h1 className="text-3xl font-bold text-slate-900">Messages</h1>
      </header>
      <MessagesFeature user={user} />
    </div>
  )
}
