import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MailpitError } from '@/api/http'
import { makeChaos } from '@/test/fixtures'
import { createTestWrapper } from '@/test/render'
import { ChaosBanner } from './ChaosBanner'

const capabilityState = { chaosEnabled: false }

const chaosState: { data: unknown; isPending: boolean } = {
  data: undefined,
  isPending: false,
}

const mutationState = {
  mutateAsync: vi.fn(),
  isPending: false,
}

vi.mock('@/features/instance/queries', () => ({
  useCapabilities: () => capabilityState,
}))

vi.mock('@/features/chaos/queries', () => ({
  useChaos: () => chaosState,
  useSetChaos: () => mutationState,
}))

function renderBanner(locale: 'en' | 'es' = 'es') {
  return render(<ChaosBanner />, {
    wrapper: createTestWrapper({ locale }),
  })
}

beforeEach(() => {
  capabilityState.chaosEnabled = true
  chaosState.data = undefined
  chaosState.isPending = false
  mutationState.mutateAsync = vi.fn()
  mutationState.isPending = false
})

describe('ChaosBanner', () => {
  it('renders nothing when chaos is not enabled', () => {
    capabilityState.chaosEnabled = false

    renderBanner()

    expect(screen.queryByText(/CHAOS ACTIVO/)).not.toBeInTheDocument()
  })

  it('renders nothing when all probabilities are zero', () => {
    chaosState.data = makeChaos()

    renderBanner()

    expect(screen.queryByText(/CHAOS ACTIVO/)).not.toBeInTheDocument()
  })

  it('shows the persistent status summary when any trigger is active', () => {
    chaosState.data = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
    })

    renderBanner()

    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent(
      'CHAOS ACTIVO · Sender 50% · Recipient 0% · Auth 0%',
    )
    expect(banner).toHaveTextContent('Desactivar todo')
  })

  it('saves all three probabilities as zero from the banner action', async () => {
    chaosState.data = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
      Recipient: { ErrorCode: 451, Probability: 25 },
    })
    mutationState.mutateAsync.mockResolvedValue(makeChaos())

    renderBanner()
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar todo' }))

    await waitFor(() =>
      expect(mutationState.mutateAsync).toHaveBeenCalledWith({
        Sender: { ErrorCode: 451, Probability: 0 },
        Recipient: { ErrorCode: 451, Probability: 0 },
        Authentication: { ErrorCode: 535, Probability: 0 },
      }),
    )
  })

  it('keeps the banner and shows the error when disabling fails', async () => {
    chaosState.data = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
    })
    mutationState.mutateAsync.mockRejectedValue(
      new MailpitError(503, 'Mailpit está ocupado'),
    )

    renderBanner()
    fireEvent.click(screen.getByRole('button', { name: 'Desactivar todo' }))

    expect(
      await screen.findByText('Mailpit está ocupado. Reintenta en unos segundos.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('CHAOS ACTIVO')
  })
})

describe('ChaosBanner in English', () => {
  it('shows the summary and disables all triggers in English', async () => {
    chaosState.data = makeChaos({
      Sender: { ErrorCode: 451, Probability: 50 },
      Recipient: { ErrorCode: 451, Probability: 25 },
    })
    mutationState.mutateAsync.mockResolvedValue(makeChaos())

    renderBanner('en')

    const banner = screen.getByRole('status')
    expect(banner).toHaveTextContent(
      'CHAOS ACTIVE · Sender 50% · Recipient 25% · Auth 0%',
    )

    fireEvent.click(screen.getByRole('button', { name: 'Disable all' }))

    await waitFor(() =>
      expect(mutationState.mutateAsync).toHaveBeenCalledWith({
        Sender: { ErrorCode: 451, Probability: 0 },
        Recipient: { ErrorCode: 451, Probability: 0 },
        Authentication: { ErrorCode: 535, Probability: 0 },
      }),
    )
  })
})
