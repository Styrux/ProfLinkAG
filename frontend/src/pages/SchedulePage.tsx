import ScheduleFeature from '../features/schedule/ScheduleFeature'

export function SchedulePage() {
  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">Schedule Builder</p>
        <h1 className="text-3xl font-bold text-slate-900">Weekly class schedule</h1>
      </header>
      <ScheduleFeature />
    </div>
  )
}
