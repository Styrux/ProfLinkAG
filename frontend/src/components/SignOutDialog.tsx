import { useEffect, useRef } from 'react'
import { X } from 'lucide-react'

export function SignOutDialog({
  open,
  onCancel,
  onConfirm,
}: {
  open: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const cancelRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    cancelRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onCancel])

  if (!open) return null

  return (
    <div
      className="popup-backdrop"
      onClick={onCancel}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        display: 'grid',
        placeItems: 'center',
        background: 'rgba(15,23,42,.45)',
        padding: 16,
      }}
    >
      <div
        className="popup-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        aria-describedby="signout-desc"
        onClick={event => event.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(440px, 100%)',
          padding: '20px 20px 18px',
          background: '#fff',
          borderRadius: 20,
          boxShadow: '0 20px 40px -12px rgba(15,23,42,.28)',
        }}
      >
        <button
          type="button"
          aria-label="Close"
          onClick={onCancel}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            display: 'grid',
            placeItems: 'center',
            width: 28,
            height: 28,
            border: 'none',
            background: 'none',
            color: '#475569',
            borderRadius: 8,
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>

        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', paddingRight: 28 }}>
          <img
            src="/signout-mascot.png"
            alt=""
            width={64}
            style={{ width: 64, height: 'auto', flex: 'none', objectFit: 'contain' }}
          />
          <div>
            <h2
              id="signout-title"
              style={{ margin: '4px 0 4px', fontSize: 16, fontWeight: 600, color: '#0F172A' }}
            >
              Sign out?
            </h2>
            <p
              id="signout-desc"
              style={{ margin: 0, fontSize: 13, lineHeight: 1.45, color: '#475569' }}
            >
              Are you sure you want to sign out of ProfLink?
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 18 }}>
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            style={{
              padding: '8px 16px',
              borderRadius: 10,
              border: '1px solid #E8C4C4',
              background: '#fff',
              color: '#800000',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            style={{
              padding: '8px 16px',
              borderRadius: 10,
              border: 'none',
              background: '#800000',
              color: '#fff',
              fontWeight: 700,
              cursor: 'pointer',
              boxShadow: '0 6px 14px rgba(128,0,0,.28)',
            }}
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
