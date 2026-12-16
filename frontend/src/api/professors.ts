import type { ProfessorProfile } from '../types/planner'
import { getSupabaseClient } from '../lib/supabase'

const viewName = 'public_professors'

const contactFields = [
  { field: 'email', consent: 'email_consent' },
  { field: 'facebook', consent: 'facebook_consent' },
  { field: 'linkedin', consent: 'linkedin_consent' },
  { field: 'phone', consent: 'phone_consent' },
] as const

const selectedColumns =
  'id,department_code,department_name,college_department_id,college_department_name,last_name,given_names,email,email_consent,facebook,facebook_consent,linkedin,linkedin_consent,phone,phone_consent'
const directoryColumns = selectedColumns
  .split(',')
  .filter(
    column =>
      !contactFields.some(contact => column === contact.field || column === contact.consent),
  )
  .join(',')

export interface CollegeDepartment {
  id: number
  collegeCode: string
  name: string
}

export interface College {
  code: string
  name: string
}

export type CreateProfessorInput = {
  givenNames: string
  lastName: string
  departmentCode: string
  collegeDepartmentId: number
  email: string
  facebook: string
  linkedin: string
  phone: string
}

export type DeleteProfessorInput = Pick<ProfessorProfile, 'databaseId' | 'email'>

async function getAccessToken(action: string) {
  const { data, error } = await getSupabaseClient().auth.getSession()
  if (error) throw error
  const accessToken = data.session?.access_token
  if (!accessToken) throw new Error(`Sign in to ${action}.`)
  return accessToken
}

export async function fetchColleges(): Promise<College[]> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!supabaseUrl || !publishableKey) {
    throw new Error('Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to load colleges.')
  }

  const accessToken = await getAccessToken('load colleges')
  const endpoint = toEndpoint(supabaseUrl, viewName)
  endpoint.searchParams.set('select', 'department_code,department_name')
  endpoint.searchParams.set('order', 'department_name.asc')

  const [departments, rows] = await Promise.all([
    fetchDepartments(),
    fetchPayload(endpoint, publishableKey, accessToken, 'college list'),
  ])
  const collegeNames = new Map<string, string>()
  rows.forEach((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Supabase returned an invalid college-list row ${index + 1}.`)
    }
    const code = requiredString(value, 'department_code', index)
    const name = optionalString(value, 'department_name', index)
    if (name) collegeNames.set(code, name)
  })

  departments.forEach(department => {
    if (!collegeNames.has(department.collegeCode)) {
      collegeNames.set(department.collegeCode, department.collegeCode)
    }
  })

  return [...collegeNames]
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name) || a.code.localeCompare(b.code))
}

export async function createProfessor(professor: CreateProfessorInput): Promise<void> {
  const { error } = await getSupabaseClient()
    .from('professors')
    .insert({
      given_names: professor.givenNames,
      last_name: professor.lastName,
      department_code: professor.departmentCode,
      college_department_id: professor.collegeDepartmentId,
      email: professor.email.trim() || null,
      facebook: professor.facebook.trim() || null,
      linkedin: professor.linkedin.trim() || null,
      phone: professor.phone.trim() || null,
      email_consent: false,
      facebook_consent: false,
      linkedin_consent: false,
      phone_consent: !!professor.phone.trim(),
      consent_source: 'admin entry',
      consent_recorded_at: new Date().toISOString(),
    })
  if (error) throw error
}

export async function deleteProfessor(professor: DeleteProfessorInput): Promise<void> {
  const client = getSupabaseClient()
  let result
  if (professor.email) {
    result = await client.from('professors').delete().eq('email', professor.email)
  } else {
    if (professor.databaseId === null) {
      throw new Error('Professor id is unavailable. Refresh the directory and try again.')
    }
    result = await client.from('professors').delete().eq('id', professor.databaseId)
  }

  if (result.error) throw result.error
}

export function professorErrorMessage(error: unknown): string {
  if (isRecord(error) && typeof error.code === 'string') {
    if (error.code === '42501') return "You don't have permission. Sign out and back in."
    if (error.code === '23505') return 'A professor with this email already exists.'
    if (error.code === '23503') return 'The selected college or department is invalid.'
  }

  if (error instanceof Error) return error.message
  if (isRecord(error) && typeof error.message === 'string') return error.message
  return 'An unexpected error occurred.'
}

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

function optionalNumber(record: Record<string, unknown>, key: string, index: number) {
  const value = record[key]
  if (value === null || value === undefined) return null
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new Error(`Supabase returned an invalid ${key} for professor row ${index + 1}.`)
  }
  return value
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
  const databaseId = optionalNumber(value, 'id', index)
  const collegeCode = requiredString(value, 'department_code', index)
  const collegeName = optionalString(value, 'department_name', index)
  const departmentId = optionalNumber(value, 'college_department_id', index)
  const departmentName = optionalString(value, 'college_department_name', index)

  return {
    id: professorKey(collegeCode, lastName, givenNames),
    databaseId,
    name: `${givenNames} ${lastName}`,
    givenNames,
    lastName,
    collegeCode,
    collegeName,
    departmentId,
    departmentName,
    office: null,
    email: null,
    facebook: null,
    linkedin: null,
    phone: null,
    phone_consent: false,
  }
}

function toEndpoint(supabaseUrl: string, resource: string) {
  try {
    return new URL(`/rest/v1/${resource}`, supabaseUrl)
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
  resource: string,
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
    const resourceLabel = resource.startsWith('professor') ? 'professors' : resource
    throw new Error(
      `Could not load ${resourceLabel} from Supabase (HTTP ${response.status})${detail}`,
    )
  }

  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) {
    throw new Error(`Supabase returned an invalid ${resource} response.`)
  }
  return payload
}

async function fetchConsentedContactValues(
  supabaseUrl: string,
  publishableKey: string,
  accessToken: string,
  contactField: (typeof contactFields)[number],
) {
  const endpoint = toEndpoint(supabaseUrl, viewName)
  endpoint.searchParams.set(
    'select',
    `department_code,last_name,given_names,${contactField.field},${contactField.consent}`,
  )
  endpoint.searchParams.set(contactField.consent, 'eq.true')

  const rows = await fetchPayload(endpoint, publishableKey, accessToken, 'professor contacts')
  const contacts = new Map<string, string>()
  const consentedProfessorIds = new Set<string>()

  rows.forEach((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Supabase returned an invalid ${contactField.field} row ${index + 1}.`)
    }

    if (value[contactField.consent] !== true) return

    const departmentCode = requiredString(value, 'department_code', index)
    const lastName = requiredString(value, 'last_name', index)
    const givenNames = requiredString(value, 'given_names', index)
    const id = professorKey(departmentCode, lastName, givenNames)
    consentedProfessorIds.add(id)
    const contactValue = optionalString(value, contactField.field, index)
    if (contactValue) {
      contacts.set(id, contactValue)
    }
  })

  return { contacts, consentedProfessorIds }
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

  const endpoint = toEndpoint(supabaseUrl, viewName)
  endpoint.searchParams.set('select', directoryColumns)
  endpoint.searchParams.set('order', 'last_name.asc,given_names.asc')

  const [professorRows, ...contactMaps] = await Promise.all([
    fetchPayload(endpoint, publishableKey, accessToken, 'professor directory'),
    ...contactFields.map(field =>
      fetchConsentedContactValues(supabaseUrl, publishableKey, accessToken, field),
    ),
  ])
  const professors = professorRows.map(parseProfessor)

  return professors.map(professor => ({
    ...professor,
    id: contactMaps[0].contacts.get(professor.id) ?? professor.id,
    email: contactMaps[0].contacts.get(professor.id) ?? null,
    facebook: contactMaps[1].contacts.get(professor.id) ?? null,
    linkedin: contactMaps[2].contacts.get(professor.id) ?? null,
    phone: contactMaps[3].contacts.get(professor.id) ?? null,
    phone_consent: contactMaps[3].consentedProfessorIds.has(professor.id),
  }))
}

export async function fetchDepartments(): Promise<CollegeDepartment[]> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!supabaseUrl || !publishableKey) {
    throw new Error(
      'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to connect the directory.',
    )
  }

  const { data: sessionData, error: sessionError } = await getSupabaseClient().auth.getSession()
  if (sessionError) throw sessionError
  const accessToken = sessionData.session?.access_token
  if (!accessToken) throw new Error('Sign in to load departments.')

  const endpoint = toEndpoint(supabaseUrl, 'college_departments')
  endpoint.searchParams.set('select', 'id,college_code,name')
  endpoint.searchParams.set('order', 'name.asc')

  const rows = await fetchPayload(endpoint, publishableKey, accessToken, 'departments')

  return rows.map((value, index) => {
    if (!isRecord(value)) {
      throw new Error(`Supabase returned an invalid department row ${index + 1}.`)
    }

    const id = optionalNumber(value, 'id', index)
    if (id === null) {
      throw new Error(`Supabase returned an invalid id for department row ${index + 1}.`)
    }
    return {
      id,
      collegeCode: requiredString(value, 'college_code', index),
      name: requiredString(value, 'name', index),
    }
  })
}
