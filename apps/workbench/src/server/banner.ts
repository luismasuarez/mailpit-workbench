export interface BannerBaseInput {
  httpUrl: string;
  smtpHost: string;
  smtpPort: number;
}

export interface BannerStatusInput {
  mailpitOk: boolean;
  version?: string;
  mode?: 'full' | 'read_only';
  capabilities?: {
    relay: boolean;
    spamAssassin: boolean;
    rspamd: boolean;
    chaos: boolean;
  };
  action?: string;
}

function onOff(value: boolean): string {
  return value ? 'on' : 'off';
}

export function formatBannerBase(input: BannerBaseInput): string {
  return [
    'Mailpit Workbench listo',
    `  Web:  ${input.httpUrl}`,
    `  SMTP: ${input.smtpHost}:${input.smtpPort}`,
  ].join('\n');
}

export function formatBannerStatus(input: BannerStatusInput): string {
  const version = input.version ? ` · ${input.version}` : '';
  const mode =
    input.mode === 'full'
      ? ' · modo completo'
      : input.mode === 'read_only'
        ? ' · modo lectura'
        : '';
  const mailpit = input.mailpitOk
    ? `conectado${version}${mode}`
    : `sin conexión${input.action ? ` · ${input.action}` : ''}`;

  const capabilities = input.capabilities
    ? `  Capacidades: relay ${onOff(input.capabilities.relay)} · spam ${onOff(
        input.capabilities.spamAssassin || input.capabilities.rspamd,
      )} · chaos ${onOff(input.capabilities.chaos)}`
    : '  Capacidades: no disponibles';

  const lines = [`  Mailpit: ${mailpit}`, capabilities];
  if (input.mailpitOk && input.action) {
    lines.push(`  Acción: ${input.action}`);
  }
  return lines.join('\n');
}
