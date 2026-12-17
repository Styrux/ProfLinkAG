import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ChevronRight,
  KeyRound,
  ShieldCheck,
  UserMinus,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react'

import './admin.css'

export type AdminMode = 'add' | 'remove' | 'codes' | 'admins'

const ORDER: AdminMode[] = ['add', 'remove', 'codes', 'admins']

const MODES: Record<
  AdminMode,
  { title: string; blurb: string; Icon: LucideIcon; devOnly?: boolean; wide?: boolean }
> = {
  add: {
    title: 'Add a professor',
    blurb: 'Create a new professor record with department and contact details.',
    Icon: UserPlus,
  },
  remove: {
    title: 'Remove a professor',
    blurb: 'Search for professors and permanently delete their records.',
    Icon: UserMinus,
    wide: true,
  },
  codes: {
    title: 'Invite codes',
    blurb: 'Generate one-time verification codes for new accounts.',
    Icon: KeyRound,
    wide: true,
  },
  admins: {
    title: 'Appoint admins',
    blurb: 'Give a student account admin access, or take it away.',
    Icon: ShieldCheck,
    devOnly: true,
    wide: true,
  },
}

export function AdminPanel({
  forms,
  isDev,
}: {
  forms: Partial<Record<AdminMode, ReactNode>>
  isDev: boolean
}) {
  const [mode, setMode] = useState<AdminMode | null>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const dockRef = useRef<HTMLElement>(null)

  const available = ORDER.filter(key => forms[key] && (!MODES[key].devOnly || isDev))
  const others = mode ? available.filter(key => key !== mode) : []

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
    const root = document.documentElement
    const dock = dockRef.current
    if (!mode || !dock) {
      root.style.removeProperty('--toast-bottom')
      return
    }

    const update = () => root.style.setProperty('--toast-bottom', `${dock.offsetHeight + 40}px`)
    update()
    if (typeof ResizeObserver === 'undefined') {
      return () => root.style.removeProperty('--toast-bottom')
    }

    const resizeObserver = new ResizeObserver(update)
    resizeObserver.observe(dock)
    return () => {
      resizeObserver.disconnect()
      root.style.removeProperty('--toast-bottom')
    }
  }, [mode, others.length])

  return (
    <div className="admin-stage">
      {!mode && (
        <div className="admin-choices">
          {available.map(key => {
            const { title, blurb, Icon } = MODES[key]
            return (
              <button
                key={key}
                type="button"
                className="choice-card app-glass-panel"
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
      )}

      {available.map(key => (
        <section
          key={key}
          hidden={mode !== key}
          className={`admin-panel app-glass-panel${MODES[key].wide ? ' admin-panel--wide' : ''}`}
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
            {MODES[key].title}
          </h2>
          {forms[key]}
        </section>
      ))}

      {others.length > 0 && (
        <nav ref={dockRef} className="admin-dock" aria-label="Other admin tools">
          {others.map((key, index) => {
            const { title, Icon } = MODES[key]
            return (
              <button
                key={key}
                type="button"
                className="admin-chip"
                aria-label={`Switch to ${title}`}
                title={title}
                style={{ animationDelay: `${index * 60}ms` }}
                onClick={() => setMode(key)}
              >
                <Icon size={18} />
                <span className="chip-label">{title}</span>
              </button>
            )
          })}
        </nav>
      )}
    </div>
  )
}
