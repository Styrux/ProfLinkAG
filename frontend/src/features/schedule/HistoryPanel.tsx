import { useState } from 'react'
import { History, Minus, Plus } from 'lucide-react'

import { toTitleCase } from '../../lib/name'
import { useHistory, type HistoryItem } from './scheduleHistory'

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

export function HistoryPanel({
  onUndo,
}: {
  onUndo: (item: HistoryItem) => void
}) {
  const [open, setOpen] = useState(false)
  const items = useHistory()

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen(current => !current)}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-stone-50"
      >
        <History aria-hidden="true" size={16} />
        History{items.length ? ` (${items.length})` : ''}
      </button>

      {open ? (
        <div
          role="region"
          aria-label="Schedule history"
          className="popup-panel absolute right-0 top-[calc(100%+8px)] z-50 max-h-[420px] w-[min(420px,90vw)] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          {items.length === 0 ? (
            <p className="m-0 p-4 text-sm text-slate-500">No changes yet.</p>
          ) : (
            items.map(item => (
              <div
                key={item.id}
                className="flex items-center gap-2.5 border-b border-slate-100 px-3.5 py-2.5"
              >
                <span
                  aria-hidden="true"
                  className={`grid h-7 w-7 shrink-0 place-items-center rounded-full ${
                    item.type === 'added'
                      ? 'bg-green-100 text-green-800'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {item.type === 'added' ? <Plus size={14} /> : <Minus size={14} />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {toTitleCase(item.professorName)}
                    {item.classCode ? ` (${item.classCode})` : ''}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.type === 'added' ? 'Added' : 'Removed'} ·{' '}
                    {dateFormatter.format(new Date(item.at))}
                    {item.undoneAt
                      ? ` · Undone ${dateFormatter.format(new Date(item.undoneAt))}`
                      : ''}
                  </p>
                </div>
                {item.undoneAt ? (
                  <span className="text-xs text-slate-400">Undone</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onUndo(item)}
                    className="rounded-md border border-pup-maroon px-2.5 py-1 text-xs font-semibold text-pup-maroon hover:bg-[#FDF2F2]"
                  >
                    Undo
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}
