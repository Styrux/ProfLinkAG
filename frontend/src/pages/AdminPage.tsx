import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Button, Card, Input } from '../components'
import { getSupabaseClient } from '../lib/supabase'

type Department = {
  department_code: string
}

type ProfessorForm = {
  given_names: string
  last_name: string
  department_code: string
  email: string
  facebook: string
  linkedin: string
}

const emptyProfessor: ProfessorForm = {
  given_names: '',
  last_name: '',
  department_code: '',
  email: '',
  facebook: '',
  linkedin: '',
}

async function fetchDepartments(): Promise<Department[]> {
  const { data, error } = await getSupabaseClient()
    .from('departments')
    .select('department_code')
    .order('department_code')
  if (error) throw error
  return data
}

export function AdminPage() {
  const queryClient = useQueryClient()
  const [form, setForm] = useState(emptyProfessor)
  const [notice, setNotice] = useState<string | null>(null)
  const { data: departments = [], error: departmentsError } = useQuery({
    queryKey: ['departments'],
    queryFn: fetchDepartments,
  })
  const insertProfessor = useMutation({
    mutationFn: async (professor: ProfessorForm) => {
      const { error } = await getSupabaseClient()
        .from('professors')
        .insert({
          given_names: professor.given_names.trim(),
          last_name: professor.last_name.trim(),
          department_code: professor.department_code,
          email: professor.email.trim() || null,
          facebook: professor.facebook.trim() || null,
          linkedin: professor.linkedin.trim() || null,
          email_consent: false,
          facebook_consent: false,
          linkedin_consent: false,
        })
      if (error) throw error
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['professors'] })
      setForm(emptyProfessor)
      setNotice('Professor added. Contact details remain hidden until consent is recorded.')
    },
  })

  function updateField(field: keyof ProfessorForm, value: string) {
    setForm(current => ({ ...current, [field]: value }))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice(null)
    insertProfessor.mutate(form)
  }

  return (
    <div className="mx-auto w-full max-w-3xl">
      <Card className="space-y-5">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-pup-maroon">
            Administration
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Add a professor</h1>
          <p className="mt-2 text-sm text-slate-600">
            New contact details are stored with consent disabled.
          </p>
        </div>

        {departmentsError ? (
          <p role="alert" className="text-sm text-red-700">
            Could not load departments: {departmentsError.message}
          </p>
        ) : null}
        {insertProfessor.error ? (
          <p role="alert" className="text-sm text-red-700">
            Could not add professor: {insertProfessor.error.message}
          </p>
        ) : null}
        {notice ? (
          <p role="status" className="text-sm text-green-800">
            {notice}
          </p>
        ) : null}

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
          <label className="flex flex-col gap-2 text-sm font-medium text-slate-700 sm:col-span-2">
            Department
            <select
              aria-label="Department"
              required
              value={form.department_code}
              onChange={event => updateField('department_code', event.target.value)}
              className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus:border-pup-maroon focus:ring-2 focus:ring-pup-maroon/20"
            >
              <option value="">Select a department</option>
              {departments.map(department => (
                <option key={department.department_code} value={department.department_code}>
                  {department.department_code}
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
          <div className="sm:col-span-2">
            <Button type="submit" disabled={insertProfessor.isPending || departments.length === 0}>
              {insertProfessor.isPending ? 'Adding...' : 'Add professor'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
