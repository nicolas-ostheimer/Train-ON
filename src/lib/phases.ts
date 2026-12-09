import type { Phase } from '../db/types'
import { daysBetweenISO } from './date'

/** Die Phase, in deren Zeitraum das ISO-Datum fällt (erste Treffer). */
export function phaseForDate(phases: Phase[], iso: string): Phase | undefined {
  return phases.find((p) => iso >= p.start && iso <= p.end)
}

/** Gesamtzahl der Wochen einer Phase (aufgerundet, mind. 1). */
export function phaseTotalWeeks(p: Phase): number {
  const days = daysBetweenISO(p.start, p.end) + 1
  return Math.max(1, Math.ceil(days / 7))
}

/**
 * 1-basierte Wochennummer innerhalb der Phase für ein Datum.
 * Vor Phasenbeginn => 1, nach Ende => Gesamtwochen.
 */
export function phaseWeekIndex(p: Phase, iso: string): number {
  const offset = daysBetweenISO(p.start, iso)
  if (offset < 0) return 1
  const total = phaseTotalWeeks(p)
  return Math.min(total, Math.floor(offset / 7) + 1)
}
