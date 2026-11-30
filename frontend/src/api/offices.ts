import { api } from './axios'

export type Office = {
  id: string
  name: string
  location: string
}

export async function getOffices() {
  const response = await api.get<Office[]>('/offices')
  return response.data
}
