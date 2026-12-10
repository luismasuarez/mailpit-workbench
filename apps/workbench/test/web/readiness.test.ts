import { describe, expect, it } from 'vitest';
import { readinessBadge, readinessFooter, type ReadinessState } from '../../src/web/lib/readiness';

const capabilities = {
  relay: false,
  spamAssassin: false,
  rspamd: false,
  chaos: true,
  duplicatesIgnored: false,
};

describe('readiness presentation', () => {
  it('shows capabilities in full mode', () => {
    const state: ReadinessState = {
      status: 'ready',
      version: 'v1.34.1',
      mode: 'full',
      capabilities,
    };

    expect(readinessFooter(state)).toContain('relay off');
    expect(readinessFooter(state)).toContain('spam off');
    expect(readinessFooter(state)).toContain('chaos on');
    expect(readinessBadge(state)).toMatchObject({
      tone: 'success',
      label: 'Mailpit v1.34.1',
    });
  });

  it('shows read-only mode as a warning', () => {
    const state: ReadinessState = {
      status: 'ready',
      version: 'v1.35.0',
      mode: 'read_only',
      capabilities,
      action: 'Actualiza el target',
    };

    expect(readinessFooter(state)).toContain('solo lectura');
    expect(readinessBadge(state)).toMatchObject({
      tone: 'warning',
      label: 'Mailpit v1.35.0 (solo lectura)',
      title: 'Actualiza el target',
    });
  });

  it('shows a disconnected state', () => {
    expect(readinessFooter({ status: 'error', action: 'offline' })).toContain('sin conexión');
    expect(readinessBadge({ status: 'error', action: 'offline' })).toMatchObject({
      tone: 'danger',
      label: 'Mailpit sin conexión',
      title: 'offline',
    });
  });
});
