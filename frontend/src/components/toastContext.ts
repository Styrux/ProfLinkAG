import { createContext, useContext } from 'react'

export type ToastNotification = {
  message: string
  actionLabel?: string
  onAction?: () => void
}

type ToastContextValue = { notify: (toast: ToastNotification) => void }

export const ToastCtx = createContext<ToastContextValue>({ notify: () => {} })
export const toastEvent = 'proflink:notify'

export function notifyToast(toast: ToastNotification) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(toastEvent, { detail: toast }))
  }
}

export function useToast() {
  return useContext(ToastCtx)
}
