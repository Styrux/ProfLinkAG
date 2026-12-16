import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  from: vi.fn(),
  insert: vi.fn(),
  delete: vi.fn(),
  eq: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    auth: { getSession: mocks.getSession },
    from: mocks.from,
  }),
}))

import {
  createProfessor,
  deleteProfessor,
  fetchColleges,
  fetchDepartments,
  professorErrorMessage,
} from './professors'

describe('admin college options', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: 'admin-access-token' } },
      error: null,
    })
    mocks.from.mockReturnValue({ insert: mocks.insert, delete: mocks.delete })
    mocks.insert.mockResolvedValue({ error: null })
    mocks.delete.mockReturnValue({ eq: mocks.eq })
    mocks.eq.mockResolvedValue({ error: null })
  })

  it('loads colleges and their departments directly from the correct Supabase tables', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: { headers?: Record<string, string> }) => {
      const url = new URL(String(input))
      return {
        ok: true,
        json: async () =>
          url.pathname.endsWith('/public_professors')
            ? [{ id: 1, department_code: 'CS', department_name: 'College of Science' }]
            : [{ id: 10, college_code: 'CS', name: 'Computer Science' }],
        headers: init?.headers,
      }
    })
    vi.stubGlobal('fetch', fetchMock)

    await expect(fetchColleges()).resolves.toEqual([{ code: 'CS', name: 'College of Science' }])
    await expect(fetchDepartments()).resolves.toEqual([
      { id: 10, collegeCode: 'CS', name: 'Computer Science' },
    ])
    const urls = fetchMock.mock.calls.map(([url]) => new URL(String(url)))
    expect(urls.map(url => url.pathname)).toContain('/rest/v1/public_professors')
    expect(urls.map(url => url.pathname)).not.toContain('/rest/v1/colleges')
    const collegeListUrl = urls.find(url => url.pathname.endsWith('/public_professors'))
    expect(collegeListUrl?.searchParams.get('select')).toBe('department_code,department_name')
    expect(
      urls
        .filter(url => url.pathname.endsWith('/college_departments'))[0]
        .searchParams.get('select'),
    ).toBe('id,college_code,name')
    for (const [, init] of fetchMock.mock.calls) {
      expect(init?.headers).toMatchObject({
        apikey: 'test-publishable-key',
        Authorization: 'Bearer admin-access-token',
      })
    }
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })
})

describe('createProfessor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.from.mockReturnValue({ insert: mocks.insert })
    mocks.insert.mockResolvedValue({ error: null })
  })

  it('inserts a professor directly with Supabase and records contact consent', async () => {
    const professor = {
      givenNames: 'Ada',
      lastName: 'Lovelace',
      departmentCode: 'IT',
      collegeDepartmentId: 12,
      email: '',
      facebook: '',
      linkedin: '',
      phone: '',
    }

    await createProfessor(professor)

    expect(mocks.from).toHaveBeenCalledWith('professors')
    expect(mocks.insert).toHaveBeenCalledWith({
      given_names: 'Ada',
      last_name: 'Lovelace',
      department_code: 'IT',
      college_department_id: 12,
      email: null,
      facebook: null,
      linkedin: null,
      phone: null,
      email_consent: false,
      facebook_consent: false,
      linkedin_consent: false,
      phone_consent: false,
      consent_source: 'admin entry',
      consent_recorded_at: expect.any(String),
    })
  })

  it('throws on insert errors and maps known database errors to friendly messages', async () => {
    mocks.insert.mockResolvedValueOnce({ error: { code: '23505', message: 'duplicate' } })
    await expect(
      createProfessor({
        givenNames: 'Ada',
        lastName: 'Lovelace',
        departmentCode: 'IT',
        collegeDepartmentId: 12,
        email: '',
        facebook: '',
        linkedin: '',
        phone: '',
      }),
    ).rejects.toMatchObject({ code: '23505' })

    expect(professorErrorMessage({ code: '42501', message: 'denied' })).toBe(
      "You don't have permission. Sign out and back in.",
    )
    expect(professorErrorMessage({ code: '23505', message: 'duplicate' })).toBe(
      'A professor with this email already exists.',
    )
    expect(professorErrorMessage({ code: '23503', message: 'invalid relation' })).toBe(
      'The selected college or department is invalid.',
    )
  })
})

describe('deleteProfessor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.from.mockReturnValue({ delete: mocks.delete })
    mocks.delete.mockReturnValue({ eq: mocks.eq })
    mocks.eq.mockResolvedValue({ error: null })
  })

  it('deletes by email when available', async () => {
    await deleteProfessor({ databaseId: 42, email: 'ada@example.edu' })

    expect(mocks.from).toHaveBeenCalledWith('professors')
    expect(mocks.delete).toHaveBeenCalled()
    expect(mocks.eq).toHaveBeenCalledWith('email', 'ada@example.edu')
  })

  it('deletes by database id when email is not available', async () => {
    await deleteProfessor({ databaseId: 42, email: null })

    expect(mocks.eq).toHaveBeenCalledWith('id', 42)
  })

  it('does not try to delete without an email or database id', async () => {
    await expect(deleteProfessor({ databaseId: null, email: null })).rejects.toThrow(
      'Professor id is unavailable.',
    )
    expect(mocks.eq).not.toHaveBeenCalled()
  })

  it('throws on delete errors', async () => {
    mocks.eq.mockResolvedValueOnce({ error: { code: '42501', message: 'denied' } })

    await expect(deleteProfessor({ databaseId: 42, email: null })).rejects.toMatchObject({
      code: '42501',
    })
  })
})
