import { api } from './axios'

export type LoginPayload = {
  email: string
  password: string
}

export async function loginUser(payload: LoginPayload) {
  const response = await api.post('/auth/login', payload)
  return response.data
}
