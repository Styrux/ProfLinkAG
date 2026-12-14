import { useEffect, useRef, useState } from 'react'

import type { TimeValue } from './timeUtils'

const ITEM = 48
const ROWS = 5

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
const PERIODS = ['AM', 'PM']

const css = `
.tw-wheel { scrollbar-width: none; -ms-overflow-style: none; }
.tw-wheel::-webkit-scrollbar { display: none; }
`

function Wheel({
  items,
  index,
  onChange,
  loop = false,
  label,
}: {
  items: string[]
  index: number
  onChange: (index: number) => void
  loop?: boolean
  label: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<number | undefined>(undefined)
  const count = items.length
  const list = loop ? [...items, ...items, ...items] : items
  const base = loop ? count : 0
  const [live, setLive] = useState(index)

  useEffect(() => {
    const element = ref.current
    if (!element) return

    const raw = Math.round(element.scrollTop / ITEM)
    if (((raw % count) + count) % count !== index || (loop && (raw < count || raw >= count * 2))) {
      element.scrollTop = (base + index) * ITEM
    }
    setLive(index)
  }, [base, count, index, loop])

  useEffect(
    () => () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current)
    },
    [],
  )

  function handleScroll() {
    const element = ref.current
    if (!element) return

    const raw = Math.round(element.scrollTop / ITEM)
    setLive(((raw % count) + count) % count)

    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      const position = Math.min(list.length - 1, Math.max(0, Math.round(element.scrollTop / ITEM)))
      const nextIndex = ((position % count) + count) % count
      if (loop && (position < count || position >= count * 2)) {
        element.style.scrollSnapType = 'none'
        element.scrollTop = (count + nextIndex) * ITEM
        requestAnimationFrame(() => {
          element.style.scrollSnapType = 'y mandatory'
        })
      }
      if (nextIndex !== index) onChange(nextIndex)
    }, 90)
  }

  function step(direction: number) {
    ref.current?.scrollBy({ top: direction * ITEM, behavior: 'smooth' })
  }

  return (
    <div
      ref={ref}
      className="tw-wheel"
      role="spinbutton"
      aria-label={label}
      aria-valuetext={items[index]}
      tabIndex={0}
      onScroll={handleScroll}
      onKeyDown={event => {
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          step(-1)
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          step(1)
        }
      }}
      style={{
        flex: 1,
        height: ITEM * ROWS,
        overflowY: 'scroll',
        scrollSnapType: 'y mandatory',
        paddingBlock: ITEM * Math.floor(ROWS / 2),
        overscrollBehavior: 'contain',
        outline: 'none',
        maskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,.25) 18%, #000 38%, #000 62%, rgba(0,0,0,.25) 82%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,.25) 18%, #000 38%, #000 62%, rgba(0,0,0,.25) 82%, transparent 100%)',
      }}
    >
      {list.map((text, position) => {
        const distance = Math.abs((((position % count) + count) % count) - live)
        const selected = distance === 0
        return (
          <div
            key={position}
            onClick={() => ref.current?.scrollTo({ top: position * ITEM, behavior: 'smooth' })}
            style={{
              height: ITEM,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              scrollSnapAlign: 'center',
              cursor: 'pointer',
              userSelect: 'none',
              fontVariantNumeric: 'tabular-nums',
              fontSize: selected ? 30 : 22,
              fontWeight: selected ? 600 : 400,
              color: selected ? '#0F172A' : '#94A3B8',
              transition: 'font-size 120ms ease, color 120ms ease',
            }}
          >
            {text}
          </div>
        )
      })}
    </div>
  )
}
export function TimeWheel({
  value,
  onChange,
  label,
}: {
  value: TimeValue
  onChange: (value: TimeValue) => void
  label: string
}) {
  return (
    <div
      className="relative flex min-w-0 flex-1 items-center rounded-2xl border border-[#E2E8F0] bg-white px-2"
      role="group"
      aria-label={`${label} time`}
    >
      <style>{css}</style>
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-2 right-2 top-1/2 h-12 -translate-y-1/2 rounded-xl bg-[#FDF2F2]"
      />
      <Wheel
        label={`${label} hour`}
        items={HOURS}
        loop
        index={value.h - 1}
        onChange={index => onChange({ ...value, h: index + 1 })}
      />
      <span
        aria-hidden="true"
        className="relative pb-[3px] text-[28px] font-semibold text-[#0F172A]"
      >
        :
      </span>
      <Wheel
        label={`${label} minute`}
        items={MINUTES}
        loop
        index={value.m}
        onChange={index => onChange({ ...value, m: index })}
      />
      <Wheel
        label={`${label} AM or PM`}
        items={PERIODS}
        index={value.p}
        onChange={index => onChange({ ...value, p: index as 0 | 1 })}
      />
    </div>
  )
}
