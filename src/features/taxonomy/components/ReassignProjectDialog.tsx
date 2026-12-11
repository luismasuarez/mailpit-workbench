import { useMemo, useState, type ReactElement } from 'react'
import { toast } from 'sonner'
import { describeMailpitError } from '@/api/errors'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { MAX_MESSAGE_TAGS, tagLabel } from '@/lib/tags'
import { cn } from '@/lib/utils'
import { useSetMessageTags } from '../hooks/useSetMessageTags'
import {
  applyProjectTag,
  isValidProjectSlug,
  PROJECT_SLUG_ERROR,
  projectSlugFromTag,
  projectTagFromSlug,
} from '../lib/project'

type Mode = 'existing' | 'create' | 'none'

export interface ReassignProjectDialogProps {
  messageId: string
  tags: string[]
  project: string | null
  projectTags: string[]
  projectUnknown?: boolean
  trigger: ReactElement
}

interface ReassignProjectFormProps extends Omit<ReassignProjectDialogProps, 'trigger'> {
  onClose: () => void
  onBusyChange: (busy: boolean) => void
}

function ReassignProjectForm({
  messageId,
  tags,
  project,
  projectTags,
  projectUnknown = false,
  onClose,
  onBusyChange,
}: ReassignProjectFormProps) {
  const { mutateAsync, isPending } = useSetMessageTags()
  const candidates = useMemo(
    () => projectTags.filter((tag) => tag !== project),
    [projectTags, project],
  )

  const initialMode: Mode =
    projectUnknown || candidates.length === 0 ? 'create' : 'existing'
  const [mode, setMode] = useState<Mode>(initialMode)
  const [targetProject, setTargetProject] = useState(candidates[0] ?? '')
  const [slug, setSlug] = useState(
    projectUnknown ? projectSlugFromTag(project) : '',
  )
  const [error, setError] = useState<string | null>(null)

  const normalizedSlug = slug.trim()
  const createTarget = normalizedSlug ? projectTagFromSlug(normalizedSlug) : null
  const target =
    mode === 'existing'
      ? targetProject || null
      : mode === 'create'
        ? createTarget
        : null
  const slugValid = isValidProjectSlug(normalizedSlug)
  const slugExists = Boolean(createTarget && projectTags.includes(createTarget))
  const nextTags = applyProjectTag(tags, target)
  const withinLimit = nextTags.length <= MAX_MESSAGE_TAGS

  const canApply =
    !isPending &&
    withinLimit &&
    (mode === 'existing'
      ? Boolean(targetProject) && targetProject !== project
      : mode === 'create'
        ? slugValid && !slugExists
        : project !== null)

  const diffId = `reassign-diff-${messageId}`

  const apply = async () => {
    if (!canApply) return

    const previous = [...tags]
    setError(null)
    onBusyChange(true)
    try {
      await mutateAsync({ ids: [messageId], tags: nextTags })
      onBusyChange(false)
      onClose()
      toast.success(
        target ? `Mensaje movido a ${tagLabel(target)}` : 'Mensaje sin proyecto',
        {
          duration: 5000,
          action: {
            label: 'Deshacer',
            onClick: () => {
              void (async () => {
                try {
                  await mutateAsync({ ids: [messageId], tags: previous })
                  toast.success('Cambio deshecho')
                } catch (cause) {
                  toast.error(describeMailpitError(cause))
                }
              })()
            },
          },
        },
      )
    } catch (cause) {
      onBusyChange(false)
      setError(describeMailpitError(cause))
    }
  }

  const optionClass = (option: Mode, disabled = false) =>
    cn(
      'rounded-lg border border-border p-3 transition-colors',
      !disabled && 'hover:bg-muted/40',
      mode === option && 'border-primary/60 bg-muted/40 ring-1 ring-primary/25',
      disabled && 'opacity-60',
    )

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {project ? 'Cambiar proyecto' : 'Asignar a un proyecto'}
        </DialogTitle>
        <DialogDescription>
          Solo cambia el tag de proyecto de este mensaje; el resto de tags se
          conserva.
        </DialogDescription>
      </DialogHeader>

      <RadioGroup
        value={mode}
        onValueChange={(value) => setMode(value as Mode)}
        aria-label="Tipo de cambio de proyecto"
        aria-describedby={diffId}
        disabled={isPending}
      >
        <div className={optionClass('existing', candidates.length === 0)}>
          <div className="flex items-start gap-2">
            <RadioGroupItem
              value="existing"
              id={`reassign-existing-${messageId}`}
              disabled={candidates.length === 0}
              aria-describedby={`reassign-existing-description-${messageId}`}
              className="mt-0.5"
            />
            <label
              htmlFor={`reassign-existing-${messageId}`}
              className="min-w-0 flex-1 cursor-pointer"
            >
              <span className="block text-sm font-medium">
                Mover a un proyecto existente
              </span>
              <span
                id={`reassign-existing-description-${messageId}`}
                className="mt-0.5 block text-xs leading-relaxed text-muted-foreground"
              >
                {candidates.length > 0
                  ? 'Elige un proyecto del catálogo de Mailpit.'
                  : 'No hay otro proyecto conocido en /info.'}
              </span>
            </label>
          </div>
          {mode === 'existing' && candidates.length > 0 ? (
            <div className="mt-2.5 pl-6">
              <Select
                value={targetProject}
                onValueChange={setTargetProject}
                disabled={isPending}
              >
                <SelectTrigger
                  size="sm"
                  className="w-full"
                  aria-label="Proyecto existente"
                >
                  <SelectValue placeholder="Elige un proyecto" />
                </SelectTrigger>
                <SelectContent>
                  {candidates.map((tag) => (
                    <SelectItem key={tag} value={tag}>
                      {tagLabel(tag)}
                      <span className="font-mono text-[10px] text-muted-foreground">
                        {tag}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}
        </div>

        <div className={optionClass('create')}>
          <div className="flex items-start gap-2">
            <RadioGroupItem
              value="create"
              id={`reassign-create-${messageId}`}
              aria-describedby={`reassign-create-description-${messageId}`}
              className="mt-0.5"
            />
            <label
              htmlFor={`reassign-create-${messageId}`}
              className="min-w-0 flex-1 cursor-pointer"
            >
              <span className="block text-sm font-medium">
                Crear un proyecto nuevo
              </span>
              <span
                id={`reassign-create-description-${messageId}`}
                className="mt-0.5 block text-xs leading-relaxed text-muted-foreground"
              >
                Solo asigna el tag{' '}
                <span className="font-mono">wb.project.slug</span>; la sidebar
                lo detecta al existir. No hay registro aparte ni project.yaml.
              </span>
            </label>
          </div>

          {mode === 'create' ? (
            <div className="mt-2.5 space-y-1.5 pl-6">
              <Label
                htmlFor={`reassign-slug-${messageId}`}
                className="text-xs text-muted-foreground"
              >
                Slug del proyecto
              </Label>
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs text-muted-foreground">
                  wb.project.
                </span>
                <Input
                  id={`reassign-slug-${messageId}`}
                  value={slug}
                  onChange={(event) => setSlug(event.target.value)}
                  disabled={isPending}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="nuevo-proyecto"
                  aria-invalid={
                    normalizedSlug !== '' && !slugValid ? true : undefined
                  }
                  aria-describedby={
                    slugExists
                      ? `reassign-slug-exists-${messageId}`
                      : normalizedSlug !== '' && !slugValid
                        ? `reassign-slug-error-${messageId}`
                        : `reassign-slug-hint-${messageId}`
                  }
                  className="h-7 font-mono text-xs"
                />
              </div>
              <p
                id={`reassign-slug-hint-${messageId}`}
                className="text-xs leading-relaxed text-muted-foreground"
              >
                {PROJECT_SLUG_ERROR}
              </p>
              {normalizedSlug !== '' && !slugValid ? (
                <p
                  id={`reassign-slug-error-${messageId}`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {PROJECT_SLUG_ERROR}
                </p>
              ) : null}
              {slugExists ? (
                <p
                  id={`reassign-slug-exists-${messageId}`}
                  role="alert"
                  className="text-xs text-destructive"
                >
                  Ya existe; elige «Mover a un proyecto existente».
                </p>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className={optionClass('none', project === null)}>
          <div className="flex items-start gap-2">
            <RadioGroupItem
              value="none"
              id={`reassign-none-${messageId}`}
              disabled={project === null}
              aria-describedby={
                project === null
                  ? `reassign-none-reason-${messageId}`
                  : `reassign-none-description-${messageId}`
              }
              className="mt-0.5"
            />
            <label
              htmlFor={`reassign-none-${messageId}`}
              className={cn(
                'min-w-0 flex-1',
                project === null ? 'cursor-not-allowed' : 'cursor-pointer',
              )}
            >
              <span className="block text-sm font-medium">
                Dejar sin proyecto
              </span>
              <span
                id={
                  project === null
                    ? `reassign-none-reason-${messageId}`
                    : `reassign-none-description-${messageId}`
                }
                className="mt-0.5 block text-xs leading-relaxed text-muted-foreground"
              >
                {project === null
                  ? 'El mensaje no tiene tag de proyecto; no hay nada que quitar.'
                  : 'Quita el tag de proyecto; el mensaje aparecerá en Sin proyecto.'}
              </span>
            </label>
          </div>
        </div>
      </RadioGroup>

      {!withinLimit ? (
        <p role="alert" className="text-xs text-destructive">
          Máximo {MAX_MESSAGE_TAGS} tags por mensaje. Quita alguno antes de
          añadir el proyecto.
        </p>
      ) : null}

      <div
        id={diffId}
        aria-live="polite"
        className="rounded-lg border border-border bg-muted/40 p-2.5 font-mono text-[11px]"
      >
        <p className="mb-1 font-mono text-[10px] tracking-[0.14em] uppercase text-muted-foreground">
          Cambio
        </p>
        {project ? (
          <p className="text-destructive">- {project}</p>
        ) : (
          <p className="text-muted-foreground">sin tag de proyecto</p>
        )}
        {target ? (
          <p className="text-[color:var(--wb-success)]">+ {target}</p>
        ) : (
          <p className="text-muted-foreground">sin tag de proyecto</p>
        )}
      </div>

      {error ? (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <DialogClose asChild>
          <Button variant="outline" disabled={isPending}>
            Cancelar
          </Button>
        </DialogClose>
        <Button
          onClick={() => void apply()}
          disabled={!canApply}
          aria-busy={isPending}
        >
          {isPending ? 'Aplicando…' : 'Aplicar cambio'}
        </Button>
      </DialogFooter>
    </>
  )
}

export function ReassignProjectDialog({
  messageId,
  tags,
  project,
  projectTags,
  projectUnknown = false,
  trigger,
}: ReassignProjectDialogProps) {
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && busy) return
        setOpen(next)
      }}
    >
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-[480px]">
        <ReassignProjectForm
          messageId={messageId}
          tags={tags}
          project={project}
          projectTags={projectTags}
          projectUnknown={projectUnknown}
          onClose={() => setOpen(false)}
          onBusyChange={setBusy}
        />
      </DialogContent>
    </Dialog>
  )
}
