import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, KeyRound, UserMinus, UserPlus, X } from 'lucide-react'

import './admin.css'

type Mode = 'add' | 'remove' | 'invite'

const OPTIONS = {
  add: {
    title: 'Add a professor',
    blurb: 'Create a new professor record with department and contact details.',
    description:
      'Email, Facebook, and LinkedIn are stored with consent disabled. A phone number is shared when provided.',
    Icon: UserPlus,
  },
  remove: {
    title: 'Remove a professor',
    blurb: 'Permanently delete a professor and their contact details.',
    description: 'Removing a professor permanently deletes their record and contact details.',
    Icon: UserMinus,
  },
  invite: {
    title: 'Invite codes',
    blurb: 'Generate and manage sign-up codes for approved users.',
    description: 'Create one-time sign-up codes and revoke unused codes.',
    Icon: KeyRound,
  },
} as const

export function AdminPanel({
  addForm,
  removeForm,
  inviteCodesForm,
}: {
  addForm: ReactNode
  removeForm: ReactNode
  inviteCodesForm: ReactNode
}) {
  const [mode, setMode] = useState<Mode | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const other: Mode | null = mode === 'add' ? 'remove' : mode ? 'add' : null

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMode(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    if (mode) headingRef.current?.focus()
  }, [mode])

  useEffect(() => {
    document.documentElement.style.setProperty('--toast-bottom', mode ? '88px' : '16px')
    return () => {
      document.documentElement.style.removeProperty('--toast-bottom')
    }
  }, [mode])

  return (
    <div className="admin-stage">
      {!mode ? (
        <div className="admin-choices">
          {(Object.keys(OPTIONS) as Mode[]).map(key => {
            const { title, blurb } = OPTIONS[key]
            return (
              <button
                key={key}
                type="button"
                className="choice-card app-glass-panel"
                onClick={() => setMode(key)}
              >
                <span className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
                  {key === 'invite' ? <KeyRound size={16} aria-hidden /> : null}
                  Administration
                </span>
                <span className="mt-2 text-[28px] font-bold text-slate-900">{title}</span>
                <span className="mt-2 text-sm text-slate-600">{blurb}</span>
                <span className="choice-open-wrap">
                  <span className="app-primary-button inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium text-white">
                    Open <ChevronRight size={16} />
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      {(['add', 'remove', 'invite'] as Mode[]).map(key => (
        <section
          key={key}
          hidden={mode !== key}
          className={`admin-panel app-glass-panel space-y-5${key === 'remove' ? ' admin-panel--wide' : ''}`}
          aria-labelledby={`admin-${key}-title`}
        >
          <button
            type="button"
            className="panel-close"
            aria-label="Close"
            onClick={() => setMode(null)}
          >
            <X size={18} />
          </button>
          <div>
            <span className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
              Administration
            </span>
            <h2
              id={`admin-${key}-title`}
              ref={mode === key ? headingRef : undefined}
              tabIndex={-1}
              className="mt-2 text-[28px] font-bold text-slate-900 outline-none"
            >
              {OPTIONS[key].title}
            </h2>
            <p className="mt-2 text-sm text-slate-600">{OPTIONS[key].description}</p>
          </div>
          {key === 'add'
            ? addForm
            : key === 'remove'
              ? removeForm
              : mode === 'invite'
                ? inviteCodesForm
                : null}
        </section>
      ))}

      {other ? (
        <button
          key={other}
          type="button"
          className="admin-chip"
          aria-label={`Switch to ${OPTIONS[other].title}`}
          onClick={() => setMode(other)}
        >
          {(() => {
            const Icon = OPTIONS[other].Icon
            return <Icon size={18} />
          })()}
          {OPTIONS[other].title}
        </button>
      ) : null}
    </div>
  )
}
