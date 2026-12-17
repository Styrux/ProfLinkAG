import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Trash2, X } from 'lucide-react'

import { useToast } from '../../components/toastContext'
import { useAuth } from '../../hooks/useAuth'
import { useAccountPlannerData } from '../../hooks/useAccountPlannerData'
import { toTitleCase } from '../../lib/name'
import { undoItem } from '../../lib/scheduleActions'
import type { WeeklyClass } from '../../types/planner'
import { HistoryPanel } from './HistoryPanel'
import { logHistory } from './scheduleHistory'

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

function WeeklyScheduleSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading weekly class schedule"
      className="overflow-x-auto rounded-xl border border-stone-200/80 bg-white shadow-panel"
    >
      <div aria-hidden="true" className="min-w-[960px] animate-pulse motion-reduce:animate-none">
        <div className="flex items-center justify-between border-b border-stone-200 bg-[#f2f2e8] px-3 py-3">
          <span className="h-7 w-24 rounded-md bg-stone-200" />
          <div className="grid justify-items-center gap-2">
            <span className="h-4 w-36 rounded bg-stone-200" />
            <span className="h-3 w-28 rounded bg-stone-100" />
          </div>
          <span className="h-7 w-32 rounded-md bg-stone-200" />
        </div>

        <div className="grid grid-cols-[52px_repeat(7,minmax(120px,1fr))]">
          <div className="border-r border-stone-200 bg-[#f2f2e8]" />
          {dayLabels.map(day => (
            <div
              key={day}
              className="grid h-12 content-center justify-items-center gap-1 border-r border-stone-200 bg-[#f2f2e8]"
            >
              <span className="h-3 w-8 rounded bg-stone-200" />
              <span className="h-3 w-5 rounded bg-stone-100" />
            </div>
          ))}
        </div>

        <div
          className="grid grid-cols-[52px_repeat(7,minmax(120px,1fr))]"
          style={{ height: 450 }}
        >
          <div className="grid content-start justify-items-end gap-7 border-r border-stone-200 px-1 pt-4">
            {Array.from({ length: 10 }, (_, index) => (
              <span key={index} className="h-2 w-7 rounded bg-stone-200" />
            ))}
          </div>
          {dayLabels.map((day, index) => (
            <div
              key={day}
              className="relative border-r border-stone-200"
              style={{
                backgroundImage:
                  'repeating-linear-gradient(to bottom, #e7e5e4 0, #e7e5e4 1px, transparent 1px, transparent 30px)',
              }}
            >
              {index % 3 !== 1 ? (
                <span
                  className={`absolute left-1 right-1 rounded-md ${
                    index % 2 ? 'top-24 h-16 bg-green-100' : 'top-14 h-20 bg-blue-100'
                  }`}
                />
              ) : null}
              {index % 2 === 0 ? (
                <span className="absolute left-1 right-1 top-52 h-14 rounded-md bg-blue-100" />
              ) : null}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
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

  return createPortal(
    <div className="popup-backdrop backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="remove-class-title"
        className="popup-panel modal-panel"
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head">
          <h2 id="remove-class-title" className="text-xl font-semibold text-slate-900">
            Remove this class?
          </h2>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>
        <div className="modal-body">
          <p className="text-sm text-slate-700">{toTitleCase(classEntry.professorName)}</p>
          <p className="mt-1 text-xs text-stone-500">
            {formattedDate} · {classEntry.startTime}–{classEntry.endTime}
          </p>
          <p className="mt-3 text-sm text-stone-600">
            Choose whether to skip this week’s class or remove the recurring class for the rest of
            the academic year.
          </p>
        </div>
        <div className="modal-foot">
          <button
            type="button"
            onClick={onRemoveThisWeek}
            className="app-secondary-button rounded-md px-4 py-2.5 text-left text-sm font-medium"
          >
            Remove for this week
          </button>
          <button
            type="button"
            onClick={onRemoveForYear}
            className="app-primary-button rounded-md px-4 py-2.5 text-left text-sm text-white"
          >
            Remove for the rest of the academic year
          </button>
          <button
            type="button"
            onClick={onClose}
            className="app-secondary-button mt-1 rounded-md px-4 py-2 text-sm"
          >
            Cancel
          </button>
        </div>
      </section>
    </div>,
    document.body,
  )
}

type UndoRemoval = {
  classEntry: WeeklyClass
  removedDate: string
}

export default function ScheduleFeature() {
  const { notify } = useToast()
  const { user } = useAuth()
  const {
    data: classes,
    setData: setClasses,
    loading: scheduleLoading,
    error: storageError,
  } = useAccountPlannerData<WeeklyClass>(
    'weekly_schedule',
    weeklyClassStorageKey,
  )
  const [weekStart, setWeekStart] = useState(() => getMonday(new Date()))
  const [removeTarget, setRemoveTarget] = useState<{
    classEntry: WeeklyClass
    date: string
  } | null>(null)

  useEffect(() => {
    if (storageError) notify({ message: storageError })
  }, [notify, storageError])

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

  async function removeForThisWeek() {
    if (!removeTarget) return
    const { classEntry, date } = removeTarget
    const saved = await setClasses(current =>
      current.map(entry =>
        entry.id === classEntry.id
          ? { ...entry, skippedDates: [...(entry.skippedDates ?? []), date] }
          : entry,
      ),
    )
    if (saved) {
      const undo = {
        classEntry,
        removedDate: date,
      }
      setRemoveTarget(null)
      const classLabel = `${toTitleCase(classEntry.professorName)}${classEntry.subjectCode ? ` (${classEntry.subjectCode})` : ''}`
      notify({
        message: `${classLabel} was removed for this week only.`,
        actionLabel: 'Undo',
        onAction: () => undoRemovalChange(undo),
      })
    }
  }

  async function removeForAcademicYear() {
    if (!removeTarget) return
    const { classEntry } = removeTarget
    const saved = await setClasses(current => current.filter(entry => entry.id !== classEntry.id))
    if (saved) {
      setRemoveTarget(null)
      const item = logHistory({
        type: 'removed',
        professorName: toTitleCase(classEntry.professorName),
        classCode: classEntry.subjectCode ?? null,
        entries: [classEntry],
      })
      const classLabel = `${toTitleCase(classEntry.professorName)}${classEntry.subjectCode ? ` (${classEntry.subjectCode})` : ''}`
      notify({
        message: `${classLabel} was removed from your recurring schedule.`,
        actionLabel: 'Undo',
        onAction: () => undoItem(item, setClasses),
      })
    }
  }

  async function undoRemovalChange(undoRemoval: UndoRemoval) {
    const saved = await setClasses(current =>
      current.map(entry =>
        entry.id === undoRemoval.classEntry.id
          ? {
              ...entry,
              skippedDates: (entry.skippedDates ?? []).filter(
                date => date !== undoRemoval.removedDate,
              ),
            }
          : entry,
      ),
    )
    if (saved) {
      const { classEntry } = undoRemoval
      const classLabel = `${toTitleCase(classEntry.professorName)}${classEntry.subjectCode ? ` (${classEntry.subjectCode})` : ''}`
      notify({ message: `Undone: ${classLabel}.` })
    }
  }

  return (
    <section className="space-y-3">
      <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        {user
          ? 'Your weekly schedule is saved to your account. Added classes appear in their weekday and timeframe; this is not an official published class timetable.'
          : (
              <>
                <a href="/login" className="font-semibold underline">
                  Sign in
                </a>{' '}
                to view and save your personal weekly schedule. This is not an official published
                class timetable.
              </>
            )}
      </p>

      {scheduleLoading ? (
        <WeeklyScheduleSkeleton />
      ) : (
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
              <HistoryPanel onUndo={item => undoItem(item, setClasses)} />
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
                    const subjectLabel = [entry.subjectCode, entry.subjectDescription]
                      .filter(Boolean)
                      .join(' — ')
                    const modalityLabel = entry.modality === 'online' ? 'Online' : 'Face to face'
                    const modalityStyles =
                      entry.modality === 'online'
                        ? {
                            card: 'border-blue-200 bg-blue-50',
                            text: 'text-blue-800',
                          }
                        : {
                            card: 'border-green-200 bg-green-50',
                            text: 'text-green-800',
                          }
                    const detailLabel = subjectLabel || toTitleCase(entry.professorName)
                    const additionalDetails = subjectLabel
                      ? `${toTitleCase(entry.professorName)} · ${modalityLabel}`
                      : modalityLabel

                    return (
                      <article
                        key={entry.id}
                        aria-label={`${subjectLabel ? `${subjectLabel}, ` : ''}${toTitleCase(entry.professorName)}, ${entry.startTime} to ${entry.endTime}, ${modalityLabel}`}
                        className={`absolute left-1 right-1 z-10 overflow-hidden rounded-md border p-1 text-[9px] leading-tight text-slate-800 shadow-sm sm:text-[10px] ${modalityStyles.card}`}
                        style={{ top, height }}
                      >
                        <p className={`truncate pr-7 font-semibold ${modalityStyles.text}`}>
                          {entry.startTime}–{entry.endTime}
                        </p>
                        <button
                          type="button"
                          aria-label={`Remove ${toTitleCase(entry.professorName)} on ${day}`}
                          title={`Remove ${toTitleCase(entry.professorName)} on ${day}`}
                          onClick={() => setRemoveTarget({ classEntry: entry, date: dateKey })}
                          className="absolute right-0.5 top-0.5 z-10 grid h-6 w-6 place-items-center rounded text-pup-maroon hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-pup-maroon"
                        >
                          <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
                        </button>
                        <p
                          className="user-text block w-full min-w-0 pr-1 font-medium"
                          title={`${detailLabel} · ${modalityLabel}`}
                        >
                          {subjectLabel || toTitleCase(entry.professorName)}
                        </p>
                        {height >= 48 ? (
                          <p
                            className={`user-text block w-full min-w-0 pr-1 ${modalityStyles.text}`}
                          >
                            {additionalDetails}
                          </p>
                        ) : null}
                      </article>
                    )
                  })}
                </div>
              )
            })}
          </div>
        </div>
      </div>
      )}

      {!scheduleLoading && user && !sortedClasses.length ? (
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
