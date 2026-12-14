import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ChevronRight, UserMinus, UserPlus, X } from 'lucide-react'

import './admin.css'

type Mode = 'add' | 'remove'

const OPTIONS = {
  add: {
    title: 'Add a professor',
    blurb: 'Create a new professor record with department and contact details.',
    Icon: UserPlus,
  },
  remove: {
    title: 'Remove a professor',
    blurb: 'Permanently delete a professor and their contact details.',
    Icon: UserMinus,
  },
} as const

export function AdminPanel({ addForm, removeForm }: { addForm: ReactNode; removeForm: ReactNode }) {
  const [mode, setMode] = useState<Mode | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const other: Mode | null = mode === 'add' ? 'remove' : mode === 'remove' ? 'add' : null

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
            const { title, blurb, Icon } = OPTIONS[key]
            return (
              <button
                key={key}
                type="button"
                className="choice-card"
                onClick={() => setMode(key)}
              >
                <span className="eyebrow">Administration</span>
                <span className="choice-icon">
                  <Icon size={22} />
                </span>
                <span className="choice-title">{title}</span>
                <span className="choice-blurb">{blurb}</span>
                <span className="choice-go">
                  Open <ChevronRight size={16} />
                </span>
              </button>
            )
          })}
        </div>
      ) : null}

      {(['add', 'remove'] as Mode[]).map(key => (
        <section
          key={key}
          hidden={mode !== key}
          className="admin-panel"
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
          <span className="eyebrow">Administration</span>
          <h2
            id={`admin-${key}-title`}
            ref={mode === key ? headingRef : undefined}
            tabIndex={-1}
          >
            {OPTIONS[key].title}
          </h2>
          {key === 'add' ? addForm : removeForm}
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
