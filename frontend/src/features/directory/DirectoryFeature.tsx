import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Check, Plus, X } from 'lucide-react'

import { fetchDepartments, fetchProfessors } from '../../api/professors'
import { useToast } from '../../components/toastContext'
import { useAuth } from '../../hooks/useAuth'
import { useAccountPlannerData } from '../../hooks/useAccountPlannerData'
import { undoItem } from '../../lib/scheduleActions'
import { toTitleCase } from '../../lib/name'
import type { ClassModality, ProfessorProfile, WeeklyClass } from '../../types/planner'
import { ProfessorCard } from './ProfessorCard'
import { TimeWheel } from './TimeWheel'
import { to24HourTime, toMinutes, type TimeValue } from './timeUtils'
import { logHistory } from '../schedule/scheduleHistory'

const weeklyClassStorageKey = 'proflink.weekly-classes.v1'

const weekdays = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
]

function AddToScheduleButton({
  name,
  added,
  disabled = false,
  onClick,
}: {
  name: string
  added?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={added ? `Edit ${name} in schedule` : `Add ${name} to schedule`}
      title={added ? 'In your schedule' : 'Add to schedule'}
      disabled={disabled}
      onClick={event => {
        event.stopPropagation()
        onClick()
      }}
      className={`grid h-9 w-9 place-items-center rounded-full transition duration-150 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#800000] focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        added
          ? 'border border-[#800000] bg-[#FDF2F2] text-[#800000] hover:bg-[#6B0000] hover:text-white'
          : 'bg-[#800000] text-white shadow-[0_2px_6px_rgba(128,0,0,0.3)] hover:bg-[#6B0000]'
      }`}
    >
      {added ? <Check aria-hidden="true" size={18} /> : <Plus aria-hidden="true" size={18} />}
    </button>
  )
}

function AddToScheduleDialog({
  professor,
  weeklyClasses,
  onClose,
  onSave,
}: {
  professor: ProfessorProfile
  weeklyClasses: WeeklyClass[]
  onClose: () => void
  onSave: (entries: WeeklyClass[]) => void | Promise<void>
}) {
  const { notify } = useToast()
  const [selectedDays, setSelectedDays] = useState<number[]>([])
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectDescription, setSubjectDescription] = useState('')
  const [startTime, setStartTime] = useState<TimeValue>({
    h: 9,
    m: 0,
    p: 0,
  })
  const [endTime, setEndTime] = useState<TimeValue>({
    h: 10,
    m: 0,
    p: 0,
  })
  const [modality, setModality] = useState<ClassModality>('in-person')
  const [saving, setSaving] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const trimmedSubjectCode = subjectCode.trim()
    const trimmedSubjectDescription = subjectDescription.trim()
    if (!trimmedSubjectCode || !trimmedSubjectDescription) {
      notify({ message: 'Enter both a subject code and subject description.' })
      return
    }

    if (selectedDays.length === 0) {
      notify({ message: 'Select at least one class day.' })
      return
    }

    const startMinutes = toMinutes(startTime)
    const endMinutes = toMinutes(endTime)
    if (startMinutes >= endMinutes) {
      notify({ message: 'End time must be later than start time.' })
      return
    }

    const formattedStartTime = to24HourTime(startTime)
    const formattedEndTime = to24HourTime(endTime)
    if (
      weeklyClasses.some(
        entry =>
          selectedDays.includes(entry.dayOfWeek) &&
          formattedStartTime < entry.endTime &&
          formattedEndTime > entry.startTime,
      )
    ) {
      notify({ message: 'This timeframe overlaps another class on the selected day.' })
      return
    }

    setSaving(true)
    try {
      await onSave(
        selectedDays.map(dayOfWeek => ({
          id: crypto.randomUUID(),
          professorId: professor.id,
          professorName: professor.name,
          subjectCode: trimmedSubjectCode,
          subjectDescription: trimmedSubjectDescription,
          dayOfWeek,
          startTime: formattedStartTime,
          endTime: formattedEndTime,
          modality,
        })),
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="popup-backdrop"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-professor-title"
        className="popup-panel modal-panel"
        onKeyDown={event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            onClose()
          }
        }}
      >
        <div className="modal-head">
          <h2 id="add-professor-title" className="text-xl font-semibold text-slate-900">
            {professor.name}
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            This creates a personal weekly reminder saved to your account.
          </p>
          <button type="button" className="modal-close" aria-label="Close" onClick={onClose}>
            <X aria-hidden="true" size={20} />
          </button>
        </div>

        <form className="contents" onSubmit={handleSubmit}>
          <div className="modal-body grid gap-4">
          <label className="block">
            <span className="block text-sm font-medium text-slate-700">Subject code</span>
            <input
              type="text"
              name="subjectCode"
              required
              autoFocus
              value={subjectCode}
              onChange={event => setSubjectCode(event.target.value)}
              className="mt-1 block w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-[#800000] focus:outline-none focus:ring-2 focus:ring-pup-maroon/20"
            />
          </label>

          <label className="block">
            <span className="block text-sm font-medium text-slate-700">Subject description</span>
            <input
              type="text"
              name="subjectDescription"
              required
              value={subjectDescription}
              onChange={event => setSubjectDescription(event.target.value)}
              className="mt-1 block w-full rounded-md border border-[#CBD5E1] bg-white px-3 py-2 text-sm text-slate-800 shadow-sm focus:border-[#800000] focus:outline-none focus:ring-2 focus:ring-pup-maroon/20"
            />
          </label>

          <fieldset>
            <legend className="mb-1.5 text-sm font-medium text-slate-700">Class day</legend>
            <div className="flex flex-wrap gap-2">
              {weekdays.map(day => {
                const isSelected = selectedDays.includes(day.value)
                return (
                  <button
                    key={day.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setSelectedDays(days =>
                        isSelected
                          ? days.filter(value => value !== day.value)
                          : [...days, day.value],
                      )
                    }
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                      isSelected
                        ? 'border-[#800000] bg-[#800000] text-white'
                        : 'border-[#CBD5E1] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {day.label}
                  </button>
                )
              })}
            </div>
          </fieldset>

          <div className="time-grid">
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Starts</span>
              <TimeWheel value={startTime} onChange={setStartTime} label="Start" />
            </label>
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Ends</span>
              <TimeWheel value={endTime} onChange={setEndTime} label="End" />
            </label>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Class format</legend>
            <div role="radiogroup" aria-label="Class format" className="flex flex-wrap gap-2">
              {(
                [
                  ['in-person', 'Face to face'],
                  ['online', 'Online'],
                ] as const
              ).map(([value, label]) => {
                const isSelected = modality === value
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => setModality(value)}
                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                      isSelected
                        ? 'border-[#800000] bg-[#800000] text-white'
                        : 'border-[#CBD5E1] bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          </fieldset>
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
              {saving ? 'Saving…' : 'Add to schedule'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function DirectoryFeature() {
  const { notify } = useToast()
  const { user } = useAuth()
  const {
    data: professors = [],
    error: professorsError,
    isPending: professorsLoading,
    refetch: refetchProfessors,
  } = useQuery({
    queryKey: ['professors'],
    queryFn: fetchProfessors,
  })
  const { data: availableDepartments = [], error: departmentsError } = useQuery({
    queryKey: ['college-departments'],
    queryFn: fetchDepartments,
  })
  const {
    data: weeklyClasses,
    setData: setWeeklyClasses,
    loading: scheduleLoading,
    error: storageError,
  } = useAccountPlannerData<WeeklyClass>(
    'weekly_schedule',
    weeklyClassStorageKey,
  )
  const [search, setSearch] = useState('')
  const [selectedCollege, setSelectedCollege] = useState('')
  const [selectedDepartmentId, setSelectedDepartmentId] = useState('')
  const [selectedProfessor, setSelectedProfessor] = useState<ProfessorProfile | null>(null)
  const scheduledIds = new Set(weeklyClasses.map(entry => entry.professorId))

  useEffect(() => {
    if (professorsError) {
      notify({
        message:
          professorsError instanceof Error
            ? professorsError.message
            : 'Could not load the professor directory.',
        actionLabel: 'Retry',
        onAction: () => void refetchProfessors(),
      })
    }
  }, [notify, professorsError, refetchProfessors])

  useEffect(() => {
    if (departmentsError) {
      notify({ message: `Could not load departments: ${departmentsError.message}` })
    }
  }, [departmentsError, notify])

  useEffect(() => {
    if (storageError) notify({ message: storageError })
  }, [notify, storageError])

  const colleges = useMemo(() => {
    const options = new Map<string, string | null>()
    professors.forEach(professor => {
      if (!options.get(professor.collegeCode) && professor.collegeName) {
        options.set(professor.collegeCode, professor.collegeName)
      } else if (!options.has(professor.collegeCode)) {
        options.set(professor.collegeCode, null)
      }
    })
    return [...options.entries()]
      .map(([code, name]) => ({ code, name, label: name ? `${name} (${code})` : code }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [professors])
  const departments = useMemo(
    () =>
      availableDepartments.filter(
        department => !selectedCollege || department.collegeCode === selectedCollege,
      ),
    [availableDepartments, selectedCollege],
  )
  const filteredProfessors = professors.filter(professor => {
    const query = search.trim().toLowerCase()
    const collegeOk = !selectedCollege || professor.collegeCode === selectedCollege
    const deptOk =
      !selectedDepartmentId || String(professor.departmentId) === String(selectedDepartmentId)
    const searchOk =
      !query || `${professor.name} ${professor.email ?? ''}`.toLowerCase().includes(query)
    return collegeOk && deptOk && searchOk
  })

  async function saveClass(entries: WeeklyClass[]) {
    const saved = await setWeeklyClasses(current => [...current, ...entries])
    if (!saved) return
    const professorName = toTitleCase(entries[0]?.professorName ?? '')
    const classCode = entries[0]?.subjectCode ?? null
    const item = logHistory({
      type: 'added',
      professorName,
      classCode,
      entries,
    })
    const classLabel = `${professorName}${classCode ? ` (${classCode})` : ''}`
    notify({
      message: `${classLabel} was added to your recurring schedule.`,
      actionLabel: 'Undo',
      onAction: () => undoItem(item, setWeeklyClasses),
    })
    setSelectedProfessor(null)
  }

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <div>
        <form
          role="search"
          className="flex w-full flex-wrap items-center gap-2"
          onSubmit={event => event.preventDefault()}
        >
          <label htmlFor="directory-search" className="sr-only">
            Search professors
          </label>
          <input
            id="directory-search"
            type="search"
            value={search}
            onChange={event => setSearch(event.target.value)}
            placeholder="Search..."
            className="h-10 min-w-[180px] flex-[1_1_220px] rounded-md border border-[#E2E8F0] bg-white px-4 text-sm text-slate-800 shadow-sm outline-none placeholder:text-stone-400 focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/15"
          />
          <label className="min-w-[140px] flex-[1_1_160px]">
            <span className="sr-only">College</span>
            <select
              aria-label="College"
              value={selectedCollege}
              onChange={event => {
                setSelectedCollege(event.target.value)
                setSelectedDepartmentId('')
              }}
              className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700 outline-none focus:border-pup-maroon"
            >
              <option value="">All colleges</option>
              {colleges.map(({ code, label }) => (
                <option key={code} value={code}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="min-w-[140px] flex-[1_1_160px]">
            <span className="sr-only">Department</span>
            <select
              aria-label="Department"
              value={selectedDepartmentId}
              onChange={event => setSelectedDepartmentId(event.target.value)}
              className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-slate-700 outline-none focus:border-pup-maroon"
            >
              <option value="">All departments</option>
              {departments.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <Link
            to="/schedule"
            className="app-primary-button inline-flex h-10 min-w-fit items-center justify-center gap-2 rounded-md px-3.5 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-pup-maroon/40"
          >
            <span>View my schedule</span>
            <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs text-white">
              {weeklyClasses.length}
            </span>
          </Link>
        </form>
        {!user ? (
          <p className="mt-2 text-xs text-stone-500">
            <Link to="/login" className="font-semibold text-pup-maroon underline">
              Sign in
            </Link>{' '}
            to save your weekly schedule to your account.
          </p>
        ) : null}
      </div>

      <section aria-label="Professor directory" className="mt-6 sm:mt-8">
        <p className="mb-3 text-xs text-stone-500">
          Contact details appear only after per-field consent is available in the public directory.
        </p>
        {professorsLoading ? (
          <div
            role="status"
            aria-label="Loading professors"
            className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4"
          >
            {Array.from({ length: 15 }, (_, index) => (
              <div
                key={index}
                aria-hidden="true"
                className="flex min-h-44 animate-pulse items-start gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)]"
              >
                <span className="h-14 w-14 shrink-0 rounded-full bg-slate-200" />
                <span className="flex min-w-0 flex-1 flex-col gap-3 pt-1">
                  <span className="h-4 w-3/5 rounded bg-slate-200" />
                  <span className="h-5 w-2/5 rounded-full bg-slate-100" />
                  <span className="mt-4 flex gap-2">
                    <span className="h-8 w-8 rounded-full bg-slate-100" />
                    <span className="h-8 w-8 rounded-full bg-slate-100" />
                  </span>
                </span>
              </div>
            ))}
          </div>
        ) : professorsError ? (
          <div className="rounded-md border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm text-red-800">The professor directory is unavailable.</p>
            <button
              type="button"
              onClick={() => void refetchProfessors()}
              className="mt-3 rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm text-red-800 hover:bg-red-100"
            >
              Retry
            </button>
          </div>
        ) : filteredProfessors.length ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-4">
            {filteredProfessors.map(professor => (
              <ProfessorCard
                key={professor.id}
                professor={professor}
                onSelect={setSelectedProfessor}
                action={
                  <AddToScheduleButton
                    name={professor.name}
                    added={scheduledIds.has(professor.id)}
                    disabled={!user || scheduleLoading}
                    onClick={() => setSelectedProfessor(professor)}
                  />
                }
              />
            ))}
          </div>
        ) : (
          <p className="rounded-md border border-dashed border-stone-300 p-8 text-center text-sm text-stone-600">
            No professors match those filters.
          </p>
        )}
      </section>

      {selectedProfessor ? (
        createPortal(
          <AddToScheduleDialog
            professor={selectedProfessor}
            weeklyClasses={weeklyClasses}
            onClose={() => setSelectedProfessor(null)}
            onSave={saveClass}
          />,
          document.body,
        )
      ) : null}
    </div>
  )
}
