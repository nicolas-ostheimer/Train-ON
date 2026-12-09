// Zentrale Typdefinitionen für das Datenmodell der App.
// Saubere Trennung: Übungsvorlagen, Trainingsvorlagen, geplante Trainings, Protokolle.

export type ID = string

/**
 * Schlüssel einer Trainingskategorie.
 * Früher ein fester Union-Typ, jetzt ein freier String: Kategorien sind
 * benutzerdefiniert und werden in der DB verwaltet (Tabelle `categories`).
 * Bestehende Daten nutzen weiterhin die alten Keys ('trial', 'gym', …),
 * daher bleibt dieser Typ string-kompatibel und erfordert keine Datenmigration.
 */
export type CategoryKey = string

/**
 * Benutzerdefinierte Trainingskategorie (in der DB gespeichert).
 * `key` ist der stabile Bezeichner, auf den Übungen/Vorlagen/Trainings
 * über ihr `category`-Feld verweisen. Für die Standardkategorien sind das
 * die historischen Keys ('trial', 'gym', 'ausdauer', 'sonstiges').
 */
export interface Category {
  key: string
  label: string
  /** Optionale Akzentfarbe (Hex), fügt sich dezent ins Dark-Design ein. */
  color?: string
  /** Sortierreihenfolge in Listen/Filtern. */
  order: number
}

/** Fallback-Key für Einträge ohne gültige Kategorie (wird nicht erzwungen). */
export const UNCATEGORIZED_KEY = 'sonstiges'

/**
 * Standardkategorien für Neuinstallationen bzw. als einmaliger Seed.
 * Behalten exakt die historischen Keys, damit bestehende Daten weiter passen.
 * Sie sind NICHT fest – der Nutzer kann sie umbenennen, färben oder löschen.
 */
export const DEFAULT_CATEGORIES: Category[] = [
  { key: 'trial', label: 'Trial', color: '#ff7a1a', order: 0 },
  { key: 'gym', label: 'Gym', color: '#6fb3ff', order: 1 },
  { key: 'ausdauer', label: 'Ausdauer', color: '#5fd089', order: 2 },
  { key: 'sonstiges', label: 'Sonstiges', order: 3 },
]

/** Eingabetyp eines frei definierbaren Trainingsparameters. */
export type ParameterType = 'number' | 'text' | 'select'

/**
 * Flexibler, benutzerdefinierter Trainingsparameter einer Übung.
 * Der Benutzer bestimmt Name, Typ und ggf. Einheit/Optionen selbst.
 */
export interface ExerciseParameter {
  id: ID
  name: string // z.B. "Sätze", "Höhe", frei wählbar
  type: ParameterType
  unit?: string // optionale Einheit, z.B. "kg", "cm", "min"
  options?: string[] // nur bei type === 'select'
  defaultValue?: string // optionaler Vorgabewert
}

/** Übungsvorlage in der Übungsdatenbank. */
export interface Exercise {
  id: ID
  name: string
  category: CategoryKey
  description?: string
  equipment?: string
  notes?: string
  parameters: ExerciseParameter[] // Definition der flexiblen Parameter
  /**
   * Optionale Gruppierung für zukünftige Übungsvariationen (Feature 6, Vorbereitung).
   * Übungen mit gleicher groupId gehören zusammen (z.B. "Squats" -> Full/Box/Pin).
   * Wird aktuell NICHT über die UI gesetzt; Übungen funktionieren unabhängig davon.
   */
  groupId?: ID
  groupName?: string
  createdAt: number
  updatedAt: number
}

/**
 * Benutzerdefinierte Trainingsart / Trainingsfokus (Feature 1).
 * Unabhängig von der Kategorie. Der Nutzer legt diese selbst an.
 * Eine optionale Kategorie-Bindung erlaubt gefilterte Vorschläge, ist aber nicht zwingend.
 */
export interface TrainingType {
  id: ID
  name: string
  category?: CategoryKey // optionale Zuordnung zu einer Kategorie
  createdAt: number
  updatedAt: number
}

/**
 * Ein Satz einer Übung innerhalb eines Trainings (Feature 5).
 * Enthält die konkreten Werte der Parameter für genau diesen Satz.
 */
export interface ExerciseSet {
  id: ID
  values: ParameterValue[]
}

/**
 * Abschnitt einer Trainingsvorlage/-planung (Feature 4), z.B. Warm-up, Hauptteil.
 * Übungen werden Abschnitten über WorkoutExercise.sectionId zugeordnet.
 */
export interface WorkoutSection {
  id: ID
  name: string
}

/**
 * Konkreter Wert eines Parameters innerhalb einer Trainingseinheit.
 * Verweist per paramId auf die Parameterdefinition, speichert aber Name/Typ
 * als Kopie, damit das Protokoll unabhängig von späteren Vorlagenänderungen bleibt.
 */
export interface ParameterValue {
  paramId: ID
  name: string
  type: ParameterType
  unit?: string
  value: string
  /**
   * Auswahloptionen (nur bei type === 'select'), als Kopie aus der
   * Parameterdefinition. Dadurch kann beim Training ein echtes Dropdown
   * angezeigt werden, auch unabhängig von späteren Vorlagenänderungen.
   * Bei Altdaten fehlend -> Eingabe fällt dann auf ein Freitextfeld zurück.
   */
  options?: string[]
}

/**
 * Eine Übung als Teil einer Trainingseinheit. Enthält eine KOPIE der
 * relevanten Übungsdaten, damit die Einheit unabhängig von der Übungsvorlage bleibt.
 */
export interface WorkoutExercise {
  id: ID // eindeutige Position-ID innerhalb der Einheit
  exerciseId: ID // Referenz auf Ursprungsübung (nur informativ)
  name: string
  category: CategoryKey
  description?: string
  equipment?: string
  notes?: string
  /**
   * Zielwerte, wenn alle Sätze gleich sind bzw. kein Satzsystem genutzt wird.
   * Bleibt aus Abwärtskompatibilität erhalten: Bestandsübungen ohne `sets`
   * verwenden ausschließlich dieses Feld.
   */
  values: ParameterValue[]
  /**
   * Satzsystem (Feature 5), optional.
   * setCount: Anzahl der Sätze (Standard 1, wenn nicht gesetzt).
   * perSetParamIds: Parameter-IDs, die PRO SATZ variieren. Alle übrigen Parameter
   *   sind für alle Sätze gleich und werden aus `values` übernommen.
   * sets: konkrete Werte je Satz NUR für die perSet-Parameter.
   */
  setCount?: number
  perSetParamIds?: ID[]
  sets?: ExerciseSet[]
  /** Zuordnung zu einem Abschnitt (Feature 4), optional. */
  sectionId?: ID
  /**
   * Zielgewicht (100-%-Wert) für die Gym-Progression (Etappe 4), optional.
   * Dient als Basis für die Prozent-Berechnung beim Einplanen einer Serie.
   */
  targetValue?: number
  /**
   * Ob die Schema-Intensität auf diese Übung angewendet wird (Etappe 4).
   * Bei Olympic Lifts i.d.R. false (Technik-/Geschwindigkeitsarbeit).
   * Fehlend -> wie true behandelt, sofern ein targetValue gesetzt ist.
   */
  applyIntensity?: boolean
}

/** Trainingseinheit-Vorlage (wiederverwendbar, beliebig oft planbar). */
export interface WorkoutTemplate {
  id: ID
  title: string
  category: CategoryKey
  /** Optionale Trainingsart/Fokus (Feature 1). Verweist auf TrainingType.id. */
  trainingTypeId?: ID
  description?: string
  notes?: string
  /** Optionale Abschnitte (Feature 4). Leer/fehlend = ohne Abschnitte trainieren. */
  sections?: WorkoutSection[]
  exercises: WorkoutExercise[]
  createdAt: number
  updatedAt: number
}

/**
 * Geplante Trainingseinheit im Wochenplan.
 * Besitzt eine EIGENE Kopie der Übungen/Werte. Änderungen hier verändern
 * NICHT die Vorlage und umgekehrt.
 */
export interface ScheduledWorkout {
  id: ID
  templateId?: ID // Herkunft (nur informativ, optional)
  title: string
  category: CategoryKey
  /** Optionale Trainingsart/Fokus (Feature 1), als eigene Kopie der Vorlage. */
  trainingTypeId?: ID
  description?: string
  notes?: string
  /** Optionale Abschnitte (Feature 4), eigene Kopie aus der Vorlage. */
  sections?: WorkoutSection[]
  exercises: WorkoutExercise[] // eigene Kopie der Zielwerte
  date: string // ISO-Datum "YYYY-MM-DD"
  time?: string // "HH:MM" optional
  durationMin?: number // optionale Dauer in Minuten
  status: 'offen' | 'erledigt' | 'nicht_absolviert'
  logId?: ID // verknüpftes Protokoll, falls abgeschlossen
  /** Herkunft aus einer Progressions-Serie (Etappe 4), optional. */
  programId?: ID
  stageId?: ID
  stageLabel?: string
  createdAt: number
  updatedAt: number
}

/**
 * Trainingsprotokoll einer abgeschlossenen Einheit.
 * Enthält geplante UND tatsächliche Werte als eigenständige Kopie.
 * Spätere Vorlagenänderungen beeinflussen dieses Protokoll nicht.
 */
export interface WorkoutLog {
  id: ID
  scheduledId: ID
  title: string
  category: CategoryKey
  /** Optionale Trainingsart/Fokus zum Zeitpunkt des Abschlusses (Snapshot). */
  trainingTypeId?: ID
  date: string
  completedAt: number
  outcome: 'erledigt' | 'nicht_absolviert'
  note?: string
  // Snapshot der geplanten Werte + optionale tatsächliche Werte
  exercises: {
    name: string
    /**
     * Flache Werte-Snapshots. Bleiben aus Abwärtskompatibilität erhalten und
     * dienen als Fallback für Altprotokolle ohne Satz-Snapshot.
     */
    planned: ParameterValue[]
    actual: ParameterValue[]
    /**
     * Vollständige Satz-Snapshots (Trainingshistorie-Feature), optional.
     * Enthalten setCount/perSetParamIds/sets und erlauben die exakte
     * Satz-für-Satz-Wiedergabe von Plan und Ist. Ältere Protokolle haben
     * diese Felder nicht -> Anzeige fällt dann auf planned/actual zurück.
     */
    plannedExercise?: WorkoutExercise
    actualExercise?: WorkoutExercise
  }[]
}

// ---------- Phasen & Termine (Etappe 2) ----------

/**
 * Trainingsphase mit Zeitraum, Farbe und Schwerpunkt.
 * `weeklyTarget` (Etappe 3) ordnet je Trainingsart-ID ein Wochensoll zu
 * (darf Bruchzahlen enthalten, Bedeutung: "X-mal in N Wochen").
 */
export interface Phase {
  id: ID
  name: string
  start: string // ISO "YYYY-MM-DD"
  end: string // ISO "YYYY-MM-DD"
  color?: string
  focus?: string
  status: 'skizze' | 'ausgearbeitet'
  notes?: string
  weeklyTarget?: Record<ID, number>
  createdAt: number
  updatedAt: number
}

export type EventType = 'wettkampf' | 'test' | 'trainingslager'

/** Termin im Trainingsjahr (Wettkampf, Test, Trainingslager). */
export interface TrainingEvent {
  id: ID
  type: EventType
  title: string
  date: string // ISO "YYYY-MM-DD" (Beginn)
  endDate?: string // ISO, optional für mehrtägige Termine
  notes?: string
  createdAt: number
  updatedAt: number
}

// ---------- Wochensoll-Override (Etappe 3) ----------

/**
 * Optionaler Wochen-Override des Phasensolls. Gilt für die Woche ab `weekMonday`
 * (ISO-Montag). Ersetzt für diese eine Woche das `weeklyTarget` der Phase.
 * id = `${phaseId}:${weekMonday}` für Idempotenz.
 */
export interface WeekOverride {
  id: ID
  phaseId: ID
  weekMonday: string // ISO-Datum des Montags
  weeklyTarget: Record<ID, number>
}

// ---------- Gym-Progression (Etappe 4) ----------

/** Steuerungsmodus einer Progressionsstufe. */
export type IntensityMode = 'prozent' | 'rir'

/** Eine Stufe eines Progressionsschemas (z.B. A1 = 60 %). */
export interface ProgramStage {
  id: ID
  label: string // "A1", "A2", ...
  mode: IntensityMode
  value: number // Prozent (60) oder RIR (3)
  setCount?: number // optional abweichende Satzzahl
  reps?: string // optional abweichendes Wdh.-Schema, z.B. "8-6-4"
}

/** Progressionsschema (geordnete Stufenliste). */
export interface Program {
  id: ID
  name: string
  stages: ProgramStage[]
  createdAt: number
  updatedAt: number
}

// ---------- Ziele & Messungen (Etappe 5) ----------

export type GoalKind = 'ergebnis' | 'training'
export type GoalStatus = 'offen' | 'erreicht' | 'verworfen'

/** Ergebnis- oder Trainingsziel mit Werten und Termin. */
export interface Goal {
  id: ID
  title: string
  kind: GoalKind
  unit?: string // cm, kg, Platz, ...
  startValue?: number
  targetValue?: number
  stepValue?: number // Etappenwert
  dueDate?: string // ISO
  phaseId?: ID
  status: GoalStatus
  notes?: string
  createdAt: number
  updatedAt: number
}

/** Einzelne Messung zu einem Ziel. */
export interface GoalEntry {
  id: ID
  goalId: ID
  date: string // ISO
  value?: number
  attempts?: number // Versuche
  successes?: number // Erfolge -> Erfolgsquote
  note?: string
  createdAt: number
}
