import { getBrowserTimeZone } from './prefs'

interface AddressLike {
  Name: string
  Address: string
}

const timeFormatters = new Map<string, Intl.DateTimeFormat>()
const shortDateFormatters = new Map<string, Intl.DateTimeFormat>()
const longDateFormatters = new Map<string, Intl.DateTimeFormat>()
const dayKeyFormatters = new Map<string, Intl.DateTimeFormat>()
const yearFormatters = new Map<string, Intl.DateTimeFormat>()

function timeFormat(timeZone: string): Intl.DateTimeFormat {
  let formatter = timeFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('es', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    })
    timeFormatters.set(timeZone, formatter)
  }
  return formatter
}

function shortDateFormat(timeZone: string): Intl.DateTimeFormat {
  let formatter = shortDateFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('es', {
      day: '2-digit',
      month: 'short',
      timeZone,
    })
    shortDateFormatters.set(timeZone, formatter)
  }
  return formatter
}

function longDateFormat(timeZone: string): Intl.DateTimeFormat {
  let formatter = longDateFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('es', {
      dateStyle: 'long',
      timeZone,
    })
    longDateFormatters.set(timeZone, formatter)
  }
  return formatter
}

function dayKeyFormat(timeZone: string): Intl.DateTimeFormat {
  let formatter = dayKeyFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-CA', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      timeZone,
    })
    dayKeyFormatters.set(timeZone, formatter)
  }
  return formatter
}

function yearFormat(timeZone: string): Intl.DateTimeFormat {
  let formatter = yearFormatters.get(timeZone)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en', {
      year: 'numeric',
      timeZone,
    })
    yearFormatters.set(timeZone, formatter)
  }
  return formatter
}

const relativeFormat = new Intl.RelativeTimeFormat('es', {
  numeric: 'auto',
  style: 'short',
})

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatListDate(
  value: string | null | undefined,
  timeZone = getBrowserTimeZone(),
): string {
  const date = parseDate(value)
  if (!date) return ''
  const now = new Date()
  const dayKey = dayKeyFormat(timeZone)
  const sameDay = dayKey.format(date) === dayKey.format(now)
  const year = yearFormat(timeZone)
  const sameYear = year.format(date) === year.format(now)

  if (sameDay) return timeFormat(timeZone).format(date)
  if (sameYear) return shortDateFormat(timeZone).format(date)
  return `${shortDateFormat(timeZone).format(date)} ${year.format(date)}`
}

export function formatFullDate(
  value: string | null | undefined,
  timeZone = getBrowserTimeZone(),
): string {
  const date = parseDate(value)
  return date
    ? `${longDateFormat(timeZone).format(date)}, ${timeFormat(timeZone).format(date)}`
    : '—'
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

export function formatSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || Number.isNaN(bytes)) return '—'
  if (bytes < 1024) return `${bytes} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(kb < 10 ? 1 : 0)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(mb < 10 ? 1 : 0)} MB`
}

export function formatDuration(seconds: number | null | undefined): string {
  if (
    seconds === null ||
    seconds === undefined ||
    !Number.isFinite(seconds) ||
    seconds < 0
  ) {
    return '—'
  }

  if (seconds < 60) return `${Math.floor(seconds)} s`
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} h`
  return `${Math.floor(hours / 24)} d`
}

export function addressName(address: AddressLike | null | undefined): string {
  if (!address) return '—'
  return address.Name.trim() || address.Address || '—'
}

export function addressLine(addresses: AddressLike[] | null | undefined): string {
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
