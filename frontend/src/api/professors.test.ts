import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  delete: vi.fn(),
  post: vi.fn(),
}))

vi.mock('./axios', () => ({ api: { delete: mocks.delete, post: mocks.post } }))
vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({ auth: { getSession: mocks.getSession } }),
}))

import { createProfessor, deleteProfessor, fetchColleges, fetchDepartments } from './professors'

describe('admin college options', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('VITE_SUPABASE_URL', 'https://test-project.supabase.co')
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'test-publishable-key')
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: 'admin-access-token' } },
      error: null,
    })
  })

  it('loads colleges and their departments directly from the correct Supabase tables', async () => {
    const fetchMock = vi.fn(async (input: unknown, init?: { headers?: Record<string, string> }) => {
      const url = new URL(String(input))
      return {
        ok: true,
        json: async () =>
          url.pathname.endsWith('/public_professors')
            ? [{ department_code: 'CS', department_name: 'College of Science' }]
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
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: 'admin-access-token' } },
      error: null,
    })
  })

  describe('deleteProfessor', () => {
    beforeEach(() => {
      vi.clearAllMocks()
      mocks.getSession.mockResolvedValue({
        data: { session: { access_token: 'admin-access-token' } },
        error: null,
      })
    })

    it('sends the professor identity and active token to the admin delete endpoint', async () => {
      const professor = {
        departmentCode: 'CS',
        givenNames: 'Ada',
        lastName: 'Lovelace',
      }

      await deleteProfessor({
        collegeCode: professor.departmentCode,
        givenNames: professor.givenNames,
        lastName: professor.lastName,
      })

      expect(mocks.delete).toHaveBeenCalledWith('/professors', {
        params: {
          departmentCode: 'CS',
          givenNames: 'Ada',
          lastName: 'Lovelace',
        },
        headers: { Authorization: 'Bearer admin-access-token' },
      })
    })
  })

  it('submits the professor to the admin API with the active access token', async () => {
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

    expect(mocks.post).toHaveBeenCalledWith('/professors', professor, {
      headers: { Authorization: 'Bearer admin-access-token' },
    })
  })

  it('does not submit when there is no authenticated session', async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null }, error: null })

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
    ).rejects.toThrow('Sign in to add a professor.')
    expect(mocks.post).not.toHaveBeenCalled()
  })
})
