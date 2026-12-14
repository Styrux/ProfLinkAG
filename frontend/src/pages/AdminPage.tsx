import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Button, Card, Input } from '../components'
import { useToast } from '../components/toastContext'
import {
  createProfessor,
  deleteProfessor,
  fetchDepartments,
  fetchColleges,
  fetchProfessors,
} from '../api/professors'
import type { ProfessorProfile } from '../types/planner'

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
  const [form, setForm] = useState(emptyProfessor)
  const [selectedProfessorId, setSelectedProfessorId] = useState('')
  const [removalTarget, setRemovalTarget] = useState<ProfessorProfile | null>(null)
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
    isPending: professorsLoading,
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
  })
  const removeProfessor = useMutation({
    mutationFn: deleteProfessor,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['professors'] })
      setSelectedProfessorId('')
      setRemovalTarget(null)
      notify({ message: 'Professor removed.' })
    },
  })
  useEffect(() => {
    if (insertProfessor.error) {
      notify({ message: `Could not add professor: ${insertProfessor.error.message}` })
    }
  }, [insertProfessor.error, notify])
  useEffect(() => {
    if (removeProfessor.error) {
      notify({ message: `Could not remove professor: ${removeProfessor.error.message}` })
    }
  }, [removeProfessor.error, notify])

  const selectedProfessor = professors.find(professor => professor.id === selectedProfessorId)

  function updateField(field: keyof ProfessorForm, value: string) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    insertProfessor.mutate(form)
  }

  return (
    <>
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-6 xl:grid-cols-2">
        <Card className="app-glass-panel space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
              Administration
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">Add a professor</h1>
            <p className="mt-2 text-sm text-slate-600">
              Email, Facebook, and LinkedIn are stored with consent disabled. A phone number is
              shared when provided.
            </p>
          </div>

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
                disabled={
                  insertProfessor.isPending || departments.length === 0 || colleges.length === 0
                }
              >
                {insertProfessor.isPending ? 'Adding...' : 'Add professor'}
              </Button>
            </div>
          </form>
        </Card>

        <Card className="app-glass-panel space-y-5">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
              Administration
            </p>
            <h2 className="mt-2 text-2xl font-bold text-slate-900">Remove a professor</h2>
            <p className="mt-2 text-sm text-slate-600">
              Removing a professor permanently deletes their record and contact details.
            </p>
          </div>

          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700">
            Professor
            <select
              aria-label="Professor to remove"
              value={selectedProfessorId}
              onChange={event => setSelectedProfessorId(event.target.value)}
              disabled={professorsLoading || professors.length === 0}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20 disabled:bg-slate-100"
            >
              <option value="">
                {professorsLoading ? 'Loading professors...' : 'Select a professor'}
              </option>
              {professors.map(professor => (
                <option key={professor.id} value={professor.id}>
                  {professor.name} ({professor.collegeCode})
                  {professor.departmentName ? ` — ${professor.departmentName}` : ''}
                </option>
              ))}
            </select>
          </label>

          <Button
            type="button"
            className="app-primary-button"
            disabled={!selectedProfessor || removeProfessor.isPending}
            onClick={() => selectedProfessor && setRemovalTarget(selectedProfessor)}
          >
            Remove professor
          </Button>
        </Card>
      </div>

      {removalTarget ? (
        <div className="popup-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="remove-professor-title"
            className="popup-panel w-full max-w-md rounded-xl bg-white p-6 shadow-2xl"
          >
            <h2 id="remove-professor-title" className="text-xl font-semibold text-slate-900">
              Permanently remove professor?
            </h2>
            <p className="mt-2 text-sm text-slate-700">{removalTarget.name}</p>
            <p className="mt-2 text-sm text-red-700">
              This permanently deletes the professor record and cannot be undone.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <Button
                type="button"
                className="app-secondary-button"
                disabled={removeProfessor.isPending}
                onClick={() => setRemovalTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="app-primary-button"
                disabled={removeProfessor.isPending}
                onClick={() => removeProfessor.mutate(removalTarget)}
              >
                {removeProfessor.isPending ? 'Removing...' : 'Confirm removal'}
              </Button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  )
}
