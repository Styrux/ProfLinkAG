export type TimeValue = { h: number; m: number; p: 0 | 1 }

export function toMinutes({ h, m, p }: TimeValue) {
  return ((h % 12) + (p === 1 ? 12 : 0)) * 60 + m
}

export function to24HourTime({ h, m, p }: TimeValue) {
  const hour = (h % 12) + (p === 1 ? 12 : 0)
  return `${String(hour).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}
