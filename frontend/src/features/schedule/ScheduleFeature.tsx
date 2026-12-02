import { useState } from 'react'

import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import type { WeeklyClass } from '../../types/planner'

const weeklyClassStorageKey = 'proflink.weekly-classes.v1'
const dayLabels = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const minuteHeight = 0.5

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getMonday(date: Date) {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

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

function RemoveScheduleDialog({
  classEntry,
  date,
  onClose,
  onRemoveThisWeek,
  onRemoveForYear,
}: {
  classEntry: WeeklyClass
  date: string
  onClose: () => void
  onRemoveThisWeek: () => void
  onRemoveForYear: () => void
}) {
  const [year, month, day] = date.split('-').map(Number)
  const formattedDate = new Date(year, month - 1, day).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="remove-class-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <h2 id="remove-class-title" className="text-xl font-semibold text-slate-900">
          Remove this class?
        </h2>
        <p className="mt-2 text-sm text-slate-700">{classEntry.professorName}</p>
        <p className="mt-1 text-xs text-stone-500">
          {formattedDate} · {classEntry.startTime}–{classEntry.endTime}
        </p>
        <p className="mt-3 text-sm text-stone-600">
          Choose whether to skip this week’s class or remove the recurring class for the rest of the
          academic year.
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            onClick={onRemoveThisWeek}
            className="rounded-md border border-stone-300 px-4 py-2.5 text-left text-sm font-medium text-slate-800 hover:bg-stone-50"
          >
            Remove for this week
          </button>
          <button
            type="button"
            onClick={onRemoveForYear}
            className="rounded-md bg-pup-maroon px-4 py-2.5 text-left text-sm font-medium text-white hover:bg-[#690000]"
          >
            Remove for the rest of the academic year
          </button>
          <button
            type="button"
            onClick={onClose}
            className="mt-1 rounded-md px-4 py-2 text-sm text-stone-600 hover:bg-stone-100"
          >
            Cancel
          </button>
        </div>
      </section>
    </div>
  )
}

type UndoRemoval = {
  classEntry: WeeklyClass
  originalIndex: number
  removedDate: string | null
  message: string
}

export default function ScheduleFeature() {
  const [classes, setClasses, storageError] = useLocalStorageState<WeeklyClass[]>(
    weeklyClassStorageKey,
    [],
  )
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [removeTarget, setRemoveTarget] = useState<{
    classEntry: WeeklyClass
    date: string
  } | null>(null)
  const [undoRemoval, setUndoRemoval] = useState<UndoRemoval | null>(null)

  const weekDates = dayLabels.map((_, index) => {
    const date = new Date(weekStart)
    date.setDate(weekStart.getDate() + index)
    return date
  })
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
  const weekLabel = `${weekDates[0].toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  })} – ${weekDates[6].toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`

  function shiftWeek(amount: number) {
    setWeekStart(current => {
      const next = new Date(current)
      next.setDate(next.getDate() + amount * 7)
      return next
    })
  }

  function removeForThisWeek() {
    if (!removeTarget) return
    const { classEntry, date } = removeTarget
    const originalIndex = classes.findIndex(entry => entry.id === classEntry.id)
    const updatedClasses = classes.map(entry =>
      entry.id === classEntry.id
        ? { ...entry, skippedDates: [...(entry.skippedDates ?? []), date] }
        : entry,
    )
    if (setClasses(updatedClasses)) {
      setUndoRemoval({
        classEntry,
        originalIndex,
        removedDate: date,
        message: `${classEntry.professorName} was removed for this week only.`,
      })
      setRemoveTarget(null)
    }
  }

  function removeForAcademicYear() {
    if (!removeTarget) return
    const originalIndex = classes.findIndex(entry => entry.id === removeTarget.classEntry.id)
    const updatedClasses = classes.filter(entry => entry.id !== removeTarget.classEntry.id)
    if (setClasses(updatedClasses)) {
      setUndoRemoval({
        classEntry: removeTarget.classEntry,
        originalIndex,
        removedDate: null,
        message: `${removeTarget.classEntry.professorName} was removed from your recurring schedule.`,
      })
      setRemoveTarget(null)
    }
  }

  function undoRemovalChange() {
    if (!undoRemoval) return

    if (undoRemoval.removedDate) {
      const restoredClasses = classes.map(entry =>
        entry.id === undoRemoval.classEntry.id
          ? {
              ...entry,
              skippedDates: (entry.skippedDates ?? []).filter(
                date => date !== undoRemoval.removedDate,
              ),
            }
          : entry,
      )
      if (setClasses(restoredClasses)) setUndoRemoval(null)
      return
    }

    if (classes.some(entry => entry.id === undoRemoval.classEntry.id)) {
      setUndoRemoval(null)
      return
    }

    const restoredClasses = [...classes]
    restoredClasses.splice(
      Math.min(undoRemoval.originalIndex, restoredClasses.length),
      0,
      undoRemoval.classEntry,
    )
    if (setClasses(restoredClasses)) setUndoRemoval(null)
  }

  return (
    <section className="space-y-3">
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Personal browser-saved schedule. Added classes appear in their weekday and timeframe; this
        is not an official published class timetable.
      </p>

      {storageError ? (
        <p role="alert" className="text-sm text-red-700">
          {storageError}
        </p>
      ) : null}
      {undoRemoval ? (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900"
        >
          <span>{undoRemoval.message}</span>
          <button
            type="button"
            onClick={undoRemovalChange}
            className="rounded px-2 py-1 font-semibold text-green-900 underline hover:bg-green-100"
          >
            Undo
          </button>
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-xl border border-stone-200/80 bg-white shadow-panel">
        <div className="min-w-[960px]">
          <header className="flex items-center justify-between gap-3 border-b border-stone-200 bg-[#f2f2e8] px-3 py-2">
            <button
              type="button"
              onClick={() => shiftWeek(-1)}
              className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
            >
              Previous week
            </button>
            <div className="text-center">
              <h2 className="text-sm font-semibold text-slate-800">Weekly class schedule</h2>
              <p className="text-[11px] text-stone-500">{weekLabel}</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setWeekStart(getMonday(new Date()))}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
              >
                This week
              </button>
              <button
                type="button"
                onClick={() => shiftWeek(1)}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
              >
                Next week
              </button>
            </div>
          </header>

          <div className="grid grid-cols-[52px_repeat(7,minmax(120px,1fr))] border-b border-stone-200">
            <div className="border-r border-stone-200 px-1 py-2 text-center text-[9px] font-medium uppercase text-stone-500">
              Time
            </div>
            {dayLabels.map((day, index) => {
              const date = weekDates[index]
              const isToday = toDateKey(date) === toDateKey(new Date())
              return (
                <div
                  key={day}
                  className={`border-r border-stone-200 px-1 py-1.5 text-center ${
                    isToday ? 'bg-pup-maroon text-white' : 'bg-[#f2f2e8] text-slate-700'
                  }`}
                >
                  <span className="block text-[10px] font-semibold">{day.slice(0, 3)}</span>
                  <span className="block text-[10px]">{date.getDate()}</span>
                </div>
              )
            })}
          </div>

          <div
            className="grid grid-cols-[52px_repeat(7,minmax(120px,1fr))]"
            style={{ height: gridHeight }}
          >
            <div className="relative border-r border-stone-200">
              {hourLabels.map(hour => (
                <span
                  key={hour}
                  className="absolute right-1 -translate-y-1/2 text-[9px] leading-none text-stone-500"
                  style={{ top: (hour - startHour) * 60 * minuteHeight }}
                >
                  {formatHour(hour)}
                </span>
              ))}
            </div>

            {dayLabels.map((day, index) => {
              const date = weekDates[index]
              const dateKey = toDateKey(date)
              const dayOfWeek = date.getDay()
              const dayClasses = sortedClasses.filter(
                entry => entry.dayOfWeek === dayOfWeek && !entry.skippedDates?.includes(dateKey),
              )

              return (
                <div
                  key={day}
                  aria-label={`${day} classes`}
                  className="relative border-r border-stone-200"
                  style={{
                    backgroundImage:
                      'repeating-linear-gradient(to bottom, #e7e5e4 0, #e7e5e4 1px, transparent 1px, transparent 30px)',
                  }}
                >
                  {dayClasses.map(entry => {
                    const start = timeToMinutes(entry.startTime)
                    const end = timeToMinutes(entry.endTime)
                    const top = Math.max(0, (start - startOfDay) * minuteHeight)
                    const height = Math.max(34, (end - start) * minuteHeight)

                    return (
                      <article
                        key={entry.id}
                        aria-label={`${entry.professorName}, ${entry.startTime} to ${entry.endTime}`}
                        className="group absolute left-1 right-1 z-10 overflow-hidden rounded-md border border-pup-maroon/20 bg-[#f8e9eb] p-1 text-[9px] leading-tight text-slate-800 shadow-sm sm:text-[10px]"
                        style={{ top, height }}
                      >
                        <p className="truncate font-semibold text-pup-maroon">
                          {entry.startTime}–{entry.endTime}
                        </p>
                        <p className="truncate font-medium">{entry.professorName}</p>
                        <p className="truncate text-stone-600">
                          {entry.modality === 'online' ? 'Online' : 'Face to face'}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${entry.professorName} on ${day}`}
                          onClick={() => setRemoveTarget({ classEntry: entry, date: dateKey })}
                          className="mt-0.5 text-[9px] font-medium text-pup-maroon underline sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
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
        <p className="rounded-lg border border-dashed border-stone-300 bg-white px-4 py-4 text-center text-xs text-stone-600">
          Your weekly timetable is empty. Add a professor and timeframe from the directory to see
          the class appear here.
        </p>
      ) : null}

      {removeTarget ? (
        <RemoveScheduleDialog
          classEntry={removeTarget.classEntry}
          date={removeTarget.date}
          onClose={() => setRemoveTarget(null)}
          onRemoveThisWeek={removeForThisWeek}
          onRemoveForYear={removeForAcademicYear}
        />
      ) : null}
    </section>
  )
}
