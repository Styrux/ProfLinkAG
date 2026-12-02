export type ClassModality = 'in-person' | 'online'

export interface ProfessorProfile {
  id: string
  name: string
  college: string
  department: string
  office: string | null
  email: string | null
  facebook: string | null
  linkedin: string | null
}

export interface WeeklyClass {
  id: string
  professorId: string
  professorName: string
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
