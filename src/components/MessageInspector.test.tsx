import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { MailpitAttachment } from '@/api/types'
import {
  Sheet,
  SheetContent,
} from '@/components/ui/sheet'
import { makeAttachment, makeDetail, makeSummary } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { MessageInspector } from './MessageInspector'

// TagEditor brings its own info query and taxonomy workflow; the inspector copy
// is what this test covers, so the editor is replaced with a stable stub.
vi.mock('@/features/taxonomy/components/TagEditor', () => ({
  TagEditor: () => null,
}))

const attachment = makeAttachment({
  PartID: '2',
  FileName: 'documento.pdf',
  ContentType: 'application/pdf',
  Size: 4096,
})

function renderInspector(
  detail: Parameters<typeof makeDetail>[0] = {},
  locale: 'en' | 'es' = 'es',
) {
  render(
    <Sheet open>
      <SheetContent>
        <MessageInspector summary={makeSummary()} detail={makeDetail(detail)} />
      </SheetContent>
    </Sheet>,
    { wrapper: createTestWrapper({ locale }) },
  )
}

describe('MessageInspector', () => {
  it('renders the labels, attachment and inline image plural in English', () => {
    const inline: MailpitAttachment[] = [
      makeAttachment({ PartID: '3', FileName: 'logo.png' }),
      makeAttachment({ PartID: '4', FileName: 'icon.png' }),
    ]

    renderInspector(
      { Attachments: [attachment], Inline: inline },
      'en',
    )

    expect(screen.getByText('To')).toBeInTheDocument()
    expect(screen.getByText('Date')).toBeInTheDocument()
    expect(screen.getByText('Size')).toBeInTheDocument()
    expect(screen.getByText('Attachments')).toBeInTheDocument()
    expect(screen.getByText(/documento\.pdf/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download' })).toHaveAttribute(
      'href',
      '/api/v1/message/msg-1/part/2',
    )
    expect(screen.getByText('2 inline images')).toBeInTheDocument()
  })

  it('keeps the Spanish empty state and singular inline image', () => {
    renderInspector({
      Inline: [makeAttachment({ PartID: '3', FileName: 'logo.png' })],
    })

    expect(screen.getByText('Para')).toBeInTheDocument()
    expect(screen.getByText('Fecha')).toBeInTheDocument()
    expect(screen.getByText('Tamaño')).toBeInTheDocument()
    expect(screen.getByText('Adjuntos')).toBeInTheDocument()
    expect(screen.getByText('Sin archivos adjuntos.')).toBeInTheDocument()
    expect(screen.getByText('1 imagen inline')).toBeInTheDocument()
  })
})
