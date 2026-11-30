import CalendarFeature from '../features/calendar/CalendarFeature'

export function CalendarPage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">Calendar</p>
        <h1 className="text-3xl font-bold text-slate-900">University calendar</h1>
      </header>
      <CalendarFeature />
    </div>
  )
}
