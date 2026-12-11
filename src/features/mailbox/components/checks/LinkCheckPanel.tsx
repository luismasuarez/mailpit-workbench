import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Check, Copy, ExternalLink, Link2 } from 'lucide-react'
import { describeMailpitError } from '@/api/errors'
import { keys } from '@/api/keys'
import type { MailpitLink } from '@/api/types'
import { ErrorState } from '@/components/ErrorState'
import {
  StatusBadge,
  type StatusIcon,
  type StatusTone,
} from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { useLinkCheck } from '../../hooks/useLinkCheck'
import { linkVerdict, type LinkVerdictKind } from '../../lib/checks'
import { CheckRunning, SkippedCheck } from './CheckState'

export interface LinkCheckPanelProps {
  messageId: string
  hasContent: boolean
  loading: boolean
}

const VERDICT_STYLES: Record<
  LinkVerdictKind,
  { tone: StatusTone; icon: StatusIcon }
> = {
  pass: { tone: 'success', icon: 'check' },
  info: { tone: 'info', icon: 'info' },
  fail: { tone: 'error', icon: 'x' },
  warning: { tone: 'warning', icon: 'warning' },
}

function LinkRow({
  link,
  copied,
  onCopy,
}: {
  link: MailpitLink
  copied: boolean
  onCopy: (url: string) => void
}) {
  const verdict = linkVerdict(link)
  const style = VERDICT_STYLES[verdict.kind]

  return (
    <TableRow className="h-10">
      <TableCell className="h-10 max-w-0">
        <span
          className="block truncate font-mono text-[11px]"
          title={link.URL}
        >
          {link.URL || '—'}
        </span>
      </TableCell>
      <TableCell className="h-10 font-mono text-[11px] tabular-nums text-muted-foreground">
        {link.StatusCode > 0 ? link.StatusCode : '—'}
      </TableCell>
      <TableCell className="h-10">
        <span title={verdict.reason}>
          <StatusBadge tone={style.tone} icon={style.icon}>
            {verdict.label}
          </StatusBadge>
        </span>
      </TableCell>
      <TableCell className="h-10">
        <div className="flex items-center justify-end gap-0.5">
          {link.URL ? (
            <>
              <Button asChild variant="ghost" size="icon-xs">
                <a
                  href={link.URL}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={`Abrir ${link.URL}`}
                  title="Abrir enlace en una nueva pestaña"
                >
                  <ExternalLink />
                </a>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label={copied ? 'URL copiada' : `Copiar ${link.URL}`}
                title={copied ? 'Copiado' : 'Copiar URL'}
                onClick={() => onCopy(link.URL)}
              >
                {copied ? <Check /> : <Copy />}
              </Button>
            </>
          ) : null}
        </div>
      </TableCell>
    </TableRow>
  )
}

export function LinkCheckPanel({
  messageId,
  hasContent,
  loading,
}: LinkCheckPanelProps) {
  const queryClient = useQueryClient()
  const [follow, setFollow] = useState(false)
  const [requested, setRequested] = useState(false)
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null)
  const query = useLinkCheck(messageId, follow, requested && hasContent)

  function handleFollowChange(checked: boolean) {
    const previousFollow = follow
    setFollow(checked)
    setRequested(false)
    // Changing the flag invalidates the previous result: the next run must be
    // explicit and must use the new flag.
    queryClient.removeQueries({
      queryKey: keys.linkCheck(messageId, previousFollow),
    })
  }

  function run() {
    if (!hasContent) return
    setRequested(true)
    void query.refetch()
  }

  async function copyUrl(url: string) {
    if (!navigator.clipboard) return
    try {
      await navigator.clipboard.writeText(url)
      setCopiedUrl(url)
      window.setTimeout(() => setCopiedUrl(null), 1500)
    } catch {
      // Clipboard access can be blocked; the URL remains visible and selectable.
    }
  }

  if (loading && !hasContent) {
    return <CheckRunning label="Cargando el contenido del mensaje…" />
  }

  if (!hasContent) {
    return (
      <SkippedCheck
        reason={
          <>
            El mensaje no contiene HTML ni texto con enlaces que comprobar. Mailpit
            no comprueba direcciones locales o privadas como{' '}
            <code>localhost</code> o <code>127.0.0.1</code>: las marca como
            bloqueadas (451).
          </>
        }
      />
    )
  }

  const running = requested && query.isFetching
  const initialLoading = running && !query.data
  const refreshing = running && Boolean(query.data)
  const showResult = requested && Boolean(query.data) && !query.isPending
  const error = query.error ? describeMailpitError(query.error, 'message') : null

  return (
    <div className="flex min-h-0 flex-1 flex-col" aria-busy={running}>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border px-3 py-2">
        <div className="flex items-center gap-2">
          <Switch
            id="link-check-follow"
            checked={follow}
            onCheckedChange={handleFollowChange}
          />
          <Label htmlFor="link-check-follow" className="text-xs font-normal">
            Seguir redirecciones (301/302)
          </Label>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={running}
          aria-busy={running}
          onClick={run}
        >
          <Link2 />
          {requested ? 'Comprobar de nuevo' : 'Comprobar enlaces'}
        </Button>
      </div>

      {refreshing ? (
        <div className="shrink-0 border-b border-border-soft">
          <CheckRunning
            label="Actualizando enlaces…"
            description="Mostrando el último resultado mientras Mailpit responde."
          />
        </div>
      ) : null}

      {error && showResult ? (
        <div
          role="alert"
          className="flex shrink-0 items-center justify-between gap-2 border-b border-border bg-muted/40 px-3 py-1.5 text-xs"
        >
          <span className="min-w-0 truncate" title={error}>
            No se pudo actualizar; mostrando el resultado anterior: {error}
          </span>
          <Button variant="ghost" size="xs" onClick={() => void query.refetch()}>
            Reintentar
          </Button>
        </div>
      ) : null}

      {!requested ? (
        <div className="flex flex-1 items-center justify-center p-4">
          <div className="max-w-[52ch] text-center">
            <p className="text-sm font-medium">Aún no se han comprobado los enlaces</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              La comprobación se ejecuta en Mailpit, no en el navegador. Pulsa
              «Comprobar enlaces» para lanzarla. Las direcciones locales o
              privadas se marcan como bloqueadas, no se comprueban.
            </p>
          </div>
        </div>
      ) : initialLoading ? (
        <CheckRunning
          label="Comprobando enlaces…"
          description="Mailpit lanza una petición HEAD por enlace; puede tardar."
        />
      ) : query.isError && !query.data ? (
        <ErrorState
          title="No se pudieron comprobar los enlaces"
          message={error ?? describeMailpitError(query.error, 'message')}
          onRetry={() => void query.refetch()}
        />
      ) : showResult && query.data ? (
        query.data.Links.length === 0 ? (
          <SkippedCheck
            reason={
              <>
                Mailpit no encontró enlaces que comprobar. Las direcciones
                locales o privadas como <code>localhost</code> o{' '}
                <code>127.0.0.1</code> se marcan como bloqueadas (451) y no se
                comprueban.
              </>
            }
          />
        ) : (
          <>
            <div className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border-soft px-3 py-1.5 text-xs">
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-muted-foreground">
                Resultado
              </span>
              <span>
                {query.data.Links.length}{' '}
                {query.data.Links.length === 1 ? 'enlace' : 'enlaces'}
              </span>
              <span
                className={
                  query.data.Errors > 0
                    ? 'text-[var(--wb-error-text)]'
                    : 'text-muted-foreground'
                }
              >
                {query.data.Errors === 0
                  ? 'sin errores'
                  : `${query.data.Errors} ${
                      query.data.Errors === 1 ? 'error' : 'errores'
                    }`}
              </span>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              <Table className="table-fixed">
                <TableCaption className="sr-only">
                  Resultados de la comprobación de enlaces
                </TableCaption>
                <TableHeader className="sticky top-0 z-10 bg-[var(--wb-surface)]">
                  <TableRow>
                    <TableHead
                      scope="col"
                      className="h-10 font-mono text-[10px] uppercase tracking-[0.12em]"
                    >
                      URL
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-10 w-[64px] font-mono text-[10px] uppercase tracking-[0.12em]"
                    >
                      Código
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-10 w-[118px] font-mono text-[10px] uppercase tracking-[0.12em]"
                    >
                      Resultado
                    </TableHead>
                    <TableHead
                      scope="col"
                      className="h-10 w-[76px] text-right font-mono text-[10px] uppercase tracking-[0.12em]"
                    >
                      Acciones
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.Links.map((link, index) => (
                    <LinkRow
                      key={`${link.URL}-${index}`}
                      link={link}
                      copied={copiedUrl === link.URL}
                      onCopy={(url) => void copyUrl(url)}
                    />
                  ))}
                </TableBody>
              </Table>
            </div>
          </>
        )
      ) : null}
    </div>
  )
}
