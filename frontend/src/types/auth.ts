export type UserRole = 'STUDENT' | 'BLOCK_PRESIDENT' | 'DEPARTMENT_ADMIN' | 'SUPER_ADMIN'

export interface AppUser {
  id: string
  email: string
  role: UserRole | null
}
