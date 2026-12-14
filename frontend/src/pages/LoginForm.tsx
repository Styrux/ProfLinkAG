import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { Button, Input } from '../components'
import { useToast } from '../components/toastContext'
import { useAuth } from '../hooks/useAuth'

export function LoginForm({ autoFocusStudentId = false }: { autoFocusStudentId?: boolean }) {
  const { authError, isLoading, signIn } = useAuth()
  const { notify } = useToast()
  const navigate = useNavigate()
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (authError) notify({ message: authError })
  }, [authError, notify])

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

  return (
    <div className="min-w-0">
      <h2 id="login-title" className="mb-4 text-base font-semibold text-slate-900">
        Log into ProfLink!
      </h2>
      <form className="space-y-2" onSubmit={handleSubmit}>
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
          <Link
            to="/forgot-password"
            className="text-xs text-stone-600 underline-offset-2 hover:text-pup-maroon hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
          >
            Forgot Password?
          </Link>
        </div>
        <Button
          type="submit"
          className="mt-3 h-[52px] w-full rounded-xl bg-pup-maroon text-sm font-semibold uppercase hover:bg-[#690000]"
          disabled={isSubmitting || isLoading}
        >
          {isSubmitting ? 'Signing in...' : 'Log in'}
        </Button>
        <p className="pt-1 text-center text-xs text-stone-600">
          <Link
            to="/privacy-terms"
            className="underline-offset-2 hover:text-pup-maroon hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pup-maroon"
          >
            Privacy Statement &amp; Terms and Condition
          </Link>
        </p>
      </form>
    </div>
  )
}
