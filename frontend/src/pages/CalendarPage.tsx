import CalendarFeature from '../features/calendar/CalendarFeature'

export function CalendarPage() {
  return (
    <div className="app-glass-panel mx-auto w-full max-w-[1400px] space-y-6 p-4 sm:p-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">Calendar</p>
        <h1 className="text-3xl font-bold text-slate-900">University calendar</h1>
      </header>
      <CalendarFeature />
    </div>
  )
}
