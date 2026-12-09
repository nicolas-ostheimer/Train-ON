import type { ProgramStage, WorkoutExercise } from '../db/types'

/**
 * Berechnet das Gewicht einer Übung für eine Progressionsstufe.
 * - Prozent-Stufe + targetValue: Gewicht = targetValue * value/100 (OHNE Rundung).
 * - applyIntensity === false: Gewicht = targetValue unverändert (z.B. Olympic Lifts).
 * - RIR-Stufe: kein berechnetes Gewicht (undefined) – RIR ist ein Hinweis.
 * - Kein targetValue: undefined.
 */
export function computeWeight(
  targetValue: number | undefined,
  stage: ProgramStage,
  applyIntensity: boolean | undefined,
): number | undefined {
  if (targetValue == null || Number.isNaN(targetValue)) return undefined
  if (applyIntensity === false) return targetValue
  if (stage.mode === 'prozent') return targetValue * (stage.value / 100)
  return undefined // RIR-Stufe
}

/** Kurzer Hinweistext für eine Stufe (z.B. "60 %" oder "RIR 3"). */
export function stageHint(stage: ProgramStage): string {
  return stage.mode === 'prozent' ? `${stage.value} %` : `RIR ${stage.value}`
}

/**
 * Wendet eine Stufe auf eine Übung an: setzt bei einem Gewichts-Parameter den
 * berechneten Wert und bei einem Intensitäts-Parameter den Prozentwert.
 * Arbeitet auf einer Kopie und berücksichtigt das Satzsystem (alle Sätze).
 * Erkennung der Parameter per Name (enthält "gewicht" bzw. "intensit").
 */
export function applyStageToExercise(
  we: WorkoutExercise,
  stage: ProgramStage,
): WorkoutExercise {
  const weight = computeWeight(we.targetValue, stage, we.applyIntensity)
  const pct = stage.mode === 'prozent' ? stage.value : undefined

  const patchValues = (vals: WorkoutExercise['values']) =>
    vals.map((v) => {
      const n = v.name.toLowerCase()
      if (weight != null && n.includes('gewicht')) return { ...v, value: String(weight) }
      if (pct != null && n.includes('intensit') && we.applyIntensity !== false)
        return { ...v, value: String(pct) }
      return v
    })

  const next: WorkoutExercise = { ...we, values: patchValues(we.values) }
  if (Array.isArray(we.sets) && we.sets.length > 0) {
    next.sets = we.sets.map((s) => ({ ...s, values: patchValues(s.values) }))
  }
  return next
}
