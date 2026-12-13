import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TooltipProvider } from '@/components/ui/tooltip'
import { MessageHeader } from './MessageHeader'
import { UnsubscribeSection } from './UnsubscribeSection'
import { createTestWrapper } from '@/test/render'
import { makeDetail, makeSummary } from '@/test/fixtures'

describe('UnsubscribeSection', () => {
  it('shows the header, parsed links, header post and validation errors', () => {
    render(
      <UnsubscribeSection
        data={{
          Header: '<mailto:unsub@test.local>, <https://example.com/unsubscribe>',
          HeaderPost: 'List-Unsubscribe=One-Click',
          Links: ['mailto:unsub@test.local', 'https://example.com/unsubscribe'],
          Errors: 'El enlace no es válido.',
        }}
      />,
      { wrapper: createTestWrapper() },
    )

    expect(screen.getByText('Suscripción')).toBeInTheDocument()
    expect(
      screen.getByText('<mailto:unsub@test.local>, <https://example.com/unsubscribe>'),
    ).toBeInTheDocument()
    expect(screen.getByText('List-Unsubscribe=One-Click')).toBeInTheDocument()

    expect(screen.getByRole('link', { name: 'mailto:unsub@test.local' })).toHaveAttribute(
      'href',
      'mailto:unsub@test.local',
    )
    const httpsLink = screen.getByRole('link', {
      name: 'https://example.com/unsubscribe',
    })
    expect(httpsLink).toHaveAttribute('href', 'https://example.com/unsubscribe')
    expect(httpsLink).toHaveAttribute('target', '_blank')
    expect(httpsLink).toHaveAttribute('rel', 'noreferrer')

    expect(screen.getByRole('alert')).toHaveTextContent('El enlace no es válido.')
  })

  it('does not render non mailto/http links as clickable', () => {
    render(
      <UnsubscribeSection
        data={{
          Header: '<javascript:alert(1)>',
          HeaderPost: '',
          Links: ['javascript:alert(1)'],
          Errors: '',
        }}
      />,
      { wrapper: createTestWrapper() },
    )

    expect(screen.getByText('javascript:alert(1)')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /javascript/ })).not.toBeInTheDocument()
  })

  it('renders nothing without a List-Unsubscribe header', () => {
    const { container } = render(
      <UnsubscribeSection
        data={{ Header: '', HeaderPost: '', Links: [], Errors: '' }}
      />,
      { wrapper: createTestWrapper() },
    )

    expect(container).toBeEmptyDOMElement()
  })

  it('renders the subscription label in English', () => {
    render(
      <UnsubscribeSection
        data={{
          Header: '<mailto:unsub@test.local>',
          HeaderPost: '',
          Links: ['mailto:unsub@test.local'],
          Errors: '',
        }}
      />,
      { wrapper: createTestWrapper({ locale: 'en' }) },
    )

    expect(screen.getByText('Subscription')).toBeInTheDocument()
  })
})

describe('MessageHeader subscription badge', () => {
  function renderHeader(errors: string) {
    return render(
      <TooltipProvider>
        <MessageHeader
          summary={makeSummary()}
          detail={makeDetail({
            ListUnsubscribe: {
              Header: '<mailto:unsub@test.local>',
              HeaderPost: '',
              Links: ['mailto:unsub@test.local'],
              Errors: errors,
            },
          })}
          read={false}
          onToggleRead={() => {}}
          onRequestDelete={() => {}}
          onOpenInspector={() => {}}
          inspectorOpen={false}
        />
      </TooltipProvider>,
      { wrapper: createTestWrapper() },
    )
  }

  it('shows the subscription badge only when validation has errors', () => {
    renderHeader('El enlace de baja no es válido.')
    expect(screen.getByText('Suscripción')).toBeInTheDocument()
    expect(
      screen.getByLabelText('Suscripción con errores: El enlace de baja no es válido.'),
    ).toBeInTheDocument()
  })

  it('does not render a permanent badge without errors', () => {
    renderHeader('')
    expect(screen.queryByText('Suscripción')).not.toBeInTheDocument()
  })
})
