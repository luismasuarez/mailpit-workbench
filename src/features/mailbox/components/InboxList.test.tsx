import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeSummary } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { UNASSIGNED } from '@/lib/tags'
import { InboxList, type InboxListProps } from './InboxList'

const baseProps: InboxListProps = {
  messages: [],
  total: 0,
  selectedId: null,
  loading: false,
  error: null,
  activeTag: null,
  smtpAddress: '127.0.0.1:1025',
  pageSize: 50,
  rangeStart: 0,
  rangeEnd: 0,
  canPrev: false,
  canNext: false,
  hasQuery: false,
  windowGuard: null,
  onSelect: () => {},
  onPrev: () => {},
  onNext: () => {},
  onPageSize: () => {},
  onRetry: () => {},
  onClearSearch: () => {},
}

function renderList(props: Partial<InboxListProps> = {}) {
  return render(<InboxList {...baseProps} {...props} />, {
    wrapper: createTestWrapper({
      locale: 'en',
      preferences: { timeZone: 'UTC' },
    }),
  })
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-11T12:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('InboxList', () => {
  it('renders the empty search state in English', () => {
    renderList({ hasQuery: true })

    expect(screen.getByText('No results')).toBeInTheDocument()
    expect(
      screen.getByText('Adjust the search or clear it to see the rest of the inbox.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Clear search' }),
    ).toBeInTheDocument()
  })

  it('renders the empty unassigned state in English', () => {
    renderList({ activeTag: UNASSIGNED })

    expect(screen.getByText('No messages without a project')).toBeInTheDocument()
    expect(
      screen.getByText(
        'Emails without a project tag, or with an unknown tag, appear here.',
      ),
    ).toBeInTheDocument()
  })

  it('composes the empty inbox instructions without punctuation gaps', () => {
    renderList()

    expect(screen.getByText('Inbox empty')).toBeInTheDocument()
    expect(
      screen.getByRole('region', { name: 'Message list' }),
    ).toHaveTextContent(
      /Send an email to 127\.0\.0\.1:1025\. To separate it by project, add X-Tags: wb\.project\.<slug>\./,
    )
  })

  it('renders a row with attachment count, date and no project', () => {
    const message = makeSummary({
      ID: 'msg-1',
      Subject: 'Hola',
      Attachments: 2,
      Created: '2026-11-20T10:00:00Z',
      Tags: [],
    })

    renderList({ messages: [message], total: 1, rangeStart: 1, rangeEnd: 1 })

    expect(screen.getByText('Hola')).toBeInTheDocument()
    expect(screen.getByLabelText('2 attachments')).toBeInTheDocument()
    expect(screen.getByText('Nov 20')).toBeInTheDocument()
    expect(screen.getByText('No project')).toBeInTheDocument()
  })

  it('renders the pagination footer and labels', () => {
    renderList({
      total: 50,
      rangeStart: 1,
      rangeEnd: 25,
      canPrev: false,
      canNext: true,
    })

    expect(screen.getByText('1–25 of 50')).toBeInTheDocument()
    expect(
      screen.getByRole('combobox', { name: 'Messages per page' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Previous page' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Next page' }),
    ).toBeEnabled()
    expect(
      screen.getByRole('region', { name: 'Message list' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('listbox', { name: 'Messages' }),
    ).toBeInTheDocument()
  })
})
