import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/**
 * The locale every formatter here uses.
 *
 * Module-level rather than a hook, because these are called from plain
 * functions and from the check scripts as well as from components - threading
 * a locale argument through all of them to change the month name would be a
 * poor trade. `useApplyLanguage` keeps it in step with the chosen language.
 *
 * Numerals stay Latin in both languages: `hi-IN` would otherwise be free to
 * render Devanagari digits, and no rate board at an APMC is written that way.
 */
let formatLocale = 'en-IN'

export function setFormatLocale(locale: string) {
  formatLocale = locale.startsWith('hi') ? 'hi-IN-u-nu-latn' : 'en-IN'
}

export function rupees(n: number, opts: { decimals?: boolean } = {}): string {
  return new Intl.NumberFormat(formatLocale, {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: opts.decimals ? 2 : 0,
    maximumFractionDigits: opts.decimals ? 2 : 0,
  }).format(n)
}

/** Farmer-facing weights: quintals above a tonne read wrong, kilograms read long. */
export function weight(kg: number): string {
  if (kg >= 1000) return `${(kg / 1000).toFixed(kg % 1000 === 0 ? 0 : 2)} t`
  return `${Math.round(kg)} kg`
}

export function km(n: number): string {
  return `${n.toFixed(1)} km`
}

export function duration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m} min`
}

export function percent(fraction: number, decimals = 1): string {
  return `${(fraction * 100).toFixed(decimals)}%`
}

export function day(iso: string): string {
  return new Date(iso).toLocaleDateString(formatLocale, { weekday: 'short', day: 'numeric', month: 'short' })
}

export function shortDay(iso: string): string {
  return new Date(iso).toLocaleDateString(formatLocale, { day: 'numeric', month: 'short' })
}

export function clockTime(iso: string): string {
  return new Date(iso).toLocaleTimeString(formatLocale, { hour: '2-digit', minute: '2-digit', hour12: true })
}

export function hourLabel(hour: number): string {
  const h = hour % 12 === 0 ? 12 : hour % 12
  return `${h}:00 ${hour < 12 ? 'AM' : 'PM'}`
}

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}
