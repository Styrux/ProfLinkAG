import axios from 'axios'

const baseURL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080/api/v1'

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const data = error.response?.data

    const normalizedError = {
      message:
        typeof data?.message === 'string'
          ? data.message
          : error.message ?? 'An unexpected error occurred.',
      status: error.response?.status ?? 500,
      data,
    }

    return Promise.reject(normalizedError)
  },
)
