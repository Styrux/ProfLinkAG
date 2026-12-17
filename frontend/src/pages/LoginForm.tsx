import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate } from 'react-router-dom'
import { X } from 'lucide-react'

import { Button, Input } from '../components'
import { useToast } from '../components/toastContext'
import { useAuth } from '../hooks/useAuth'
import { getSupabaseClient } from '../lib/supabase'

export function LoginForm({
  autoFocusStudentId = false,
  showTitle = true,
}: {
  autoFocusStudentId?: boolean
  showTitle?: boolean
}) {
  const { authError, isLoading, signIn } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [forgotOpen, setForgotOpen] = useState(false)
  const [forgotIdentifier, setForgotIdentifier] = useState('')
  const [forgotSubmitting, setForgotSubmitting] = useState(false)
  const forgotDialogRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (authError) notify({ message: authError })
  }, [authError, notify])

  useEffect(() => {
    if (forgotOpen) {
      const input = forgotDialogRef.current?.querySelector<HTMLInputElement>('input')
      input?.focus()
      input?.scrollIntoView?.({ block: 'nearest' })
    }
  }, [forgotOpen])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!/^20\d{2}-\d{5}-MN-\d$/.test(studentId)) {
      notify({ message: 'Enter an ID in the format 20XX-XXXXX-MN-0.' })
      return
    }

    setIsSubmitting(true)
    try {
      const role = await signIn(studentId, password)
      navigate(role === 'admin' ? '/admin' : '/directory', { replace: true })
    } catch (signInError) {
      notify({
        message: signInError instanceof Error ? signInError.message : 'Sign in failed. Try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleForgotSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setForgotSubmitting(true)
    try {
      await getSupabaseClient().functions.invoke('auth-api', {
        body: { action: 'forgot', identifier: forgotIdentifier.trim() },
      })
    } catch {
      // Keep the response identical whether or not an account matches.
    } finally {
      notify({
        message: 'If an account matches, we sent a reset link to its email.',
      })
      setForgotSubmitting(false)
      setForgotOpen(false)
    }
  }

  function handleForgotKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      setForgotOpen(false)
    }
  }

  return (
    <>
      <form className="contents" onSubmit={handleSubmit}>
        <div className="modal-body grid gap-3">
          {showTitle ? (
            <h2 id="login-title" className="text-base font-semibold text-slate-900">
              Log into ProfLink!
            </h2>
          ) : null}
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-600">Student ID</span>
            <Input
              aria-label="Student ID"
              autoFocus={autoFocusStudentId}
              type="text"
              placeholder="20XX-XXXXX-MN-0"
              pattern="20\d{2}-\d{5}-MN-\d"
              title="Format: 20XX-XXXXX-MN-0"
              maxLength={15}
              autoComplete="username"
              required
              value={studentId}
              onChange={event => setStudentId(event.target.value)}
              className="h-[50px] rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            />
          </label>
          <label className="block">
            <span className="mb-1 block text-xs font-medium text-stone-600">Password</span>
            <Input
              aria-label="Password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
              className="h-[50px] rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setForgotOpen(true)}
              className="text-xs text-stone-600 underline-offset-2 hover:text-pup-maroon hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
            >
              Forgot Password?
            </button>
          </div>
          <p className="pt-1 text-center text-xs text-stone-600">
            <Link
              to="/privacy-terms"
              className="underline-offset-2 hover:text-pup-maroon hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
            >
              Privacy Statement &amp; Terms and Condition
            </Link>
          </p>
        </div>
        <div className="modal-foot">
          <Button
            type="submit"
            className="h-[52px] w-full rounded-xl bg-pup-maroon text-sm font-semibold uppercase hover:bg-[#690000]"
            disabled={isSubmitting || isLoading}
          >
            {isSubmitting ? 'Signing in...' : 'Log in'}
          </Button>
        </div>
      </form>

      {forgotOpen ? (
        createPortal(
          <div
            className="popup-backdrop"
            onMouseDown={event => {
              if (event.target === event.currentTarget) setForgotOpen(false)
            }}
            onKeyDown={handleForgotKeyDown}
          >
            <section
              ref={forgotDialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="forgot-password-title"
              className="popup-panel modal-panel"
            >
              <div className="modal-head">
                <h2 id="forgot-password-title" className="text-base font-semibold text-slate-900">
                  Reset your password
                </h2>
                <button
                  type="button"
                  className="modal-close"
                  aria-label="Close"
                  onClick={() => setForgotOpen(false)}
                >
                  <X aria-hidden="true" size={20} />
                </button>
              </div>
              <form className="contents" onSubmit={handleForgotSubmit}>
                <div className="modal-body">
                  <Input
                    label="Student ID or email"
                    aria-label="Student ID or email"
                    autoFocus
                    autoComplete="username"
                    required
                    value={forgotIdentifier}
                    onChange={event => setForgotIdentifier(event.target.value)}
                    className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
                  />
                </div>
                <div className="modal-foot">
                  <Button
                    type="button"
                    variant="secondary"
                    className="rounded-xl border-slate-300"
                    onClick={() => setForgotOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    className="rounded-xl bg-pup-maroon text-white hover:bg-[#690000]"
                    disabled={forgotSubmitting}
                  >
                    {forgotSubmitting ? 'Sending…' : 'Send reset link'}
                  </Button>
                </div>
              </form>
            </section>
          </div>,
          document.body,
        )
      ) : null}
    </>
  )
}
