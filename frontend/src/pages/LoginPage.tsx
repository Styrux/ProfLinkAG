import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'

import { Button, Card, Input } from '../components'
import { useAuth } from '../hooks/useAuth'

export function LoginPage() {
  const { authError, isAuthenticated, isLoading, signIn, user } = useAuth()
  const navigate = useNavigate()
  const [studentId, setStudentId] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!isLoading && isAuthenticated) {
    return <Navigate to={user?.role === 'admin' ? '/admin' : '/'} replace />
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError(null)
    if (!/^20\d{2}-\d{5}-MN-\d$/.test(studentId)) {
      setError('Enter an ID in the format 20XX-XXXXX-MN-0.')
      return
    }

    setIsSubmitting(true)
    try {
      const role = await signIn(studentId, password)
      navigate(role === 'admin' ? '/admin' : '/', { replace: true })
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Sign in failed. Try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f1] px-4 py-10">
      <div className="mx-auto max-w-lg">
        <Card className="space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
              Access
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Login</h1>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <Input
              label="Student ID"
              type="text"
              placeholder="20XX-XXXXX-MN-0"
              pattern="20\d{2}-\d{5}-MN-\d"
              title="Format: 20XX-XXXXX-MN-0"
              maxLength={15}
              autoComplete="username"
              required
              value={studentId}
              onChange={event => setStudentId(event.target.value)}
            />
            <Input
              label="Password"
              type="password"
              placeholder="Password"
              autoComplete="current-password"
              required
              value={password}
              onChange={event => setPassword(event.target.value)}
            />
            {error || authError ? (
              <p role="alert" className="text-sm text-red-700">
                {error ?? authError}
              </p>
            ) : null}
            <Button type="submit" className="w-full" disabled={isSubmitting || isLoading}>
              {isSubmitting ? 'Signing in...' : 'Continue'}
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
