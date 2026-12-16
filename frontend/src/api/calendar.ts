import type { PlannerEvent } from '../types/planner'
import { getSupabaseClient } from '../lib/supabase'

const eventColumns = 'id,category,event_date,title,start_time,end_time,modality'

export type SharedCalendarEvent = PlannerEvent & { isShared: true }

type CalendarEventRow = {
  id: string
  category: PlannerEvent['category']
  event_date: string
  title: string
  start_time: string
  end_time: string
  modality: PlannerEvent['modality']
}

function toPlannerEvent(row: CalendarEventRow): SharedCalendarEvent {
  return {
    id: row.id,
    category: row.category,
    date: row.event_date,
    title: row.title,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    modality: row.modality,
    isShared: true,
  }
}

export async function fetchSharedCalendarEvents(): Promise<SharedCalendarEvent[]> {
  const { data, error } = await getSupabaseClient()
    .from('calendar_events')
    .select(eventColumns)
    .order('event_date')
    .order('start_time')

  if (error) throw error
  return (data as CalendarEventRow[]).map(toPlannerEvent)
}

export async function createSharedCalendarEvent(
  event: PlannerEvent,
  createdBy: string,
): Promise<SharedCalendarEvent> {
  const { data, error } = await getSupabaseClient()
    .from('calendar_events')
    .insert({
      category: event.category,
      event_date: event.date,
      title: event.title,
      start_time: event.startTime,
      end_time: event.endTime,
      modality: event.modality,
      created_by: createdBy,
    })
    .select(eventColumns)
    .single()

  if (error) throw error
  return toPlannerEvent(data as CalendarEventRow)
}

export async function deleteSharedCalendarEvent(id: string): Promise<void> {
  const { error } = await getSupabaseClient().from('calendar_events').delete().eq('id', id)
  if (error) throw error
}
