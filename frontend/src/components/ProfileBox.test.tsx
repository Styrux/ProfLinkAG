import { render, screen } from '@testing-library/react'
import type { User } from '@supabase/supabase-js'

import { ProfileBox } from './ProfileBox'

const supabaseMock = vi.hoisted(() => ({
  rpc: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({ rpc: supabaseMock.rpc }),
}))

function makeUser(
  app_metadata: User['app_metadata'] = { role: 'user' },
  id = 'auth-user-id',
) {
  return { id, app_metadata } as User
}

function mockProfile(data: unknown, error: unknown = null) {
  const maybeSingle = vi.fn().mockResolvedValue({ data, error })
  supabaseMock.rpc.mockReturnValue({ maybeSingle })
}

describe('ProfileBox', () => {
  beforeEach(() => {
    supabaseMock.rpc.mockReset()
  })

  it('shows the stored name, student details, and ID without changing the name', async () => {
    const studentId = '2025-12345-MN-7'
    mockProfile({
      student_id: studentId,
      full_name: 'KCN Feliciano',
      program: 'BSIT',
      section: '3-2',
    })

    render(<ProfileBox user={makeUser()} />)

    expect(await screen.findByText('KCN Feliciano')).toBeInTheDocument()
    expect(screen.getByText('BSIT 3-2')).toBeInTheDocument()
    expect(screen.getByText(studentId)).toBeInTheDocument()
    expect(supabaseMock.rpc).toHaveBeenCalledWith('get_my_profile')
  })

  it('shows Student ID instead of an empty name and uses only the avatar when collapsed', async () => {
    const studentId = '2025-12345-MN-7'
    mockProfile({ student_id: studentId, full_name: '  ', program: null, section: null })
    const user = makeUser()
    const { container, rerender } = render(<ProfileBox user={user} />)

    expect(await screen.findByText(studentId)).toBeInTheDocument()
    expect(container.querySelector('.profile-id')).toBeNull()
    rerender(<ProfileBox user={user} collapsed />)
    expect(await screen.findByTitle(studentId)).toBeInTheDocument()
    expect(container.querySelector('.profile-box')?.textContent).toBe('')
    expect(container.querySelector('.profile-avatar')).toHaveAttribute('width', '36')
  })

  it('shows admin or developer details and falls back when the profile request fails', async () => {
    mockProfile({
      student_id: '2025-12345-MN-7',
      full_name: 'Alex Admin',
      program: 'BSIT',
      section: '3-2',
    })
    const { rerender } = render(
      <ProfileBox user={makeUser({ role: 'admin', department: 'CCIS' })} />,
    )
    expect(await screen.findByText('Admin · CCIS')).toBeInTheDocument()

    mockProfile({
      student_id: '2025-12345-MN-7',
      full_name: 'Alex Admin',
      program: 'BSIT',
      section: '3-2',
    })
    rerender(<ProfileBox user={makeUser({ role: 'admin', dev: true })} />)
    expect(await screen.findByText('Developer')).toBeInTheDocument()

    mockProfile(null, new Error('RPC failed'))
    rerender(<ProfileBox user={makeUser({ role: 'user' }, 'second-user-id')} />)
    expect(await screen.findByText('Signed in')).toBeInTheDocument()
    expect(screen.queryByText('BSIT 3-2')).not.toBeInTheDocument()
  })
})
