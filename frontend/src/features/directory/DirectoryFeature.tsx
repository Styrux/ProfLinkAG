import { useMemo, useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'

import { fetchProfessors } from '../../api/professors'
import { useLocalStorageState } from '../../hooks/useLocalStorageState'
import type { ClassModality, ProfessorProfile, WeeklyClass } from '../../types/planner'

const weeklyClassStorageKey = 'proflink.weekly-classes.v1'

const weekdays = [
  { value: 1, label: 'Monday' },
  { value: 2, label: 'Tuesday' },
  { value: 3, label: 'Wednesday' },
  { value: 4, label: 'Thursday' },
  { value: 5, label: 'Friday' },
  { value: 6, label: 'Saturday' },
  { value: 0, label: 'Sunday' },
]

function ContactDetail({ label, value }: { label: string; value: string | null }) {
  return (
    <p className="truncate text-xs text-stone-600">
      <span className="font-medium text-stone-700">{label}:</span> {value ?? 'Not shared'}
    </p>
  )
}

function ProfessorCard({
  professor,
  onSelect,
}: {
  professor: ProfessorProfile
  onSelect: (professor: ProfessorProfile) => void
}) {
  return (
    <button
      type="button"
      aria-label={`View ${professor.name}`}
      onClick={() => onSelect(professor)}
      className="flex min-h-44 w-full items-start gap-4 rounded-lg border border-stone-200/80 bg-gradient-to-br from-[#f8f8f1] via-[#f2f2e8] to-[#ececdf] p-4 text-left shadow-panel transition duration-200 hover:-translate-y-0.5 hover:border-pup-maroon/30 hover:shadow-panel-hover focus:outline-none focus:ring-2 focus:ring-pup-maroon/40"
    >
      <span
        aria-hidden="true"
        className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-stone-900 text-stone-900"
      >
        <svg viewBox="0 0 40 40" className="h-10 w-10" fill="currentColor">
          <circle cx="20" cy="14" r="8" />
          <path d="M5 36a15 15 0 0 1 30 0z" />
        </svg>
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-sm font-semibold text-slate-800">{professor.name}</span>
        <span className="text-xs leading-snug text-stone-600">{professor.college}</span>
        <span className="text-xs text-stone-600">{professor.department}</span>
        <span className="mt-2 flex flex-col gap-0.5">
          <ContactDetail label="Office" value={professor.office} />
          <ContactDetail label="Email" value={professor.email} />
          <ContactDetail label="Facebook" value={professor.facebook} />
          <ContactDetail label="LinkedIn" value={professor.linkedin} />
        </span>
      </span>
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
  onSave: (entry: WeeklyClass) => void
}) {
  const [dayOfWeek, setDayOfWeek] = useState('1')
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

    const selectedDay = Number(dayOfWeek)
    if (
      weeklyClasses.some(
        entry =>
          entry.dayOfWeek === selectedDay && startTime < entry.endTime && endTime > entry.startTime,
      )
    ) {
      setError('This timeframe overlaps another class on the selected day.')
      return
    }

    onSave({
      id: crypto.randomUUID(),
      professorId: professor.id,
      professorName: professor.name,
      dayOfWeek: selectedDay,
      startTime,
      endTime,
      modality,
    })
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4"
      onMouseDown={event => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-professor-title"
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
      >
        <h2 id="add-professor-title" className="text-xl font-semibold text-slate-900">
          Add professor to your schedule?
        </h2>
        <p className="mt-2 text-sm text-slate-600">{professor.name}</p>
        <p className="mt-1 text-xs text-stone-500">
          This creates a personal weekly reminder stored in this browser.
        </p>

        <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
          <label className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
            Class day
            <select
              value={dayOfWeek}
              onChange={event => setDayOfWeek(event.target.value)}
              className="h-10 rounded-md border border-stone-300 bg-white px-3 outline-none focus:border-pup-maroon"
            >
              {weekdays.map(day => (
                <option key={day.value} value={day.value}>
                  {day.label}
                </option>
              ))}
            </select>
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

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-700">Class format</legend>
            <div className="flex gap-4 text-sm text-slate-700">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="class-modality"
                  value="in-person"
                  checked={modality === 'in-person'}
                  onChange={() => setModality('in-person')}
                  className="accent-pup-maroon"
                />
                Face to face
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="class-modality"
                  value="online"
                  checked={modality === 'online'}
                  onChange={() => setModality('online')}
                  className="accent-pup-maroon"
                />
                Online
              </label>
            </div>
          </fieldset>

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
              Add to schedule
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

export default function DirectoryFeature() {
  const {
    data: professors = [],
    error: professorsError,
    isPending: professorsLoading,
    refetch: refetchProfessors,
  } = useQuery({
    queryKey: ['professors'],
    queryFn: fetchProfessors,
  })
  const [weeklyClasses, setWeeklyClasses, storageError] = useLocalStorageState<WeeklyClass[]>(
    weeklyClassStorageKey,
    [],
  )
  const [search, setSearch] = useState('')
  const [college, setCollege] = useState('')
  const [department, setDepartment] = useState('')
  const [selectedProfessor, setSelectedProfessor] = useState<ProfessorProfile | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const colleges = useMemo(
    () => [...new Set(professors.map(professor => professor.college))],
    [professors],
  )
  const departments = useMemo(
    () => [
      ...new Set(
        professors
          .filter(professor => !college || professor.college === college)
          .map(professor => professor.department),
      ),
    ],
    [college, professors],
  )

  const filteredProfessors = professors.filter(professor => {
    const query = search.trim().toLowerCase()
    const matchesQuery =
      !query ||
      [professor.name, professor.college, professor.department].some(value =>
        value.toLowerCase().includes(query),
      )
    return (
      matchesQuery &&
      (!college || professor.college === college) &&
      (!department || professor.department === department)
    )
  })

  function saveClass(entry: WeeklyClass) {
    if (!setWeeklyClasses([...weeklyClasses, entry])) return
    setNotice(`${entry.professorName} was added to your weekly schedule.`)
    setSelectedProfessor(null)
  }

  return (
    <div className="mx-auto w-full max-w-[1400px]">
      <div className="flex flex-col gap-3">
        <form
          role="search"
          className="flex w-full gap-2"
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
            className="h-10 min-w-0 flex-1 rounded-md border border-stone-300 bg-white px-4 text-sm text-slate-800 shadow-sm outline-none placeholder:text-stone-400 focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/15"
          />
          <button
            type="submit"
            aria-label="Search"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-stone-300 bg-white text-stone-600 shadow-sm transition hover:bg-stone-50 hover:text-pup-maroon"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="10.8" cy="10.8" r="6.8" />
              <path d="m16 16 4.5 4.5" />
            </svg>
          </button>
        </form>

        <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(220px,0.65fr)]">
          <section
            aria-label="Directory filters"
            className="flex flex-col gap-3 rounded-lg border border-stone-200/80 bg-gradient-to-br from-white to-slate-50 p-3 shadow-panel sm:flex-row sm:items-center"
          >
            <div className="flex items-center gap-2 text-sm text-stone-600 sm:mr-1">
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              >
                <path d="M4 6h16M4 12h11M4 18h6" />
              </svg>
              <span className="text-xs">Filter by</span>
            </div>

            <label className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                College
              </span>
              <select
                aria-label="College"
                value={college}
                onChange={event => {
                  setCollege(event.target.value)
                  setDepartment('')
                }}
                className="h-9 w-full rounded-md border border-stone-200 bg-stone-50 px-3 text-xs text-stone-600 outline-none focus:border-pup-maroon"
              >
                <option value="">All colleges</option>
                {colleges.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="text-[10px] font-semibold uppercase tracking-wide text-stone-400">
                Department
              </span>
              <select
                aria-label="Department"
                value={department}
                onChange={event => setDepartment(event.target.value)}
                className="h-9 w-full rounded-md border border-stone-200 bg-stone-50 px-3 text-xs text-stone-600 outline-none focus:border-pup-maroon"
              >
                <option value="">All departments</option>
                {departments.map(item => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
          </section>

          <Link
            to="/schedule"
            className="flex min-h-[60px] items-center justify-center gap-3 rounded-lg border border-stone-200/80 bg-gradient-to-br from-white to-slate-50 px-4 py-3 text-sm font-medium text-stone-600 shadow-panel transition hover:-translate-y-0.5 hover:border-pup-maroon/30 hover:shadow-panel-hover hover:text-pup-maroon"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
            >
              <rect x="4" y="5" width="16" height="15" rx="2" />
              <path d="M8 3v4M16 3v4M4 10h16M8 14h3M8 17h5" />
              <circle cx="18" cy="17" r="3" fill="white" />
              <path d="M18 15.5v1.7l1.2.7" />
            </svg>
            <span>View my schedule ({weeklyClasses.length})</span>
          </Link>
        </div>
      </div>

      {storageError ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {storageError}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mt-4 text-sm text-green-800">
          {notice}
        </p>
      ) : null}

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
            <p role="alert" className="text-sm text-red-800">
              {professorsError instanceof Error
                ? professorsError.message
                : 'Could not load the professor directory.'}
            </p>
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
        <AddToScheduleDialog
          professor={selectedProfessor}
          weeklyClasses={weeklyClasses}
          onClose={() => setSelectedProfessor(null)}
          onSave={saveClass}
        />
      ) : null}
    </div>
  )
}
