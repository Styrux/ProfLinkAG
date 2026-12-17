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
    <div className="popup-backdrop" onClick={onCancel}>
      <div
        className="popup-panel modal-panel"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="signout-title"
        aria-describedby="signout-desc"
        onClick={event => event.stopPropagation()}
      >
        <div className="modal-head">
          <button type="button" className="modal-close" aria-label="Close" onClick={onCancel}>
            <X aria-hidden="true" size={18} />
          </button>
          <h2
            id="signout-title"
            className="m-0 text-base font-semibold text-slate-900"
          >
            Sign out?
          </h2>
        </div>
        <div className="modal-body">
          <div className="flex items-start gap-3">
            <img src="/signout-mascot.png" alt="" width={64} className="h-auto w-16 shrink-0" />
            <p
              id="signout-desc"
              className="m-0 mt-1 text-[13px] leading-[1.45] text-slate-600"
            >
              Are you sure you want to sign out of ProfLink?
            </p>
          </div>
        </div>
        <div className="modal-foot">
          <button
            ref={cancelRef}
            type="button"
            onClick={onCancel}
            className="app-secondary-button rounded-xl border border-[#E8C4C4] px-4 py-2 text-sm font-semibold text-pup-maroon"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="app-primary-button rounded-xl px-4 py-2 text-sm font-bold text-white"
          >
            Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
