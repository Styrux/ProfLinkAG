import type { WeeklyClass } from '../types/planner'
import { notifyToast } from '../components/toastContext'
import { toTitleCase } from './name'
import { markUndone, type HistoryItem } from '../features/schedule/scheduleHistory'

const weeklyClassStorageKey = 'proflink.weekly-classes.v1'
const storageChangeEvent = 'proflink:local-storage-change'

function readEntries(): WeeklyClass[] {
  const stored = localStorage.getItem(weeklyClassStorageKey)
  if (stored === null) return []
  const parsed: unknown = JSON.parse(stored)
  if (!Array.isArray(parsed)) {
    throw new Error('Saved schedule data is invalid.')
  }
  return parsed as WeeklyClass[]
}

function saveEntries(entries: WeeklyClass[]) {
  localStorage.setItem(weeklyClassStorageKey, JSON.stringify(entries))
  window.dispatchEvent(
    new CustomEvent(storageChangeEvent, {
      detail: { key: weeklyClassStorageKey, value: entries },
    }),
  )
}

export function removeEntriesById(ids: string[]) {
  const idSet = new Set(ids)
  saveEntries(readEntries().filter(entry => !idSet.has(entry.id)))
}

export function addEntries(entries: WeeklyClass[]) {
  const current = readEntries()
  const byId = new Map(current.map(entry => [entry.id, entry]))
  entries.forEach(entry => {
    if (!byId.has(entry.id)) byId.set(entry.id, entry)
  })
  saveEntries([...byId.values()])
}

export function undoItem(item: HistoryItem) {
  if (item.undoneAt) return

  try {
    if (item.type === 'added') removeEntriesById(item.entries.map(entry => entry.id))
    else addEntries(item.entries)
    markUndone(item.id)
    const subject = `${toTitleCase(item.professorName)}${item.classCode ? ` (${item.classCode})` : ''}`
    notifyToast({ message: `Undone: ${subject}.` })
  } catch (error) {
    notifyToast({
      message:
        error instanceof Error
          ? `Could not undo change: ${error.message}`
          : 'Could not undo change.',
    })
  }
}
