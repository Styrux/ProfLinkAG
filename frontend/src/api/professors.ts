import type { ProfessorProfile } from '../types/planner'

const viewName = 'public_professors'
const selectedColumns = 'id,name,college,department,office'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function requiredString(record: Record<string, unknown>, key: string, index: number) {
  const value = record[key]
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`Supabase returned an invalid ${key} for professor row ${index + 1}.`)
  }
  return value
}

function parseProfessor(value: unknown, index: number): ProfessorProfile {
  if (!isRecord(value)) {
    throw new Error(`Supabase returned an invalid professor row ${index + 1}.`)
  }

  const id = value.id
  if ((typeof id !== 'string' && typeof id !== 'number') || String(id).trim() === '') {
    throw new Error(`Supabase returned an invalid id for professor row ${index + 1}.`)
  }

  const officeValue = value.office
  let office: string | null
  if (officeValue === null) {
    office = null
  } else if (typeof officeValue === 'string') {
    office = officeValue
  } else {
    throw new Error(`Supabase returned an invalid office for professor row ${index + 1}.`)
  }

  return {
    id: String(id),
    name: requiredString(value, 'name', index),
    college: requiredString(value, 'college', index),
    department: requiredString(value, 'department', index),
    office,
  }
}

export async function fetchProfessors(): Promise<ProfessorProfile[]> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
  const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

  if (!supabaseUrl || !publishableKey) {
    throw new Error(
      'Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to connect the professor directory.',
    )
  }

  let endpoint: URL
  try {
    endpoint = new URL(`/rest/v1/${viewName}`, supabaseUrl)
  } catch {
    throw new Error('VITE_SUPABASE_URL must be a valid Supabase project URL.')
  }
  endpoint.searchParams.set('select', selectedColumns)
  endpoint.searchParams.set('order', 'name.asc')

  const response = await fetch(endpoint, {
    headers: {
      apikey: publishableKey,
      Authorization: `Bearer ${publishableKey}`,
    },
  })

  if (!response.ok) {
    throw new Error(`Could not load professors from Supabase (HTTP ${response.status}).`)
  }

  const payload: unknown = await response.json()
  if (!Array.isArray(payload)) {
    throw new Error('Supabase returned an invalid professor directory response.')
  }

  return payload.map(parseProfessor)
}
