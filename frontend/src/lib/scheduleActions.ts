import type { WeeklyClass } from '../types/planner'
import { notifyToast } from '../components/toastContext'
import { toTitleCase } from './name'
import { markUndone, type HistoryItem } from '../features/schedule/scheduleHistory'

export function undoItem(
  item: HistoryItem,
  updateClasses: (update: (entries: WeeklyClass[]) => WeeklyClass[]) => Promise<boolean>,
) {
  if (item.undoneAt) return

  void (async () => {
    const saved = await updateClasses(current => {
      if (item.type === 'added') {
        const ids = new Set(item.entries.map(entry => entry.id))
        return current.filter(entry => !ids.has(entry.id))
      }

      const byId = new Map(current.map(entry => [entry.id, entry]))
      item.entries.forEach(entry => {
        if (!byId.has(entry.id)) byId.set(entry.id, entry)
      })
      return [...byId.values()]
    })
    if (!saved) return
    markUndone(item.id)
    const subject = `${toTitleCase(item.professorName)}${item.classCode ? ` (${item.classCode})` : ''}`
    notifyToast({ message: `Undone: ${subject}.` })
  })().catch(error => {
    notifyToast({
      message:
        error instanceof Error
          ? `Could not update your saved schedule: ${error.message}`
          : 'Could not undo change.',
    })
  })
}
