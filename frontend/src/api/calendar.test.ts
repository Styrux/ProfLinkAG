import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  select: vi.fn(),
  insert: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  eq: vi.fn(),
  updateEq: vi.fn(),
  updateSelect: vi.fn(),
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
  updateSharedCalendarEvent,
} from './calendar'

const row = {
  id: 'event-1',
  category: 'university',
  event_date: '2026-12-17',
  end_date: '2026-12-17',
  is_all_day: false,
  title: 'Campus Forum',
  start_time: '08:00:00',
  end_time: '09:00:00',
  notes: null,
  modality: null,
  created_by: 'admin-user-id',
  created_at: '2026-12-17T01:00:00Z',
}

describe('shared calendar events', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.from.mockReturnValue({
      select: mocks.select,
      insert: mocks.insert,
      update: mocks.update,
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
    mocks.update.mockReturnValue({ eq: mocks.updateEq })
    mocks.updateEq.mockReturnValue({ select: mocks.updateSelect })
    mocks.updateSelect.mockResolvedValue({ data: [row], error: null })
  })

  it('loads shared event rows and maps ownership and editability', async () => {
    await expect(fetchSharedCalendarEvents('admin-user-id', true)).resolves.toEqual([
      {
        id: 'event-1',
        startDate: '2026-12-17',
        endDate: '2026-12-17',
        entryType: 'university',
        isAllDay: false,
        title: 'Campus Forum',
        startTime: '08:00',
        endTime: '09:00',
        notes: null,
        modality: null,
        createdBy: 'admin-user-id',
        owner: 'admin-user-id',
        canEdit: true,
        isShared: true,
      },
    ])
    expect(mocks.from).toHaveBeenCalledWith('calendar_events')
    expect(mocks.select).toHaveBeenCalledWith(
      'id,category,event_date,end_date,is_all_day,start_time,end_time,notes,title,modality,created_by,created_at',
    )
  })

  it('marks shared entries editable only for admins', async () => {
    await expect(fetchSharedCalendarEvents('student-user-id', false)).resolves.toEqual([
      expect.objectContaining({ canEdit: false }),
    ])
  })

  it('marks personal entries editable only for their creator', async () => {
    const personalRow = { ...row, category: 'personal', created_by: 'student-user-id' }
    mocks.order.mockReset()
    mocks.select.mockReturnValue({ order: mocks.order })
    mocks.order
      .mockReturnValueOnce({ order: mocks.order })
      .mockResolvedValueOnce({ data: [personalRow], error: null })

    await expect(fetchSharedCalendarEvents('student-user-id', false)).resolves.toEqual([
      expect.objectContaining({
        entryType: 'personal',
        createdBy: 'student-user-id',
        canEdit: true,
      }),
    ])
  })

  it('maps unrecognized database categories to Other', async () => {
    mocks.order.mockReset()
    mocks.select.mockReturnValue({ order: mocks.order })
    mocks.order
      .mockReturnValueOnce({ order: mocks.order })
      .mockResolvedValueOnce({ data: [{ ...row, category: 'future-category' }], error: null })

    await expect(fetchSharedCalendarEvents('admin-user-id', true)).resolves.toEqual([
      expect.objectContaining({ entryType: 'other' }),
    ])
  })

  it('creates shared events with the admin identity', async () => {
    await createSharedCalendarEvent(
      {
        id: 'local-id',
        startDate: '2026-12-17',
        endDate: '2026-12-17',
        entryType: 'university',
        isAllDay: false,
        title: 'Campus Forum',
        startTime: '08:00',
        endTime: '09:00',
        notes: null,
        modality: null,
        canEdit: true,
      },
      'admin-user-id',
      true,
    )

    expect(mocks.insert).toHaveBeenCalledWith({
      category: 'university',
      event_date: '2026-12-17',
      end_date: '2026-12-17',
      is_all_day: false,
      title: 'Campus Forum',
      notes: null,
      start_time: '08:00',
      end_time: '09:00',
      modality: null,
      created_by: 'admin-user-id',
    })
  })

  it('rejects shared event creation for non-admins', async () => {
    await expect(
      createSharedCalendarEvent(
        {
          id: 'local-id',
          startDate: '2026-12-17',
          endDate: '2026-12-17',
          entryType: 'university',
          isAllDay: false,
          title: 'Campus Forum',
          startTime: '08:00',
          endTime: '09:00',
          notes: null,
          modality: null,
        },
        'student-user-id',
      ),
    ).rejects.toThrow('Only admins can create shared calendar events.')
    expect(mocks.from).not.toHaveBeenCalled()
  })

  it('creates private personal events with the account owner id', async () => {
    mocks.single.mockResolvedValue({
      data: { ...row, category: 'personal', created_by: 'student-user-id' },
      error: null,
    })
    await createSharedCalendarEvent(
      {
        id: 'personal-id',
        startDate: '2026-12-17',
        endDate: '2026-12-17',
        entryType: 'personal',
        isAllDay: true,
        title: 'Study session',
        startTime: null,
        endTime: null,
        notes: null,
        modality: null,
      },
      'student-user-id',
    )

    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'personal',
        created_by: 'student-user-id',
        is_all_day: true,
        start_time: null,
        end_time: null,
      }),
    )
  })

  it('clears time values for all-day or multi-day events', async () => {
    await createSharedCalendarEvent(
      {
        id: 'local-id',
        startDate: '2026-12-17',
        endDate: '2026-12-18',
        entryType: 'holiday',
        isAllDay: false,
        title: 'Campus Holiday',
        startTime: '08:00',
        endTime: '09:00',
        notes: null,
        modality: null,
      },
      'admin-user-id',
      true,
    )

    expect(mocks.insert).toHaveBeenCalledWith(
      expect.objectContaining({ is_all_day: true, start_time: null, end_time: null }),
    )
  })

  it('updates only event fields and returns the mapped row', async () => {
    const updated = await updateSharedCalendarEvent(
      {
        id: 'event-1',
        startDate: '2026-12-17',
        endDate: '2026-12-17',
        entryType: 'university',
        isAllDay: false,
        title: 'Updated Forum',
        startTime: '08:00',
        endTime: '09:00',
        notes: 'Updated notes',
        modality: null,
        createdBy: 'admin-user-id',
      },
      'admin-user-id',
      true,
    )

    expect(updated).toEqual(expect.objectContaining({ title: 'Campus Forum', canEdit: true }))
    expect(mocks.update).toHaveBeenCalledWith({
      title: 'Updated Forum',
      category: 'university',
      event_date: '2026-12-17',
      end_date: '2026-12-17',
      is_all_day: false,
      start_time: '08:00',
      end_time: '09:00',
      modality: null,
      notes: 'Updated notes',
    })
    expect(mocks.updateEq).toHaveBeenCalledWith('id', 'event-1')
    expect(mocks.updateSelect).toHaveBeenCalledWith()
  })

  it('returns null when the update matched no rows', async () => {
    mocks.updateSelect.mockResolvedValue({ data: [], error: null })

    await expect(
      updateSharedCalendarEvent(
        {
          id: 'event-1',
          startDate: '2026-12-17',
          endDate: '2026-12-17',
          entryType: 'university',
          isAllDay: false,
          title: 'Updated Forum',
          startTime: '08:00',
          endTime: '09:00',
          notes: null,
          modality: null,
          createdBy: 'admin-user-id',
        },
        'admin-user-id',
        true,
      ),
    ).resolves.toBeNull()
  })

  it('deletes shared events by database id', async () => {
    await deleteSharedCalendarEvent('event-1')

    expect(mocks.delete).toHaveBeenCalled()
    expect(mocks.eq).toHaveBeenCalledWith('id', 'event-1')
  })
})
