export type EntryType = 'university' | 'holiday' | 'exam' | 'enrollment' | 'other' | 'personal'

export const ENTRY_TYPES: Record<EntryType, { label: string; color: string }> = {
  university: { label: 'University event', color: '#F59E0B' },
  holiday: { label: 'Holiday', color: '#C62828' },
  exam: { label: 'Examination', color: '#7C3AED' },
  enrollment: { label: 'Enrollment period', color: '#16A34A' },
  other: { label: 'Other', color: '#64748B' },
  personal: { label: 'Personal', color: '#64748B' },
}
