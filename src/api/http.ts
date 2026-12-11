export class MailpitError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'MailpitError'
    this.status = status
  }
}

async function readError(response: Response): Promise<string> {
  const text = await response.text().catch(() => '')
  return text.trim() || response.statusText || 'Mailpit devolvió un error.'
}

export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
  if (!response.ok) {
    throw new MailpitError(response.status, await readError(response))
  }
  return (await response.json()) as T
}

export async function requestText(path: string, init?: RequestInit): Promise<string> {
  const response = await fetch(path, init)
  if (!response.ok) {
    throw new MailpitError(response.status, await readError(response))
  }
  return response.text()
}

export async function requestVoid(path: string, init?: RequestInit): Promise<void> {
  const response = await fetch(path, init)
  if (!response.ok) {
    throw new MailpitError(response.status, await readError(response))
  }
}

export function jsonBody(body: unknown): RequestInit {
  return {
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }
}
