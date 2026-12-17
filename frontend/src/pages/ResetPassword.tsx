import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useToast } from '../components/toastContext'
import { getSupabaseClient } from '../lib/supabase'

type ResetState = 'checking' | 'ready' | 'expired'

const inputClass =
  'mt-1 block h-10 w-full rounded-[10px] border border-slate-200 px-3 text-slate-900 outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20'

export function ResetPassword() {
  const { notify } = useToast()
  const navigate = useNavigate()
  const [state, setState] = useState<ResetState>(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    return hash.get('error') || hash.get('error_code') ? 'expired' : 'checking'
  })
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const hash = new URLSearchParams(window.location.hash.slice(1))
    if (hash.get('error') || hash.get('error_code')) return

    const supabase = getSupabaseClient()
    const { data } = supabase.auth.onAuthStateChange(event => {
      if (event === 'PASSWORD_RECOVERY') setState('ready')
    })

    const code = new URLSearchParams(window.location.search).get('code')
    if (code) {
      void supabase.auth
        .exchangeCodeForSession(code)
        .then(({ error: exchangeError }) => setState(exchangeError ? 'expired' : 'ready'))
        .catch(() => setState('expired'))
    }
    void supabase.auth
      .getSession()
      .then(({ data: sessionData, error: sessionError }) => {
        if (sessionError) setState('expired')
        else if (sessionData.session) setState('ready')
      })
      .catch(() => setState('expired'))

    const timer = window.setTimeout(
      () => setState(current => (current === 'checking' ? 'expired' : current)),
      5000,
    )
    return () => {
      data.subscription.unsubscribe()
      window.clearTimeout(timer)
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (password.length < 8 || password.length > 72) {
      setError('Password must be 8 to 72 characters.')
      return
    }
    if (password !== confirm) {
      setError('Passwords do not match.')
      return
    }

    setBusy(true)
    try {
      const supabase = getSupabaseClient()
      const { error: updateError } = await supabase.auth.updateUser({ password })
      if (updateError) {
        setError(updateError.message)
        return
      }
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        setError(signOutError.message)
        return
      }
      notify({ message: 'Password updated. Log in with your Student ID.' })
      navigate('/', { replace: true, state: { openLogin: true } })
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not update your password. Try again.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="app-page-background grid min-h-screen place-items-center p-4">
      <section className="popup-panel app-glass-panel w-full max-w-[420px] rounded-3xl bg-white p-6 shadow-[0_20px_40px_-12px_rgba(15,23,42,0.2)] sm:p-8">
        <h1 className="mb-1 text-2xl font-semibold text-slate-900">Set a new password</h1>

        {state === 'checking' ? (
          <p role="status" className="text-slate-600">
            Checking your link…
          </p>
        ) : null}

        {state === 'expired' ? (
          <>
            <p className="text-slate-600">
              This link has expired or was already used. Request a new one from the login page.
            </p>
            <Link
              to="/"
              state={{ openLogin: true }}
              className="font-bold text-pup-maroon hover:underline"
            >
              Back to login
            </Link>
          </>
        ) : null}

        {state === 'ready' ? (
          <form className="grid gap-3" onSubmit={submit}>
            <label className="text-[13px] text-slate-600">
              New password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={password}
                onChange={event => setPassword(event.target.value)}
                className={inputClass}
              />
            </label>
            <label className="text-[13px] text-slate-600">
              Confirm password
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={confirm}
                onChange={event => setConfirm(event.target.value)}
                className={inputClass}
              />
            </label>
            {error ? (
              <p role="alert" className="m-0 text-[13px] text-pup-maroon">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy}
              className="h-[42px] rounded-xl border-0 bg-pup-maroon font-bold text-white transition-colors hover:bg-[#690000] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Saving…' : 'Update password'}
            </button>
          </form>
        ) : null}
      </section>
    </main>
  )
}
