import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'

import OfficesFeature from './OfficesFeature'
import { studentServicesDepartments } from './studentServicesDepartments'

describe('OfficesFeature', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('lists every supplied college and stores a local message for its admin chat', () => {
    render(<OfficesFeature />)

    expect(screen.getAllByRole('button', { name: /admin chat/ })).toHaveLength(20)
    expect(studentServicesDepartments).toHaveLength(20)

    fireEvent.click(
      screen.getByRole('button', {
        name: /College of Computer and Information Sciences admin chat/,
      }),
    )
    fireEvent.change(screen.getByLabelText('Write a message'), {
      target: { value: 'Question about student services' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    const conversation = screen.getByRole('region', { name: 'Selected department conversation' })
    expect(within(conversation).getByText('Question about student services')).toBeInTheDocument()
    const stored = JSON.parse(
      window.localStorage.getItem('proflink.student-services-conversations.v1') ?? '{}',
    ) as Record<string, { messages: Array<{ body: string; sender: string }> }>
    expect(stored.CCIS.messages[0]).toMatchObject({
      body: 'Question about student services',
      sender: 'student',
    })
  })

  it('marks simulated messages unread, moves the conversation up, and clears unread on open', () => {
    render(<OfficesFeature />)

    fireEvent.click(
      screen.getByRole('button', {
        name: /College of Computer and Information Sciences admin chat/,
      }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Simulate incoming message' }))

    const unreadRow = screen.getByRole('button', { name: /admin chat, 1 unread/ })
    expect(unreadRow).toHaveClass('bg-sky-50')
    expect(
      within(screen.getByRole('navigation', { name: 'Department admin chats' })).getAllByRole(
        'button',
      )[0],
    ).toBe(unreadRow)
    const unreadName = unreadRow.getAttribute('aria-label')
    expect(unreadName).toBeTruthy()
    fireEvent.click(unreadRow)

    const openedRow = screen.getByRole('button', {
      name: unreadName?.replace(', 1 unread', '') ?? '',
    })
    expect(openedRow).toHaveClass('bg-[#f2f2e8]')
    expect(openedRow).not.toHaveClass('bg-sky-50')
    expect(
      within(screen.getByRole('region', { name: 'Selected department conversation' })).getByText(
        /New message from the .* department admin\./,
      ),
    ).toBeInTheDocument()

    const stored = JSON.parse(
      window.localStorage.getItem('proflink.student-services-conversations.v1') ?? '{}',
    ) as Record<string, { unreadCount: number; messages: Array<{ sender: string }> }>
    const unreadDepartment = Object.values(stored).find(conversation =>
      conversation.messages.some(message => message.sender === 'admin'),
    )
    expect(unreadDepartment?.unreadCount).toBe(0)
  })

  it('migrates existing message arrays without losing their messages and scrolls on open', async () => {
    window.localStorage.setItem(
      'proflink.student-services-conversations.v1',
      JSON.stringify({
        CCIS: [{ id: 'existing', body: 'Existing local note', sentAt: new Date().toISOString() }],
      }),
    )

    render(<OfficesFeature />)
    const messageList = document.querySelector('[aria-live="polite"]')
    expect(messageList).toBeInTheDocument()
    Object.defineProperty(messageList, 'scrollHeight', { configurable: true, value: 1000 })
    let scrollPosition = 0
    Object.defineProperty(messageList, 'scrollTop', {
      configurable: true,
      get: () => scrollPosition,
      set: value => {
        scrollPosition = value
      },
    })
    fireEvent.click(
      screen.getByRole('button', {
        name: /College of Computer and Information Sciences admin chat/,
      }),
    )

    const conversation = screen.getByRole('region', { name: 'Selected department conversation' })
    expect(within(conversation).getByText('Existing local note')).toBeInTheDocument()
    await waitFor(() => {
      expect(messageList?.scrollTop).toBe(1000)
    })
  })

  it('scrolls to the latest message after sending', async () => {
    render(<OfficesFeature />)
    const messageList = document.querySelector('[aria-live="polite"]')
    expect(messageList).toBeInTheDocument()
    Object.defineProperty(messageList, 'scrollHeight', { configurable: true, value: 1200 })
    let scrollPosition = 0
    Object.defineProperty(messageList, 'scrollTop', {
      configurable: true,
      get: () => scrollPosition,
      set: value => {
        scrollPosition = value
      },
    })

    fireEvent.change(screen.getByLabelText('Write a message'), {
      target: { value: 'Scroll to my latest note' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    await waitFor(() => expect(messageList?.scrollTop).toBe(1200))
  })
})
