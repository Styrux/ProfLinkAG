import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import { X } from 'lucide-react'

import { Button, Input } from '../../components'
import { useToast } from '../../components/toastContext'
import { useAuth } from '../../hooks/useAuth'
import { getAuthApiErrorMessage } from '../auth/authApi'
import { getSupabaseClient } from '../../lib/supabase'
import type { College } from '../../api/professors'

type AdminRow = {
  studentId: string
  fullName: string | null
  department: string | null
}

const text = (value: unknown) =>
  typeof value === 'string' && value.trim() !== '' ? value.trim() : null

function parseAdmin(value: unknown, index: number): AdminRow {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`The server returned an invalid admin at row ${index + 1}.`)
  }
  const row = value as Record<string, unknown>
  const studentId = text(row.student_id ?? row.studentId)
  if (!studentId) {
    throw new Error(`The server returned an admin without a Student ID at row ${index + 1}.`)
  }
  return {
    studentId,
    fullName: text(row.full_name ?? row.fullName),
    department: text(row.department),
  }
}

function parseAdmins(data: unknown): AdminRow[] {
  if (typeof data !== 'object' || data === null || !('admins' in data) || !Array.isArray(data.admins)) {
    throw new Error('The server returned an invalid admin list.')
  }
  return data.admins.map(parseAdmin)
}

export function AppointAdminsPanel({ colleges }: { colleges: College[] }) {
  const { notify } = useToast()
  const { user } = useAuth()
  const availableColleges = useMemo(() => {
    const unique = new Map<string, College>()
    colleges.forEach(college => {
      if (!unique.has(college.code)) unique.set(college.code, college)
    })
    return [...unique.values()].sort((a, b) => a.name.localeCompare(b.name))
  }, [colleges])
  const [studentId, setStudentId] = useState('')
  const [department, setDepartment] = useState('')
  const [studentIdError, setStudentIdError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [admins, setAdmins] = useState<AdminRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const [selectedAdmin, setSelectedAdmin] = useState<AdminRow | null>(null)
  const [isRevoking, setIsRevoking] = useState(false)
  const [currentStudentId, setCurrentStudentId] = useState<string | null>(null)

  const loadAdmins = useCallback(async () => {
    try {
      const { data, error } = await getSupabaseClient().functions.invoke('auth-api', {
        body: { action: 'list-admins' },
      })
      if (error) throw new Error(await getAuthApiErrorMessage(error))
      setAdmins(parseAdmins(data))
      setListError(false)
    } catch (error) {
      setListError(true)
      notify({ message: await getAuthApiErrorMessage(error) })
    } finally {
      setIsLoading(false)
    }
  }, [notify])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadAdmins()
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [loadAdmins])

  useEffect(() => {
    if (!user?.id) return
    let active = true
    async function loadCurrentStudentId() {
      try {
        const { data, error } = await getSupabaseClient()
          .from('profiles')
          .select('student_id')
          .eq('id', user.id)
          .maybeSingle()
        if (!active) return
        if (error) {
          setCurrentStudentId(null)
          void getAuthApiErrorMessage(error).then(message => notify({ message }))
          return
        }
        setCurrentStudentId(text(data?.student_id))
      } catch (error) {
        if (!active) return
        setCurrentStudentId(null)
        void getAuthApiErrorMessage(error).then(message => notify({ message }))
      }
    }
    void loadCurrentStudentId()
    return () => {
      active = false
    }
  }, [notify, user?.id])

  async function appointAdmin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedStudentId = studentId.toUpperCase()
    if (!/^20\d{2}-\d{5}-MN-\d$/.test(normalizedStudentId)) {
      setStudentIdError('Enter an ID in the format 20XX-XXXXX-MN-0.')
      return
    }

    setStudentIdError('')
    setIsSubmitting(true)
    try {
      const { error } = await getSupabaseClient().functions.invoke('auth-api', {
        body: {
          action: 'set-role',
          studentId: normalizedStudentId,
          role: 'admin',
          department: department || null,
        },
      })
      if (error) throw new Error(await getAuthApiErrorMessage(error))
      notify({
        message: `${normalizedStudentId} is now an admin. They must sign out and back in.`,
      })
      setStudentId('')
      setDepartment('')
      await loadAdmins()
    } catch (error) {
      notify({ message: await getAuthApiErrorMessage(error) })
    } finally {
      setIsSubmitting(false)
    }
  }

  async function revokeAdmin() {
    if (!selectedAdmin) return
    setIsRevoking(true)
    try {
      const { error } = await getSupabaseClient().functions.invoke('auth-api', {
        body: {
          action: 'set-role',
          studentId: selectedAdmin.studentId,
          role: 'user',
        },
      })
      if (error) throw new Error(await getAuthApiErrorMessage(error))
      notify({ message: `${selectedAdmin.studentId} is no longer an admin.` })
      setSelectedAdmin(null)
      await loadAdmins()
    } catch (error) {
      notify({ message: await getAuthApiErrorMessage(error) })
    } finally {
      setIsRevoking(false)
    }
  }

  function handleConfirmKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.stopPropagation()
      setSelectedAdmin(null)
    }
  }

  return (
    <>
      <div className="grid gap-5">
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={appointAdmin}>
          <div className="sm:col-span-2">
            <Input
              label="Student ID"
              aria-label="Student ID"
              type="text"
              placeholder="20XX-XXXXX-MN-0"
              pattern="20\d{2}-\d{5}-MN-\d"
              maxLength={15}
              autoComplete="off"
              required
              value={studentId}
              aria-invalid={Boolean(studentIdError)}
              aria-describedby={studentIdError ? 'appoint-student-id-error' : undefined}
              onChange={event => {
                setStudentId(event.target.value.toUpperCase())
                setStudentIdError('')
              }}
              className="h-11 rounded-xl border border-slate-300 bg-white px-3 shadow-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            />
            {studentIdError ? (
              <p id="appoint-student-id-error" className="mt-1 text-xs text-red-700">
                {studentIdError}
              </p>
            ) : null}
          </div>
          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
            College (optional)
            <select
              aria-label="College (optional)"
              value={department}
              onChange={event => setDepartment(event.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            >
              <option value="">No specific college</option>
              {availableColleges.map(college => (
                <option key={college.code} value={college.code}>
                  {college.name} ({college.code})
                </option>
              ))}
            </select>
          </label>
          <div className="sm:col-span-2">
            <Button
              type="submit"
              className="app-primary-button"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Appointing…' : 'Appoint as admin'}
            </Button>
          </div>
        </form>

        <section className="grid gap-3 border-t border-slate-200 pt-5">
          <h3 className="m-0 text-base font-semibold text-slate-900">Current admins</h3>
          {isLoading ? (
            <p className="m-0 text-sm text-slate-600">Loading admins…</p>
          ) : listError ? (
            <p className="m-0 text-sm text-slate-600">Admins could not be loaded.</p>
          ) : admins.length === 0 ? (
            <p className="m-0 text-sm text-slate-600">No admins found.</p>
          ) : (
            <ul className="m-0 grid list-none gap-2 p-0">
              {admins.map(admin => (
                <li
                  key={admin.studentId}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-sm font-semibold text-slate-900">
                      {admin.fullName || 'No name on file'}
                    </p>
                    <p className="m-0 mt-1 text-xs text-slate-600">
                      {admin.studentId} · {admin.department || 'All colleges'}
                    </p>
                  </div>
                  {currentStudentId &&
                  currentStudentId.toUpperCase() !== admin.studentId.toUpperCase() ? (
                    <Button
                      type="button"
                      variant="secondary"
                      className="rounded-lg border-red-200 px-3 py-1.5 text-red-700 hover:bg-red-50"
                      onClick={() => setSelectedAdmin(admin)}
                    >
                      Revoke
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {selectedAdmin ? (
        <div
          className="popup-backdrop"
          onClick={event => {
            if (event.target === event.currentTarget) setSelectedAdmin(null)
          }}
          onKeyDown={handleConfirmKeyDown}
        >
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="revoke-admin-title"
            className="popup-panel modal-panel"
          >
            <div className="modal-head">
              <h2 id="revoke-admin-title" className="text-base font-semibold text-slate-900">
                Revoke admin access?
              </h2>
              <button
                type="button"
                className="modal-close"
                aria-label="Close"
                onClick={() => setSelectedAdmin(null)}
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="modal-body">
              <p className="text-sm text-slate-600">
                {selectedAdmin.fullName || 'No name on file'} ({selectedAdmin.studentId}) will
                become a regular user.
              </p>
            </div>
            <div className="modal-foot">
              <Button
                type="button"
                variant="secondary"
                className="rounded-xl border-slate-300"
                disabled={isRevoking}
                onClick={() => setSelectedAdmin(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="rounded-xl bg-pup-maroon text-white hover:bg-[#690000]"
                disabled={isRevoking}
                onClick={() => void revokeAdmin()}
              >
                {isRevoking ? 'Revoking…' : 'Revoke admin'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
