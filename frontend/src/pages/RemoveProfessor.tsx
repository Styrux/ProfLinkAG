import { useEffect, useMemo, useState } from 'react'
import { Search, X } from 'lucide-react'

import { useToast } from '../components/toastContext'
import { professorErrorMessage } from '../api/professors'
import { ProfessorCard } from '../features/directory/ProfessorCard'
import type { ProfessorProfile } from '../types/planner'

const PAGE = 8
const norm = (value: string) =>
  value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

export function RemoveProfessor({
  professors,
  onRemove,
}: {
  professors: ProfessorProfile[]
  onRemove: (professor: ProfessorProfile) => Promise<void> | void
}) {
  const { notify } = useToast()
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(PAGE)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [confirmIds, setConfirmIds] = useState<string[] | null>(null)
  const [busy, setBusy] = useState(false)

  const byId = useMemo(() => new Map(professors.map(professor => [professor.id, professor])), [professors])
  const matches = useMemo(() => {
    const normalizedQuery = norm(query)
    return normalizedQuery
      ? professors.filter(professor => norm(professor.name).includes(normalizedQuery))
      : []
  }, [professors, query])
  const shown = matches.slice(0, limit)

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setConfirmIds(current => {
        if (current) return null
        setSelected(new Set())
        return null
      })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  function toggle(id: string) {
    setConfirmIds(null)
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function run(ids: string[]) {
    setBusy(true)
    const people = ids.flatMap(id => {
      const professor = byId.get(id)
      return professor ? [professor] : []
    })
    const results = await Promise.allSettled(
      people.map(professor => Promise.resolve().then(() => onRemove(professor))),
    )
    const removed = people.filter((_, index) => results[index].status === 'fulfilled')
    const failedMessages = [
      ...new Set(
        results.flatMap(result =>
          result.status === 'rejected' ? [professorErrorMessage(result.reason)] : [],
        ),
      ),
    ]
    const failed = failedMessages.length > 0

    setSelected(previous => {
      const next = new Set(previous)
      removed.forEach(professor => next.delete(professor.id))
      return next
    })
    setConfirmIds(null)
    setBusy(false)

    notify({
      message: failed
        ? `Removed ${removed.length} of ${people.length}. ${failedMessages.join(' ')}`
        : removed.length === 1
          ? `${removed[0].name} was removed.`
          : `${removed.length} professors were removed.`,
    })
  }

  return (
    <div className="remove-search">
      <label className="remove-field">
        <Search size={16} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={event => {
            setQuery(event.target.value)
            setLimit(PAGE)
            setSelected(new Set())
            setConfirmIds(null)
          }}
          placeholder="Search professors by name"
          aria-label="Search professors to remove"
        />
      </label>

      <p className="remove-hint" aria-live="polite">
        {!query.trim()
          ? 'Type a name to find professors. Click cards to select one or more.'
          : matches.length === 0
            ? `No professors match “${query.trim()}”.`
            : `${matches.length} found${matches.length > shown.length ? `, showing ${shown.length}` : ''}.`}
      </p>

      <div className="remove-results">
        {shown.map(professor => {
          const isSelected = selected.has(professor.id)
          return (
            <div
              key={professor.id}
              className={`remove-card${isSelected ? ' is-selected' : ''}`}
              role="button"
              tabIndex={0}
              aria-pressed={isSelected}
              onClick={() => toggle(professor.id)}
              onKeyDown={event => {
                if (event.target !== event.currentTarget) return
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  toggle(professor.id)
                }
              }}
            >
              <ProfessorCard
                compact
                professor={professor}
                action={
                  isSelected ? (
                    <button
                      type="button"
                      className="remove-x"
                      aria-label={`Remove ${professor.name}`}
                      title="Remove this professor"
                      onClick={event => {
                        event.stopPropagation()
                        setConfirmIds([professor.id])
                      }}
                    >
                      <X size={16} />
                    </button>
                  ) : null
                }
              />
            </div>
          )
        })}
      </div>

      {matches.length > shown.length ? (
        <button type="button" className="remove-more" onClick={() => setLimit(current => current + PAGE)}>
          Show {Math.min(PAGE, matches.length - shown.length)} more
        </button>
      ) : null}

      {selected.size > 0 ? (
        <div className="remove-bar" role="region" aria-label="Selected professors">
          {confirmIds ? (
            <>
              <span>
                Remove{' '}
                {confirmIds.length === 1
                  ? byId.get(confirmIds[0])?.name
                  : `${confirmIds.length} professors`}{' '}
                permanently?
              </span>
              <button type="button" disabled={busy} onClick={() => setConfirmIds(null)}>
                Cancel
              </button>
              <button
                type="button"
                className="danger"
                disabled={busy}
                onClick={() => void run(confirmIds)}
              >
                {busy ? 'Removing…' : 'Remove'}
              </button>
            </>
          ) : (
            <>
              <span>{selected.size} selected</span>
              <button type="button" onClick={() => setSelected(new Set())}>
                Clear
              </button>
              <button
                type="button"
                className="danger"
                onClick={() => setConfirmIds([...selected])}
              >
                Remove selected
              </button>
            </>
          )}
        </div>
      ) : null}
    </div>
  )
}
