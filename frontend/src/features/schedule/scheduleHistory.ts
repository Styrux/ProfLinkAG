import { useSyncExternalStore } from 'react'

import type { WeeklyClass } from '../../types/planner'

export type HistoryItem = {
  id: string
  type: 'added' | 'removed'
  at: string
  professorName: string
  classCode?: string | null
  entries: WeeklyClass[]
  undoneAt?: string
}

const KEY = 'proflink.scheduleHistory'
const MAX = 100

function load(): HistoryItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(parsed) ? (parsed as HistoryItem[]) : []
  } catch {
    return []
  }
}

let items: HistoryItem[] = load()
const listeners = new Set<() => void>()

function save(next: HistoryItem[]) {
  items = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    // History is best-effort when browser storage is unavailable.
  }
  listeners.forEach(listener => listener())
}

export function logHistory(history: Omit<HistoryItem, 'id' | 'at'>): HistoryItem {
  const item: HistoryItem = {
    ...history,
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
  }
  save([item, ...items].slice(0, MAX))
  return item
}

export function markUndone(id: string) {
  save(items.map(item => (item.id === id ? { ...item, undoneAt: new Date().toISOString() } : item)))
}

export function useHistory(): HistoryItem[] {
  return useSyncExternalStore(
    listener => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => items,
  )
}
