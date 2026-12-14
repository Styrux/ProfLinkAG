import { useState, type FormEvent } from 'react'

import { Button, Input } from '../components'
import { useToast } from '../components/toastContext'
import { getSupabaseClient } from '../lib/supabase'

type AccessRequest = {
  name: string
  program: string
  section: string
  email: string
}

function getErrorMessage(error: unknown) {
  if (error instanceof Error) return error.message
  if (error && typeof error === 'object' && 'message' in error) {
    return String(error.message)
  }
  return 'Could not submit your access request. Please try again.'
}

export function AccessRequestForm() {
  const { notify } = useToast()
  const [request, setRequest] = useState<AccessRequest>({
    name: '',
    program: '',
    section: '',
    email: '',
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSubmitted, setIsSubmitted] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setIsSubmitting(true)

    try {
      const { error: submissionError } = await getSupabaseClient().from('access_requests').insert({
        name: request.name.trim(),
        program: request.program.trim(),
        section: request.section.trim(),
        email: request.email.trim(),
      })

      if (submissionError) throw submissionError
      setIsSubmitted(true)
      notify({ message: 'Your access request has been received.' })
    } catch (submissionError) {
      notify({ message: getErrorMessage(submissionError) })
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isSubmitted) {
    return (
      <div>
        <h2 id="access-request-title" className="mb-3 text-lg font-semibold text-slate-900">
          Request submitted
        </h2>
      </div>
    )
  }

  return (
    <div>
      <h2 id="access-request-title" className="mb-4 text-lg font-semibold text-slate-900">
        Request access
      </h2>
      <form className="space-y-3" onSubmit={handleSubmit}>
        <div>
          <span className="mb-1 block text-xs font-medium text-stone-600">Name</span>
          <Input
            aria-label="Name"
            autoComplete="name"
            required
            value={request.name}
            onChange={event => setRequest(current => ({ ...current, name: event.target.value }))}
            className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div className="min-w-0">
            <span className="mb-1 block text-xs font-medium text-stone-600">Program</span>
            <Input
              aria-label="Program"
              autoComplete="off"
              required
              value={request.program}
              onChange={event =>
                setRequest(current => ({ ...current, program: event.target.value }))
              }
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            />
          </div>
          <div className="min-w-0">
            <span className="mb-1 block text-xs font-medium text-stone-600">Section</span>
            <Input
              aria-label="Section"
              required
              value={request.section}
              onChange={event =>
                setRequest(current => ({ ...current, section: event.target.value }))
              }
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            />
          </div>
        </div>
        <div>
          <span className="mb-1 block text-xs font-medium text-stone-600">Email</span>
          <Input
            aria-label="Email"
            type="email"
            autoComplete="email"
            required
            value={request.email}
            onChange={event => setRequest(current => ({ ...current, email: event.target.value }))}
            className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          />
        </div>
        <Button
          type="submit"
          className="h-11 w-full rounded-xl bg-pup-maroon text-sm font-semibold text-white hover:bg-[#690000]"
          disabled={isSubmitting}
        >
          {isSubmitting ? 'Submitting...' : 'Submit request'}
        </Button>
      </form>
    </div>
  )
}
