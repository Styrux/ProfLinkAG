import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Button, Input } from '../components'
import { useToast } from '../components/toastContext'
import { getSupabaseClient } from '../lib/supabase'

export function ResetPasswordPage() {
  const { notify } = useToast()
  const navigate = useNavigate()
  const [isRecovery, setIsRecovery] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const { data } = getSupabaseClient().auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') setIsRecovery(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  const passwordError =
    submitted && (password.length < 8 || password.length > 72)
      ? 'Password must be 8 to 72 characters.'
      : undefined
  const confirmError =
    submitted && confirmPassword !== password ? 'Passwords do not match.' : undefined

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (password.length < 8 || password.length > 72 || confirmPassword !== password) return

    setIsSubmitting(true)
    try {
      const supabase = getSupabaseClient()
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw error
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) throw signOutError
      notify({ message: 'Password updated.' })
      navigate('/', { replace: true, state: { openLogin: true } })
    } catch (error) {
      notify({
        message:
          error instanceof Error ? error.message : 'Could not update your password. Try again.',
      })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="app-page-background flex min-h-screen items-center justify-center px-4 py-6">
      <section className="app-glass-panel w-full max-w-[440px] p-6 sm:p-8">
        <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
        {isRecovery ? (
          <form className="mt-5 space-y-4" noValidate onSubmit={handleSubmit}>
            <div>
              <Input
                label="New password"
                aria-label="New password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={password}
                aria-invalid={Boolean(passwordError)}
                aria-describedby={passwordError ? 'new-password-error' : undefined}
                onChange={event => setPassword(event.target.value)}
              />
              {passwordError ? (
                <p id="new-password-error" className="mt-1 text-xs text-red-700">
                  {passwordError}
                </p>
              ) : null}
            </div>
            <div>
              <Input
                label="Confirm password"
                aria-label="Confirm password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={confirmPassword}
                aria-invalid={Boolean(confirmError)}
                aria-describedby={confirmError ? 'confirm-password-error' : undefined}
                onChange={event => setConfirmPassword(event.target.value)}
              />
              {confirmError ? (
                <p id="confirm-password-error" className="mt-1 text-xs text-red-700">
                  {confirmError}
                </p>
              ) : null}
            </div>
            <Button
              type="submit"
              className="h-11 w-full rounded-xl bg-pup-maroon font-semibold text-white hover:bg-[#690000]"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Updating…' : 'Update password'}
            </Button>
          </form>
        ) : (
          <>
            <p role="status" className="mt-3 text-sm text-stone-600">
              Open this page using the password reset link from your email.
            </p>
            <Link
              to="/"
              state={{ openLogin: true }}
              className="app-secondary-button mt-6 inline-flex min-h-11 items-center px-5 py-2.5 text-sm"
            >
              Back to login
            </Link>
          </>
        )}
      </section>
    </main>
  )
}
