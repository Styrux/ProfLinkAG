import { fireEvent, render, screen } from '@testing-library/react'

import { ToastProvider } from '../components/Toast'
import { AccessRequestForm } from './AccessRequestForm'

const supabaseMock = vi.hoisted(() => ({
  insert: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({
    from: () => ({ insert: supabaseMock.insert }),
  }),
}))

function fillRequestForm() {
  fireEvent.change(screen.getByRole('textbox', { name: 'Name' }), {
    target: { value: 'Alex Student' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Program' }), {
    target: { value: 'BS Information Technology' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Section' }), {
    target: { value: '3-1' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Email' }), {
    target: { value: 'alex@example.com' },
  })
}

describe('AccessRequestForm', () => {
  beforeEach(() => {
    supabaseMock.insert.mockReset()
  })

  it('submits the supplied details to Supabase and confirms success', async () => {
    supabaseMock.insert.mockResolvedValueOnce({ error: null })
    render(
      <ToastProvider>
        <AccessRequestForm />
      </ToastProvider>,
    )
    fillRequestForm()

    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Your access request has been received.',
    )
    expect(supabaseMock.insert).toHaveBeenCalledWith({
      name: 'Alex Student',
      program: 'BS Information Technology',
      section: '3-1',
      email: 'alex@example.com',
    })
  })

  it('shows Supabase errors instead of claiming the request was submitted', async () => {
    supabaseMock.insert.mockResolvedValueOnce({ error: new Error('Permission denied') })
    render(
      <ToastProvider>
        <AccessRequestForm />
      </ToastProvider>,
    )
    fillRequestForm()

    fireEvent.click(screen.getByRole('button', { name: 'Submit request' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Permission denied')
    expect(screen.getByRole('heading', { name: 'Request access' })).toBeInTheDocument()
    expect(screen.queryByText('Request submitted')).not.toBeInTheDocument()
  })
})
