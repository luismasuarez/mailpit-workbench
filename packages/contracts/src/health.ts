import { isCapabilityReport, type CapabilityReport } from './capabilities.js';

export type ReadinessStatus = 'ready' | 'not_ready';

export interface DependencyReport {
  ok: boolean;
  error?: string;
  action?: string;
}

export interface MailpitReadinessReport extends DependencyReport {
  url: string;
  version?: string;
  capability?: CapabilityReport;
}

export interface ReadinessReport {
  status: ReadinessStatus;
  checkedAt: string;
  db: DependencyReport;
  mailpit: MailpitReadinessReport;
}

export interface HealthzReport {
  status: 'ok';
  uptime: number;
}

export function isDependencyReport(value: unknown): value is DependencyReport {
  if (typeof value !== 'object' || value === null || !('ok' in value)) {
    return false;
  }

  return (
    typeof value.ok === 'boolean' &&
    (!('error' in value) || value.error === undefined || typeof value.error === 'string') &&
    (!('action' in value) || value.action === undefined || typeof value.action === 'string')
  );
}

export function isReadinessReport(value: unknown): value is ReadinessReport {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<ReadinessReport>;
  const mailpit = candidate.mailpit;
  if (
    typeof mailpit !== 'object' ||
    mailpit === null ||
    !('url' in mailpit) ||
    typeof mailpit.url !== 'string' ||
    !isDependencyReport(mailpit)
  ) {
    return false;
  }

  const mailpitReport = mailpit as Partial<MailpitReadinessReport>;
  return (
    (candidate.status === 'ready' || candidate.status === 'not_ready') &&
    typeof candidate.checkedAt === 'string' &&
    isDependencyReport(candidate.db) &&
    (mailpitReport.capability === undefined || isCapabilityReport(mailpitReport.capability))
  );
}

export function isHealthzReport(value: unknown): value is HealthzReport {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const candidate = value as Partial<HealthzReport>;
  return candidate.status === 'ok' && typeof candidate.uptime === 'number';
}
