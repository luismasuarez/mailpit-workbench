import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { keys } from '@/api/keys'
import { MailpitError } from '@/api/http'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { makeInfo } from '@/test/fixtures'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { TagsSection } from './TagsSection'

interface QueryMock {
  data?: ReturnType<typeof makeInfo>
  isError: boolean
  isSuccess: boolean
  isPending: boolean
  isFetching: boolean
  error: unknown
  refetch: ReturnType<typeof vi.fn>
}

const queryState: { info: QueryMock | null } = { info: null }
const tagApi = vi.hoisted(() => ({
  renameTag: vi.fn(),
  deleteTag: vi.fn(),
}))

vi.mock('@/features/instance/queries', () => ({
  useInfo: () => queryState.info,
}))

vi.mock('@/api/tags', () => tagApi)

const TAGS = {
  bug: 8,
  zebra: 8,
  'wb.project.alfa': 5,
  checkout: 3,
  'wb.project.beta': 2,
}

function makeQuery(
  data: QueryMock['data'],
  overrides: Partial<QueryMock> = {},
): QueryMock {
  return {
    data,
    isError: false,
    isSuccess: data !== undefined,
    isPending: data === undefined,
    isFetching: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  }
}

function setInfo(info: QueryMock) {
  queryState.info = info
}

function renderTags() {
  const queryClient = createTestQueryClient({ gcTime: Infinity })
  const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
  render(
    <TooltipProvider>
      <TagsSection />
      <Toaster />
    </TooltipProvider>,
    { wrapper: createTestWrapper({ queryClient }) },
  )
  return { queryClient, invalidateSpy }
}

function rows() {
  return within(screen.getByRole('table')).getAllByRole('row').slice(1)
}

function rowFor(tag: string) {
  return rows().find((row) => within(row).queryByText(tag))
}

function invalidatedKeys(invalidateSpy: ReturnType<typeof vi.spyOn>) {
  return invalidateSpy.mock.calls.map(([options]) => options?.queryKey)
}

async function openMenu(tag: string) {
  fireEvent.pointerDown(
    screen.getByRole('button', { name: `Acciones para ${tag}` }),
    { button: 0, ctrlKey: false, pointerType: 'mouse' },
  )
  return screen.findByRole('menu')
}

async function openRename(tag: string) {
  const menu = await openMenu(tag)
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Renombrar' }))
  return screen.findByRole('dialog')
}

async function openDelete(tag: string) {
  const menu = await openMenu(tag)
  fireEvent.click(within(menu).getByRole('menuitem', { name: 'Eliminar' }))
  return screen.findByRole('alertdialog')
}

beforeEach(() => {
  tagApi.renameTag.mockReset()
  tagApi.renameTag.mockResolvedValue(undefined)
  tagApi.deleteTag.mockReset()
  tagApi.deleteTag.mockResolvedValue(undefined)
  setInfo(makeQuery(makeInfo({ Tags: TAGS })))
})

afterEach(() => {
  toast.dismiss()
})

describe('TagsSection', () => {
  it('sorts by message count and name, shows types, counts and project locks', () => {
    renderTags()

    expect(screen.getByText('Mailpit · en vivo')).toBeInTheDocument()
    expect(
      screen.getByText(/Los tags de proyecto no se renombran aquí/),
    ).toBeInTheDocument()

    const table = screen.getByRole('table')
    expect(
      within(table).getByRole('columnheader', { name: 'Tag' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Tipo' }),
    ).toBeInTheDocument()
    expect(
      within(table).getByRole('columnheader', { name: 'Mensajes' }),
    ).toBeInTheDocument()

    const rendered = rows()
    expect(
      rendered.map(
        (row) => within(row).getAllByRole('cell')[0].textContent?.trim(),
      ),
    ).toEqual([
      'bug',
      'zebra',
      'wb.project.alfa',
      'checkout',
      'wb.project.beta',
    ])

    const bug = rowFor('bug')
    expect(bug).toBeDefined()
    expect(within(bug!).getByText('Otro')).toBeInTheDocument()
    expect(within(bug!).getByText('8')).toBeInTheDocument()

    const alfa = rowFor('wb.project.alfa')
    expect(alfa).toBeDefined()
    expect(within(alfa!).getByText('Proyecto')).toBeInTheDocument()
    expect(
      within(alfa!).getByLabelText(
        'Proyecto gestionado. Se reasigna desde el mensaje',
      ),
    ).toBeInTheDocument()
    expect(within(alfa!).getByText('5')).toBeInTheDocument()
  })

  it('filters by name and clears an empty result', () => {
    renderTags()
    const search = screen.getByRole('searchbox', { name: 'Buscar tags' })

    fireEvent.change(search, { target: { value: 'project' } })
    expect(rows()).toHaveLength(2)
    expect(screen.getByText('2 de 5 tags')).toBeInTheDocument()

    fireEvent.change(search, { target: { value: 'no-existe' } })
    expect(screen.getByText('No hay tags que coincidan')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Limpiar búsqueda' }))
    expect(search).toHaveValue('')
    expect(rows()).toHaveLength(5)
  })

  it('does not offer Renombrar for a project tag', async () => {
    renderTags()
    const menu = await openMenu('wb.project.alfa')

    expect(
      within(menu).queryByRole('menuitem', { name: 'Renombrar' }),
    ).toBeNull()
    expect(
      within(menu).getByRole('menuitem', { name: 'Eliminar' }),
    ).toBeInTheDocument()
  })

  it('renames a non-project tag with payload and invalidation', async () => {
    const { invalidateSpy } = renderTags()
    const dialog = await openRename('bug')

    expect(
      within(dialog).getByRole('heading', { name: 'Renombrar tag' }),
    ).toBeInTheDocument()
    expect(dialog).toHaveTextContent('8 mensajes')

    const input = within(dialog).getByRole('textbox', { name: 'Nuevo nombre' })
    fireEvent.change(input, { target: { value: 'defecto' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Renombrar' }))

    await waitFor(() =>
      expect(tagApi.renameTag).toHaveBeenCalledWith('bug', 'defecto'),
    )
    await waitFor(() => {
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.info)
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.allMessages)
    })
    expect(await screen.findByText('Tag renombrado')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
  })

  it('validates empty, project and duplicate names without closing', async () => {
    renderTags()
    const dialog = await openRename('bug')
    const input = within(dialog).getByRole('textbox', { name: 'Nuevo nombre' })
    const submit = within(dialog).getByRole('button', { name: 'Renombrar' })

    fireEvent.change(input, { target: { value: '' } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Escribe un nombre para el tag.',
    )
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: 'wb.project.otro' } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Un tag de proyecto no se puede renombrar aquí.',
    )
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: 'zebra' } })
    expect(within(dialog).getByRole('alert')).toHaveTextContent(
      'Ya existe un tag con ese nombre.',
    )
    expect(submit).toBeDisabled()
    expect(tagApi.renameTag).not.toHaveBeenCalled()
  })

  it('disables the rename dialog while the mutation is pending', async () => {
    let resolveRename: (value: unknown) => void = () => {}
    tagApi.renameTag.mockReturnValue(
      new Promise((resolve) => {
        resolveRename = resolve
      }),
    )
    renderTags()
    const dialog = await openRename('bug')
    const input = within(dialog).getByRole('textbox', { name: 'Nuevo nombre' })

    fireEvent.change(input, { target: { value: 'defecto' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Renombrar' }))

    expect(
      await within(dialog).findByRole('button', { name: 'Renombrando…' }),
    ).toBeDisabled()
    expect(dialog).toHaveAttribute('aria-busy', 'true')

    resolveRename(undefined)
    expect(await screen.findByText('Tag renombrado')).toBeInTheDocument()
  })

  it('keeps the rename dialog open and shows the API error', async () => {
    tagApi.renameTag.mockRejectedValue(
      new MailpitError(400, 'tag already exists'),
    )
    renderTags()
    const dialog = await openRename('bug')
    const input = within(dialog).getByRole('textbox', { name: 'Nuevo nombre' })

    fireEvent.change(input, { target: { value: 'defecto' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Renombrar' }))

    expect(await within(dialog).findByText('tag already exists')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Renombrar' }),
    ).toBeEnabled()
  })

  it('deletes a non-project tag without typed confirmation', async () => {
    const { invalidateSpy } = renderTags()
    const dialog = await openDelete('bug')

    expect(dialog).toHaveTextContent(
      'se quita de 8 mensajes; los mensajes no se eliminan.',
    )
    expect(within(dialog).queryByRole('textbox')).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Eliminar tag' }))

    await waitFor(() => expect(tagApi.deleteTag).toHaveBeenCalledWith('bug'))
    await waitFor(() => {
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.info)
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.allMessages)
    })
    expect(await screen.findByText('Tag eliminado')).toBeInTheDocument()
  })

  it('requires the exact project tag before deleting it', async () => {
    const { invalidateSpy } = renderTags()
    const dialog = await openDelete('wb.project.alfa')
    const submit = within(dialog).getByRole('button', { name: 'Eliminar tag' })
    const input = within(dialog).getByRole('textbox', {
      name: /Escribe wb\.project\.alfa para confirmar/,
    })

    expect(dialog).toHaveTextContent('pasan a «Sin proyecto»')
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: 'wb.project' } })
    expect(submit).toBeDisabled()

    fireEvent.change(input, { target: { value: 'wb.project.alfa' } })
    expect(submit).toBeEnabled()

    fireEvent.click(submit)

    await waitFor(() =>
      expect(tagApi.deleteTag).toHaveBeenCalledWith('wb.project.alfa'),
    )
    await waitFor(() => {
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.info)
      expect(invalidatedKeys(invalidateSpy)).toContainEqual(keys.allMessages)
    })
    expect(await screen.findByText('Tag eliminado')).toBeInTheDocument()
  })

  it('renders the loading skeleton', () => {
    setInfo(makeQuery(undefined))
    renderTags()
    expect(
      screen.getByRole('status', { name: 'Cargando tags' }),
    ).toBeInTheDocument()
  })

  it('renders the empty state when there are no tags', () => {
    setInfo(makeQuery(makeInfo({ Tags: {} })))
    renderTags()
    expect(screen.getByText('No hay tags')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('renders an error with retry when /info fails without data', () => {
    const refetch = vi.fn()
    setInfo(
      makeQuery(undefined, {
        isError: true,
        isSuccess: false,
        isPending: false,
        error: new MailpitError(503, 'busy'),
        refetch,
      }),
    )
    renderTags()

    expect(screen.getByText('No se pudieron cargar los tags')).toBeInTheDocument()
    expect(
      screen.getByText('Mailpit está ocupado. Reintenta en unos segundos.'),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })
})
