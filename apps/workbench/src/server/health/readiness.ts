import type { DependencyReport, MailpitReadinessReport, ReadinessReport } from '@mpw/contracts';
import type { WorkbenchDatabase } from '../db/index.js';

type FetchLike = typeof fetch;

export interface ReadinessProbeOptions {
  db: WorkbenchDatabase;
  mailpitApi: string;
  fetchImpl?: FetchLike;
  timeoutMs?: number;
  cacheSuccessMs?: number;
  now?: () => number;
}

export class ReadinessProbe {
  private readonly db: WorkbenchDatabase;
  private readonly mailpitApi: string;
  private readonly fetchImpl: FetchLike;
  private readonly timeoutMs: number;
  private readonly cacheSuccessMs: number;
  private readonly now: () => number;
  private cached: { report: ReadinessReport; at: number } | undefined;

  constructor(options: ReadinessProbeOptions) {
    this.db = options.db;
    this.mailpitApi = options.mailpitApi.replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 1000;
    this.cacheSuccessMs = options.cacheSuccessMs ?? 5000;
    this.now = options.now ?? Date.now;
  }

  async check(): Promise<ReadinessReport> {
    const now = this.now();
    if (this.cached && now - this.cached.at < this.cacheSuccessMs) {
      return this.cached.report;
    }

    const db = this.checkDatabase();
    const mailpit = await this.checkMailpit();
    const ready = db.ok && mailpit.ok;
    const report: ReadinessReport = {
      status: ready ? 'ready' : 'not_ready',
      checkedAt: new Date(now).toISOString(),
      db,
      mailpit,
    };

    if (ready) {
      this.cached = { report, at: now };
    } else {
      this.cached = undefined;
    }

    return report;
  }

  private checkDatabase(): DependencyReport {
    try {
      this.db.prepare('SELECT 1').get();
      return { ok: true };
    } catch {
      return {
        ok: false,
        error: 'DATABASE_UNAVAILABLE',
        action: 'Revisa WORKBENCH_DB y los permisos del volumen de datos.',
      };
    }
  }

  private async checkMailpit(): Promise<MailpitReadinessReport> {
    try {
      const ready = await this.fetchImpl(`${this.mailpitApi}/readyz`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!ready.ok) {
        return this.mailpitFailure();
      }

      const info = await this.fetchImpl(`${this.mailpitApi}/api/v1/info`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });

      if (!info.ok) {
        return {
          ok: true,
          url: this.mailpitApi,
        };
      }

      const body = (await info.json()) as { Version?: unknown };
      if (typeof body.Version === 'string') {
        return {
          ok: true,
          url: this.mailpitApi,
          version: body.Version,
        };
      }

      return {
        ok: true,
        url: this.mailpitApi,
      };
    } catch {
      return this.mailpitFailure();
    }
  }

  private mailpitFailure(): MailpitReadinessReport {
    return {
      ok: false,
      url: this.mailpitApi,
      error: 'MAILPIT_UNREACHABLE',
      action:
        'Levanta Mailpit con `docker compose up -d mailpit` o revisa MAILPIT_API y el puerto 8025.',
    };
  }
}

export async function probeChaos(
  mailpitApi: string,
  fetchImpl: FetchLike = fetch,
  timeoutMs = 1000,
): Promise<boolean | undefined> {
  try {
    const response = await fetchImpl(`${mailpitApi.replace(/\/+$/, '')}/api/v1/webui`, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      return undefined;
    }
    const body = (await response.json()) as { ChaosEnabled?: unknown };
    return typeof body.ChaosEnabled === 'boolean' ? body.ChaosEnabled : undefined;
  } catch {
    return undefined;
  }
}
