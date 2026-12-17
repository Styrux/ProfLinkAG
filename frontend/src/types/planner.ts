import { ENTRY_TYPES, type EntryType } from './calendarEntries'

export type ClassModality = 'in-person' | 'online'
export type CalendarEntryType = EntryType

export function normalizeCalendarEntryType(value: unknown): CalendarEntryType {
  switch (value) {
    case 'university':
    case 'event':
      return 'university'
    case 'holiday':
    case 'exam':
    case 'enrollment':
    case 'other':
    case 'personal':
      return value
    case 'class':
      return 'other'
    default:
      return 'other'
  }
}

export function getCalendarEntryTypeLabel(value: unknown): string {
  return ENTRY_TYPES[normalizeCalendarEntryType(value)].label
}

export interface ProfessorProfile {
  id: string
  databaseId: number | null
  name: string
  givenNames: string
  lastName: string
  collegeCode: string
  collegeName: string | null
  departmentId: number | null
  departmentName: string | null
  office: string | null
  email: string | null
  facebook: string | null
  linkedin: string | null
  phone: string | null
  phone_consent: boolean
}

export interface WeeklyClass {
  id: string
  professorId: string
  professorName: string
  subjectCode?: string
  subjectDescription?: string
  dayOfWeek: number
  startTime: string
  endTime: string
  modality: ClassModality
  skippedDates?: string[]
}

export interface PlannerEvent {
  id: string
  startDate: string
  endDate: string
  entryType: CalendarEntryType
  isAllDay: boolean
  title: string
  startTime: string | null
  endTime: string | null
  notes: string | null
  modality: ClassModality | null
  createdBy?: string | null
  owner?: string | null
  canEdit?: boolean
}
