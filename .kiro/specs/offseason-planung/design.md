# Design — Offseason-Planung (Train-ON V2)

## Überblick

Fünf additive Etappen auf dem bestehenden React + TypeScript + Dexie Stack.
Jede Etappe ist eigenständig lauffähig, baufähig (tsc + vite clean) und wird
einzeln committet/gepusht. Keine Breaking Changes am bestehenden Datenmodell;
neue Tabellen werden über eine neue Dexie-Version additiv ergänzt.

## Bestehendes, das wiederverwendet wird

- `db.ts`: Dexie-Klasse, aktuell Schema-Version 3 (exercises, templates,
  scheduled, logs, trainingTypes, categories). Neue Tabellen => Version 4+.
- `ScheduledWorkout.status` ('offen' | 'erledigt' | 'nicht_absolviert') steuert,
  was "neu berechnen" anfassen darf.
- `TrainingType` (Tabelle `trainingTypes`) ist die Zähl-Einheit fürs Wochensoll.
- `api.ts`: completeWorkout, listLogs, moveScheduled, deleteScheduled etc.
- `backup.ts`: BackupData + importBackup — muss pro neuer Tabelle erweitert
  werden (export/import/replace), Version hochzählen.
- `WeekPlan.tsx`: Wochenansicht (Phasenband + Soll/Ist andocken).
- Dexie-Transaktionen mit >5 Tabellen MÜSSEN die Array-Form nutzen:
  `db.transaction('rw', [t1, t2, ...], cb)` (typisierte Überladung endet bei 5).

## Datenmodell — neue Typen (types.ts)

```ts
// Etappe 2
export interface Phase {
  id: ID
  name: string
  start: string            // ISO "YYYY-MM-DD"
  end: string              // ISO
  color?: string
  focus?: string           // Schwerpunkt-Text
  status: 'skizze' | 'ausgearbeitet'
  notes?: string
  // Wochensoll je Trainingsart: trainingTypeId -> Soll (darf Bruch sein)
  weeklyTarget?: Record<ID, number>
  createdAt: number
  updatedAt: number
}

export type EventType = 'wettkampf' | 'test' | 'trainingslager'
export interface TrainingEvent {
  id: ID
  type: EventType
  title: string
  date: string             // ISO
  endDate?: string         // für mehrtägige (Trainingslager)
  notes?: string
  createdAt: number
  updatedAt: number
}

// Etappe 3: optionaler Wochen-Override, Schlüssel = Phase + Montag-ISO
export interface WeekOverride {
  id: ID                   // `${phaseId}:${weekMondayISO}`
  phaseId: ID
  weekMonday: string       // ISO Montag
  weeklyTarget: Record<ID, number>
}
```

```ts
// Etappe 4
export type IntensityMode = 'prozent' | 'rir'
export interface ProgramStage {
  id: ID
  label: string            // "A1", "A2", ...
  mode: IntensityMode
  value: number            // Prozent (60) oder RIR (3)
  setCount?: number        // optional abweichend
  reps?: string            // optional abweichend, z. B. "8-6-4"
}
export interface Program {
  id: ID
  name: string             // "Basis 8 Einheiten"
  stages: ProgramStage[]
  createdAt: number
  updatedAt: number
}

// Zielwert je Übung in einer Gym-Vorlage.
// Additiv an WorkoutExercise: targetValue?: number; applyIntensity?: boolean
// targetValue = 100-%-Wert; applyIntensity=false => OL-Lifts (keine %-Rechnung)

// Etappe 5
export type GoalKind = 'ergebnis' | 'training'
export interface Goal {
  id: ID
  title: string
  kind: GoalKind
  unit?: string            // cm, kg, Platz ...
  startValue?: number
  targetValue?: number
  stepValue?: number       // Etappenwert
  dueDate?: string
  phaseId?: ID
  status: 'offen' | 'erreicht' | 'verworfen'
  createdAt: number
  updatedAt: number
}
export interface GoalEntry {
  id: ID
  goalId: ID
  date: string
  value?: number
  attempts?: number        // Versuche
  successes?: number       // Erfolge -> Quote für "sicher 4/5"
  note?: string
}
```

## Dexie-Schema-Migrationen (additiv)

- Version 4: `phases: 'id, start, end, status'`, `events: 'id, date, type'`.
- Version 5: `programs: 'id, name'`, `weekOverrides: 'id, phaseId, weekMonday'`.
- Version 6: `goals: 'id, status, phaseId, dueDate'`, `goalEntries: 'id, goalId, date'`.
- Bestehende Stores bei jeder neuen Version unverändert mit deklarieren.
- Neue optionale Felder an WorkoutExercise (targetValue, applyIntensity) brauchen
  KEINE Migration (IndexedDB speichert beliebige Felder).

## Etappe 1 — Schnell-Tracking (Design)

- Komponente `QuickLog` (Modal), erreichbar per FAB/Button auf Dashboard und
  Wochenplan.
- Felder: Trainingsart (Select aller `trainingTypes`), Datum (default heute),
  Dauer (min), Distanz (km), Notiz. Distanz/Dauer als freie ParameterValues.
- api `quickLog(input)`: erzeugt ScheduledWorkout (status 'erledigt') + WorkoutLog
  (outcome 'erledigt') in EINER Array-Transaktion, Titel = Trainingsart-Name
  bzw. Kategorie. Kein Vorlagenbezug nötig.
- Zählt automatisch in Historie und (ab Etappe 3) ins Wochensoll.

## Etappe 3 — Soll/Ist-Berechnung (Design)

- `lib/weekTarget.ts`: reine Funktionen.
  - effectiveTarget(phase, weekMonday, overrides): Override vor Phasensoll.
  - istCount(scheduled[], weekMonday, trainingTypeId): zählt Einheiten der Woche.
  - Bruch-Logik: Soll t mit 0<t<1 => brauche 1 Einheit je round(1/t) Wochen;
    Fenster = letzte round(1/t) Wochen inkl. aktueller; erfüllt, wenn >=1 vorhanden.
    Für t>1 mit Nachkommateil (z. B. 2,5): floor(t) fix pro Woche + Bruchteil-Regel
    für die zusätzliche Einheit über das Fenster. Klartext-Anzeige begleitet jeden Wert.
- Offene vs. erledigte: Ist-Zähler zählt erledigte; optional zweiter "geplant"-Wert.
  Genaues Verhalten in Etappe 3 final entscheiden (Default: erledigte zählen).

## Etappe 4 — Progression (Design)

- `lib/progression.ts`:
  - computeWeight(targetValue, stage): bei mode 'prozent' => targetValue * value/100
    (KEINE Rundung); bei 'rir' => undefined (Gewicht bleibt leer/Richtwert),
    rir als Hinweis.
  - applyIntensity=false => Gewicht = targetValue unverändert (OL-Lifts).
- Serie einplanen: Dialog wählt Program + Vorlage(n) + Startdatum + Wochentage,
  erzeugt je Stufe eine ScheduledWorkout mit stageLabel im Titel und
  stageSnapshot an der Einheit (Stufe klebt an Einheit).
- `recalcOpen(templateId|programId)`: nur status==='offen' neu berechnen.

## Etappe 5 — Ziele (Design)

- `api` goals/goalEntries CRUD (Array-Transaktion).
- Fortschritt = (aktuellster Wert - start) / (ziel - start); Erfolgsquote =
  successes/attempts über Einträge.
- Beim completeWorkout optionaler Hook: Max-Wert erkannt => Vorschlag-Dialog
  "als Messung zu Ziel X übernehmen".

## Teststrategie

- Nach jeder Etappe: tsc (-p tsconfig.app.json --noEmit) EXIT=0 + vite build.
- Manueller Durchlauf im Dev-Server der jeweils neuen UI.
- Backup export->import (replace) nach Schema-Änderung verifizieren.
