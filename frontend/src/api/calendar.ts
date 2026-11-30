import { api } from './axios'

export type CalendarEvent = {
  id: string
  title: string
  date: string
}

export async function getCalendarEvents() {
  const response = await api.get<CalendarEvent[]>('/calendar')
  return response.data
}
