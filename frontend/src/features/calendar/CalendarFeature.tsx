import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

import { useToast } from '../../components/toastContext'
import { useAuth } from '../../hooks/useAuth'
import { useAccountPlannerData } from '../../hooks/useAccountPlannerData'
import {
  getCalendarEntryTypeLabel,
  type CalendarEntryType,
  type ClassModality,
  type PlannerEvent,
  type WeeklyClass,
} from '../../types/planner'
import { ENTRY_TYPES } from '../../types/calendarEntries'
import {
  createSharedCalendarEvent,
  deleteSharedCalendarEvent,
  fetchSharedCalendarEvents,
  updateSharedCalendarEvent,
  type SharedCalendarEvent,
} from '../../api/calendar'
import { getSupabaseClient } from '../../lib/supabase'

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

function formatShortDate(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function formatTime12Hour(time: string | null) {
  if (!time) return null
  const [hoursText, minutes] = time.split(':')
  const hours = Number(hoursText)
  if (!Number.isInteger(hours) || hours < 0 || hours > 23 || !minutes) return time
  return `${hours % 12 || 12}:${minutes.slice(0, 2)} ${hours < 12 ? 'AM' : 'PM'}`
}

function normalizePlannerEvent(
  event: PlannerEvent,
  sessionUserId?: string,
  isAdmin = false,
): PlannerEvent {
  const legacy = event as PlannerEvent & {
    category?: string
    date?: string
    endDate?: string
    notes?: string | null
    isAllDay?: boolean
  }
  const startDate = legacy.startDate ?? legacy.date ?? ''
  const entryType: CalendarEntryType = 'personal'
  const createdBy = legacy.createdBy ?? legacy.owner ?? sessionUserId ?? null
  return {
    id: legacy.id,
    startDate,
    endDate: legacy.endDate ?? startDate,
    entryType,
    isAllDay: legacy.isAllDay ?? false,
    title: legacy.title,
    startTime: legacy.startTime ?? null,
    endTime: legacy.endTime ?? null,
    notes: legacy.notes ?? null,
    modality: legacy.modality ?? null,
    createdBy,
    owner: legacy.owner ?? null,
    canEdit:
      (entryType === 'personal' && createdBy === sessionUserId) ||
      (entryType !== 'personal' && isAdmin),
  }
}

function AddCalendarItemDialog({
  date,
  initialEvent,
  isAdmin,
  onClose,
  onSave,
}: {
  date: string
  initialEvent?: PlannerEvent
  isAdmin: boolean
  onClose: () => void
  onSave: (item: PlannerEvent, editing: boolean) => Promise<boolean>
}) {
  const { notify } = useToast()
  const [startDate, setStartDate] = useState(initialEvent?.startDate ?? date)
  const [entryType, setEntryType] = useState<CalendarEntryType>(
    initialEvent?.entryType ?? (isAdmin ? 'university' : 'personal'),
  )
  const [endDate, setEndDate] = useState(initialEvent?.endDate ?? date)
  const [isAllDay, setIsAllDay] = useState(initialEvent?.isAllDay ?? false)
  const [title, setTitle] = useState(initialEvent?.title ?? '')
  const [startTime, setStartTime] = useState(initialEvent?.startTime ?? '')
  const [endTime, setEndTime] = useState(initialEvent?.endTime ?? '')
  const [notes, setNotes] = useState(initialEvent?.notes ?? '')
  const [modality, setModality] = useState<ClassModality | null>(
    initialEvent?.modality ?? (entryType === 'personal' ? 'in-person' : null),
  )
  const [saving, setSaving] = useState(false)
  const multiDay = endDate > startDate
  const timesDisabled = isAllDay || multiDay

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (endDate < startDate) {
      notify({ message: 'End date cannot be before start date.' })
      return
    }

    if (!timesDisabled && (!startTime || !endTime || startTime >= endTime)) {
      notify({ message: 'Enter times with the end later than the start.' })
      return
    }

    setSaving(true)
    try {
      const saved = await onSave({
        id: initialEvent?.id ?? crypto.randomUUID(),
        startDate,
        endDate,
        entryType,
        isAllDay: isAllDay || multiDay,
        title: title.trim(),
        startTime: timesDisabled ? null : startTime || null,
        endTime: timesDisabled ? null : endTime || null,
        notes: notes.trim() || null,
        modality: entryType === 'personal' ? modality : null,
        createdBy: initialEvent?.createdBy ?? initialEvent?.owner ?? null,
        owner: initialEvent?.owner ?? initialEvent?.createdBy ?? null,
      }, initialEvent !== undefined)
      if (saved) onClose()
    } finally {
      setSaving(false)
    }
  }

  return createPortal(
    <div className="popup-backdrop backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-calendar-item-title"
        className="popup-panel modal-panel"
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head">
          <h2 id="add-calendar-item-title" className="text-xl font-semibold text-slate-900">
            {initialEvent ? 'Edit calendar entry' : `Add to ${formatSelectedDate(startDate)}`}
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Personal entries are saved to your account. Entries created by an administrator are
            shared with everyone.
          </p>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>

        <form className="contents" onSubmit={handleSubmit}>
          <div className="modal-body grid gap-4">
            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              Entry type
              {isAdmin && initialEvent?.entryType !== 'personal' ? (
                <select
                  autoFocus={!initialEvent}
                  value={entryType}
                  onChange={event => setEntryType(event.target.value as CalendarEntryType)}
                  className="h-10 rounded-md border border-stone-300 bg-white px-3 outline-none focus:border-pup-maroon"
                >
                  <option value="university">University event</option>
                  <option value="holiday">Holiday</option>
                  <option value="exam">Examination</option>
                  <option value="enrollment">Enrollment period</option>
                  <option value="other">Other</option>
                </select>
              ) : (
                <span>Personal</span>
              )}
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              {entryType === 'personal' ? 'Entry name' : 'Event name'}
              <input
                required
                maxLength={100}
                value={title}
                onChange={event => setTitle(event.target.value)}
                className="user-text h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
                placeholder={entryType === 'personal' ? 'e.g. Study session' : 'Event name'}
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              Start date
              <input
                type="date"
                required
                value={startDate}
                onChange={event => {
                  const nextStartDate = event.target.value
                  setStartDate(nextStartDate)
                  if (endDate < nextStartDate) setEndDate(nextStartDate)
                  if (endDate > nextStartDate) setIsAllDay(true)
                }}
                className="h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              End date
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={event => {
                  setEndDate(event.target.value)
                  if (event.target.value > startDate) setIsAllDay(true)
                }}
                className="h-10 rounded-md border border-stone-300 px-3 outline-none focus:border-pup-maroon"
              />
            </label>

            <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={isAllDay || multiDay}
                disabled={multiDay}
                onChange={event => setIsAllDay(event.target.checked)}
                className="accent-pup-maroon"
              />
              All day
            </label>

            {!timesDisabled ? (
              <div className="time-grid">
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
            ) : null}

            <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              Notes
              <textarea
                value={notes}
                onChange={event => setNotes(event.target.value)}
                maxLength={500}
                className="user-text min-h-20 rounded-md border border-stone-300 px-3 py-2 outline-none focus:border-pup-maroon"
                rows={3}
              />
            </label>

            {entryType === 'personal' ? (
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
          </div>
          <div className="modal-foot">
            <button
              type="button"
              onClick={onClose}
              className="app-secondary-button rounded-md px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="app-primary-button rounded-md px-4 py-2 text-sm font-medium text-white"
            >
              {saving ? 'Saving…' : 'Save entry'}
            </button>
          </div>
        </form>
      </section>
    </div>,
    document.body,
  )
}

function UniversityCalendarSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading university calendar"
      className="grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(260px,0.8fr)]"
    >
      <section
        aria-hidden="true"
        className="rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel animate-pulse motion-reduce:animate-none sm:p-6"
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <div className="grid gap-2">
            <span className="h-6 w-40 rounded bg-stone-200" />
            <span className="h-3 w-24 rounded bg-stone-100" />
          </div>
          <span className="h-9 w-28 rounded-md bg-stone-100" />
        </div>

        <div className="grid grid-cols-7">
          {weekdays.map(day => (
            <span key={day} className="h-8 border-b border-stone-200 bg-stone-100/70" />
          ))}
          {Array.from({ length: 42 }, (_, index) => (
            <span
              key={index}
              className="flex min-h-12 items-start justify-center border-b border-r border-stone-100 py-2.5 sm:min-h-[68px]"
            >
              <span className="h-6 w-6 rounded-full bg-stone-100" />
            </span>
          ))}
        </div>
        <div className="mt-4 flex gap-4">
          <span className="h-3 w-24 rounded bg-stone-100" />
          <span className="h-3 w-28 rounded bg-stone-100" />
        </div>
      </section>

      <section
        aria-hidden="true"
        className="rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel animate-pulse motion-reduce:animate-none sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="grid gap-2">
            <span className="h-5 w-44 rounded bg-stone-200" />
            <span className="h-3 w-32 rounded bg-stone-100" />
          </div>
          <span className="h-8 w-20 rounded-md bg-stone-200" />
        </div>
        <div className="mt-5 grid gap-3">
          <span className="h-20 rounded-lg border border-blue-100 bg-blue-50/70" />
          <span className="h-20 rounded-lg border border-amber-100 bg-amber-50/70" />
          <span className="h-20 rounded-lg border border-blue-100 bg-blue-50/70" />
        </div>
      </section>
    </div>
  )
}

export default function CalendarFeature() {
  const { notify } = useToast()
  const { user, supabaseUser, isLoading: authLoading } = useAuth()
  const sessionUserId = supabaseUser?.id
  const isAdmin = supabaseUser?.app_metadata?.role === 'admin'
  const today = new Date()
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1))
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(today))
  const {
    data: weeklyClasses,
    loading: weeklyLoading,
    error: weeklyStorageError,
  } = useAccountPlannerData<WeeklyClass>(
    'weekly_schedule',
    weeklyClassStorageKey,
  )
  const {
    data: events,
    setData: setEvents,
    loading: eventsLoading,
    error: eventStorageError,
  } = useAccountPlannerData<PlannerEvent>(
    'calendar_entries',
    plannerEventStorageKey,
  )
  const [sharedEvents, setSharedEvents] = useState<SharedCalendarEvent[]>([])
  const [sharedEventsLoading, setSharedEventsLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingEvent, setEditingEvent] = useState<
    (PlannerEvent & { isShared?: boolean }) | null
  >(null)

  useEffect(() => {
    const storageError = weeklyStorageError ?? eventStorageError
    if (storageError) notify({ message: storageError })
  }, [eventStorageError, notify, weeklyStorageError])

  useEffect(() => {
    let active = true
    const loadSharedEvents = async () => {
      try {
        const nextEvents = await fetchSharedCalendarEvents(sessionUserId, isAdmin)
        if (active) setSharedEvents(nextEvents)
      } catch (error) {
        if (active) {
          notify({
            message: `Could not load shared calendar events: ${
              error instanceof Error ? error.message : 'Unexpected error.'
            }`,
          })
        }
      } finally {
        if (active) setSharedEventsLoading(false)
      }
    }

    void loadSharedEvents()

    try {
      const supabase = getSupabaseClient()
      const channel = supabase
        .channel('shared-calendar-events')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'calendar_events' },
          () => void loadSharedEvents(),
        )
        .subscribe()

      return () => {
        active = false
        void supabase.removeChannel(channel)
      }
    } catch (error) {
      notify({
        message: `Could not subscribe to shared calendar events: ${
          error instanceof Error ? error.message : 'Unexpected error.'
        }`,
      })
      return () => {
        active = false
      }
    }
  }, [isAdmin, notify, sessionUserId])

  const todayKey = toDateKey(today)
  const normalizedEvents = useMemo(
    () => events.map(event => normalizePlannerEvent(event, sessionUserId, isAdmin)),
    [events, isAdmin, sessionUserId],
  )
  const sessionSharedEvents = useMemo(
    () =>
      sharedEvents.map(entry => ({
        ...entry,
        canEdit:
          (entry.entryType === 'personal' && entry.createdBy === sessionUserId) ||
          (entry.entryType !== 'personal' && isAdmin),
      })),
    [isAdmin, sessionUserId, sharedEvents],
  )
  const calendarEvents: Array<(PlannerEvent & { isShared: false }) | SharedCalendarEvent> = [
    ...normalizedEvents.map(entry => ({ ...entry, isShared: false as const })),
    ...sessionSharedEvents,
  ]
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
  const eventsForSelectedDate = calendarEvents.filter(
    entry => entry.startDate <= selectedDate && entry.endDate >= selectedDate,
  )
  const calendarLoading = authLoading || weeklyLoading || eventsLoading || sharedEventsLoading

  async function saveEvent(item: PlannerEvent, editing: boolean): Promise<boolean> {
    if (editing) {
      const canEdit =
        (item.entryType === 'personal' && item.createdBy === sessionUserId) ||
        (item.entryType !== 'personal' && isAdmin)
      if (!canEdit) return false
      const isSharedEvent = sharedEvents.some(entry => entry.id === item.id)
      if (!isSharedEvent) {
        return setEvents(current => current.map(entry => (entry.id === item.id ? item : entry)))
      }
      if (!sessionUserId) return false
      try {
        const updatedEvent = await updateSharedCalendarEvent(item, sessionUserId, isAdmin)
        if (!updatedEvent) {
          notify({ message: 'Nothing was changed. Check your permissions.' })
          return false
        }
        setSharedEvents(current =>
          current.map(entry => (entry.id === updatedEvent.id ? updatedEvent : entry)),
        )
        notify({ message: 'Calendar entry updated.' })
        return true
      } catch (error) {
        notify({
          message: `Could not update calendar entry: ${
            error instanceof Error ? error.message : 'Unexpected error.'
          }`,
        })
        return false
      }
    }

    if (isAdmin && sessionUserId) {
      try {
        const sharedEvent = await createSharedCalendarEvent(item, sessionUserId, isAdmin)
        setSharedEvents(current => [...current, sharedEvent])
        notify({ message: 'Event shared with everyone.' })
        return true
      } catch (error) {
        notify({
          message: `Could not save shared event: ${
            error instanceof Error ? error.message : 'Unexpected error.'
          }`,
        })
        return false
      }
    }

    if (!user || !sessionUserId) {
      notify({ message: 'Sign in to save personal calendar entries to your account.' })
      return false
    }

    try {
      const personalEvent = await createSharedCalendarEvent(
        { ...item, entryType: 'personal', createdBy: sessionUserId, owner: sessionUserId },
        sessionUserId,
        isAdmin,
      )
      setSharedEvents(current => [...current, personalEvent])
      notify({ message: 'Personal entry saved. Only you can see it.' })
      return true
    } catch (error) {
      notify({
        message: `Could not save personal entry: ${
          error instanceof Error ? error.message : 'Unexpected error.'
        }`,
      })
      return false
    }
  }

  async function removeEvent(item: PlannerEvent & { isShared?: boolean }) {
    if (item.isShared) {
      const canEdit =
        (item.entryType === 'personal' && item.createdBy === sessionUserId) ||
        (item.entryType !== 'personal' && isAdmin)
      if (!canEdit) return
      try {
        await deleteSharedCalendarEvent(item.id)
        setSharedEvents(current => current.filter(entry => entry.id !== item.id))
        notify({ message: 'Shared event removed.' })
      } catch (error) {
        notify({
          message: `Could not remove shared event: ${
            error instanceof Error ? error.message : 'Unexpected error.'
          }`,
        })
      }
      return
    }

    if (!user) return
    await setEvents(current => current.filter(entry => entry.id !== item.id))
  }

  function shiftMonth(amount: number) {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + amount, 1))
  }

  return (
    <div className="mx-auto w-full max-w-6xl">
      <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
        Personal entries are private to your account. Calendar events are created by administrators
        and shared with everyone.
        {!user ? (
          <>
            {' '}
            <a href="/login" className="font-semibold text-pup-maroon underline">
              Sign in
            </a>{' '}
            to save personal entries.
          </>
        ) : null}
      </p>

      {calendarLoading ? (
        <UniversityCalendarSkeleton />
      ) : (
      <div className="cal-layout">
        <section className="cal-main rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel sm:p-6">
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
              const hasEvent = calendarEvents.some(
                entry => entry.startDate <= dateKey && entry.endDate >= dateKey,
              )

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

        <section className="cal-side rounded-xl border border-stone-200/80 bg-gradient-to-br from-white via-white to-slate-50 p-4 shadow-panel sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {formatSelectedDate(selectedDate)}
              </h2>
              <p className="mt-1 text-xs text-stone-500">Your classes and saved events</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingEvent(null)
                setIsDialogOpen(true)
              }}
              disabled={!user || weeklyLoading || eventsLoading}
              title={!user ? 'Sign in to save personal entries' : undefined}
              className="app-primary-button shrink-0 rounded-md px-3 py-2 text-xs font-medium text-white"
            >
              Add entry
            </button>
          </div>

          <div className="mt-5 space-y-3">
            {weeklyLoading || eventsLoading ? (
              <p role="status" className="rounded-lg border border-stone-200 px-4 py-6 text-center text-sm text-stone-500">
                Loading your account calendar…
              </p>
            ) : null}
            {!weeklyLoading && scheduledForSelectedDate.map(entry => (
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

            {!eventsLoading && eventsForSelectedDate.map(entry => (
              <article
                key={entry.id}
                className={`rounded-lg border p-3 ${
                  entry.entryType === 'personal'
                    ? 'border-slate-200 bg-slate-50'
                    : 'border-amber-200 bg-amber-50'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p
                      className="text-xs font-semibold"
                      style={{ color: ENTRY_TYPES[entry.entryType].color }}
                    >
                      {entry.isAllDay
                        ? 'All day'
                        : entry.startDate !== entry.endDate
                          ? 'Multi-day'
                          : [formatTime12Hour(entry.startTime), formatTime12Hour(entry.endTime)]
                              .filter(Boolean)
                              .join('–')}
                      {entry.isAllDay ||
                      entry.startDate !== entry.endDate ||
                      entry.startTime ||
                      entry.endTime
                        ? ' · '
                        : ''}
                      {getCalendarEntryTypeLabel(entry.entryType)}
                    </p>
                    <p className="user-text mt-1 text-sm font-medium text-slate-800">{entry.title}</p>
                    {entry.entryType === 'personal' ? (
                      <p className="mt-1 text-[11px] font-medium text-slate-500">Only you</p>
                    ) : null}
                    {entry.startDate !== entry.endDate ? (
                      <p className="mt-1 text-xs text-stone-600">
                        {formatShortDate(entry.startDate)} – {formatShortDate(entry.endDate)}
                      </p>
                    ) : null}
                    {entry.notes ? (
                      <p className="user-text mt-1 text-xs text-stone-600">{entry.notes}</p>
                    ) : null}
                    {entry.modality ? (
                      <p className="mt-1 text-xs text-stone-600">
                        {entry.modality === 'online' ? 'Online' : 'Face to face'}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 gap-2">
                    {entry.canEdit ? (
                      <button
                        type="button"
                        aria-label={`Edit ${entry.title}`}
                        onClick={() => {
                          setEditingEvent(entry)
                          setIsDialogOpen(true)
                        }}
                        className="text-xs font-medium text-pup-maroon hover:underline"
                      >
                        Edit
                      </button>
                    ) : null}
                    {entry.canEdit && (
                      <button
                        type="button"
                        aria-label={`Remove ${entry.title}`}
                        onClick={() => void removeEvent(entry)}
                        className="text-xs font-medium text-stone-500 hover:text-red-700"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}

            {!weeklyLoading &&
            !eventsLoading &&
            scheduledForSelectedDate.length === 0 &&
            eventsForSelectedDate.length === 0 ? (
              <p className="rounded-lg border border-dashed border-stone-200 px-4 py-8 text-center text-sm text-stone-500">
                Nothing planned for this day yet.
              </p>
            ) : null}
          </div>
        </section>
      </div>
      )}

      {isDialogOpen ? (
        <AddCalendarItemDialog
          key={editingEvent?.id ?? 'new'}
          date={editingEvent?.startDate ?? selectedDate}
          initialEvent={editingEvent ?? undefined}
          isAdmin={isAdmin}
          onClose={() => {
            setIsDialogOpen(false)
            setEditingEvent(null)
          }}
          onSave={saveEvent}
        />
      ) : null}
    </div>
  )
}
