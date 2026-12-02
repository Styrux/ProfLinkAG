import { useMemo, useState, type FormEvent } from 'react'

import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import type { ClassModality, PlannerEvent, WeeklyClass } from '../../types/planner'

const plannerEventStorageKey = 'proflink.calendar-events.v1'
const weeklyClassStorageKey = 'proflink.weekly-classes.v1'
const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getMonthDays(month: Date) {
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7
  const start = new Date(month.getFullYear(), month.getMonth(), 1 - mondayOffset)
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    return date
  })
}

function formatSelectedDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

function AddCalendarItemDialog({
  date,
  onClose,
  onSave,
}: {
  date: string
  onClose: () => void
  onSave: (item: PlannerEvent) => void
}) {
  const [category, setCategory] = useState<'class' | 'university'>('class')
  const [title, setTitle] = useState('')
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [modality, setModality] = useState<ClassModality>('in-person')
  const [error, setError] = useState<string | null>(null)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (startTime >= endTime) {
      setError('End time must be later than start time.')
      return
    }

    onSave({
      id: crypto.randomUUID(),
      category,
      date,
      title: title.trim(),
      startTime,
      endTime,
      modality: category === 'class' ? modality : null,
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-calendar-item-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <h2 id="add-calendar-item-title" className="text-xl font-semibold text-slate-900">
          Add to {formatSelectedDate(date)}
        </h2>
        <p className="mt-1 text-xs text-stone-500">
          This entry is saved only in this browser; it is not an official university calendar feed.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            Entry type
            <select
              value={category}
              onChange={event => setCategory(event.target.value as 'class' | 'university')}
              className="h-10 rounded-md border border-stone-300 bg-white px-3 outline-none focus:border-pup-maroon"
            >
              <option value="class">My class</option>
              <option value="university">University event</option>
            </select>
          </label>

          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            {category === 'class' ? 'Class name' : 'Event name'}
            <input
              required
              value={title}
              onChange={event => setTitle(event.target.value)}
              placeholder={
                category === 'class' ? 'e.g. Information Technology' : 'e.g. University holiday'
              }
              className="h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              Starts
              <input
                type="time"
                required
                value={startTime}
                onChange={event => setStartTime(event.target.value)}
                className="h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
              />
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              Ends
              <input
                type="time"
                required
                value={endTime}
                onChange={event => setEndTime(event.target.value)}
                className="h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
              />
            </label>
          </div>

          {category === 'class' ? (
            <fieldset>
              <legend className="mb-2 text-sm font-medium text-slate-700">Class format</legend>
              <div className="flex gap-4 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="calendar-modality"
                    checked={modality === 'in-person'}
                    onChange={() => setModality('in-person')}
                    className="accent-pup-maroon"
                  />
                  Face to face
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="calendar-modality"
                    checked={modality === 'online'}
                    onChange={() => setModality('online')}
                    className="accent-pup-maroon"
                  />
                  Online
                </label>
              </div>
            </fieldset>
          ) : null}

          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border border-stone-300 px-4 py-2 text-sm text-slate-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-pup-maroon px-4 py-2 text-sm font-medium text-white hover:bg-[#690000]"
            >
              Save entry
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function CalendarFeature() {
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(today))
  const [weeklyClasses, , weeklyStorageError] = useLocalStorageState<WeeklyClass[]>(
    weeklyClassStorageKey,
    [],
  )
  const [events, setEvents, eventStorageError] = useLocalStorageState<PlannerEvent[]>(
    plannerEventStorageKey,
    [],
  )
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const todayKey = toDateKey(today)
  const monthDays = useMemo(() => getMonthDays(month), [month])
  const selectedDateObject = useMemo(() => {
    const [year, monthNumber, day] = selectedDate.split('-').map(Number)
    return new Date(year, monthNumber - 1, day)
  }, [selectedDate])
  const scheduledForSelectedDate = weeklyClasses.filter(
    entry =>
      entry.dayOfWeek === selectedDateObject.getDay() &&
      !entry.skippedDates?.includes(selectedDate),
  )
  const eventsForSelectedDate = events.filter(entry => entry.date === selectedDate)

  function saveEvent(item: PlannerEvent) {
    if (setEvents([...events, item])) setIsDialogOpen(false)
  }

  function removeEvent(id: string) {
    setEvents(events.filter(entry => entry.id !== id))
  }

  function shiftMonth(amount: number) {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Personal entries and university events added here are stored in this browser only. They are
        not synced to or verified against a university database.
      </p>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.8fr)]">
        <section className="rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-semibold text-slate-900">
                {month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
              </h2>
              <p className="mt-1 text-xs text-stone-500">Today is highlighted</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Previous month"
                onClick={() => shiftMonth(-1)}
                className="rounded-md border border-stone-300 px-3 py-2 text-sm text-slate-700 hover:bg-stone-50"
              >
                ‹
              </button>
              <button
                type="button"
                onClick={() => {
                  setMonth(new Date(today.getFullYear(), today.getMonth(), 1))
                  setSelectedDate(todayKey)
                }}
                className="rounded-md border border-stone-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-stone-50"
              >
                Today
              </button>
              <button
                type="button"
                aria-label="Next month"
                onClick={() => shiftMonth(1)}
                className="rounded-md border border-stone-300 px-3 py-2 text-sm text-slate-700 hover:bg-stone-50"
              >
                ›
              </button>
            </div>
          </div>

          <section aria-label="Calendar month" className="grid grid-cols-7">
            {weekdays.map(day => (
              <div
                key={day}
                className="border-b border-stone-200 px-1 py-2 text-center text-[11px] font-semibold text-stone-500 sm:text-xs"
              >
                <span className="sm:hidden">{day.slice(0, 1)}</span>
                <span className="hidden sm:inline">{day.slice(0, 3)}</span>
              </div>
            ))}

            {monthDays.map(date => {
              const dateKey = toDateKey(date)
              const isCurrentMonth = date.getMonth() === month.getMonth()
              const isToday = dateKey === todayKey
              const isSelected = dateKey === selectedDate
              const hasWeeklyClass = weeklyClasses.some(
                entry =>
                  entry.dayOfWeek === date.getDay() && !entry.skippedDates?.includes(dateKey),
              )
              const hasEvent = events.some(entry => entry.date === dateKey)

              return (
                <button
                  type="button"
                  key={dateKey}
                  aria-label={date.toLocaleDateString(undefined, {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDate(dateKey)}
                  className={`relative flex min-h-12 flex-col items-center justify-start gap-1 border-b border-r border-stone-100 py-2 text-xs transition sm:min-h-[68px] sm:py-2.5 ${
                    isSelected ? 'bg-[#f8f2e7]' : 'bg-white hover:bg-stone-50'
                  } ${isCurrentMonth ? 'text-slate-800' : 'text-stone-300'}`}
                >
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full ${
                      isToday ? 'bg-pup-maroon font-semibold text-white' : ''
                    }`}
                  >
                    {date.getDate()}
                  </span>
                  {hasWeeklyClass || hasEvent ? (
                    <span className="flex gap-1" aria-hidden="true">
                      {hasWeeklyClass ? (
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                      ) : null}
                      {hasEvent ? <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> : null}
                    </span>
                  ) : null}
                </button>
              )
            })}
          </section>
          <div className="mt-4 flex flex-wrap gap-4 text-xs text-stone-600">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-blue-600" /> Weekly class
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-500" /> Calendar entry
            </span>
          </div>
        </section>

        <section className="rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {formatSelectedDate(selectedDate)}
              </h2>
              <p className="mt-1 text-xs text-stone-500">Your classes and saved events</p>
            </div>
            <button
              type="button"
              onClick={() => setIsDialogOpen(true)}
              className="shrink-0 rounded-md bg-pup-maroon px-3 py-2 text-xs font-medium text-white hover:bg-[#690000]"
            >
              Add entry
            </button>
          </div>

          {weeklyStorageError || eventStorageError ? (
            <p role="alert" className="mt-4 text-sm text-red-700">
              {weeklyStorageError ?? eventStorageError}
            </p>
          ) : null}

          <div className="mt-5 space-y-3">
            {scheduledForSelectedDate.map(entry => (
              <article
                key={entry.id}
                className="rounded-lg border border-blue-100 bg-blue-50/70 p-3"
              >
                <p className="text-xs font-semibold text-blue-900">
                  {entry.startTime}–{entry.endTime} · Weekly class
                </p>
                <p className="mt-1 text-sm font-medium text-slate-800">{entry.professorName}</p>
                <p className="mt-1 text-xs text-stone-600">
                  {entry.modality === 'online' ? 'Online' : 'Face to face'}
                </p>
              </article>
            ))}

            {eventsForSelectedDate.map(entry => (
              <article
                key={entry.id}
                className={`rounded-lg border p-3 ${
                  entry.category === 'university'
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-blue-100 bg-blue-50/70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-700">
                      {entry.startTime}–{entry.endTime} ·{' '}
                      {entry.category === 'university' ? 'University event' : 'Class'}
                    </p>
                    <p className="mt-1 text-sm font-medium text-slate-800">{entry.title}</p>
                    {entry.modality ? (
                      <p className="mt-1 text-xs text-stone-600">
                        {entry.modality === 'online' ? 'Online' : 'Face to face'}
                      </p>
                    ) : null}
                  </div>
                  <button
                    type="button"
                    aria-label={`Remove ${entry.title}`}
                    onClick={() => removeEvent(entry.id)}
                    className="text-xs font-medium text-stone-500 hover:text-red-700"
                  >
                    Remove
                  </button>
                </div>
              </article>
            ))}

            {scheduledForSelectedDate.length === 0 && eventsForSelectedDate.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-200 px-4 py-8 text-center text-sm text-stone-500">
                Nothing planned for this day yet.
              </p>
            ) : null}
          </div>
        </section>
      </div>

      {isDialogOpen ? (
        <AddCalendarItemDialog
          date={selectedDate}
          onClose={() => setIsDialogOpen(false)}
          onSave={saveEvent}
        />
      ) : null}
    </div>
  )
}
