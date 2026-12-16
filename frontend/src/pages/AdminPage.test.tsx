import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '../components/Toast'

const mocks = vi.hoisted(() => ({
  createProfessor: vi.fn(),
  deleteProfessor: vi.fn(),
  fetchDepartments: vi.fn(),
  fetchColleges: vi.fn(),
  fetchProfessors: vi.fn(),
}))

vi.mock('../api/professors', () => mocks)

import { AdminPage } from './AdminPage'

describe('AdminPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.fetchColleges.mockResolvedValue([
      { code: 'CS', name: 'College of Science' },
      { code: 'CE', name: 'College of Engineering' },
    ])
    mocks.fetchDepartments.mockResolvedValue([
      { id: 20, collegeCode: 'CE', name: 'Civil Engineering' },
      { id: 10, collegeCode: 'CS', name: 'Computer Science' },
    ])
    mocks.fetchProfessors.mockResolvedValue([])
    mocks.deleteProfessor.mockResolvedValue(undefined)
  })

  it('shows only departments belonging to the selected college', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Create a new professor record/ }))
    const college = await screen.findByRole('combobox', { name: 'College' })
    await screen.findByRole('option', { name: 'College of Science (CS)' })
    const department = screen.getByRole('combobox', { name: 'Department' })
    expect(department).toBeDisabled()

    fireEvent.change(college, { target: { value: 'CS' } })
    expect(college).toHaveValue('CS')
    await waitFor(() => expect(department).toBeEnabled())
    expect(within(department).getByRole('option', { name: 'Computer Science' })).toBeInTheDocument()
    expect(within(department).queryByRole('option', { name: 'Civil Engineering' })).toBeNull()

    fireEvent.change(college, { target: { value: 'CE' } })
    expect(
      within(department).getByRole('option', { name: 'Civil Engineering' }),
    ).toBeInTheDocument()
    expect(within(department).queryByRole('option', { name: 'Computer Science' })).toBeNull()
  })

  it('asks for confirmation before permanently removing the selected professor', async () => {
    const professor = {
      id: 'CS-Lovelace-Ada',
      databaseId: 42,
      name: 'Ada Lovelace',
      givenNames: 'Ada',
      lastName: 'Lovelace',
      collegeCode: 'CS',
      collegeName: 'College of Science',
      departmentId: 10,
      departmentName: 'Computer Science',
      office: null,
      email: null,
      facebook: null,
      linkedin: null,
      phone: null,
      phone_consent: false,
    }
    mocks.fetchProfessors.mockResolvedValueOnce([professor]).mockResolvedValue([])
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Permanently delete a professor/ }))
    const search = await screen.findByRole('searchbox', {
      name: 'Search professors to remove',
    })
    fireEvent.change(search, { target: { value: 'ada' } })
    await screen.findByText('1 found.')
    fireEvent.click(screen.getByRole('button', { name: 'View Ada Lovelace' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remove Ada Lovelace' }))
    expect(screen.getByText('Remove Ada Lovelace permanently?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /^Remove$/ }))

    await waitFor(() =>
      expect(mocks.deleteProfessor).toHaveBeenCalledWith(professor, expect.anything()),
    )
    expect(await screen.findByRole('status')).toHaveTextContent('Ada Lovelace was removed.')
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'View Ada Lovelace' })).not.toBeInTheDocument(),
    )
  })

  it('searches accent-insensitively, paginates results, and supports multi-select', async () => {
    const professors = Array.from({ length: 9 }, (_, index) => ({
      id: `CS-Jose-${index}`,
      databaseId: index + 1,
      name: `José Professor ${index}`,
      givenNames: 'José',
      lastName: `Professor ${index}`,
      collegeCode: 'CS',
      collegeName: 'College of Science',
      departmentId: 10,
      departmentName: 'Computer Science',
      office: null,
      email: null,
      facebook: null,
      linkedin: null,
      phone: null,
      phone_consent: false,
    }))
    mocks.fetchProfessors.mockResolvedValueOnce(professors)
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Permanently delete a professor/ }))
    const search = await screen.findByRole('searchbox', {
      name: 'Search professors to remove',
    })
    expect(screen.queryByRole('button', { name: 'View José Professor 0' })).toBeNull()
    fireEvent.change(search, { target: { value: 'jose' } })

    expect(await screen.findByText('9 found, showing 8.')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: /^View José Professor/ })).toHaveLength(8)
    fireEvent.click(screen.getByRole('button', { name: 'Show 1 more' }))
    expect(screen.getAllByRole('button', { name: /^View José Professor/ })).toHaveLength(9)

    fireEvent.click(screen.getByRole('button', { name: 'View José Professor 0' }))
    fireEvent.click(screen.getByRole('button', { name: 'View José Professor 1' }))
    expect(screen.getByRole('region', { name: 'Selected professors' })).toHaveTextContent('2 selected')
    fireEvent.click(screen.getByRole('button', { name: 'Remove selected' }))
    expect(screen.getByText('Remove 2 professors permanently?')).toBeInTheDocument()
  })

  it('keeps form values when switching panels and closes with Escape', async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(
      <QueryClientProvider client={queryClient}>
        <ToastProvider>
          <AdminPage />
        </ToastProvider>
      </QueryClientProvider>,
    )

    expect(screen.queryByRole('textbox', { name: 'Given names' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Create a new professor record/ }))
    const givenNames = await screen.findByRole('textbox', { name: 'Given names' })
    fireEvent.change(givenNames, { target: { value: 'Ada' } })
    expect(document.documentElement.style.getPropertyValue('--toast-bottom')).toBe('88px')

    fireEvent.click(screen.getByRole('button', { name: 'Switch to Remove a professor' }))
    expect(
      screen.getByRole('searchbox', { name: 'Search professors to remove' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Switch to Add a professor' }))
    expect(screen.getByRole('textbox', { name: 'Given names' })).toHaveValue('Ada')

    fireEvent.keyDown(window, { key: 'Escape' })
    expect(screen.queryByRole('textbox', { name: 'Given names' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Create a new professor record/ })).toBeInTheDocument()
    expect(document.documentElement.style.getPropertyValue('--toast-bottom')).toBe('16px')
  })
})
