import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { ToastCtx, toastEvent, type ToastNotification } from './toastContext'

type ToastItem = ToastNotification & { id: number }
const DURATION = 5000
const RED = '#C62828'
const YELLOW = '#FACC15'
let nextId = 1

const css = `
@keyframes toast-tick { from { transform: scaleX(1) } to { transform: scaleX(0) } }
.toast-bar { animation: toast-tick ${DURATION}ms linear forwards; transform-origin: left; }
.toast:hover .toast-bar { animation-play-state: paused; }
`

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([])
  const close = useCallback(
    (id: number) => setItems(current => current.filter(item => item.id !== id)),
    [],
  )
  const notify = useCallback((toast: ToastNotification) => {
    setItems(current => [...current.slice(-2), { ...toast, id: nextId++ }])
  }, [])

  useEffect(() => {
    const handleNotification = (event: Event) => {
      notify((event as CustomEvent<ToastNotification>).detail)
    }
    window.addEventListener(toastEvent, handleNotification)
    return () => window.removeEventListener(toastEvent, handleNotification)
  }, [notify])

  const contextValue = useMemo(() => ({ notify }), [notify])

  return (
    <ToastCtx.Provider value={contextValue}>
      {children}
      <style>{css}</style>
      <div
        style={{
          position: 'fixed',
          right: 16,
          bottom: 'var(--toast-bottom, 16px)',
          zIndex: 1000,
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
          width: 'min(380px, calc(100vw - 32px))',
        }}
      >
        {items.map(item => (
          <div
            key={item.id}
            className="toast popup-panel"
            role="status"
            aria-live="polite"
            style={{
              position: 'relative',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              padding: '12px 14px 16px',
              borderRadius: 12,
              background: RED,
              color: '#fff',
              fontSize: 14,
              boxShadow: '0 8px 24px rgba(198,40,40,.35)',
            }}
          >
            <span style={{ flex: 1 }}>{item.message}</span>
            {item.actionLabel && item.onAction ? (
              <button
                type="button"
                onClick={() => {
                  item.onAction?.()
                  close(item.id)
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#fff',
                  fontWeight: 600,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                {item.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              aria-label="Dismiss"
              onClick={() => close(item.id)}
              style={{
                background: 'none',
                border: 'none',
                color: 'rgba(255,255,255,.75)',
                cursor: 'pointer',
                display: 'grid',
                padding: 0,
              }}
            >
              <X size={16} />
            </button>
            <div
              className="toast-bar"
              onAnimationEnd={() => close(item.id)}
              style={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 4,
                background: YELLOW,
              }}
            />
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
