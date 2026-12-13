import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { toast } from 'sonner'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toaster } from '@/components/ui/sonner'
import { PROJECT_SLUG_ERROR } from '@/features/taxonomy/lib/project'
import { createTestQueryClient, createTestWrapper } from '@/test/render'
import { ReassignProjectDialog } from './ReassignProjectDialog'

afterEach(() => {
  toast.dismiss()
  vi.unstubAllGlobals()
})

function installFetchMock() {
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === 'PUT') return new Response('ok')
      return new Response('', { status: 200 })
    },
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function tagPutBodies(fetchMock: ReturnType<typeof installFetchMock>) {
  return fetchMock.mock.calls
    .filter(([, init]) => init?.method === 'PUT')
    .map(([, init]) => JSON.parse(String(init?.body)) as { IDs: string[]; Tags: string[] })
}

interface RenderOptions {
  tags?: string[]
  project?: string | null
  projectTags?: string[]
  projectUnknown?: boolean
  locale?: 'en' | 'es'
}

function renderDialog({
  tags = ['wb.project.alfa', 'bug'],
  project = 'wb.project.alfa',
  projectTags = ['wb.project.alfa', 'wb.project.beta'],
  projectUnknown = false,
  locale,
}: RenderOptions = {}) {
  const queryClient = createTestQueryClient({ gcTime: Infinity })
  render(
    <>
      <ReassignProjectDialog
        messageId="msg-1"
        tags={tags}
        project={project}
        projectTags={projectTags}
        projectUnknown={projectUnknown}
        trigger={<button type="button">Cambiar proyecto</button>}
      />
      <Toaster />
    </>,
    { wrapper: createTestWrapper({ queryClient, locale }) },
  )
  fireEvent.click(screen.getByRole('button', { name: 'Cambiar proyecto' }))
  return { queryClient }
}

async function apply() {
  fireEvent.click(screen.getByRole('button', { name: 'Aplicar cambio' }))
}

describe('ReassignProjectDialog', () => {
  it('moves to an existing project with the full list, a diff and Undo', async () => {
    const fetchMock = installFetchMock()
    renderDialog()

    expect(
      screen.getByRole('heading', { name: 'Cambiar proyecto' }),
    ).toBeInTheDocument()
    expect(screen.getByText('- wb.project.alfa')).toBeInTheDocument()
    expect(screen.getByText('+ wb.project.beta')).toBeInTheDocument()

    await apply()

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.beta', 'bug'],
      })
    })
    expect(
      await screen.findByText('Mensaje movido a Beta'),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Deshacer' }))

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[1]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.alfa', 'bug'],
      })
    })
    expect(await screen.findByText('Cambio deshecho')).toBeInTheDocument()
  })

  it('creates a new implicit project tag', async () => {
    const fetchMock = installFetchMock()
    renderDialog()

    fireEvent.click(
      screen.getByRole('radio', { name: /Crear un proyecto nuevo/ }),
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'Slug del proyecto' }), {
      target: { value: 'gamma' },
    })

    expect(screen.getByText('+ wb.project.gamma')).toBeInTheDocument()

    await apply()

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.gamma', 'bug'],
      })
    })
    expect(
      await screen.findByText('Mensaje movido a Gamma'),
    ).toBeInTheDocument()
  })

  it('leaves the message without a project tag', async () => {
    const fetchMock = installFetchMock()
    renderDialog()

    fireEvent.click(
      screen.getByRole('radio', { name: /Dejar sin proyecto/ }),
    )
    expect(screen.getByText('sin tag de proyecto')).toBeInTheDocument()

    await apply()

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['bug'],
      })
    })
    expect(
      await screen.findByText('Mensaje sin proyecto'),
    ).toBeInTheDocument()
  })

  it('blocks an invalid or duplicate slug', async () => {
    const fetchMock = installFetchMock()
    renderDialog()

    fireEvent.click(
      screen.getByRole('radio', { name: /Crear un proyecto nuevo/ }),
    )
    const slug = screen.getByRole('textbox', { name: 'Slug del proyecto' })

    fireEvent.change(slug, { target: { value: 'Proyecto Inválido' } })
    expect(screen.getByRole('alert')).toHaveTextContent(PROJECT_SLUG_ERROR)
    expect(
      screen.getByRole('button', { name: 'Aplicar cambio' }),
    ).toBeDisabled()

    fireEvent.change(slug, { target: { value: 'beta' } })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ya existe; elige «Mover a un proyecto existente».',
    )
    expect(
      screen.getByRole('button', { name: 'Aplicar cambio' }),
    ).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('assigns a project when the message had none and disables the no-op option', async () => {
    const fetchMock = installFetchMock()
    renderDialog({ tags: ['bug'], project: null })

    expect(
      screen.getByRole('heading', { name: 'Asignar a un proyecto' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Dejar sin proyecto/ })).toBeDisabled()
    expect(
      screen.getByText(
        'El mensaje no tiene tag de proyecto; no hay nada que quitar.',
      ),
    ).toBeInTheDocument()

    await apply()

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.alfa', 'bug'],
      })
    })
  })

  it('closes with Escape and returns focus to the trigger', async () => {
    installFetchMock()
    renderDialog()

    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })

    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    )
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Cambiar proyecto' }),
      ).toHaveFocus(),
    )
  })
})

describe('ReassignProjectDialog (en)', () => {
  it('renders the English title, options, diff and footer', () => {
    installFetchMock()
    renderDialog({ locale: 'en' })

    expect(
      screen.getByRole('heading', { name: 'Change project' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        "It only changes this message's project tag; the rest of the tags are kept.",
      ),
    ).toBeInTheDocument()
    expect(screen.getByText('Move to an existing project')).toBeInTheDocument()
    expect(screen.getByText('Create a new project')).toBeInTheDocument()
    expect(screen.getByText('Leave without a project')).toBeInTheDocument()
    expect(screen.getByText('Change')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Apply change' }),
    ).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows English slug errors and blocks Apply', () => {
    const fetchMock = installFetchMock()
    renderDialog({ locale: 'en' })

    fireEvent.click(
      screen.getByRole('radio', { name: /Create a new project/ }),
    )
    const slug = screen.getByRole('textbox', { name: 'Project slug' })

    fireEvent.change(slug, { target: { value: 'Proyecto Inválido' } })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Use lowercase letters, numbers and hyphens; it must start with a letter or number.',
    )
    expect(
      screen.getByRole('button', { name: 'Apply change' }),
    ).toBeDisabled()

    fireEvent.change(slug, { target: { value: 'beta' } })
    expect(screen.getByRole('alert')).toHaveTextContent(
      'It already exists; choose “Move to an existing project”.',
    )
    expect(
      screen.getByRole('button', { name: 'Apply change' }),
    ).toBeDisabled()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('applies a new project and shows the English toast', async () => {
    const fetchMock = installFetchMock()
    renderDialog({ locale: 'en' })

    fireEvent.click(
      screen.getByRole('radio', { name: /Create a new project/ }),
    )
    fireEvent.change(screen.getByRole('textbox', { name: 'Project slug' }), {
      target: { value: 'gamma' },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Apply change' }))

    await waitFor(() => {
      expect(tagPutBodies(fetchMock)[0]).toEqual({
        IDs: ['msg-1'],
        Tags: ['wb.project.gamma', 'bug'],
      })
    })
    expect(
      await screen.findByText('Message moved to Gamma'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument()
  })
})
