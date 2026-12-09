import { db } from './db'
import { newId, now, deepClone } from './util'
import type {
  Exercise,
  WorkoutTemplate,
  WorkoutExercise,
  ScheduledWorkout,
  WorkoutLog,
  ParameterValue,
  TrainingType,
  CategoryKey,
  Category,
  Phase,
  TrainingEvent,
  WeekOverride,
  Program,
  ProgramStage,
  Goal,
  GoalEntry,
} from './types'
import { UNCATEGORIZED_KEY } from './types'
import { applyStageToExercise } from '../lib/progression'

// ---------- Übungen ----------

export async function createExercise(
  data: Omit<Exercise, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Exercise> {
  const ex: Exercise = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.exercises.add(ex)
  return ex
}

export async function updateExercise(
  id: string,
  patch: Partial<Omit<Exercise, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.exercises.update(id, { ...patch, updatedAt: now() })
}

export async function deleteExercise(id: string): Promise<void> {
  await db.exercises.delete(id)
}

export function getExercise(id: string) {
  return db.exercises.get(id)
}

/**
 * Dupliziert eine Übung als neue, unabhängige Übung (Feature 2).
 * Parameter bekommen neue IDs, damit die Kopie vollständig entkoppelt ist.
 * Gibt die neue Übung zurück (zum direkten Öffnen im Editor).
 */
export async function duplicateExercise(id: string): Promise<Exercise | undefined> {
  const ex = await db.exercises.get(id)
  if (!ex) return undefined
  const copy = deepClone(ex)
  copy.id = newId()
  copy.name = ex.name + ' (Kopie)'
  copy.parameters = copy.parameters.map((p) => ({ ...p, id: newId() }))
  copy.createdAt = now()
  copy.updatedAt = now()
  await db.exercises.add(copy)
  return copy
}

// ---------- Hilfen: Übung -> WorkoutExercise ----------

/** Erzeugt aus einer Übungsvorlage eine Trainings-Übung mit leeren Zielwerten. */
export function exerciseToWorkoutExercise(ex: Exercise): WorkoutExercise {
  const values: ParameterValue[] = ex.parameters.map((p) => ({
    paramId: p.id,
    name: p.name,
    type: p.type,
    unit: p.unit,
    value: p.defaultValue ?? '',
    // Auswahloptionen mitkopieren, damit beim Training ein echtes Dropdown
    // angezeigt werden kann (nur relevant bei type === 'select').
    options: p.type === 'select' ? (p.options ? [...p.options] : []) : undefined,
  }))
  return {
    id: newId(),
    exerciseId: ex.id,
    name: ex.name,
    category: ex.category,
    description: ex.description,
    equipment: ex.equipment,
    notes: ex.notes,
    values,
    setCount: 1,
    perSetParamIds: [],
    sets: [],
  }
}

// ---------- Trainingsarten (Feature 1) ----------

export async function createTrainingType(
  name: string,
  category?: CategoryKey,
): Promise<TrainingType> {
  const tt: TrainingType = {
    id: newId(),
    name: name.trim(),
    category,
    createdAt: now(),
    updatedAt: now(),
  }
  await db.trainingTypes.add(tt)
  return tt
}

export async function updateTrainingType(
  id: string,
  patch: Partial<Omit<TrainingType, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.trainingTypes.update(id, { ...patch, updatedAt: now() })
}

export async function deleteTrainingType(id: string): Promise<void> {
  // Verweise in Vorlagen/Planungen lösen, damit keine toten IDs zurückbleiben.
  await db.transaction('rw', db.trainingTypes, db.templates, db.scheduled, async () => {
    await db.trainingTypes.delete(id)
    const tpls = await db.templates.where('id').notEqual('').toArray()
    for (const t of tpls) {
      if (t.trainingTypeId === id) {
        await db.templates.update(t.id, { trainingTypeId: undefined, updatedAt: now() })
      }
    }
    const scs = await db.scheduled.where('id').notEqual('').toArray()
    for (const s of scs) {
      if (s.trainingTypeId === id) {
        await db.scheduled.update(s.id, { trainingTypeId: undefined, updatedAt: now() })
      }
    }
  })
}

export function getTrainingType(id: string) {
  return db.trainingTypes.get(id)
}

// ---------- Trainingskategorien (benutzerdefiniert) ----------

/** Alle Kategorien, nach Reihenfolge sortiert. */
export async function listCategories(): Promise<Category[]> {
  const cats = await db.categories.toArray()
  return cats.sort((a, b) => a.order - b.order || a.label.localeCompare(b.label))
}

export function getCategory(key: string) {
  return db.categories.get(key)
}

/** Erzeugt einen eindeutigen, stabilen Key aus einem Namen. */
async function uniqueCategoryKey(label: string): Promise<string> {
  const base =
    label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'kategorie'
  let key = base
  let i = 2
  // eslint-disable-next-line no-await-in-loop
  while (await db.categories.get(key)) {
    key = `${base}-${i++}`
  }
  return key
}

export async function createCategory(label: string, color?: string): Promise<Category> {
  const trimmed = label.trim()
  if (!trimmed) throw new Error('Name darf nicht leer sein.')
  const key = await uniqueCategoryKey(trimmed)
  const max = await db.categories.toArray()
  const order = max.reduce((m, c) => Math.max(m, c.order), -1) + 1
  const cat: Category = { key, label: trimmed, color: color || undefined, order }
  await db.categories.add(cat)
  return cat
}

export async function updateCategory(
  key: string,
  patch: Partial<Omit<Category, 'key'>>,
): Promise<void> {
  await db.categories.update(key, patch)
}

/** Zählt, wie oft eine Kategorie aktuell verwendet wird. */
export async function countCategoryUsage(key: string): Promise<{
  exercises: number
  templates: number
  scheduled: number
  logs: number
  total: number
}> {
  const [exercises, templates, scheduled, logs] = await Promise.all([
    db.exercises.where('category').equals(key).count(),
    db.templates.where('category').equals(key).count(),
    db.scheduled.where('category').equals(key).count(),
    db.logs.filter((l) => l.category === key).count(),
  ])
  return {
    exercises,
    templates,
    scheduled,
    logs,
    total: exercises + templates + scheduled + logs,
  }
}

/**
 * Löscht eine Kategorie sicher. Vorhandene Einträge werden NICHT gelöscht,
 * sondern auf `reassignTo` umgehängt (Standard: 'sonstiges'). Existiert das
 * Ziel nicht, wird es nicht erzwungen – die Einträge behalten dann den alten
 * Key als Freitext (keine Datenlöschung).
 */
export async function deleteCategory(key: string, reassignTo: string = UNCATEGORIZED_KEY): Promise<void> {
  await db.transaction(
    'rw',
    [db.categories, db.exercises, db.templates, db.scheduled, db.logs, db.trainingTypes],
    async () => {
      const target = reassignTo && reassignTo !== key ? reassignTo : UNCATEGORIZED_KEY
      // Betroffene Einträge umhängen (nur das category-Feld ändern).
      const exs = await db.exercises.where('category').equals(key).toArray()
      for (const e of exs) await db.exercises.update(e.id, { category: target, updatedAt: now() })
      const tpls = await db.templates.where('category').equals(key).toArray()
      for (const t of tpls) await db.templates.update(t.id, { category: target, updatedAt: now() })
      const scs = await db.scheduled.where('category').equals(key).toArray()
      for (const s of scs) await db.scheduled.update(s.id, { category: target, updatedAt: now() })
      const lgs = await db.logs.filter((l) => l.category === key).toArray()
      for (const l of lgs) await db.logs.update(l.id, { category: target })
      // Optionale Kategorie-Bindung von Trainingsarten lösen.
      const tts = await db.trainingTypes.filter((t) => t.category === key).toArray()
      for (const t of tts) await db.trainingTypes.update(t.id, { category: undefined, updatedAt: now() })

      await db.categories.delete(key)
    },
  )
}

// ---------- Trainingsvorlagen ----------

export async function createTemplate(
  data: Omit<WorkoutTemplate, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<WorkoutTemplate> {
  const t: WorkoutTemplate = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.templates.add(t)
  return t
}

export async function updateTemplate(
  id: string,
  patch: Partial<Omit<WorkoutTemplate, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.templates.update(id, { ...patch, updatedAt: now() })
}

export async function deleteTemplate(id: string): Promise<void> {
  await db.templates.delete(id)
}

export function getTemplate(id: string) {
  return db.templates.get(id)
}

/** Dupliziert eine Vorlage als neue Vorlage ("Kopieren"). */
export async function duplicateTemplate(id: string): Promise<WorkoutTemplate | undefined> {
  const t = await db.templates.get(id)
  if (!t) return undefined
  const copy = deepClone(t)
  copy.id = newId()
  copy.title = t.title + ' (Kopie)'
  copy.exercises = copy.exercises.map((e) => ({ ...e, id: newId() }))
  copy.createdAt = now()
  copy.updatedAt = now()
  await db.templates.add(copy)
  return copy
}

// ---------- Geplante Trainings ----------

/**
 * Plant eine Vorlage in den Wochenplan ein. Erzeugt eine EIGENE Kopie der
 * Übungen/Werte, damit spätere Änderungen Vorlage und Planung nicht vermischen.
 */
export async function scheduleFromTemplate(
  template: WorkoutTemplate,
  date: string,
  opts?: { time?: string; durationMin?: number },
): Promise<ScheduledWorkout> {
  const sw: ScheduledWorkout = {
    id: newId(),
    templateId: template.id,
    title: template.title,
    category: template.category,
    trainingTypeId: template.trainingTypeId,
    description: template.description,
    notes: template.notes,
    sections: template.sections ? deepClone(template.sections) : undefined,
    exercises: deepClone(template.exercises).map((e) => ({ ...e, id: newId() })),
    date,
    time: opts?.time,
    durationMin: opts?.durationMin,
    status: 'offen',
    createdAt: now(),
    updatedAt: now(),
  }
  await db.scheduled.add(sw)
  return sw
}

export async function createScheduled(
  data: Omit<ScheduledWorkout, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<ScheduledWorkout> {
  const sw: ScheduledWorkout = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.scheduled.add(sw)
  return sw
}

export async function updateScheduled(
  id: string,
  patch: Partial<Omit<ScheduledWorkout, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.scheduled.update(id, { ...patch, updatedAt: now() })
}

export async function deleteScheduled(id: string): Promise<void> {
  const sw = await db.scheduled.get(id)
  if (sw?.logId) {
    await db.logs.delete(sw.logId)
  }
  await db.scheduled.delete(id)
}

export function getScheduled(id: string) {
  return db.scheduled.get(id)
}

/** Verschiebt eine geplante Einheit auf ein anderes Datum (und optional Uhrzeit). */
export async function moveScheduled(id: string, date: string, time?: string): Promise<void> {
  await db.scheduled.update(id, { date, time, updatedAt: now() })
}

// ---------- Training abschließen / Protokoll ----------

/**
 * Schließt eine geplante Einheit ab. Legt ein unabhängiges Protokoll an,
 * das geplante und tatsächliche Werte als Snapshot speichert.
 */
export async function completeWorkout(
  scheduledId: string,
  outcome: 'erledigt' | 'nicht_absolviert',
  note: string | undefined,
  actualByExercise: Record<string, WorkoutExercise>,
): Promise<WorkoutLog> {
  const sw = await db.scheduled.get(scheduledId)
  if (!sw) throw new Error('Geplante Einheit nicht gefunden.')

  const log: WorkoutLog = {
    id: newId(),
    scheduledId,
    title: sw.title,
    category: sw.category,
    trainingTypeId: sw.trainingTypeId,
    date: sw.date,
    completedAt: now(),
    outcome,
    note,
    exercises: sw.exercises.map((e) => {
      // Vollständige Ist-Übung (inkl. Satzsystem); Fallback auf die geplante Übung.
      const actualEx = actualByExercise[e.id] ?? e
      return {
        name: e.name,
        // Flache Fallback-Snapshots für Abwärtskompatibilität.
        planned: deepClone(e.values),
        actual: deepClone(actualEx.values),
        // Vollständige Satz-Snapshots (neues Feature).
        plannedExercise: deepClone(e),
        actualExercise: deepClone(actualEx),
      }
    }),
  }

  await db.transaction('rw', db.scheduled, db.logs, async () => {
    // Vorhandenes Protokoll ersetzen, falls erneut abgeschlossen wird
    if (sw.logId) await db.logs.delete(sw.logId)
    await db.logs.add(log)
    await db.scheduled.update(scheduledId, {
      status: outcome,
      logId: log.id,
      updatedAt: now(),
    })
  })

  return log
}

/** Setzt eine Einheit zurück auf "offen" und entfernt das Protokoll. */
export async function reopenWorkout(scheduledId: string): Promise<void> {
  const sw = await db.scheduled.get(scheduledId)
  if (!sw) return
  await db.transaction('rw', db.scheduled, db.logs, async () => {
    if (sw.logId) await db.logs.delete(sw.logId)
    await db.scheduled.update(scheduledId, {
      status: 'offen',
      logId: undefined,
      updatedAt: now(),
    })
  })
}

export function getLog(id: string) {
  return db.logs.get(id)
}

/**
 * Alle Protokolle für die Trainingshistorie, neueste zuerst
 * (sortiert nach Abschlusszeitpunkt).
 */
export async function listLogs(): Promise<WorkoutLog[]> {
  const logs = await db.logs.toArray()
  return logs.sort((a, b) => b.completedAt - a.completedAt)
}

// ---------- Schnell-Tracking (Etappe 1) ----------

export interface QuickLogInput {
  trainingTypeId?: string
  /** ISO "YYYY-MM-DD"; Standard heute, wird vom Aufrufer gesetzt. */
  date: string
  durationMin?: number
  distanceKm?: number
  note?: string
  /** Optionaler expliziter Titel; sonst aus Trainingsart/Kategorie abgeleitet. */
  title?: string
}

/**
 * Erfasst in einem Schritt ein bereits absolviertes Training ("Schnell erfassen").
 * Legt eine erledigte ScheduledWorkout + ein passendes WorkoutLog an, ohne
 * Vorlage und ohne separaten Abschließen-Dialog. Dauer/Distanz/Notiz sind
 * optional; die Kategorie wird aus der Trainingsart abgeleitet (sonst 'sonstiges').
 */
export async function quickLog(input: QuickLogInput): Promise<ScheduledWorkout> {
  const tt = input.trainingTypeId ? await db.trainingTypes.get(input.trainingTypeId) : undefined
  const category: CategoryKey = tt?.category ?? UNCATEGORIZED_KEY
  const title = (input.title?.trim() || tt?.name || 'Training').trim()

  // Dauer/Distanz als einfache, flache ParameterValues festhalten, damit sie
  // in Historie/Detailansicht wie andere Werte erscheinen.
  const values: ParameterValue[] = []
  if (typeof input.durationMin === 'number' && !Number.isNaN(input.durationMin)) {
    values.push({ paramId: 'dauer', name: 'Dauer', type: 'number', unit: 'min', value: String(input.durationMin) })
  }
  if (typeof input.distanceKm === 'number' && !Number.isNaN(input.distanceKm)) {
    values.push({ paramId: 'distanz', name: 'Distanz', type: 'number', unit: 'km', value: String(input.distanceKm) })
  }

  const exercises: WorkoutExercise[] =
    values.length > 0
      ? [{ id: newId(), exerciseId: '', name: title, category, values, setCount: 1, perSetParamIds: [], sets: [] }]
      : []

  const sw: ScheduledWorkout = {
    id: newId(),
    title,
    category,
    trainingTypeId: input.trainingTypeId,
    notes: input.note?.trim() || undefined,
    exercises,
    date: input.date,
    durationMin:
      typeof input.durationMin === 'number' && !Number.isNaN(input.durationMin) ? input.durationMin : undefined,
    status: 'erledigt',
    createdAt: now(),
    updatedAt: now(),
  } as ScheduledWorkout

  const log: WorkoutLog = {
    id: newId(),
    scheduledId: sw.id,
    title,
    category,
    trainingTypeId: input.trainingTypeId,
    date: input.date,
    completedAt: now(),
    outcome: 'erledigt',
    note: input.note?.trim() || undefined,
    exercises: exercises.map((e) => ({
      name: e.name,
      planned: deepClone(e.values),
      actual: deepClone(e.values),
      plannedExercise: deepClone(e),
      actualExercise: deepClone(e),
    })),
  }
  sw.logId = log.id

  await db.transaction('rw', db.scheduled, db.logs, async () => {
    await db.scheduled.add(sw)
    await db.logs.add(log)
  })
  return sw
}

// ---------- Phasen (Etappe 2) ----------

/** Alle Phasen, nach Startdatum sortiert. */
export async function listPhases(): Promise<Phase[]> {
  const phases = await db.phases.toArray()
  return phases.sort((a, b) => a.start.localeCompare(b.start))
}

export function getPhase(id: string) {
  return db.phases.get(id)
}

export async function createPhase(
  data: Omit<Phase, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Phase> {
  const p: Phase = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.phases.add(p)
  return p
}

export async function updatePhase(
  id: string,
  patch: Partial<Omit<Phase, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.phases.update(id, { ...patch, updatedAt: now() })
}

export async function deletePhase(id: string): Promise<void> {
  await db.phases.delete(id)
}

/**
 * Verschiebt eine Phase um eine Anzahl Tage. Optional wandern offene Einheiten
 * (status === 'offen'), deren Datum im alten Phasenzeitraum liegt, mit.
 * Erledigte Einheiten und Protokolle bleiben unangetastet (Snapshot-Prinzip).
 */
export async function shiftPhase(
  id: string,
  deltaDays: number,
  moveOpenWorkouts: boolean,
): Promise<void> {
  const phase = await db.phases.get(id)
  if (!phase) return
  const shift = (iso: string): string => {
    const [y, m, d] = iso.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    dt.setDate(dt.getDate() + deltaDays)
    const yy = dt.getFullYear()
    const mm = String(dt.getMonth() + 1).padStart(2, '0')
    const dd = String(dt.getDate()).padStart(2, '0')
    return `${yy}-${mm}-${dd}`
  }
  const oldStart = phase.start
  const oldEnd = phase.end
  await db.transaction('rw', db.phases, db.scheduled, async () => {
    await db.phases.update(id, { start: shift(oldStart), end: shift(oldEnd), updatedAt: now() })
    if (moveOpenWorkouts) {
      const all = await db.scheduled.toArray()
      for (const s of all) {
        if (s.status === 'offen' && s.date >= oldStart && s.date <= oldEnd) {
          await db.scheduled.update(s.id, { date: shift(s.date), updatedAt: now() })
        }
      }
    }
  })
}

// ---------- Termine (Etappe 2) ----------

/** Alle Termine, nach Datum sortiert. */
export async function listEvents(): Promise<TrainingEvent[]> {
  const events = await db.events.toArray()
  return events.sort((a, b) => a.date.localeCompare(b.date))
}

export function getEvent(id: string) {
  return db.events.get(id)
}

export async function createEvent(
  data: Omit<TrainingEvent, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<TrainingEvent> {
  const e: TrainingEvent = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.events.add(e)
  return e
}

export async function updateEvent(
  id: string,
  patch: Partial<Omit<TrainingEvent, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.events.update(id, { ...patch, updatedAt: now() })
}

export async function deleteEvent(id: string): Promise<void> {
  await db.events.delete(id)
}

/** Nächster zukünftiger Wettkampf ab einem ISO-Datum (inkl. heute). */
export async function nextCompetition(fromISO: string): Promise<TrainingEvent | undefined> {
  const events = await db.events.toArray()
  return events
    .filter((e) => e.type === 'wettkampf' && (e.endDate ?? e.date) >= fromISO)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
}

// ---------- Wochensoll-Overrides (Etappe 3) ----------

export async function listWeekOverrides(): Promise<WeekOverride[]> {
  return db.weekOverrides.toArray()
}

/** Setzt/aktualisiert das Soll einer einzelnen Woche (Override). */
export async function setWeekOverride(
  phaseId: string,
  weekMonday: string,
  weeklyTarget: Record<string, number>,
): Promise<void> {
  const id = `${phaseId}:${weekMonday}`
  await db.weekOverrides.put({ id, phaseId, weekMonday, weeklyTarget })
}

/** Entfernt den Override einer Woche (zurück zum Phasensoll). */
export async function clearWeekOverride(phaseId: string, weekMonday: string): Promise<void> {
  await db.weekOverrides.delete(`${phaseId}:${weekMonday}`)
}

/** Setzt das Wochensoll einer Phase. */
export async function setPhaseWeeklyTarget(
  phaseId: string,
  weeklyTarget: Record<string, number>,
): Promise<void> {
  await db.phases.update(phaseId, { weeklyTarget, updatedAt: now() })
}

// ---------- Gym-Progressionsschemata (Etappe 4) ----------

export async function listPrograms(): Promise<Program[]> {
  const ps = await db.programs.toArray()
  return ps.sort((a, b) => a.name.localeCompare(b.name))
}

export function getProgram(id: string) {
  return db.programs.get(id)
}

export async function createProgram(
  data: Omit<Program, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Program> {
  const p: Program = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.programs.add(p)
  return p
}

export async function updateProgram(
  id: string,
  patch: Partial<Omit<Program, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.programs.update(id, { ...patch, updatedAt: now() })
}

export async function deleteProgram(id: string): Promise<void> {
  await db.programs.delete(id)
}

/** Plant eine Vorlage für EINE Stufe ein (mit berechneten Gewichten). */
export async function scheduleTemplateWithStage(
  template: WorkoutTemplate,
  program: Program,
  stage: ProgramStage,
  date: string,
  opts?: { time?: string; durationMin?: number },
): Promise<ScheduledWorkout> {
  const total = program.stages.length
  const idx = program.stages.findIndex((s) => s.id === stage.id) + 1
  const exercises = deepClone(template.exercises).map((e) => {
    const withId = { ...e, id: newId() }
    // Nur Gym-Übungen mit Zielwert/Intensität erhalten die Stufe appliziert.
    return applyStageToExercise(withId, stage)
  })
  const sw: ScheduledWorkout = {
    id: newId(),
    templateId: template.id,
    title: `${template.title} · Stufe ${idx}/${total}`,
    category: template.category,
    trainingTypeId: template.trainingTypeId,
    description: template.description,
    notes: template.notes,
    sections: template.sections ? deepClone(template.sections) : undefined,
    exercises,
    date,
    time: opts?.time,
    durationMin: opts?.durationMin,
    status: 'offen',
    programId: program.id,
    stageId: stage.id,
    stageLabel: stage.label,
    createdAt: now(),
    updatedAt: now(),
  } as ScheduledWorkout
  await db.scheduled.add(sw)
  return sw
}

/**
 * Plant eine ganze Serie: je Stufe eine Einheit, beginnend bei startDate,
 * mit `everyDays` Tagen Abstand (Standard 3). Gibt die angelegten Einheiten zurück.
 */
export async function scheduleSeries(
  template: WorkoutTemplate,
  program: Program,
  startDate: string,
  everyDays = 3,
): Promise<ScheduledWorkout[]> {
  const result: ScheduledWorkout[] = []
  const [y, m, d] = startDate.split('-').map(Number)
  let cursor = new Date(y, m - 1, d)
  for (const stage of program.stages) {
    const yy = cursor.getFullYear()
    const mm = String(cursor.getMonth() + 1).padStart(2, '0')
    const dd = String(cursor.getDate()).padStart(2, '0')
    // eslint-disable-next-line no-await-in-loop
    const sw = await scheduleTemplateWithStage(template, program, stage, `${yy}-${mm}-${dd}`)
    result.push(sw)
    cursor = new Date(cursor.getTime())
    cursor.setDate(cursor.getDate() + everyDays)
  }
  return result
}

/**
 * Berechnet offene (status 'offen') geplante Einheiten einer Vorlage neu,
 * die aus einem Programm stammen. Übernimmt die aktuellen Zielwerte der Vorlage
 * und wendet die jeweils gespeicherte Stufe erneut an. Erledigte Einheiten und
 * Protokolle bleiben unberührt (Snapshot-Prinzip).
 * Gibt die Anzahl aktualisierter Einheiten zurück.
 */
export async function recalcOpenForTemplate(templateId: string): Promise<number> {
  const template = await db.templates.get(templateId)
  if (!template) return 0
  const open = await db.scheduled
    .where('templateId')
    .equals(templateId)
    .filter((s) => s.status === 'offen' && !!s.stageId && !!s.programId)
    .toArray()
  let count = 0
  await db.transaction('rw', db.scheduled, db.programs, async () => {
    for (const s of open) {
      const program = await db.programs.get(s.programId!)
      const stage = program?.stages.find((st) => st.id === s.stageId)
      if (!stage) continue
      // Zielwerte/ApplyIntensity je Übung anhand der Vorlage (per exerciseId) übernehmen.
      const exercises = s.exercises.map((e) => {
        const tplEx = template.exercises.find((t) => t.exerciseId === e.exerciseId && t.name === e.name)
        const withTarget = {
          ...e,
          targetValue: tplEx?.targetValue ?? e.targetValue,
          applyIntensity: tplEx?.applyIntensity ?? e.applyIntensity,
        }
        return applyStageToExercise(withTarget, stage)
      })
      await db.scheduled.update(s.id, { exercises, updatedAt: now() })
      count++
    }
  })
  return count
}

// ---------- Ziele & Messungen (Etappe 5) ----------

export async function listGoals(): Promise<Goal[]> {
  const gs = await db.goals.toArray()
  // Offene zuerst, dann nach Zieltermin.
  return gs.sort((a, b) => {
    const sa = a.status === 'offen' ? 0 : 1
    const sb = b.status === 'offen' ? 0 : 1
    if (sa !== sb) return sa - sb
    return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
  })
}

export function getGoal(id: string) {
  return db.goals.get(id)
}

export async function createGoal(
  data: Omit<Goal, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Goal> {
  const g: Goal = { ...data, id: newId(), createdAt: now(), updatedAt: now() }
  await db.goals.add(g)
  return g
}

export async function updateGoal(
  id: string,
  patch: Partial<Omit<Goal, 'id' | 'createdAt'>>,
): Promise<void> {
  await db.goals.update(id, { ...patch, updatedAt: now() })
}

export async function deleteGoal(id: string): Promise<void> {
  await db.transaction('rw', db.goals, db.goalEntries, async () => {
    const entries = await db.goalEntries.where('goalId').equals(id).toArray()
    await db.goalEntries.bulkDelete(entries.map((e) => e.id))
    await db.goals.delete(id)
  })
}

export async function listGoalEntries(goalId: string): Promise<GoalEntry[]> {
  const es = await db.goalEntries.where('goalId').equals(goalId).toArray()
  return es.sort((a, b) => a.date.localeCompare(b.date))
}

export async function addGoalEntry(
  data: Omit<GoalEntry, 'id' | 'createdAt'>,
): Promise<GoalEntry> {
  const e: GoalEntry = { ...data, id: newId(), createdAt: now() }
  await db.goalEntries.add(e)
  return e
}

export async function deleteGoalEntry(id: string): Promise<void> {
  await db.goalEntries.delete(id)
}
