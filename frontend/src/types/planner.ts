export type ClassModality = 'in-person' | 'online'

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
  category: 'class' | 'university'
  date: string
  title: string
  startTime: string
  endTime: string
  modality: ClassModality | null
}
