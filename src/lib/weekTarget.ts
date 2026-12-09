import type { Phase, ScheduledWorkout, WeekOverride } from '../db/types'
import { toISODate, startOfWeek, addWeeks, fromISODate } from './date'

/** ISO-Montag der Woche, in der das Datum liegt. */
export function weekMondayISO(iso: string): string {
  return toISODate(startOfWeek(fromISODate(iso)))
}

/**
 * Effektives Wochensoll für eine Woche: Wochen-Override hat Vorrang vor dem
 * Phasensoll. Gibt eine Map trainingTypeId -> Soll (darf Bruch sein) zurück.
 */
export function effectiveTarget(
  phase: Phase | undefined,
  weekMonday: string,
  overrides: WeekOverride[],
): Record<string, number> {
  if (!phase) return {}
  const ov = overrides.find((o) => o.phaseId === phase.id && o.weekMonday === weekMonday)
  if (ov) return ov.weeklyTarget ?? {}
  return phase.weeklyTarget ?? {}
}

/**
 * Zählt erledigte Einheiten je Trainingsart in einer konkreten Woche
 * (Mo–So ab weekMonday). Nur status === 'erledigt' zählt.
 */
export function istCountForWeek(
  scheduled: ScheduledWorkout[],
  weekMonday: string,
  trainingTypeId: string,
): number {
  const end = toISODate(addWeeks(fromISODate(weekMonday), 1)) // exklusiv
  return scheduled.filter(
    (s) =>
      s.status === 'erledigt' &&
      s.trainingTypeId === trainingTypeId &&
      s.date >= weekMonday &&
      s.date < end,
  ).length
}

/**
 * Zählt erledigte Einheiten je Trainingsart über ein rollierendes Fenster von
 * `weeks` Wochen, das mit weekMonday ENDET (also die letzten `weeks` Wochen
 * inkl. aktueller). Für die Bruch-Logik ("X-mal in N Wochen").
 */
export function istCountForWindow(
  scheduled: ScheduledWorkout[],
  weekMonday: string,
  trainingTypeId: string,
  weeks: number,
): number {
  const start = toISODate(addWeeks(fromISODate(weekMonday), -(weeks - 1)))
  const end = toISODate(addWeeks(fromISODate(weekMonday), 1)) // exklusiv
  return scheduled.filter(
    (s) =>
      s.status === 'erledigt' &&
      s.trainingTypeId === trainingTypeId &&
      s.date >= start &&
      s.date < end,
  ).length
}

export interface TargetProgress {
  trainingTypeId: string
  target: number // Rohwert aus dem Soll (darf Bruch sein)
  ist: number // relevanter Ist-Wert (Woche oder Fenster)
  soll: number // auf diese Woche/Fenster bezogenes Soll (ganzzahlig interpretiert)
  fulfilled: boolean
  label: string // Klartext, z.B. "2/2,5" oder "1× alle 2 Wochen"
  windowWeeks: number // 1 bei ganzzahligem Soll, sonst N
}

const fmt = (n: number) => String(n).replace('.', ',')

/**
 * Berechnet Soll/Ist für eine Trainingsart in einer Woche.
 *
 * Ganzzahliges Soll t: einfach Ist(Woche) vs t.
 * Bruch 0<t<1 (z.B. 0,5 -> alle 2 Wochen): Fenster N = round(1/t) Wochen,
 *   erfüllt wenn im Fenster >= 1 Einheit; Anzeige "1× alle N Wochen".
 * Gemischt t>1 mit Nachkomma (z.B. 2,5): floor pro Woche fix + Bruchteil über
 *   Fenster N = round(1/frac). Ist(Woche) vs floor, plus Fenster-Check für +1.
 */
export function targetProgress(
  scheduled: ScheduledWorkout[],
  weekMonday: string,
  trainingTypeId: string,
  target: number,
): TargetProgress {
  const base = Math.floor(target)
  const frac = Math.round((target - base) * 100) / 100

  if (frac === 0) {
    const ist = istCountForWeek(scheduled, weekMonday, trainingTypeId)
    return {
      trainingTypeId, target, ist, soll: base,
      fulfilled: ist >= base,
      label: `${ist}/${fmt(target)}`,
      windowWeeks: 1,
    }
  }

  const N = Math.max(2, Math.round(1 / frac))
  if (base === 0) {
    // reiner Bruch: 1× alle N Wochen
    const istWin = istCountForWindow(scheduled, weekMonday, trainingTypeId, N)
    return {
      trainingTypeId, target, ist: istWin, soll: 1,
      fulfilled: istWin >= 1,
      label: `${istWin}/1 · alle ${N} Wo.`,
      windowWeeks: N,
    }
  }

  // gemischt: floor pro Woche + 1 zusätzlich im Fenster
  const istWeek = istCountForWeek(scheduled, weekMonday, trainingTypeId)
  const istWin = istCountForWindow(scheduled, weekMonday, trainingTypeId, N)
  const baseOk = istWeek >= base
  const extraOk = istWin >= base * N + 1
  return {
    trainingTypeId, target, ist: istWeek, soll: base,
    fulfilled: baseOk && extraOk,
    label: `${istWeek}/${fmt(target)}`,
    windowWeeks: N,
  }
}
