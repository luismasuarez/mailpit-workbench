import { useEffect, useState } from 'react';
import { isReadinessReport } from '@mpw/contracts';

export type ReadinessState =
  | { status: 'loading' }
  | { status: 'ready'; version?: string }
  | { status: 'not_ready'; action?: string }
  | { status: 'error'; action: string };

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
          setState(
            body.mailpit.version === undefined
              ? { status: 'ready' }
              : { status: 'ready', version: body.mailpit.version },
          );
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
