# Tasks — Offseason-Planung (Train-ON V2)

Jede Etappe endet mit: tsc + vite build clean, commit, push.

## Etappe 1 — Schnell-Tracking (V1.5)

- [ ] 1.1 `quickLog()` in api.ts (Scheduled 'erledigt' + Log in Array-Transaktion)
- [ ] 1.2 `QuickLog`-Modal (Trainingsart, Datum=heute, Dauer, Distanz, Notiz; alle optional)
- [ ] 1.3 Einstiegspunkt auf Dashboard + Wochenplan
- [ ] 1.4 Build (tsc+vite) prüfen, commit, push

## Etappe 2 — Phasen, Termine, Dashboard (V1.6)

- [ ] 2.1 Typen Phase + TrainingEvent (types.ts)
- [ ] 2.2 Dexie Version 4: phases, events; backup.ts erweitern (export/import/replace)
- [ ] 2.3 api: CRUD für phases + events
- [ ] 2.4 Seite Phasen verwalten (Liste, Editor) + Route
- [ ] 2.5 Termine verwalten (im Phasen-/eigenen Bereich)
- [ ] 2.6 Phasenband im Wochenplan ("Woche X von Y", Farbe)
- [ ] 2.7 Dashboard: aktuelle Phase/Woche + Tage bis nächstem Wettkampf
- [ ] 2.8 Zeitleiste über die Offseason (Phasen + Termine)
- [ ] 2.9 Phase verschieben -> offene Einheiten optional mitwandern
- [ ] 2.10 Build, commit, push

## Etappe 3 — Wochensoll/Ist (V1.7)

- [ ] 3.1 Typ WeekOverride; Dexie Version 5 (weekOverrides) + backup
- [ ] 3.2 weeklyTarget-Editor je Phase (je Trainingsart) + optionaler Wochen-Override
- [ ] 3.3 lib/weekTarget.ts (effectiveTarget, istCount, Bruch-Fensterlogik)
- [ ] 3.4 Soll/Ist-Anzeige im Wochenplan (z. B. "Trial Technik 2/2,5" + Klartext)
- [ ] 3.5 Build, commit, push

## Etappe 4 — Gym-Progression + Serien (V1.8)

- [ ] 4.1 Typen Program/ProgramStage + WorkoutExercise.targetValue/applyIntensity
- [ ] 4.2 Dexie Version 5/6: programs; backup erweitern
- [ ] 4.3 api: CRUD programs
- [ ] 4.4 Programm-Editor (Stufen A1..An, Modus Prozent|RIR, Default RIR)
- [ ] 4.5 Gym-Vorlage: Zielwert + "Intensität anwenden" je Übung
- [ ] 4.6 lib/progression.ts (computeWeight, keine Rundung, OL-Ausnahme)
- [ ] 4.7 Einplanen mit Schema+Stufe (Titel "Gym A · Stufe 2/4", Stufe an Einheit)
- [ ] 4.8 "Serie einplanen" (Vorlagen, Schema, Startdatum, Wochentage)
- [ ] 4.9 "Offene Einheiten neu berechnen" (nur status==='offen')
- [ ] 4.10 Build, commit, push

## Etappe 5 — Ziele + Messungen (V1.9)

- [ ] 5.1 Typen Goal + GoalEntry; Dexie Version 6 (goals, goalEntries) + backup
- [ ] 5.2 api: CRUD goals + goalEntries
- [ ] 5.3 Ziele-Seite (Liste, Editor, Fortschrittsbalken, Tage bis Termin) + Route
- [ ] 5.4 Messungen erfassen + Diagramm; Erfolgsquote für "sicher 4/5"
- [ ] 5.5 Hook beim Abschließen: Max-Wert -> Vorschlag als Messung
- [ ] 5.6 Build, commit, push
