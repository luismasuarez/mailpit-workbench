import type {
  CapabilityReport,
  DependencyReport,
  MailpitReadinessReport,
  ReadinessReport,
} from '@mpw/contracts';
import { isMailpitError, type MailpitError } from '@mpw/mailpit-client';
import type { WorkbenchDatabase } from '../db/index.js';

export interface CapabilityProbe {
  probeCapabilities(): Promise<CapabilityReport>;
}

export interface ReadinessProbeOptions {
  db: WorkbenchDatabase;
  mailpit: CapabilityProbe;
  mailpitUrl: string;
  cacheSuccessMs?: number;
  now?: () => number;
}

function actionForCapability(capability: CapabilityReport): string | undefined {
  switch (capability.reason) {
    case 'contract_drift':
      return 'El OpenAPI de Mailpit no coincide con el vendorizado. El workbench opera en solo lectura; fija Mailpit v1.34.1 o actualiza el target.';
    case 'openapi_unavailable':
      return 'No se pudo leer /api/v1/openapi.json. El workbench opera en solo lectura; revisa la API de Mailpit.';
    case 'version_mismatch':
      return (
        'Mailpit ' +
        capability.version +
        ' no está validado. El workbench opera en solo lectura; fija v1.34.1 o actualiza el target.'
      );
    case 'major_mismatch':
      return (
        'Mailpit ' +
        capability.version +
        ' no es compatible con el target v1.34.1. Usa v1.34.1 o actualiza el workbench; el adaptador está en solo lectura.'
      );
    case 'invalid_version':
      return 'No se pudo leer la versión de Mailpit desde /api/v1/info. Revisa la instancia.';
    default:
      return undefined;
  }
}

function actionForError(error: MailpitError): string {
  switch (error.code) {
    case 'MAILPIT_UNREACHABLE':
      return 'Levanta Mailpit con `docker compose up -d mailpit` o revisa MAILPIT_API y el puerto 8025.';
    case 'MAILPIT_UNAUTHORIZED':
      return 'Mailpit rechazó las credenciales; revisa MAILPIT_API_USER y MAILPIT_API_PASSWORD.';
    case 'MAILPIT_RATE_LIMITED':
      return 'Mailpit limitó el probe de capacidades; espera y reintenta.';
    case 'MAILPIT_UPSTREAM_ERROR':
      return 'Mailpit respondió con un error en el probe de capacidades; revisa /api/v1/webui y los logs de Mailpit.';
    default:
      return 'El probe de capacidades de Mailpit falló; revisa la instancia.';
  }
}

export class ReadinessProbe {
  private readonly db: WorkbenchDatabase;
  private readonly mailpit: CapabilityProbe;
  private readonly mailpitUrl: string;
  private readonly cacheSuccessMs: number;
  private readonly now: () => number;
  private cached: { report: ReadinessReport; at: number } | undefined;

  constructor(options: ReadinessProbeOptions) {
    this.db = options.db;
    this.mailpit = options.mailpit;
    this.mailpitUrl = options.mailpitUrl.replace(/\/+$/, '');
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
      const capability = await this.mailpit.probeCapabilities();
      return this.reportForCapability(capability);
    } catch (error) {
      return this.reportForError(error);
    }
  }

  private reportForCapability(capability: CapabilityReport): MailpitReadinessReport {
    const report: MailpitReadinessReport = {
      ok: capability.compatible,
      url: this.mailpitUrl,
      capability,
    };
    if (capability.version.length > 0 && capability.version !== 'unknown') {
      report.version = capability.version;
    }

    const action = actionForCapability(capability);
    if (action !== undefined) {
      report.action = action;
    }

    if (!capability.compatible) {
      report.error = 'MAILPIT_VERSION_UNSUPPORTED';
    }

    return report;
  }

  private reportForError(error: unknown): MailpitReadinessReport {
    const report: MailpitReadinessReport = {
      ok: false,
      url: this.mailpitUrl,
    };

    if (isMailpitError(error)) {
      report.error = error.code;
      report.action = actionForError(error);
      return report;
    }

    report.error = 'MAILPIT_UPSTREAM_ERROR';
    report.action = 'El probe de capacidades de Mailpit falló; revisa la instancia.';
    return report;
  }
}
