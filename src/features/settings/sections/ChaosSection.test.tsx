import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChaosTriggers } from '@/api/types'
import { jsonResponse, makeChaos } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { ChaosSection } from './ChaosSection'

const capabilityState = {
  chaosEnabled: false,
  chaosStatus: 'disabled' as 'loading' | 'enabled' | 'disabled' | 'unknown',
  refetchWebUi: vi.fn(),
}

vi.mock('@/features/instance/queries', () => ({
  useCapabilities: () => capabilityState,
}))

function installFetchMock(initial: ChaosTriggers = makeChaos()) {
  let server = initial
  const fetchMock = vi.fn(
    async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (!url.endsWith('/api/v1/chaos')) {
        return new Response('not found', { status: 404 })
      }
      if (init?.method === 'PUT') {
        server = JSON.parse(String(init.body)) as ChaosTriggers
        return jsonResponse(server)
      }
      return jsonResponse(server)
    },
  )
  vi.stubGlobal('fetch', fetchMock)
  return { fetchMock, server: () => server }
}

function renderChaos(locale: 'en' | 'es' = 'es') {
  return render(<ChaosSection />, {
    wrapper: createTestWrapper({ locale }),
  })
}

function enableChaos() {
  capabilityState.chaosEnabled = true
  capabilityState.chaosStatus = 'enabled'
}

function senderGroup() {
  return screen.findByRole('group', { name: 'Sender' })
}

beforeEach(() => {
  capabilityState.chaosEnabled = false
  capabilityState.chaosStatus = 'disabled'
  capabilityState.refetchWebUi = vi.fn()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('ChaosSection gates', () => {
  it('shows the disabled state without controls or /chaos requests', async () => {
    const { fetchMock } = installFetchMock()

    renderChaos()

    expect(
      await screen.findByText('Chaos no está habilitado en Mailpit'),
    ).toBeInTheDocument()
    expect(screen.getByText('Mailpit · solo lectura')).toBeInTheDocument()
    expect(
      screen.getByText(/No se puede activar desde esta interfaz/),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Binario' })).toBeInTheDocument()
    expect(screen.getByText('mailpit --enable-chaos')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copiar comando' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: /Guardar cambios|Desactivar todo/ }),
    ).toBeNull()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('shows "Desconocido", not "No disponible", when /webui fails', async () => {
    capabilityState.chaosStatus = 'unknown'
    const { fetchMock } = installFetchMock()

    renderChaos()

    expect(
      await screen.findByText('No se pudo leer la configuración de Mailpit'),
    ).toBeInTheDocument()
    expect(screen.getByText('Desconocido')).toBeInTheDocument()
    expect(screen.queryByText('No disponible')).not.toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(capabilityState.refetchWebUi).toHaveBeenCalledTimes(1)
  })
})

describe('ChaosSection form', () => {
  it('initializes from GET with three triggers, effects and slider semantics', async () => {
    enableChaos()
    installFetchMock(
      makeChaos({
        Sender: { ErrorCode: 451, Probability: 50 },
      }),
    )

    renderChaos()

    const sender = await senderGroup()
    expect(screen.getByText('Mailpit · en vivo')).toBeInTheDocument()
    expect(within(sender).getByLabelText('Código de error')).toHaveValue(451)
    expect(within(sender).getByLabelText('Probabilidad')).toHaveValue(50)
    expect(
      within(sender).getByRole('slider', {
        name: 'Probabilidad de Sender',
      }),
    ).toHaveAttribute('aria-valuetext', '50 por ciento')
    expect(
      within(sender).getByText(
        'Aproximadamente 1 de cada 2 correos recibirá un 451',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Guardar cambios' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Desactivar todo' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('switch')).not.toBeInTheDocument()
    expect(
      screen.getByText(/La API de Mailpit no tiene un interruptor global/),
    ).toBeInTheDocument()
  })

  it('validates error codes 400-599 and probabilities 0-100 before saving', async () => {
    enableChaos()
    const { fetchMock } = installFetchMock()

    renderChaos()
    const sender = await senderGroup()
    const recipient = await screen.findByRole('group', { name: 'Recipient' })

    fireEvent.change(within(sender).getByLabelText('Código de error'), {
      target: { value: '399' },
    })
    fireEvent.change(within(recipient).getByLabelText('Probabilidad'), {
      target: { value: '101' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(
      screen.getByText(
        'El código debe ser un número entero entre 400 y 599.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'La probabilidad debe ser un número entero entre 0 y 100.',
      ),
    ).toBeInTheDocument()
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT'),
    ).toHaveLength(0)
  })

  it('saves the full payload of the three triggers and resets the dirty state', async () => {
    enableChaos()
    const { fetchMock } = installFetchMock()

    renderChaos()
    const sender = await senderGroup()
    const recipient = await screen.findByRole('group', {
      name: 'Recipient',
    })

    fireEvent.change(within(sender).getByLabelText('Código de error'), {
      target: { value: '550' },
    })
    fireEvent.change(within(recipient).getByLabelText('Probabilidad'), {
      target: { value: '25' },
    })
    const recipientSlider = within(recipient).getByRole('slider', {
      name: 'Probabilidad de Recipient',
    })
    expect(recipientSlider).toHaveAttribute('aria-valuenow', '25')
    expect(recipientSlider).toHaveAttribute('aria-valuetext', '25 por ciento')

    const save = screen.getByRole('button', { name: 'Guardar cambios' })
    expect(save).toBeEnabled()
    fireEvent.click(save)

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT'),
      ).toBe(true),
    )

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      Sender: { ErrorCode: 550, Probability: 0 },
      Recipient: { ErrorCode: 451, Probability: 25 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })
    expect(
      await screen.findByRole('button', { name: 'Guardar cambios' }),
    ).toBeDisabled()
  })

  it('disables all triggers by saving three zero probabilities', async () => {
    enableChaos()
    const { fetchMock } = installFetchMock(
      makeChaos({
        Sender: { ErrorCode: 451, Probability: 50 },
        Recipient: { ErrorCode: 451, Probability: 25 },
      }),
    )

    renderChaos()
    await senderGroup()

    fireEvent.click(screen.getByRole('button', { name: 'Desactivar todo' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT'),
      ).toBe(true),
    )

    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({
      Sender: { ErrorCode: 451, Probability: 0 },
      Recipient: { ErrorCode: 451, Probability: 0 },
      Authentication: { ErrorCode: 535, Probability: 0 },
    })

    const sender = screen.getByRole('group', { name: 'Sender' })
    expect(within(sender).getByLabelText('Probabilidad')).toHaveValue(0)
    expect(
      within(sender).getByRole('slider', {
        name: 'Probabilidad de Sender',
      }),
    ).toHaveAttribute('aria-valuetext', '0 por ciento')
    expect(
      within(sender).getByText('Desactivado'),
    ).toBeInTheDocument()
  })

  it('keeps edited values and shows the server error inside the section', async () => {
    enableChaos()
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).endsWith('/api/v1/chaos') && init?.method === 'PUT') {
          return new Response('Chaos is not enabled', { status: 400 })
        }
        return jsonResponse(makeChaos())
      },
    )
    vi.stubGlobal('fetch', fetchMock)

    renderChaos()
    const sender = await senderGroup()
    fireEvent.change(within(sender).getByLabelText('Probabilidad'), {
      target: { value: '75' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(
      await screen.findByText('No se pudo guardar el cambio'),
    ).toBeInTheDocument()
    expect(screen.getByText('Chaos is not enabled')).toBeInTheDocument()
    expect(within(sender).getByLabelText('Probabilidad')).toHaveValue(75)
  })
})

describe('ChaosSection in English', () => {
  it('shows the disabled state in English', async () => {
    installFetchMock()

    renderChaos('en')

    expect(
      await screen.findByText('Chaos is not enabled in Mailpit'),
    ).toBeInTheDocument()
    expect(screen.getByText('Disabled')).toBeInTheDocument()
    expect(
      screen.getByText(/It cannot be enabled from this interface/),
    ).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Binary' })).toBeInTheDocument()
    expect(screen.getByText('mailpit --enable-chaos')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Copy command' }),
    ).toBeInTheDocument()
  })

  it('shows the unknown state and retries in English', async () => {
    capabilityState.chaosStatus = 'unknown'
    installFetchMock()

    renderChaos('en')

    expect(
      await screen.findByText('Could not read the Mailpit configuration'),
    ).toBeInTheDocument()
    expect(screen.getByText('Unknown')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }))
    expect(capabilityState.refetchWebUi).toHaveBeenCalledTimes(1)
  })

  it('renders labels, validation, save and disable all in English', async () => {
    enableChaos()
    const { fetchMock } = installFetchMock(
      makeChaos({
        Sender: { ErrorCode: 451, Probability: 50 },
      }),
    )

    renderChaos('en')

    const sender = await senderGroup()
    expect(within(sender).getByLabelText('Error code')).toHaveValue(451)
    expect(within(sender).getByLabelText('Probability')).toHaveValue(50)
    expect(
      within(sender).getByRole('slider', {
        name: 'Probability for Sender',
      }),
    ).toHaveAttribute('aria-valuetext', '50 percent')
    expect(
      within(sender).getByText('About 1 in 2 emails will receive a 451'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/The Mailpit API has no global switch/),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Save changes' }),
    ).toBeDisabled()
    expect(screen.getByText('No pending changes.')).toBeInTheDocument()

    const recipient = await screen.findByRole('group', { name: 'Recipient' })
    fireEvent.change(within(sender).getByLabelText('Error code'), {
      target: { value: '399' },
    })
    fireEvent.change(within(recipient).getByLabelText('Probability'), {
      target: { value: '101' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    expect(
      screen.getByText('The code must be an integer between 400 and 599.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'The probability must be an integer between 0 and 100.',
      ),
    ).toBeInTheDocument()

    fireEvent.change(within(sender).getByLabelText('Error code'), {
      target: { value: '550' },
    })
    fireEvent.change(within(recipient).getByLabelText('Probability'), {
      target: { value: '25' },
    })
    expect(screen.getByText('There are unsaved changes.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([, init]) => init?.method === 'PUT'),
      ).toBe(true),
    )
    expect(
      await screen.findByRole('button', { name: 'Save changes' }),
    ).toBeDisabled()

    fireEvent.click(screen.getByRole('button', { name: 'Disable all' }))
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.filter(([, init]) => init?.method === 'PUT'),
      ).toHaveLength(2),
    )

    expect(within(sender).getByText('Disabled')).toBeInTheDocument()
    expect(
      within(sender).getByRole('slider', {
        name: 'Probability for Sender',
      }),
    ).toHaveAttribute('aria-valuetext', '0 percent')
  })
})
