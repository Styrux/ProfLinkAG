import { useState } from 'react'

export function useLocalStorageState<T>(key: string, initialValue: T) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const value = window.localStorage.getItem(key)
      return {
        value: value === null ? initialValue : (JSON.parse(value) as T),
        error: null as string | null,
      }
    } catch {
      return {
        value: initialValue,
        error: 'Saved browser data could not be read. Clear this site’s stored data and reload.',
      }
    }
  })

  function setValue(value: T) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value))
      setStoredValue({ value, error: null })
      return true
    } catch {
      setStoredValue(previous => ({
        ...previous,
        error:
          'Changes could not be saved in this browser. Check storage permissions and try again.',
      }))
      return false
    }
  }

  return [storedValue.value, setValue, storedValue.error] as const
}
