import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { BriefcaseBusiness, Check, Link2, Mail, Phone, Plus } from 'lucide-react'

import { fetchDepartments, fetchProfessors } from '../../api/professors'
import { useToast } from '../../components/toastContext'
import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import { undoItem } from '../../lib/scheduleActions'
import { toTitleCase } from '../../lib/name'
import type { ClassModality, ProfessorProfile, WeeklyClass } from '../../types/planner'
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

const contactActionClass =
  'group/contact inline-flex h-8 w-8 shrink-0 items-center justify-center gap-0 overflow-hidden rounded-full border border-slate-200 p-0 text-slate-600 transition-[width,gap,border-color,background-color,color,padding] duration-200 ease-out hover:gap-1.5 hover:pl-2 hover:pr-2 hover:border-pup-maroon/30 hover:bg-[#FDF2F2] hover:text-[#800000] focus-visible:gap-1.5 focus-visible:pl-2 focus-visible:pr-2 focus-visible:border-pup-maroon/30 focus-visible:bg-[#FDF2F2] focus-visible:text-[#800000] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon/30 motion-reduce:transition-none'
const contactIconClass = 'h-4 w-4 shrink-0'
const contactLabelClass =
  'max-w-0 overflow-hidden whitespace-nowrap text-xs font-medium opacity-0 transition-[max-width,opacity] duration-150 ease-out group-hover/contact:max-w-[4rem] group-hover/contact:opacity-100 group-focus-visible/contact:max-w-[4rem] group-focus-visible/contact:opacity-100 motion-reduce:transition-none'

function externalUrl(value: string) {
  return /^https?:\/\//i.test(value) ? value : `https://${value}`
}

async function copyContact(value: string, label: string, notify: (toast: { message: string }) => void) {
  try {
    await navigator.clipboard.writeText(value)
    notify({ message: `${label} copied.` })
  } catch {
    notify({ message: `Could not copy ${label.toLowerCase()}.` })
  }
}

function EmailAction({ email }: { email: string }) {
  const { notify } = useToast()

  return (
    <button
      type="button"
      aria-label="Copy professor email"
      title="Copy email address"
      onClick={() => void copyContact(email, 'Email', notify)}
      className={`${contactActionClass} hover:w-[4.5rem] focus-visible:w-[4.5rem]`}
    >
      <Mail aria-hidden="true" className={contactIconClass} />
      <span aria-hidden="true" className={contactLabelClass}>
        Email
      </span>
    </button>
  )
}

function PhoneAction({ phone }: { phone: string }) {
  const { notify } = useToast()

  return (
    <button
      type="button"
      aria-label={`Copy phone number ${phone}`}
      title="Copy phone number"
      onClick={() => void copyContact(phone, 'Phone number', notify)}
      className={`${contactActionClass} hover:w-[4.75rem] focus-visible:w-[4.75rem]`}
    >
      <Phone aria-hidden="true" className={contactIconClass} />
      <span aria-hidden="true" className={contactLabelClass}>
        Phone
      </span>
    </button>
  )
}

function AddToScheduleButton({
  name,
  added,
  onClick,
}: {
  name: string
  added?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={added ? `Edit ${name} in schedule` : `Add ${name} to schedule`}
      title={added ? 'In your schedule' : 'Add to schedule'}
      onClick={event => {
        event.stopPropagation()
        onClick()
      }}
      className={`absolute bottom-3 right-3 z-10 grid h-9 w-9 place-items-center rounded-full transition duration-150 hover:scale-105 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#800000] focus-visible:outline-offset-2 ${
        added
          ? 'border border-[#800000] bg-[#FDF2F2] text-[#800000] hover:bg-[#6B0000] hover:text-white'
          : 'bg-[#800000] text-white shadow-[0_2px_6px_rgba(128,0,0,0.3)] hover:bg-[#6B0000]'
      }`}
    >
      {added ? <Check aria-hidden="true" size={18} /> : <Plus aria-hidden="true" size={18} />}
    </button>
  )
}

function ProfessorCard({
  professor,
  onSelect,
  added,
}: {
  professor: ProfessorProfile
  onSelect: (professor: ProfessorProfile) => void
  added: boolean
}) {
  const displayName = toTitleCase(professor.name)

  return (
    <article className="relative flex min-h-44 items-start gap-4 rounded-lg border border-[#E2E8F0] bg-white p-4 shadow-[0_1px_3px_rgba(0,0,0,0.06)] transition duration-200 hover:-translate-y-0.5 hover:border-pup-maroon/30">
      <span
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-stone-900 text-stone-900"
      >
        <svg viewBox="0 0 40 40" className="h-10 w-10" fill="currentColor">
          <circle cx="20" cy="14" r="8" />
          <path d="M5 36a15 15 0 0 1 30 0z" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1 pb-10 pr-11">
        <button
          type="button"
          aria-label={`View ${displayName}`}
          onClick={() => onSelect(professor)}
          className="truncate self-start py-1 text-left text-base font-semibold text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-pup-maroon/40"
        >
          {displayName}
        </button>
        <span className="flex min-w-0 flex-nowrap items-center gap-1.5">
          <span
            title={professor.collegeName ?? undefined}
            className="shrink-0 rounded-full bg-[#FDF2F2] px-2.5 py-1 text-xs font-medium text-[#800000]"
          >
            {professor.collegeCode}
          </span>
          {professor.departmentName ? (
            <span
              title={professor.departmentName}
              className="min-w-0 max-w-full truncate rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#334155]"
            >
              {professor.departmentName}
            </span>
          ) : null}
        </span>
        <span className="mt-auto flex items-center gap-2 pt-2">
          {professor.email ? <EmailAction email={professor.email} /> : null}
          {professor.facebook ? (
            <a
              href={externalUrl(professor.facebook)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              title="Facebook"
              className={`${contactActionClass} hover:w-[6.5rem] hover:pr-2.5 focus-visible:w-[6.5rem] focus-visible:pr-2.5`}
            >
              <Link2 aria-hidden="true" className={contactIconClass} />
              <span aria-hidden="true" className={contactLabelClass}>
                Facebook
              </span>
            </a>
          ) : null}
          {professor.linkedin ? (
            <a
              href={externalUrl(professor.linkedin)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="LinkedIn"
              title="LinkedIn"
              className={`${contactActionClass} hover:w-[5.5rem] focus-visible:w-[5.5rem]`}
            >
              <BriefcaseBusiness aria-hidden="true" className={contactIconClass} />
              <span aria-hidden="true" className={contactLabelClass}>
                LinkedIn
              </span>
            </a>
          ) : null}
          {professor.phone && professor.phone_consent ? (
            <PhoneAction phone={professor.phone} />
          ) : null}
        </span>
      </span>
      <AddToScheduleButton
        name={professor.name}
        added={added}
        onClick={() => onSelect(professor)}
      />
    </article>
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
  onSave: (entries: WeeklyClass[]) => void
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

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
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

    onSave(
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
  }

  return (
    <div
      className="popup-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-professor-title"
        className="popup-panel w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <h2 id="add-professor-title" className="text-xl font-semibold text-slate-900">
          Add professor to your schedule?
        </h2>
        <p className="mt-2 text-sm text-slate-600">{professor.name}</p>
        <p className="mt-1 text-xs text-stone-500">
          This creates a personal weekly reminder stored in this browser.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="block">
            <span className="block text-sm font-medium text-slate-700">Subject code</span>
            <input
              type="text"
              name="subjectCode"
              required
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

          <div className="flex gap-3">
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Starts</span>
              <TimeWheel value={startTime} onChange={setStartTime} label="Starts" />
            </label>
            <label className="min-w-0 flex-1">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">Ends</span>
              <TimeWheel value={endTime} onChange={setEndTime} label="Ends" />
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="app-secondary-button rounded-md px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="app-primary-button rounded-md px-4 py-2 text-sm font-medium text-white"
            >
              Add to schedule
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function DirectoryFeature() {
  const { notify } = useToast()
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
  const [weeklyClasses, setWeeklyClasses, storageError] = useLocalStorageState<WeeklyClass[]>(
    weeklyClassStorageKey,
    [],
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

  function saveClass(entries: WeeklyClass[]) {
    if (!setWeeklyClasses([...weeklyClasses, ...entries])) return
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
      onAction: () => undoItem(item),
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
      </div>

      <section aria-label="Professor directory" className="mt-6 sm:mt-8">
        <p className="mb-3 text-xs text-stone-500">
          Contact details appear only after per-field consent is available in the public directory.
        </p>
        {professorsLoading ? (
          <p
            role="status"
            className="rounded-md border border-stone-200 p-8 text-center text-sm text-stone-600"
          >
            Loading professors...
          </p>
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
                added={scheduledIds.has(professor.id)}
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
