import { useEffect, useRef, useState } from 'react'

import type { TimeValue } from './timeUtils'

const ITEM = 48
const HEIGHT_QUERY = '(max-height: 720px)'

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
const PERIODS = ['AM', 'PM']

function useWheelRows() {
  const [short, setShort] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(HEIGHT_QUERY).matches,
  )

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(HEIGHT_QUERY)
    const update = () => setShort(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  return short ? 3 : 5
}

const css = `
.tw-wheel { scrollbar-width: none; -ms-overflow-style: none; }
.tw-wheel::-webkit-scrollbar { display: none; }
.tw-box {
  position: relative; border-radius: 16px; background: #fff; border: 1px solid #E2E8F0;
  transition: border-color 150ms ease, box-shadow 150ms ease;
}
.tw-box:focus-within { border-color: #800000; box-shadow: 0 0 0 3px rgba(128, 0, 0, .12); }
.tw-field {
  display: block; width: 100%; height: 42px; padding: 0 12px; border: none; outline: none;
  border-bottom: 1px solid #F1F5F9; border-radius: 16px 16px 0 0; background: transparent;
  text-align: center; font: inherit; font-size: 15px; font-weight: 600; color: #0F172A;
  font-variant-numeric: tabular-nums;
}
.tw-field::placeholder { font-weight: 400; color: #94A3B8; }
.tw-wheels { position: relative; display: flex; align-items: center; padding: 0 8px; }
.tw-wheels:focus-within .tw-band { background: #FBE4E4; }
`

const fmt = (time: TimeValue) =>
  `${time.h}:${String(time.m).padStart(2, '0')} ${time.p ? 'PM' : 'AM'}`

/** Accepts 12-hour and 24-hour times, optionally with minutes and AM/PM. */
function parseTime(input: string, fallbackPeriod: 0 | 1 = 0): TimeValue | null {
  const match = input
    .trim()
    .toLowerCase()
    .match(/^(\d{1,2})\s*[:.]?\s*(\d{2})?\s*(a|p)?\.?m?\.?$/)
  if (!match) return null

  const hour = Number(match[1])
  const minute = match[2] ? Number(match[2]) : 0
  const period = match[3]
  if (minute > 59) return null

  if (period) {
    if (hour < 1 || hour > 12) return null
    return { h: hour, m: minute, p: period === 'p' ? 1 : 0 }
  }
  if (hour > 23) return null
  if (hour === 0) return { h: 12, m: minute, p: 0 }
  if (hour === 12) return { h: 12, m: minute, p: 1 }
  if (hour > 12) return { h: hour - 12, m: minute, p: 1 }
  return { h: hour, m: minute, p: fallbackPeriod }
}

function Wheel({
  items,
  index,
  onChange,
  loop = false,
  label,
  elRef,
  onKeyType,
}: {
  items: string[]
  index: number
  onChange: (index: number) => void
  loop?: boolean
  label: string
  elRef?: { current: HTMLDivElement | null }
  onKeyType?: (key: string) => boolean
}) {
  const ref = useRef<HTMLDivElement | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const rows = useWheelRows()
  const count = items.length
  const list = loop ? [...items, ...items, ...items] : items
  const base = loop ? count : 0
  const [live, setLive] = useState(index)
  const [focused, setFocused] = useState(false)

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
      ref={element => {
        ref.current = element
        if (elRef) elRef.current = element
      }}
      className="tw-wheel"
      role="spinbutton"
      aria-label={label}
      aria-valuetext={items[index]}
      tabIndex={0}
      onScroll={handleScroll}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={event => {
        if (event.key === 'ArrowUp') {
          event.preventDefault()
          step(-1)
          return
        }
        if (event.key === 'ArrowDown') {
          event.preventDefault()
          step(1)
          return
        }
        if (
          event.key.length === 1 &&
          !event.ctrlKey &&
          !event.metaKey &&
          !event.altKey &&
          onKeyType?.(event.key)
        ) {
          event.preventDefault()
        }
      }}
      style={{
        flex: 1,
        height: ITEM * rows,
        overflowY: 'scroll',
        scrollSnapType: 'y mandatory',
        paddingBlock: ITEM * Math.floor(rows / 2),
        overscrollBehavior: 'contain',
        outline: 'none',
        maskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,.25) 18%, #000 38%, #000 62%, rgba(0,0,0,.25) 82%, transparent 100%)',
        WebkitMaskImage:
          'linear-gradient(to bottom, transparent 0%, rgba(0,0,0,.25) 18%, #000 38%, #000 62%, rgba(0,0,0,.25) 82%, transparent 100%)',
      }}
    >
      {list.map((text, position) => {
        const selected = ((position % count) + count) % count === live
        return (
          <div
            key={position}
            onClick={() =>
              ref.current?.scrollTo({ top: position * ITEM, behavior: 'smooth' })
            }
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
              color: selected ? (focused ? '#800000' : '#0F172A') : '#94A3B8',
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

function TimeField({
  value,
  onChange,
  label,
}: {
  value: TimeValue
  onChange: (value: TimeValue) => void
  label: string
}) {
  const [text, setText] = useState(fmt(value))
  const editing = useRef(false)
  const latest = useRef(value)

  useEffect(() => {
    latest.current = value
    if (!editing.current) setText(fmt(value))
  }, [value])

  return (
    <input
      className="tw-field"
      value={text}
      placeholder="e.g. 7:30 PM"
      inputMode="text"
      autoComplete="off"
      spellCheck={false}
      aria-label={`${label} time. Type a time like 7:30 PM`}
      onFocus={event => {
        editing.current = true
        event.currentTarget.select()
      }}
      onChange={event => {
        setText(event.target.value)
        const time = parseTime(event.target.value, latest.current.p)
        if (time) onChange(time)
      }}
      onBlur={() => {
        editing.current = false
        const time = parseTime(text, latest.current.p)
        if (time) onChange(time)
        setText(fmt(time ?? latest.current))
      }}
      onKeyDown={event => {
        if (event.key === 'Enter') {
          event.preventDefault()
          event.currentTarget.blur()
        }
      }}
    />
  )
}

export function TimeWheel({
  value,
  onChange,
  label = 'Time',
}: {
  value: TimeValue
  onChange: (value: TimeValue) => void
  label?: string
}) {
  const hourRef = useRef<HTMLDivElement | null>(null)
  const minuteRef = useRef<HTMLDivElement | null>(null)
  const periodRef = useRef<HTMLDivElement | null>(null)
  const currentValue = useRef(value)
  const buffer = useRef({ hour: '', minute: '' })
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => {
    currentValue.current = value
  }, [value])

  function resetBufferSoon() {
    if (timer.current !== undefined) window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      buffer.current = { hour: '', minute: '' }
    }, 1500)
  }

  useEffect(
    () => () => {
      if (timer.current !== undefined) window.clearTimeout(timer.current)
    },
    [],
  )

  function typeHour(key: string) {
    if (!/^\d$/.test(key)) return false
    resetBufferSoon()
    const digit = Number(key)
    const apply = (hour: number, done: boolean) => {
      onChange({ ...currentValue.current, h: hour })
      if (done) {
        buffer.current.hour = ''
        minuteRef.current?.focus()
      } else {
        buffer.current.hour = String(hour)
      }
    }
    const previous = buffer.current.hour
    if (previous === '0') {
      buffer.current.hour = ''
      if (digit >= 1) apply(digit, true)
      else buffer.current.hour = '0'
      return true
    }
    if (previous === '1') {
      const nextHour = 10 + digit
      if (nextHour <= 12) {
        apply(nextHour, true)
        return true
      }
      buffer.current.hour = ''
    }
    if (digit === 0) {
      buffer.current.hour = '0'
      return true
    }
    apply(digit, digit !== 1)
    return true
  }

  function typeMinute(key: string) {
    if (!/^\d$/.test(key)) return false
    resetBufferSoon()
    const digit = Number(key)
    const previous = buffer.current.minute
    if (previous !== '') {
      buffer.current.minute = ''
      onChange({ ...currentValue.current, m: Number(previous) * 10 + digit })
      periodRef.current?.focus()
      return true
    }
    if (digit >= 6) {
      onChange({ ...currentValue.current, m: digit })
      periodRef.current?.focus()
      return true
    }
    buffer.current.minute = key
    onChange({ ...currentValue.current, m: digit })
    return true
  }

  function typePeriod(key: string) {
    const period = key.toLowerCase()
    if (period !== 'a' && period !== 'p') return false
    onChange({ ...currentValue.current, p: period === 'p' ? 1 : 0 })
    return true
  }

  return (
    <div
      className="tw-box"
      onKeyDown={event => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        const order = [hourRef, minuteRef, periodRef]
        const index = order.findIndex(ref => ref.current === event.target)
        if (index < 0) return
        event.preventDefault()
        order[Math.min(2, Math.max(0, index + (event.key === 'ArrowRight' ? 1 : -1)))].current?.focus()
      }}
    >
      <style>{css}</style>

      <TimeField value={value} onChange={onChange} label={label} />

      <div className="tw-wheels">
        <div
          aria-hidden
          className="tw-band"
          style={{
            position: 'absolute',
            left: 8,
            right: 8,
            top: '50%',
            height: ITEM,
            transform: 'translateY(-50%)',
            borderRadius: 12,
            background: '#FDF2F2',
            pointerEvents: 'none',
          }}
        />
        <Wheel
          label={`${label} hour`}
          items={HOURS}
          loop
          index={value.h - 1}
          elRef={hourRef}
          onChange={index => onChange({ ...value, h: index + 1 })}
          onKeyType={typeHour}
        />
        <span
          aria-hidden
          style={{
            position: 'relative',
            fontSize: 28,
            fontWeight: 600,
            color: '#0F172A',
            paddingBottom: 3,
          }}
        >
          :
        </span>
        <Wheel
          label={`${label} minute`}
          items={MINUTES}
          loop
          index={value.m}
          elRef={minuteRef}
          onChange={index => onChange({ ...value, m: index })}
          onKeyType={typeMinute}
        />
        <Wheel
          label={`${label} AM or PM`}
          items={PERIODS}
          index={value.p}
          elRef={periodRef}
          onChange={index => onChange({ ...value, p: index as 0 | 1 })}
          onKeyType={typePeriod}
        />
      </div>
    </div>
  )
}
