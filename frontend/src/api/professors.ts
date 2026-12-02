import type { ProfessorProfile } from '../types/planner'
import { getSupabaseClient } from '../lib/supabase'

const viewName = 'public_professors'
const selectedColumns = 'department_code,last_name,given_names'

const contactFields = [
  { field: 'email', consent: 'email_consent' },
  { field: 'facebook', consent: 'facebook_consent' },
  { field: 'linkedin', consent: 'linkedin_consent' },
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredString(record: Record<string, unknown>, key: string, index: number) {
  const value = record[key]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Supabase returned an invalid ${key} for professor row ${index + 1}.`)
  }
  return value.trim()
}

function optionalString(record: Record<string, unknown>, key: string, index: number) {
  const value = record[key]
  if (value === null || value === undefined) return null
  if (typeof value !== 'string') {
    throw new Error(`Supabase returned an invalid ${key} for professor row ${index + 1}.`)
  }
  return value.trim() === '' ? null : value.trim()
}

function professorKey(departmentCode: string, lastName: string, givenNames: string) {
  return `${departmentCode}-${lastName}-${givenNames}`
}

function parseProfessor(value: unknown, index: number): ProfessorProfile {
  if (!isRecord(value)) {
    throw new Error(`Supabase returned an invalid professor row ${index + 1}.`)
  }

  const givenNames = requiredString(value, 'given_names', index)
  const lastName = requiredString(value, 'last_name', index)
  const departmentCode = requiredString(value, 'department_code', index)

  return {
    id: professorKey(departmentCode, lastName, givenNames),
    name: `${givenNames} ${lastName}`,
    // The view has no college or office column, so these are derived/empty for now.
    college: departmentCode,
    department: departmentCode,
    office: null,
    email: null,
    facebook: null,
    linkedin: null,
  }
}

function toEndpoint(supabaseUrl: string) {
  try {
    return new URL(`/rest/v1/${viewName}`, supabaseUrl)
  } catch {
    throw new Error('VITE_SUPABASE_URL must be a valid Supabase project URL.')
  }
}

function requestHeaders(publishableKey: string, accessToken: string) {
  return {
    apikey: publishableKey,
    Authorization: `Bearer ${accessToken}`,
  }
}

async function fetchPayload(
  endpoint: URL,
  publishableKey: string,
  accessToken: string,
): Promise<unknown[]> {
  const response = await fetch(endpoint, { headers: requestHeaders(publishableKey, accessToken) })

  if (!response.ok) {
    let detail = ''
    try {
      const body: unknown = await response.json()
      if (isRecord(body) && typeof body.message === 'string') detail = `: ${body.message}`
    } catch {
      // ignore non-JSON error bodies
    }
    throw new Error(`Could not load professors from Supabase (HTTP ${response.status})${detail}`)
  }

  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) {
    throw new Error('Supabase returned an invalid professor directory response.')
  }
  return payload
}

async function fetchConsentedContactValues(
  supabaseUrl: string,
  publishableKey: string,
  accessToken: string,
  contactField: (typeof contactFields)[number],
) {
  const endpoint = toEndpoint(supabaseUrl)
  endpoint.searchParams.set(
    'select',
    `department_code,last_name,given_names,${contactField.field},${contactField.consent}`,
  )
  endpoint.searchParams.set(contactField.consent, 'eq.true')

  const rows = await fetchPayload(endpoint, publishableKey, accessToken)
  const contacts = new Map<string, string>()

  rows.forEach((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Supabase returned an invalid ${contactField.field} row ${index + 1}.`)
    }

    if (value[contactField.consent] !== true) return

    const departmentCode = requiredString(value, 'department_code', index)
    const lastName = requiredString(value, 'last_name', index)
    const givenNames = requiredString(value, 'given_names', index)
    const contactValue = optionalString(value, contactField.field, index)
    if (contactValue) {
      contacts.set(professorKey(departmentCode, lastName, givenNames), contactValue)
    }
  })

  return contacts
}

export async function fetchProfessors(): Promise<ProfessorProfile[]> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!supabaseUrl || !publishableKey) {
    throw new Error(
      'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to connect the professor directory.',
    )
  }

  const { data: sessionData, error: sessionError } = await getSupabaseClient().auth.getSession()
  if (sessionError) throw sessionError
  const accessToken = sessionData.session?.access_token
  if (!accessToken) throw new Error('Sign in to load the professor directory.')

  const endpoint = toEndpoint(supabaseUrl)
  endpoint.searchParams.set('select', selectedColumns)
  endpoint.searchParams.set('order', 'last_name.asc,given_names.asc')

  const [professorRows, ...contactMaps] = await Promise.all([
    fetchPayload(endpoint, publishableKey, accessToken),
    ...contactFields.map(field =>
      fetchConsentedContactValues(supabaseUrl, publishableKey, accessToken, field),
    ),
  ])
  const professors = professorRows.map(parseProfessor)

  return professors.map(professor => ({
    ...professor,
    email: contactMaps[0].get(professor.id) ?? null,
    facebook: contactMaps[1].get(professor.id) ?? null,
    linkedin: contactMaps[2].get(professor.id) ?? null,
  }))
}
