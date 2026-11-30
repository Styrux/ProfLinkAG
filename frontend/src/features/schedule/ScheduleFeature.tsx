import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import type { WeeklyClass } from '../../types/planner'

const weeklyClassStorageKey = 'proflink.weekly-classes.v1'
const dayLabels = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const minuteHeight = 1

function timeToMinutes(time: string) {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

function formatHour(hour: number) {
  const normalized = hour % 24
  const suffix = normalized < 12 ? 'AM' : 'PM'
  const displayHour = normalized % 12 || 12
  return `${displayHour} ${suffix}`
}

export default function ScheduleFeature() {
  const [classes, setClasses, storageError] = useLocalStorageState<WeeklyClass[]>(
    weeklyClassStorageKey,
    [],
  )

  const firstClassMinute = classes.length
    ? Math.min(...classes.map(entry => timeToMinutes(entry.startTime)))
    : 7 * 60
  const lastClassMinute = classes.length
    ? Math.max(...classes.map(entry => timeToMinutes(entry.endTime)))
    : 22 * 60
  const startHour = Math.min(7, Math.floor(firstClassMinute / 60))
  const endHour = Math.max(22, Math.ceil(lastClassMinute / 60), startHour + 1)
  const startOfDay = startHour * 60
  const gridHeight = (endHour - startHour) * 60 * minuteHeight
  const hourLabels = Array.from(
    { length: endHour - startHour + 1 },
    (_, index) => startHour + index,
  )

  const sortedClasses = [...classes].sort(
    (first, second) =>
      ((first.dayOfWeek + 6) % 7) - ((second.dayOfWeek + 6) % 7) ||
      first.startTime.localeCompare(second.startTime),
  )

  function removeClass(id: string) {
    setClasses(classes.filter(entry => entry.id !== id))
  }

  return (
    <section className="space-y-4">
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Personal browser-saved schedule. Added classes appear in their weekday and timeframe; this
        is not an official published class timetable.
      </p>

      {storageError ? (
        <p role="alert" className="text-sm text-red-700">
          {storageError}
        </p>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-stone-200 bg-white shadow-sm">
        <div className="min-w-[960px]">
          <div className="grid grid-cols-[64px_repeat(7,minmax(120px,1fr))] border-b border-stone-200 bg-[#f2f2e8]">
            <div className="border-r border-stone-200 px-2 py-3 text-center text-[10px] font-medium uppercase text-stone-500">
              Time
            </div>
            {dayLabels.map(day => (
              <div
                key={day}
                className="border-r border-stone-200 px-2 py-3 text-center text-xs font-semibold text-slate-700"
              >
                {day}
              </div>
            ))}
          </div>

          <div
            className="grid grid-cols-[64px_repeat(7,minmax(120px,1fr))]"
            style={{ height: gridHeight }}
          >
            <div className="relative border-r border-stone-200">
              {hourLabels.map(hour => (
                <span
                  key={hour}
                  className="absolute right-2 -translate-y-1/2 text-[10px] text-stone-500"
                  style={{ top: (hour - startHour) * 60 * minuteHeight }}
                >
                  {formatHour(hour)}
                </span>
              ))}
            </div>

            {dayLabels.map((day, index) => {
              const dayOfWeek = (index + 1) % 7
              const dayClasses = sortedClasses.filter(entry => entry.dayOfWeek === dayOfWeek)

              return (
                <div
                  key={day}
                  aria-label={`${day} classes`}
                  className="relative border-r border-stone-200"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(to bottom, #e7e5e4 0, #e7e5e4 1px, transparent 1px, transparent 60px)',
                  }}
                >
                  {dayClasses.map(entry => {
                    const start = timeToMinutes(entry.startTime)
                    const end = timeToMinutes(entry.endTime)
                    const top = Math.max(0, (start - startOfDay) * minuteHeight)
                    const height = Math.max(42, (end - start) * minuteHeight)

                    return (
                      <article
                        key={entry.id}
                        aria-label={`${entry.professorName}, ${entry.startTime} to ${entry.endTime}`}
                        className="group absolute left-1 right-1 z-10 overflow-hidden rounded-md border border-pup-maroon/20 bg-[#f8e9eb] p-1.5 text-[10px] leading-tight text-slate-800 shadow-sm sm:p-2 sm:text-xs"
                        style={{ top, height }}
                      >
                        <p className="font-semibold text-pup-maroon">
                          {entry.startTime}–{entry.endTime}
                        </p>
                        <p className="mt-1 truncate font-medium">{entry.professorName}</p>
                        <p className="mt-0.5 truncate text-stone-600">
                          {entry.modality === 'online' ? 'Online' : 'Face to face'}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${entry.professorName} on ${day}`}
                          onClick={() => removeClass(entry.id)}
                          className="mt-1 text-[10px] font-medium text-pup-maroon underline sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                        >
                          Remove
                        </button>
                      </article>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {!sortedClasses.length ? (
        <p className="rounded-lg border border-dashed border-stone-300 bg-white px-6 py-8 text-center text-sm text-stone-600">
          Your weekly timetable is empty. Add a professor and timeframe from the directory to see
          the class appear here.
        </p>
      ) : null}
    </section>
  )
}
