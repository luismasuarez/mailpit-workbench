const configuredUiUrl = import.meta.env.VITE_MAILPIT_UI
export const MAILPIT_UI_URL =
  typeof configuredUiUrl === 'string' && configuredUiUrl.length > 0
    ? configuredUiUrl
    : 'http://127.0.0.1:8025'

// Mailpit does not expose its SMTP listener address through the API, so the
// footer shows the locally configured value.
const configuredSmtp = import.meta.env.VITE_MAILPIT_SMTP
export const MAILPIT_SMTP_ADDRESS =
  typeof configuredSmtp === 'string' && configuredSmtp.length > 0
    ? configuredSmtp
    : '127.0.0.1:1025'

export function previewUrl(id: string, allowRemote = false): string {
  const params = new URLSearchParams({ embed: '1' })
  if (allowRemote) params.set('allowremote', '1')
  return `/view/${encodeURIComponent(id)}.html?${params.toString()}`
}

export function rawUrl(id: string): string {
  return `/api/v1/message/${encodeURIComponent(id)}/raw`
}

export function attachmentUrl(id: string, partID: string): string {
  return `/api/v1/message/${encodeURIComponent(id)}/part/${encodeURIComponent(partID)}`
}

export function attachmentThumbUrl(id: string, partID: string): string {
  return `${attachmentUrl(id, partID)}/thumb`
}

export function mailpitMessageUrl(id: string): string {
  return `${MAILPIT_UI_URL}/view/${encodeURIComponent(id)}.html`
}
