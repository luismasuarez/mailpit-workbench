import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTestWrapper } from '@/test/render'
import { CodeBlock, type CodeVariant } from './CodeBlock'

const variants: CodeVariant[] = [
  { id: 'binary', label: 'Binario', code: 'mailpit --enable-chaos' },
  {
    id: 'docker',
    label: 'Docker',
    code: 'docker run --rm axllent/mailpit --enable-chaos',
  },
]

let writeText: ReturnType<typeof vi.fn>

function renderBlock(locale: 'en' | 'es' = 'es', items = variants) {
  return render(<CodeBlock variants={items} />, {
    wrapper: createTestWrapper({ locale }),
  })
}

beforeEach(() => {
  writeText = vi.fn().mockResolvedValue(undefined)
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  })
})

afterEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: undefined,
  })
  vi.unstubAllGlobals()
})

describe('CodeBlock', () => {
  it('renders the first variant and switches tabs', () => {
    renderBlock()

    expect(screen.getByText('mailpit --enable-chaos')).toBeInTheDocument()
    expect(
      screen.getByRole('tablist', { name: 'Tipo de comando' }),
    ).toBeInTheDocument()

    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Docker' }), {
      button: 0,
      ctrlKey: false,
    })

    expect(screen.getByText(variants[1].code)).toBeVisible()
  })

  it('copies the active variant in Spanish', async () => {
    renderBlock()

    fireEvent.click(screen.getByRole('button', { name: 'Copiar comando' }))

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('mailpit --enable-chaos'),
    )
    expect(
      await screen.findByRole('button', { name: 'Comando copiado' }),
    ).toBeInTheDocument()
  })

  it('copies the selected tab', async () => {
    renderBlock()
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Docker' }), {
      button: 0,
      ctrlKey: false,
    })

    fireEvent.click(screen.getByRole('button', { name: 'Copiar comando' }))

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith(variants[1].code),
    )
  })

  it('renders English labels and copy text', async () => {
    renderBlock('en', [
      { id: 'binary', label: 'Binary', code: 'mailpit --enable-chaos' },
      {
        id: 'docker',
        label: 'Docker',
        code: 'docker run --rm axllent/mailpit --enable-chaos',
      },
    ])

    expect(screen.getByRole('tab', { name: 'Binary' })).toBeInTheDocument()
    expect(
      screen.getByRole('tablist', { name: 'Command type' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Copy command' }))

    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith('mailpit --enable-chaos'),
    )
    expect(
      await screen.findByRole('button', { name: 'Command copied' }),
    ).toBeInTheDocument()
  })
})
