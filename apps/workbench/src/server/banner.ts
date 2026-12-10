export interface BannerBaseInput {
  httpUrl: string;
  smtpHost: string;
  smtpPort: number;
}

export interface BannerStatusInput {
  mailpitOk: boolean;
  version?: string;
  chaosEnabled?: boolean;
  action?: string;
}

export function formatBannerBase(input: BannerBaseInput): string {
  return [
    'Mailpit Workbench listo',
    `  Web:  ${input.httpUrl}`,
    `  SMTP: ${input.smtpHost}:${input.smtpPort}`,
  ].join('\n');
}

export function formatBannerStatus(input: BannerStatusInput): string {
  const mailpit = input.mailpitOk
    ? `conectado${input.version ? ` · ${input.version}` : ''}`
    : `sin conexión${input.action ? ` · ${input.action}` : ''}`;

  const chaos =
    input.chaosEnabled === undefined
      ? 'no disponible'
      : input.chaosEnabled
        ? 'activo'
        : 'deshabilitado';

  return [`  Mailpit: ${mailpit}`, `  Chaos: ${chaos}`].join('\n');
}
