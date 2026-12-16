import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  delete: vi.fn(),
  eq: vi.fn(),
  order: vi.fn(),
  single: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({ from: mocks.from }),
}))

import {
  createSharedCalendarEvent,
  deleteSharedCalendarEvent,
  fetchSharedCalendarEvents,
} from './calendar'

const row = {
  id: 'event-1',
  category: 'university' as const,
  event_date: '2026-12-17',
  title: 'Campus Forum',
  start_time: '08:00:00',
  end_time: '09:00:00',
  modality: null,
}

describe('shared calendar events', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.from.mockReturnValue({
      select: mocks.select,
      insert: mocks.insert,
      delete: mocks.delete,
    })
    mocks.select.mockReturnValue({ order: mocks.order })
    mocks.order
      .mockReturnValueOnce({ order: mocks.order })
      .mockResolvedValueOnce({ data: [row], error: null })
    mocks.insert.mockReturnValue({ select: mocks.select })
    mocks.select.mockReturnValue({ order: mocks.order, single: mocks.single })
    mocks.single.mockResolvedValue({ data: row, error: null })
    mocks.delete.mockReturnValue({ eq: mocks.eq })
    mocks.eq.mockResolvedValue({ error: null })
  })

  it('loads shared event rows and maps them to planner events', async () => {
    await expect(fetchSharedCalendarEvents()).resolves.toEqual([
      {
        id: 'event-1',
        category: 'university',
        date: '2026-12-17',
        title: 'Campus Forum',
        startTime: '08:00',
        endTime: '09:00',
        modality: null,
        isShared: true,
      },
    ])
    expect(mocks.from).toHaveBeenCalledWith('calendar_events')
  })

  it('creates shared events with the admin identity', async () => {
    await createSharedCalendarEvent(
      {
        id: 'local-id',
        category: 'university',
        date: '2026-12-17',
        title: 'Campus Forum',
        startTime: '08:00',
        endTime: '09:00',
        modality: null,
      },
      'admin-user-id',
    )

    expect(mocks.insert).toHaveBeenCalledWith({
      category: 'university',
      event_date: '2026-12-17',
      title: 'Campus Forum',
      start_time: '08:00',
      end_time: '09:00',
      modality: null,
      created_by: 'admin-user-id',
    })
  })

  it('deletes shared events by database id', async () => {
    await deleteSharedCalendarEvent('event-1')

    expect(mocks.delete).toHaveBeenCalled()
    expect(mocks.eq).toHaveBeenCalledWith('id', 'event-1')
  })
})
