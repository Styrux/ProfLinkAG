import { useCallback, useEffect, useState, type FormEvent } from 'react'

import { useToast } from '../../components/toastContext'
import { getSupabaseClient } from '../../lib/supabase'

type SignupCode = {
  id: string
  created_at: string
  expires_at: string
  used_at: string | null
  revoked_at: string | null
  note: string | null
}

type CodeStatus = 'Used' | 'Revoked' | 'Expired' | 'Unused'

function isNonEmptyStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((code): code is string => typeof code === 'string' && code.length > 0)
  )
}

function getErrorMessage(error: unknown) {
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const { message } = error
    if (typeof message === 'string') return message
  }
  return 'An unexpected error occurred.'
}

function getStatus(code: SignupCode): CodeStatus {
  if (code.used_at) return 'Used'
  if (code.revoked_at) return 'Revoked'
  if (new Date(code.expires_at).getTime() <= Date.now()) return 'Expired'
  return 'Unused'
}

const statusClass: Record<CodeStatus, string> = {
  Used: 'bg-slate-100 text-slate-600',
  Revoked: 'bg-red-100 text-red-700',
  Expired: 'bg-amber-100 text-amber-800',
  Unused: 'bg-green-100 text-green-700',
}

export function InviteCodesPanel() {
  const { notify } = useToast()
  const [count, setCount] = useState(1)
  const [days, setDays] = useState(7)
  const [note, setNote] = useState('')
  const [generatedCodes, setGeneratedCodes] = useState<string[] | null>(null)
  const [codesLoading, setCodesLoading] = useState(false)
  const [listLoading, setListLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const [codes, setCodes] = useState<SignupCode[]>([])
  const [revokingId, setRevokingId] = useState<string | null>(null)

  const loadCodes = useCallback(async () => {
    setListLoading(true)
    setListError(false)
    try {
      const { data, error } = await getSupabaseClient()
        .from('signup_codes')
        .select('id,created_at,expires_at,used_at,revoked_at,note')
        .order('created_at', { ascending: false })
        .limit(50)
      if (error) throw error
      setCodes((data ?? []) as SignupCode[])
    } catch (error) {
      setListError(true)
      notify({ message: `Could not load invite codes: ${getErrorMessage(error)}` })
    } finally {
      setListLoading(false)
    }
  }, [notify])

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      void loadCodes()
    }, 0)
    return () => window.clearTimeout(timeout)
  }, [loadCodes])

  useEffect(() => {
    if (!generatedCodes) return
    const timeout = window.setTimeout(() => setGeneratedCodes(null), 60_000)
    return () => window.clearTimeout(timeout)
  }, [generatedCodes])

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setCodesLoading(true)
    try {
      const { data, error } = await getSupabaseClient().functions.invoke('auth-api', {
        body: { action: 'create-code', count, days, note: note.trim() || null },
      })
      if (error) throw error
      if (!isNonEmptyStringArray(data?.codes)) {
        throw new Error('The server did not return any invite codes.')
      }
      setGeneratedCodes(data.codes)
      notify({ message: 'Invite codes generated.' })
      void loadCodes()
    } catch (error) {
      notify({ message: `Could not generate invite codes: ${getErrorMessage(error)}` })
    } finally {
      setCodesLoading(false)
    }
  }

  async function copyToClipboard(value: string, message: string) {
    try {
      await navigator.clipboard.writeText(value)
      notify({ message })
    } catch (error) {
      notify({ message: `Could not copy invite code: ${getErrorMessage(error)}` })
    }
  }

  async function revokeCode(id: string) {
    setRevokingId(id)
    try {
      const { error } = await getSupabaseClient()
        .from('signup_codes')
        .update({ revoked_at: new Date().toISOString() })
        .eq('id', id)
        .is('used_at', null)
      if (error) throw error
      notify({ message: 'Invite code revoked.' })
      await loadCodes()
    } catch (error) {
      notify({ message: `Could not revoke invite code: ${getErrorMessage(error)}` })
    } finally {
      setRevokingId(null)
    }
  }

  return (
    <div className="grid gap-6">
      <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleGenerate}>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          How many
          <select
            aria-label="How many"
            value={count}
            onChange={event => setCount(Number(event.target.value))}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          >
            {[1, 5, 10].map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Expires in
          <select
            aria-label="Expires in"
            value={days}
            onChange={event => setDays(Number(event.target.value))}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          >
            {[3, 7, 14].map(value => (
              <option key={value} value={value}>
                {value} days
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
          Note (optional)
          <input
            type="text"
            maxLength={80}
            value={note}
            onChange={event => setNote(event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          />
        </label>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={codesLoading}
            className="app-primary-button rounded-md px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            {codesLoading ? 'Generating…' : 'Generate'}
          </button>
        </div>
      </form>

      {generatedCodes ? (
        <section className="grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 text-sm font-semibold text-amber-900">
              Codes are shown only once. Save them now.
            </p>
            <button
              type="button"
              onClick={() =>
                void copyToClipboard(generatedCodes.join('\n'), 'All invite codes copied.')
              }
              className="rounded-md border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
            >
              Copy all
            </button>
          </div>
          <ul className="m-0 grid list-none gap-2 p-0">
            {generatedCodes.map((code, index) => (
              <li
                key={index}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-white p-3"
              >
                <code className="break-all font-mono text-lg font-semibold tracking-wide text-slate-900">
                  {code}
                </code>
                <button
                  type="button"
                  aria-label={`Copy invite code ${index + 1}`}
                  onClick={() => void copyToClipboard(code, 'Invite code copied.')}
                  className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Copy
                </button>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="grid gap-3 border-t border-slate-200 pt-5">
        <h3 className="m-0 text-base font-semibold text-slate-900">Recent invite codes</h3>
        {listLoading ? (
          <p className="m-0 text-sm text-slate-600">Loading invite codes…</p>
        ) : listError ? (
          <p className="m-0 text-sm text-slate-600">Invite codes could not be loaded.</p>
        ) : codes.length === 0 ? (
          <p className="m-0 text-sm text-slate-600">No invite codes yet.</p>
        ) : (
          <ul className="m-0 grid list-none gap-2 p-0">
            {codes.map(code => {
              const status = getStatus(code)
              return (
                <li
                  key={code.id}
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-sm font-medium text-slate-800">
                      {code.note || 'No note'}
                    </p>
                    <p className="m-0 mt-1 text-xs text-slate-500">
                      Expires {new Date(code.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass[status]}`}
                  >
                    {status}
                  </span>
                  {status === 'Unused' ? (
                    <button
                      type="button"
                      disabled={revokingId === code.id}
                      onClick={() => void revokeCode(code.id)}
                      className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {revokingId === code.id ? 'Revoking…' : 'Revoke'}
                    </button>
                  ) : null}
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </div>
  )
}
