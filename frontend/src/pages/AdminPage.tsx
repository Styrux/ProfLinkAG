import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Button, Input } from '../components'
import { useToast } from '../components/toastContext'
import { useAuth } from '../hooks/useAuth'
import { AdminPanel } from './AdminPanel'
import { AppointAdminsPanel } from '../features/admin/AppointAdminsPanel'
import { InviteCodesPanel } from '../features/admin/InviteCodesPanel'
import { RemoveProfessor } from './RemoveProfessor'
import {
  createProfessor,
  deleteProfessor,
  fetchDepartments,
  fetchColleges,
  fetchProfessors,
  professorErrorMessage,
} from '../api/professors'

type ProfessorForm = {
  given_names: string
  last_name: string
  college_code: string
  college_department_id: string
  email: string
  facebook: string
  linkedin: string
  phone: string
}

const emptyProfessor: ProfessorForm = {
  given_names: '',
  last_name: '',
  college_code: '',
  college_department_id: '',
  email: '',
  facebook: '',
  linkedin: '',
  phone: '',
}

export function AdminPage() {
  const queryClient = useQueryClient()
  const { notify } = useToast()
  const { isDeveloper: isDev } = useAuth()
  const [form, setForm] = useState(emptyProfessor)
  const { data: colleges = [], error: collegesError } = useQuery({
    queryKey: ['colleges'],
    queryFn: fetchColleges,
  })
  const { data: departments = [], error: departmentsError } = useQuery({
    queryKey: ['college-departments'],
    queryFn: fetchDepartments,
  })
  const {
    data: professors = [],
    error: professorsError,
  } = useQuery({
    queryKey: ['professors'],
    queryFn: fetchProfessors,
  })
  const filteredDepartments = departments.filter(
    department => !form.college_code || department.collegeCode === form.college_code,
  )
  useEffect(() => {
    if (departmentsError)
      notify({ message: `Could not load departments: ${departmentsError.message}` })
  }, [departmentsError, notify])
  useEffect(() => {
    if (collegesError) notify({ message: `Could not load colleges: ${collegesError.message}` })
  }, [collegesError, notify])
  useEffect(() => {
    if (professorsError)
      notify({ message: `Could not load professors: ${professorsError.message}` })
  }, [professorsError, notify])

  const insertProfessor = useMutation({
    mutationFn: async (professor: ProfessorForm) => {
      await createProfessor({
        givenNames: professor.given_names.trim(),
        lastName: professor.last_name.trim(),
        departmentCode: professor.college_code,
        collegeDepartmentId: Number(professor.college_department_id),
        email: professor.email.trim(),
        facebook: professor.facebook.trim(),
        linkedin: professor.linkedin.trim(),
        phone: professor.phone.trim(),
      })
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['professors'] })
      setForm(emptyProfessor)
      notify({
        message:
          'Professor added. Phone is shared when provided; other contact details remain hidden until consent is recorded.',
      })
    },
    onError: error => notify({ message: professorErrorMessage(error) }),
  })
  const removeProfessor = useMutation({
    mutationFn: deleteProfessor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['professors'] })
    },
  })
  function updateField(field: keyof ProfessorForm, value: string) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    insertProfessor.mutate(form)
  }

  const addForm = (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit}>
        <Input
          label="Given names"
          required
          value={form.given_names}
          onChange={event => updateField('given_names', event.target.value)}
        />
        <Input
          label="Last name"
          required
          value={form.last_name}
          onChange={event => updateField('last_name', event.target.value)}
        />
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          College
          <select
            aria-label="College"
            required
            value={form.college_code}
            onChange={event => {
              const collegeCode = event.target.value
              setForm(current => ({
                ...current,
                college_code: collegeCode,
                college_department_id: '',
              }))
            }}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
          >
            <option value="">Select a college</option>
            {colleges.map(college => (
              <option key={college.code} value={college.code}>
                {college.name} ({college.code})
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
          Department
          <select
            aria-label="Department"
            required
            disabled={!form.college_code}
            value={form.college_department_id}
            onChange={event => updateField('college_department_id', event.target.value)}
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20 disabled:bg-slate-100"
          >
            <option value="">Select a department</option>
            {filteredDepartments.map(department => (
              <option key={department.id} value={department.id}>
                {department.name}
              </option>
            ))}
          </select>
        </label>
        <Input
          label="Email"
          type="email"
          value={form.email}
          onChange={event => updateField('email', event.target.value)}
        />
        <Input
          label="Facebook"
          value={form.facebook}
          onChange={event => updateField('facebook', event.target.value)}
        />
        <Input
          label="LinkedIn"
          value={form.linkedin}
          onChange={event => updateField('linkedin', event.target.value)}
        />
        <Input
          label="Phone"
          type="tel"
          value={form.phone}
          onChange={event => updateField('phone', event.target.value)}
        />
        <div className="sm:col-span-2">
          <Button
            type="submit"
            className="app-primary-button"
            disabled={insertProfessor.isPending || departments.length === 0 || colleges.length === 0}
          >
            {insertProfessor.isPending ? 'Adding...' : 'Add professor'}
          </Button>
        </div>
    </form>
  )

  const removeForm = (
    <RemoveProfessor
      professors={professors}
      onRemove={professor => removeProfessor.mutateAsync(professor)}
    />
  )

  return (
    <>
      <AdminPanel
        forms={{
          add: addForm,
          remove: removeForm,
          codes: <InviteCodesPanel />,
          admins: <AppointAdminsPanel colleges={colleges} />,
        }}
        isDev={isDev}
      />

    </>
  )
}
