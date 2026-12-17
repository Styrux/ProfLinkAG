import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  maybeSingle: vi.fn(),
  upsert: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({ from: mocks.from }),
}))

import { fetchAccountPlannerData, saveAccountPlannerData } from './plannerData'

describe('account planner data', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
    mocks.from.mockReturnValue({
      select: mocks.select,
      upsert: mocks.upsert,
    })
    mocks.select.mockReturnValue({ eq: mocks.eq })
    mocks.eq.mockReturnValue({ eq: mocks.eq, maybeSingle: mocks.maybeSingle })
    mocks.maybeSingle.mockResolvedValue({ data: null, error: null })
    mocks.upsert.mockResolvedValue({ error: null })
  })

  it('moves legacy browser data into the signed-in account on first load', async () => {
    const saved = [{ id: 'class-1', title: 'CS 101' }]
    window.localStorage.setItem('legacy-schedule', JSON.stringify(saved))

    await expect(
      fetchAccountPlannerData('account-1', 'weekly_schedule', 'legacy-schedule'),
    ).resolves.toEqual(saved)

    expect(mocks.from).toHaveBeenCalledWith('account_planner_data')
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'account-1',
        data_type: 'weekly_schedule',
        data: saved,
      }),
      { onConflict: 'user_id,data_type' },
    )
    expect(window.localStorage.getItem('legacy-schedule')).toBeNull()
  })

  it('merges legacy data into the account row without duplicating ids', async () => {
    const accountEntry = { id: 'class-1', title: 'Saved online' }
    const legacyEntry = { id: 'class-2', title: 'Saved locally' }
    mocks.maybeSingle.mockResolvedValue({
      data: { data: [accountEntry] },
      error: null,
    })
    window.localStorage.setItem(
      'legacy-schedule',
      JSON.stringify([accountEntry, legacyEntry]),
    )

    await expect(
      fetchAccountPlannerData('account-1', 'weekly_schedule', 'legacy-schedule'),
    ).resolves.toEqual([accountEntry, legacyEntry])

    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ data: [accountEntry, legacyEntry] }),
      { onConflict: 'user_id,data_type' },
    )
    expect(window.localStorage.getItem('legacy-schedule')).toBeNull()
  })

  it('keeps legacy data if the account save fails during migration', async () => {
    const failure = new Error('Supabase unavailable')
    mocks.upsert.mockResolvedValue({ error: failure })
    window.localStorage.setItem('legacy-schedule', JSON.stringify([{ id: 'class-1' }]))

    await expect(
      fetchAccountPlannerData('account-1', 'weekly_schedule', 'legacy-schedule'),
    ).rejects.toThrow('Supabase unavailable')
    expect(window.localStorage.getItem('legacy-schedule')).not.toBeNull()
  })

  it('saves account data and propagates database errors', async () => {
    const entries = [{ id: 'event-1', title: 'Campus forum' }]
    await saveAccountPlannerData('account-1', 'calendar_entries', entries)
    expect(mocks.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        user_id: 'account-1',
        data_type: 'calendar_entries',
        data: entries,
      }),
      { onConflict: 'user_id,data_type' },
    )

    mocks.upsert.mockResolvedValue({ error: new Error('Write rejected') })
    await expect(
      saveAccountPlannerData('account-1', 'calendar_entries', entries),
    ).rejects.toThrow('Write rejected')
  })
})
