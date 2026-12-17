import type { PlannerEvent } from '../types/planner'
import { normalizeCalendarEntryType } from '../types/planner'
import { getSupabaseClient } from '../lib/supabase'

const eventColumns =
  'id,category,event_date,end_date,is_all_day,start_time,end_time,notes,title,modality,created_by,created_at'

export type SharedCalendarEvent = PlannerEvent & { isShared: true; owner: string; canEdit: boolean }

type CalendarEventRow = {
  id: string
  category: string
  event_date: string
  end_date: string | null
  is_all_day: boolean
  title: string
  notes: string | null
  start_time: string | null
  end_time: string | null
  modality: PlannerEvent['modality']
  created_by: string
  created_at: string
}

function toPlannerEvent(
  row: CalendarEventRow,
  sessionUserId?: string,
  isAdmin = false,
): SharedCalendarEvent {
  const entryType = normalizeCalendarEntryType(row.category)
  return {
    id: row.id,
    startDate: row.event_date,
    endDate: row.end_date ?? row.event_date,
    entryType,
    isAllDay: row.is_all_day || (row.end_date !== null && row.end_date > row.event_date),
    title: row.title,
    startTime: row.start_time?.slice(0, 5) ?? null,
    endTime: row.end_time?.slice(0, 5) ?? null,
    notes: row.notes,
    modality: row.modality,
    createdBy: row.created_by,
    owner: row.created_by,
    canEdit:
      (entryType === 'personal' && row.created_by === sessionUserId) ||
      (entryType !== 'personal' && isAdmin),
    isShared: true,
  }
}

export async function fetchSharedCalendarEvents(
  sessionUserId?: string,
  isAdmin = false,
): Promise<SharedCalendarEvent[]> {
  const { data, error } = await getSupabaseClient()
    .from('calendar_events')
    .select(eventColumns)
    .order('event_date')
    .order('start_time')

  if (error) throw error
  return (data as CalendarEventRow[]).map(row => toPlannerEvent(row, sessionUserId, isAdmin))
}

export async function createSharedCalendarEvent(
  event: PlannerEvent,
  createdBy: string,
  isAdmin = false,
): Promise<SharedCalendarEvent> {
  if (event.entryType !== 'personal' && !isAdmin) {
    throw new Error('Only admins can create shared calendar events.')
  }
  const fields = getCalendarEventFields(event)
  const { data, error } = await getSupabaseClient()
    .from('calendar_events')
    .insert({
      ...fields,
      created_by: createdBy,
    })
    .select(eventColumns)
    .single()

  if (error) throw error
  return toPlannerEvent(data as CalendarEventRow, createdBy, isAdmin)
}

function getCalendarEventFields(event: PlannerEvent) {
  const isMultiDay = event.endDate > event.startDate
  const isAllDay = event.isAllDay || isMultiDay
  if (event.endDate < event.startDate) {
    throw new Error('End date cannot be before start date.')
  }
  if (
    !isAllDay &&
    (!event.startTime || !event.endTime || event.endTime <= event.startTime)
  ) {
    throw new Error('Timed events require an end time after the start time.')
  }

  return {
    title: event.title,
    category: event.entryType,
    event_date: event.startDate,
    end_date: event.endDate,
    is_all_day: isAllDay,
    start_time: isAllDay ? null : event.startTime,
    end_time: isAllDay ? null : event.endTime,
    modality: event.modality,
    notes: event.notes,
  }
}

export async function updateSharedCalendarEvent(
  event: PlannerEvent,
  sessionUserId: string,
  isAdmin: boolean,
): Promise<SharedCalendarEvent | null> {
  const canEdit =
    (event.entryType === 'personal' &&
      (event.createdBy ?? event.owner) === sessionUserId) ||
    (event.entryType !== 'personal' && isAdmin)
  if (!canEdit) throw new Error('You do not have permission to update this calendar event.')
  const { data, error } = await getSupabaseClient()
    .from('calendar_events')
    .update(getCalendarEventFields(event))
    .eq('id', event.id)
    .select()

  if (error) throw error
  const rows = data as CalendarEventRow[] | null
  return rows?.length ? toPlannerEvent(rows[0], sessionUserId, isAdmin) : null
}

export async function deleteSharedCalendarEvent(id: string): Promise<void> {
  const { error } = await getSupabaseClient().from('calendar_events').delete().eq('id', id)
  if (error) throw error
}
