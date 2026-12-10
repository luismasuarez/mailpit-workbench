import type { MailpitAddress } from './mailpit'

const timeFormat = new Intl.DateTimeFormat('es', {
  hour: '2-digit',
  minute: '2-digit',
})

const shortDateFormat = new Intl.DateTimeFormat('es', {
  day: '2-digit',
  month: 'short',
})

const fullDateFormat = new Intl.DateTimeFormat('es', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

const relativeFormat = new Intl.RelativeTimeFormat('es', {
  numeric: 'auto',
  style: 'short',
})

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatListDate(value: string | null | undefined): string {
  const date = parseDate(value)
  if (!date) return ''
  const now = new Date()
  const sameDay =
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()

  if (sameDay) return timeFormat.format(date)
  if (date.getFullYear() === now.getFullYear()) return shortDateFormat.format(date)
  return `${shortDateFormat.format(date)} ${date.getFullYear()}`
}

export function formatFullDate(value: string | null | undefined): string {
  const date = parseDate(value)
  return date ? fullDateFormat.format(date) : '—'
}

export function formatRelative(value: string | null | undefined): string {
  const date = parseDate(value)
  if (!date) return ''

  const seconds = Math.round((date.getTime() - Date.now()) / 1000)
  const abs = Math.abs(seconds)

  if (abs < 60) return relativeFormat.format(0, 'second')
  if (abs < 3600) return relativeFormat.format(Math.round(seconds / 60), 'minute')
  if (abs < 86400) return relativeFormat.format(Math.round(seconds / 3600), 'hour')
  return relativeFormat.format(Math.round(seconds / 86400), 'day')
}

export function projectTag(tags: string[] | null | undefined): string | null {
  if (!tags || tags.length === 0) return null
  return tags.find((tag) => tag.startsWith('wb.project.')) ?? null
}

export function formatSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

export function addressName(address: MailpitAddress | null | undefined): string {
  if (!address) return '—'
  return address.Name.trim() || address.Address || '—'
}

export function addressLine(addresses: MailpitAddress[] | null | undefined): string {
  if (!addresses || addresses.length === 0) return '—'
  return addresses
    .map((address) => {
      const name = address.Name.trim()
      return name ? `${name} <${address.Address}>` : address.Address
    })
    .join(', ')
}

export function pluralize(count: number, singular: string, plural: string): string {
  return count === 1 ? singular : plural
}
