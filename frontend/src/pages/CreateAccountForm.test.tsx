import { fireEvent, render, screen } from '@testing-library/react'

import { ToastProvider } from '../components/Toast'
import { CreateAccountForm } from './CreateAccountForm'

const supabaseMock = vi.hoisted(() => ({
  invoke: vi.fn(),
}))

vi.mock('../lib/supabase', () => ({
  getSupabaseClient: () => ({ functions: { invoke: supabaseMock.invoke } }),
}))

function fillAccountForm() {
  fireEvent.change(screen.getByRole('textbox', { name: 'Full name' }), {
    target: { value: 'Alex Student' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Student ID' }), {
    target: { value: '2025-12345-mn-7' },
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
  fireEvent.change(screen.getByLabelText('Password'), {
    target: { value: 'password123' },
  })
  fireEvent.change(screen.getByLabelText('Confirm password'), {
    target: { value: 'password123' },
  })
  fireEvent.change(screen.getByRole('textbox', { name: 'Verification code' }), {
    target: { value: 'ab-c2 d3' },
  })
}

describe('CreateAccountForm', () => {
  beforeEach(() => {
    supabaseMock.invoke.mockReset().mockResolvedValue({ data: null, error: null })
  })

  it('normalizes the ID and code, invokes registration, and opens login on success', async () => {
    const onCreated = vi.fn()
    render(
      <ToastProvider>
        <CreateAccountForm onCreated={onCreated} />
      </ToastProvider>,
    )
    fillAccountForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('status')).toHaveTextContent(
      'Account created. Log in with your Student ID.',
    )
    expect(supabaseMock.invoke).toHaveBeenCalledWith('auth-api', {
      body: {
        action: 'register',
        fullName: 'Alex Student',
        studentId: '2025-12345-MN-7',
        program: 'BS Information Technology',
        section: '3-1',
        email: 'alex@example.com',
        password: 'password123',
        code: 'ABC2D3',
      },
    })
    expect(onCreated).toHaveBeenCalledOnce()
  })

  it('shows field-level validation without submitting invalid values', () => {
    render(
      <ToastProvider>
        <CreateAccountForm onCreated={vi.fn()} />
      </ToastProvider>,
    )
    fillAccountForm()
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'short' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(screen.getByText('Password must be 8 to 72 characters.')).toBeInTheDocument()
    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument()
    expect(supabaseMock.invoke).not.toHaveBeenCalled()
  })

  it('displays the server error body returned by auth-api', async () => {
    supabaseMock.invoke.mockResolvedValueOnce({
      data: null,
      error: {
        context: {
          json: vi.fn().mockResolvedValue({ message: 'That code has expired.' }),
        },
      },
    })
    render(
      <ToastProvider>
        <CreateAccountForm onCreated={vi.fn()} />
      </ToastProvider>,
    )
    fillAccountForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))

    expect(await screen.findByRole('status')).toHaveTextContent('That code has expired.')
  })
})
