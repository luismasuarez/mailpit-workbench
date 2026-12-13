import type { Locale } from './i18n/locale'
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
const relativeFormatters = new Map<Locale, Intl.RelativeTimeFormat>()

function localeTimeZoneKey(locale: Locale, timeZone: string): string {
  return `${locale}:${timeZone}`
}

function timeFormat(locale: Locale, timeZone: string): Intl.DateTimeFormat {
  const key = localeTimeZoneKey(locale, timeZone)
  let formatter = timeFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    })
    timeFormatters.set(key, formatter)
  }
  return formatter
}

function shortDateFormat(locale: Locale, timeZone: string): Intl.DateTimeFormat {
  const key = localeTimeZoneKey(locale, timeZone)
  let formatter = shortDateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      day: '2-digit',
      month: 'short',
      timeZone,
    })
    shortDateFormatters.set(key, formatter)
  }
  return formatter
}

function longDateFormat(locale: Locale, timeZone: string): Intl.DateTimeFormat {
  const key = localeTimeZoneKey(locale, timeZone)
  let formatter = longDateFormatters.get(key)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      dateStyle: 'long',
      timeZone,
    })
    longDateFormatters.set(key, formatter)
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

function relativeFormatter(locale: Locale): Intl.RelativeTimeFormat {
  let formatter = relativeFormatters.get(locale)
  if (!formatter) {
    formatter = new Intl.RelativeTimeFormat(locale, {
      numeric: 'auto',
      style: 'short',
    })
    relativeFormatters.set(locale, formatter)
  }
  return formatter
}

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatListDate(
  value: string | null | undefined,
  locale: Locale,
  timeZone = getBrowserTimeZone(),
): string {
  const date = parseDate(value)
  if (!date) return ''
  const now = new Date()
  const dayKey = dayKeyFormat(timeZone)
  const sameDay = dayKey.format(date) === dayKey.format(now)
  const year = yearFormat(timeZone)
  const sameYear = year.format(date) === year.format(now)

  if (sameDay) return timeFormat(locale, timeZone).format(date)
  if (sameYear) return shortDateFormat(locale, timeZone).format(date)
  return `${shortDateFormat(locale, timeZone).format(date)} ${year.format(date)}`
}

export function formatFullDate(
  value: string | null | undefined,
  locale: Locale,
  timeZone = getBrowserTimeZone(),
): string {
  const date = parseDate(value)
  return date
    ? `${longDateFormat(locale, timeZone).format(date)}, ${timeFormat(locale, timeZone).format(date)}`
    : '—'
}

export function formatRelative(
  value: string | null | undefined,
  locale: Locale,
): string {
  const date = parseDate(value)
  if (!date) return ''

  const relativeFormat = relativeFormatter(locale)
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
