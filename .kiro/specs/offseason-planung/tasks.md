# Tasks — Offseason-Planung (Train-ON V2)

Jede Etappe endet mit: tsc + vite build clean, commit, push.

## Etappe 1 — Schnell-Tracking (V1.5)

- [x] 1.1 `quickLog()` in api.ts (Scheduled 'erledigt' + Log in Array-Transaktion)
- [x] 1.2 `QuickLog`-Modal (Trainingsart, Datum=heute, Dauer, Distanz, Notiz; alle optional)
- [x] 1.3 Einstiegspunkt auf Dashboard + Wochenplan
- [x] 1.4 Build (tsc+vite) prüfen, commit, push

## Etappe 2 — Phasen, Termine, Dashboard (V1.6)

- [x] 2.1 Typen Phase + TrainingEvent (types.ts)
- [x] 2.2 Dexie Version 4: phases, events; backup.ts erweitern (export/import/replace)
- [x] 2.3 api: CRUD für phases + events
- [x] 2.4 Seite Phasen verwalten (Liste, Editor) + Route
- [x] 2.5 Termine verwalten (im Phasen-/eigenen Bereich)
- [x] 2.6 Phasenband im Wochenplan ("Woche X von Y", Farbe)
- [x] 2.7 Dashboard: aktuelle Phase/Woche + Tage bis nächstem Wettkampf
- [x] 2.8 Zeitleiste über die Offseason (Phasen + Termine)
- [x] 2.9 Phase verschieben -> offene Einheiten optional mitwandern
- [x] 2.10 Build, commit, push

## Etappe 3 — Wochensoll/Ist (V1.7)

- [x] 3.1 Typ WeekOverride; Dexie Version 5 (weekOverrides) + backup
- [x] 3.2 weeklyTarget-Editor je Phase (je Trainingsart) + optionaler Wochen-Override
- [x] 3.3 lib/weekTarget.ts (effectiveTarget, istCount, Bruch-Fensterlogik)
- [x] 3.4 Soll/Ist-Anzeige im Wochenplan (z. B. "Trial Technik 2/2,5" + Klartext)
- [x] 3.5 Build, commit, push

## Etappe 4 — Gym-Progression + Serien (V1.8)

- [x] 4.1 Typen Program/ProgramStage + WorkoutExercise.targetValue/applyIntensity
- [x] 4.2 Dexie Version 6: programs; backup erweitern
- [x] 4.3 api: CRUD programs
- [x] 4.4 Programm-Editor (Stufen A1..An, Modus Prozent|RIR, Default RIR)
- [x] 4.5 Gym-Vorlage: Zielwert + "Intensität anwenden" je Übung
- [x] 4.6 lib/progression.ts (computeWeight, keine Rundung, OL-Ausnahme)
- [x] 4.7 Einplanen mit Schema+Stufe (Titel "Gym A · Stufe 2/4", Stufe an Einheit)
- [x] 4.8 "Serie einplanen" (Vorlage, Schema, Startdatum, Abstand)
- [x] 4.9 "Offene Einheiten neu berechnen" (nur status==='offen')
- [x] 4.10 Build, commit, push

## Etappe 5 — Ziele + Messungen (V1.9)

- [x] 5.1 Typen Goal + GoalEntry; Dexie Version 7 (goals, goalEntries) + backup
- [x] 5.2 api: CRUD goals + goalEntries
- [x] 5.3 Ziele-Seite (Liste, Editor, Fortschrittsbalken, Tage bis Termin) + Route
- [x] 5.4 Messungen erfassen + Erfolgsquote für "sicher 4/5"
- [ ] 5.5 Hook beim Abschließen: Max-Wert -> Vorschlag als Messung (zurückgestellt, optional)
- [x] 5.6 Build, commit, push
