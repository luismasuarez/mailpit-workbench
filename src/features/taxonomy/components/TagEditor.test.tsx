import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import { Toaster } from '@/components/ui/sonner'
import { jsonResponse, makeInfo, makeList } from '@/test/fixtures'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { TagEditor } from './TagEditor'

const CATALOG = {
  'wb.project.alfa': 2,
  'wb.project.beta': 1,
  bug: 2,
  checkout: 1,
}

afterEach(() => {
  toast.dismiss()
  vi.unstubAllGlobals()
})

function installFetchMock() {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    if (String(input).includes('/api/v1/tags')) {
      return new Response('ok')
    }
    const url = String(input)
    if (url.includes('/api/v1/info')) {
      return jsonResponse(makeInfo({ Tags: CATALOG }))
    }
    if (url.includes('/api/v1/messages')) return jsonResponse(makeList())
    return new Response('', { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function renderEditor(
  tags: string[],
  catalog: Record<string, number> = CATALOG,
  locale?: 'en' | 'es',
) {
  const queryClient = createTestQueryClient({ gcTime: Infinity })
  queryClient.setQueryData(keys.info, makeInfo({ Tags: catalog }))
  render(
    <>
      <TagEditor messageId="msg-1" tags={tags} />
      <Toaster />
    </>,
    { wrapper: createTestWrapper({ queryClient, locale }) },
  )
  return { queryClient }
}

function tagPutBodies(fetchMock: ReturnType<typeof installFetchMock>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'PUT')
    .map(([, init]) => JSON.parse(String(init?.body)) as { IDs: string[]; Tags: string[] })
}

function addTag(tag: string, label = 'Añadir tag') {
  const input = screen.getByRole('textbox', { name: label })
  fireEvent.change(input, { target: { value: tag } })
  fireEvent.keyDown(input, { key: 'Enter' })
}

describe('TagEditor', () => {
  it('adds a tag with the complete list and offers Undo', async () => {
    const fetchMock = installFetchMock()
    renderEditor(['wb.project.alfa', 'bug'])

    addTag('checkout')

    expect(
      screen.getByRole('button', { name: 'Quitar tag checkout' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(tagPutBodies(fetchMock)).toEqual([
        {
          IDs: ['msg-1'],
          Tags: ['wb.project.alfa', 'bug', 'checkout'],
        },
      ])
    })

    expect(await screen.findByText('Tags actualizados')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Deshacer' })).toBeInTheDocument()
  })

  it('removes a tag with the complete remaining list', async () => {
    const fetchMock = installFetchMock()
    renderEditor(['wb.project.alfa', 'bug', 'checkout'])

    fireEvent.click(screen.getByRole('button', { name: 'Quitar tag bug' }))

    expect(
      screen.queryByRole('button', { name: 'Quitar tag bug' }),
    ).toBeNull()
    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.alfa', 'checkout'],
      })
    })
  })

  it('rejects wb.project.* from the free tag field', () => {
    const fetchMock = installFetchMock()
    renderEditor(['wb.project.alfa'])

    addTag('wb.project.beta')

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent(
      'Los tags wb.project.* se cambian con el diálogo de proyecto.',
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('undoes a change by sending the previous complete list', async () => {
    const fetchMock = installFetchMock()
    renderEditor(['wb.project.alfa', 'bug'])

    addTag('checkout')
    fireEvent.click(await screen.findByRole('button', { name: 'Deshacer' }))

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)).toEqual([
        {
          IDs: ['msg-1'],
          Tags: ['wb.project.alfa', 'bug', 'checkout'],
        },
        {
          IDs: ['msg-1'],
          Tags: ['wb.project.alfa', 'bug'],
        },
      ])
    })
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Quitar tag checkout' }),
      ).toBeNull(),
    )
  })

  it('marks a project tag missing from /info as unknown and offers to repair it', () => {
    installFetchMock()
    renderEditor(['wb.project.ghost', 'bug'])

    expect(screen.getByText('Tag desconocido')).toBeInTheDocument()
    expect(
      screen.getByText('wb.project.ghost no está en el catálogo de Mailpit'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Reparar' })).toBeInTheDocument()
  })

  it('shows Sin proyecto with an Assign action and the empty copy', () => {
    installFetchMock()
    renderEditor([])

    expect(
      screen.getByRole('button', {
        name: 'Sin proyecto. Asignar a un proyecto',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Sin otros tags')).toBeInTheDocument()
  })
})

describe('TagEditor (en)', () => {
  it('shows the English updated toast with Undo', async () => {
    installFetchMock()
    renderEditor(['wb.project.alfa', 'bug'], CATALOG, 'en')

    addTag('checkout', 'Add tag')

    expect(await screen.findByText('Tags updated')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })

  it('marks an unknown project tag and offers Repair in English', () => {
    installFetchMock()
    renderEditor(['wb.project.ghost', 'bug'], CATALOG, 'en')

    expect(screen.getByText('Unknown tag')).toBeInTheDocument()
    expect(
      screen.getByText('wb.project.ghost is not in the Mailpit catalog'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Repair' })).toBeInTheDocument()
  })

  it('shows No project with an Assign action in English', () => {
    installFetchMock()
    renderEditor([], CATALOG, 'en')

    expect(
      screen.getByRole('button', {
        name: 'No project. Assign to a project',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('No other tags')).toBeInTheDocument()
  })

  it('removes a tag with the English aria label', async () => {
    const fetchMock = installFetchMock()
    renderEditor(['wb.project.alfa', 'bug'], CATALOG, 'en')

    fireEvent.click(screen.getByRole('button', { name: 'Remove tag bug' }))

    expect(
      screen.queryByRole('button', { name: 'Remove tag bug' }),
    ).toBeNull()
    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.alfa'],
      })
    })
  })
})
