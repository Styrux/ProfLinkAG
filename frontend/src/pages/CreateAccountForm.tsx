import { useState, type FormEvent } from 'react'
import { Eye, EyeOff } from 'lucide-react'

import { useToast } from '../components/toastContext'
import { getAuthApiErrorMessage } from '../features/auth/authApi'
import { getSupabaseClient } from '../lib/supabase'

type AccountFields = {
  fullName: string
  studentId: string
  program: string
  section: string
  email: string
  password: string
  confirmPassword: string
  code: string
}

type AccountField = keyof AccountFields

const emptyFields: AccountFields = {
  fullName: '',
  studentId: '',
  program: '',
  section: '',
  email: '',
  password: '',
  confirmPassword: '',
  code: '',
}

const studentIdPattern = /^20\d{2}-\d{5}-MN-\d$/
const codePattern = /^[A-HJ-NP-Z2-9]{6}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function validate(fields: AccountFields): Partial<Record<AccountField, string>> {
  const errors: Partial<Record<AccountField, string>> = {}
  if (!fields.fullName.trim()) errors.fullName = 'Enter your full name.'
  if (!studentIdPattern.test(fields.studentId))
    errors.studentId = 'Enter an ID in the format 20XX-XXXXX-MN-0.'
  if (!fields.program.trim()) errors.program = 'Enter your program.'
  if (!fields.section.trim()) errors.section = 'Enter your section.'
  if (!emailPattern.test(fields.email.trim())) errors.email = 'Enter a valid email address.'
  if (fields.password.length < 8 || fields.password.length > 72)
    errors.password = 'Password must be 8 to 72 characters.'
  if (fields.confirmPassword !== fields.password)
    errors.confirmPassword = 'Passwords do not match.'
  if (!codePattern.test(fields.code)) errors.code = 'Enter the 6-character verification code.'
  return errors
}

function FieldError({ id, message }: { id: string; message?: string }) {
  return message ? (
    <p id={id} className="error">
      {message}
    </p>
  ) : null
}

export function CreateAccountForm({ onCreated }: { onCreated: () => void }) {
  const { notify } = useToast()
  const [fields, setFields] = useState(emptyFields)
  const [touched, setTouched] = useState<Partial<Record<AccountField, boolean>>>({})
  const [submitted, setSubmitted] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const errors = validate(fields)

  function updateField(field: AccountField, value: string) {
    const normalized =
      field === 'studentId'
        ? value.toUpperCase()
        : field === 'code'
          ? value.toUpperCase().replace(/[\s-]/g, '').slice(0, 6)
          : value
    setFields(current => ({ ...current, [field]: normalized }))
  }

  function errorFor(field: AccountField) {
    return submitted || touched[field] ? errors[field] : undefined
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitted(true)
    if (Object.keys(errors).length > 0) return

    setIsSubmitting(true)
    try {
      const { error } = await getSupabaseClient().functions.invoke('auth-api', {
        body: {
          action: 'register',
          fullName: fields.fullName.trim(),
          studentId: fields.studentId,
          program: fields.program.trim(),
          section: fields.section.trim(),
          email: fields.email.trim(),
          password: fields.password,
          code: fields.code,
        },
      })
      if (error) throw new Error(await getAuthApiErrorMessage(error))
      notify({ message: 'Account created. Log in with your Student ID.' })
      onCreated()
    } catch (error) {
      notify({ message: await getAuthApiErrorMessage(error) })
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} style={{ display: 'contents' }}>
      <div className="modal-body signup-body">
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="full-name">Full name</label>
            <input
              id="full-name"
              aria-label="Full name"
              autoComplete="name"
              required
              value={fields.fullName}
              aria-invalid={Boolean(errorFor('fullName'))}
              aria-describedby={errorFor('fullName') ? 'full-name-error' : undefined}
              onBlur={() => setTouched(current => ({ ...current, fullName: true }))}
              onChange={event => updateField('fullName', event.target.value)}
            />
            <FieldError id="full-name-error" message={errorFor('fullName')} />
          </div>

          <div className="field">
            <label htmlFor="student-id">Student ID</label>
            <input
              id="student-id"
              aria-label="Student ID"
              type="text"
              placeholder="20XX-XXXXX-MN-0"
              pattern="20\d{2}-\d{5}-MN-\d"
              title="Format: 20XX-XXXXX-MN-0"
              maxLength={15}
              autoComplete="username"
              required
              value={fields.studentId}
              aria-invalid={Boolean(errorFor('studentId'))}
              aria-describedby={errorFor('studentId') ? 'student-id-error' : undefined}
              onBlur={() => setTouched(current => ({ ...current, studentId: true }))}
              onChange={event => updateField('studentId', event.target.value)}
            />
            <FieldError id="student-id-error" message={errorFor('studentId')} />
          </div>

          <div className="field">
            <label htmlFor="program">Program</label>
            <input
              id="program"
              aria-label="Program"
              autoComplete="organization-title"
              required
              value={fields.program}
              aria-invalid={Boolean(errorFor('program'))}
              aria-describedby={errorFor('program') ? 'program-error' : undefined}
              onBlur={() => setTouched(current => ({ ...current, program: true }))}
              onChange={event => updateField('program', event.target.value)}
            />
            <FieldError id="program-error" message={errorFor('program')} />
          </div>

          <div className="field">
            <label htmlFor="section">Section</label>
            <input
              id="section"
              aria-label="Section"
              autoComplete="off"
              required
              value={fields.section}
              aria-invalid={Boolean(errorFor('section'))}
              aria-describedby={errorFor('section') ? 'section-error' : undefined}
              onBlur={() => setTouched(current => ({ ...current, section: true }))}
              onChange={event => updateField('section', event.target.value)}
            />
            <FieldError id="section-error" message={errorFor('section')} />
          </div>

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              aria-label="Email"
              type="email"
              autoComplete="email"
              required
              value={fields.email}
              aria-invalid={Boolean(errorFor('email'))}
              aria-describedby={`email-helper${errorFor('email') ? ' email-error' : ''}`}
              onBlur={() => setTouched(current => ({ ...current, email: true }))}
              onChange={event => updateField('email', event.target.value)}
            />
            <p id="email-helper" className="hint">
              Used only for password resets.
            </p>
            <FieldError id="email-error" message={errorFor('email')} />
          </div>

          <div className="form-divider">Account security</div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <div className="with-eye">
              <input
                id="password"
                aria-label="Password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={fields.password}
                aria-invalid={Boolean(errorFor('password'))}
                aria-describedby={errorFor('password') ? 'password-error' : undefined}
                onBlur={() => setTouched(current => ({ ...current, password: true }))}
                onChange={event => updateField('password', event.target.value)}
              />
              <button
                type="button"
                aria-label={showPasswords ? 'Hide password' : 'Show password'}
                onClick={() => setShowPasswords(value => !value)}
                className="eye"
              >
                {showPasswords ? (
                  <EyeOff aria-hidden="true" size={16} />
                ) : (
                  <Eye aria-hidden="true" size={16} />
                )}
              </button>
            </div>
            <FieldError id="password-error" message={errorFor('password')} />
          </div>

          <div className="field">
            <label htmlFor="confirm-password">Confirm password</label>
            <div className="with-eye">
              <input
                id="confirm-password"
                aria-label="Confirm password"
                type={showPasswords ? 'text' : 'password'}
                autoComplete="new-password"
                minLength={8}
                maxLength={72}
                required
                value={fields.confirmPassword}
                aria-invalid={Boolean(errorFor('confirmPassword'))}
                aria-describedby={
                  errorFor('confirmPassword') ? 'confirm-password-error' : undefined
                }
                onBlur={() => setTouched(current => ({ ...current, confirmPassword: true }))}
                onChange={event => updateField('confirmPassword', event.target.value)}
              />
              <button
                type="button"
                aria-label={showPasswords ? 'Hide password' : 'Show password'}
                onClick={() => setShowPasswords(value => !value)}
                className="eye"
              >
                {showPasswords ? (
                  <EyeOff aria-hidden="true" size={16} />
                ) : (
                  <Eye aria-hidden="true" size={16} />
                )}
              </button>
            </div>
            <FieldError id="confirm-password-error" message={errorFor('confirmPassword')} />
          </div>

          <div className="form-divider">Verification</div>

          <div className="field full">
            <label htmlFor="verification-code">Verification code</label>
            <input
              id="verification-code"
              aria-label="Verification code"
              type="text"
              pattern="[A-HJ-NP-Z2-9]{6}"
              maxLength={6}
              autoComplete="off"
              required
              value={fields.code}
              aria-invalid={Boolean(errorFor('code'))}
              aria-describedby={errorFor('code') ? 'code-error' : undefined}
              onBlur={() => setTouched(current => ({ ...current, code: true }))}
              onChange={event => updateField('code', event.target.value)}
              className="code-input"
            />
            <FieldError id="code-error" message={errorFor('code')} />
          </div>
        </div>
      </div>

      <div className="modal-foot signup-foot">
        <button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Creating account…' : 'Create account'}
        </button>
      </div>
    </form>
  )
}
