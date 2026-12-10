import { useEffect, useState } from 'react';
import { isReadinessReport, type MailpitCapabilities } from '@mpw/contracts';

export type ReadinessState =
  | { status: 'loading' }
  | {
      status: 'ready';
      version?: string;
      mode?: 'full' | 'read_only';
      capabilities?: MailpitCapabilities;
      action?: string;
    }
  | { status: 'not_ready'; action?: string }
  | { status: 'error'; action: string };

export interface ReadinessBadge {
  tone: 'success' | 'warning' | 'danger' | 'neutral';
  label: string;
  title?: string;
}

function onOff(value: boolean): string {
  return value ? 'on' : 'off';
}

export function readinessFooter(state: ReadinessState): string {
  if (state.status === 'loading') {
    return 'Mailpit… · S2 · adaptador';
  }

  if (state.status !== 'ready') {
    return 'Mailpit sin conexión · S2';
  }

  const version = state.version ?? 'conectado';
  if (state.mode === 'read_only') {
    return `Mailpit ${version} · solo lectura · S2`;
  }
  if (state.capabilities === undefined) {
    return `Mailpit ${version} · S2`;
  }

  return [
    `Mailpit ${version}`,
    `relay ${onOff(state.capabilities.relay)}`,
    `spam ${onOff(state.capabilities.spamAssassin || state.capabilities.rspamd)}`,
    `chaos ${onOff(state.capabilities.chaos)}`,
    'S2',
  ].join(' · ');
}

export function readinessBadge(state: ReadinessState): ReadinessBadge {
  if (state.status === 'loading') {
    return { tone: 'neutral', label: 'Mailpit…' };
  }

  if (state.status === 'ready') {
    if (state.mode === 'read_only') {
      return {
        tone: 'warning',
        label: state.version ? `Mailpit ${state.version} (solo lectura)` : 'Mailpit (solo lectura)',
        ...(state.action === undefined ? {} : { title: state.action }),
      };
    }

    return {
      tone: 'success',
      label: state.version ? `Mailpit ${state.version}` : 'Mailpit conectado',
      ...(state.action === undefined ? {} : { title: state.action }),
    };
  }

  const title = state.action;
  return {
    tone: 'danger',
    label: 'Mailpit sin conexión',
    ...(title === undefined ? {} : { title }),
  };
}

export function useReadiness(intervalMs = 10_000): ReadinessState {
  const [state, setState] = useState<ReadinessState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;

    const poll = async () => {
      try {
        const response = await fetch('/readyz', {
          headers: { accept: 'application/json' },
          signal: AbortSignal.timeout(3000),
        });
        const body: unknown = await response.json();

        if (!isReadinessReport(body)) {
          throw new Error('Invalid readiness report');
        }

        if (cancelled) {
          return;
        }

        if (body.status === 'ready') {
          const capability = body.mailpit.capability;
          setState({
            status: 'ready',
            ...(body.mailpit.version === undefined ? {} : { version: body.mailpit.version }),
            ...(capability === undefined
              ? {}
              : { mode: capability.mode, capabilities: capability.capabilities }),
            ...(body.mailpit.action === undefined ? {} : { action: body.mailpit.action }),
          });
        } else {
          setState(
            body.mailpit.action === undefined
              ? { status: 'not_ready' }
              : { status: 'not_ready', action: body.mailpit.action },
          );
        }
      } catch {
        if (!cancelled) {
          setState({
            status: 'error',
            action: 'No se pudo consultar /readyz. Revisa que el workbench siga en ejecución.',
          });
        }
      }
    };

    void poll();
    const timer = window.setInterval(() => void poll(), intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [intervalMs]);

  return state;
}
