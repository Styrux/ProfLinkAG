import { api } from './axios'

export type DirectoryMember = {
  id: string
  name: string
  department: string
}

export async function getDirectoryMembers() {
  const response = await api.get<DirectoryMember[]>('/directory')
  return response.data
}
