import OfficesFeature from '../features/offices/OfficesFeature'
import { useAuth } from '../hooks/useAuth'

export function OfficesPage() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <div className="flex h-[calc(100dvh-5.25rem)] min-h-0 flex-col gap-3 sm:h-[calc(100dvh-6.25rem)]">
      <header className="shrink-0 space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">Offices</p>
        <h1 className="text-3xl font-bold text-slate-900">Department admin chats</h1>
        <p className="max-w-2xl text-sm text-slate-600">
          Message the administrator for your college or academic unit.
        </p>
      </header>
      <OfficesFeature user={user} />
    </div>
  )
}
