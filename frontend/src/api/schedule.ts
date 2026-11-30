import { api } from './axios'

export type ScheduleEntry = {
  id: string
  subject: string
  room: string
}

export async function getSchedule() {
  const response = await api.get<ScheduleEntry[]>('/schedules')
  return response.data
}
