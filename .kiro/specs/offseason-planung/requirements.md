# Requirements — Offseason-Planung (Train-ON V2)

## Kontext

Nico ist Fahrradtrial-Profi (Weltrangliste Platz 12). Die App „Train-ON" plant
und trackt bisher einzelne Einheiten. Fehlend sind drei strukturelle Ebenen:
Phasen, Wochensoll/Ist und ein Gym-Progressionsschema, plus ein Schnell-Tracking
für Nebentrainings. Dieses Dokument hält die abgestimmten Anforderungen fest.

## Grundprinzipien (unverändert, dürfen nicht aufgeweicht werden)

- Lokal und offline, kein Account, kein Server (IndexedDB über Dexie).
- Snapshot-Prinzip: geplante Einheiten und Protokolle sind unabhängige Kopien.
  Spätere Anpassungen an Vorlagen/Zielen ändern NIE die Historie.
- Freie, benutzerdefinierte Parameter pro Übung bleiben erhalten.
- Kategorien und Trainingsarten bleiben benutzerdefiniert (nichts wird erzwungen).
- Additive, minimal-invasive Änderungen. Bestehende Daten bleiben gültig.

## Drei Detailtiefen des Trainings (Leitidee)

1. Gym — vollständig durchgeplant (Übungen, Sätze, Wdh., Gewicht, Intensität),
   mit Serien-Progression. Einziger Bereich mit echter Progressionslogik.
2. Trial — nur Pensum-Steuerung ("Technikeinheit" reicht); detaillierte Planung
   bleibt optional möglich (wie bisher), ist aber nicht Pflicht.
3. Sonstiges (Lauf, Skitour, Mobility …) — nur schnelles Tracking, kein Ausplanen.

## Entschiedene Design-Festlegungen (aus Rückfragen C1–C7, R1–R3)

- Gym-Steuerung: Modus Prozent ODER RIR, pro Vorlage/Übung wählbar. Default RIR.
- Nur EIN Intensitätswert pro Übung, frei beschreibbar (kein zweites Feld).
- Wochensoll pro Phase, optional pro Woche überschreibbar.
- Zähl-Typen für Soll/Ist: Trial Technik, Trial Power, Trial Ausdauer, Gym,
  Ausdauer, Sonstiges — abgebildet über die bestehende Tabelle `trainingTypes`.
- Bruchzahlen im Soll bedeuten "X-mal in N Wochen" (0,5 = alle 2 Wochen,
  0,3 ≈ alle 3 Wochen, 2,5 = abwechselnd 2 bzw. 3). Anzeige als rollierendes
  Fenster mit Klartext.
- Progressionsstufe klebt an der einzelnen Einheit; kein automatisches Nachrücken.
- Keine Gewichts-Rundung: berechneten Wert eintragen, Nutzer passt manuell an.
- Status existiert bereits: ScheduledWorkout.status = offen | erledigt |
  nicht_absolviert. "Neu berechnen" betrifft nur status === 'offen'.
- Schnell-Tracking: jede Trainingsart möglich, Datum = heute vorbelegt, alle
  Felder optional, Notiz dabei, landet direkt als erledigt in der Historie.

## Etappe 1 — Schnell-Tracking "Sonstiges" (und spontane Einheiten)

**Als** Nico **möchte ich** ein spontanes Training in wenigen Sekunden erfassen,
**damit** Nebentrainings (Lauf, Skitour, Mobility) und spontane Trial/Gym-Einheiten
ohne Planungsumweg in meiner Historie landen.

Akzeptanzkriterien:
1. WENN ich "Schnell erfassen" öffne, DANN ist das Datum auf heute vorbelegt.
2. Ich kann eine beliebige Trainingsart wählen (nicht nur Ausdauer/Sonstiges).
3. Felder Dauer (min), Distanz (km) und Notiz sind vorhanden und ALLE optional.
4. WENN ich speichere, DANN entsteht eine erledigte Einheit (Scheduled + Log),
   die in Historie und Wochensoll mitzählt.
5. Der Vorgang braucht keine Vorlage und keinen Abschließen-Dialog.

## Etappe 2 — Phasen, Termine, Dashboard-Rahmen

**Als** Nico **möchte ich** meine Offseason in Phasen mit Terminen gliedern,
**damit** ich jederzeit sehe, in welcher Phase/Woche ich bin und wie lange bis
zum nächsten Wettkampf.

Akzeptanzkriterien:
1. Ich kann Phasen anlegen (Name, Start, Ende, Farbe, Schwerpunkt-Text, Status
   Skizze|ausgearbeitet, Notizen) und bearbeiten/löschen.
2. Ich kann Termine anlegen (Typ Wettkampf|Test|Trainingslager, Datum, Dauer).
3. Im Wochenplan erscheint ein farbiges Phasenband mit Name und "Woche X von Y".
4. Das Dashboard zeigt aktuelle Phase, aktuelle Woche der Phase und Tage bis zum
   nächsten Wettkampf.
5. Eine Zeitleiste über die Offseason zeigt Phasen und Termine im Überblick.
6. WENN ich eine Phase zeitlich verschiebe, DANN fragt die App, ob offene
   Einheiten (status === 'offen') im Phasenzeitraum mitwandern sollen.

## Etappe 3 — Wochensoll / Ist

**Als** Nico **möchte ich** pro Phase ein Wochensoll je Trainingsart festlegen
**und** den Ist-Stand der aktuellen Woche sehen, **damit** ich mein Pensum steuere
(entspricht meinem bewährten 3+1-Modulprinzip).

Akzeptanzkriterien:
1. Eine Phase hat ein Wochensoll je Trainingsart (z. B. Trial Technik 2,5;
   Trial Power 2; Gym 2; …), optional pro Woche überschreibbar.
2. Der Ist-Wert einer Woche wird aus den Einheiten dieser Woche je Trainingsart
   abgeleitet (erledigte zählen; Umgang mit offenen wird im Design festgelegt).
3. Bruchzahlen werden als "X-mal in N Wochen" über ein rollierendes Fenster
   dargestellt und als erfüllt markiert, sobald im Fenster genug Einheiten sind.
4. Soll/Ist ist pro Woche sichtbar (z. B. "Trial Technik 2/2,5").

## Etappe 4 — Gym-Progressionsschema + Serien

**Als** Nico **möchte ich** Gym-Vorlagen mit Zielwerten und ein Progressions-
schema (A1..A4 über Prozent oder RIR) definieren und als Serie einplanen,
**damit** ich eine ganze Gym-Progression auf einmal anlege und wenig Zeit verliere.

Akzeptanzkriterien:
1. Neue Tabelle `programs`: Name + geordnete Liste von Stufen. Jede Stufe:
   Bezeichnung (A1, A2 …), Modus Prozent|RIR, Wert (z. B. 60 % oder RIR 3),
   optional abweichende Satz-/Wiederholungszahlen.
2. In der Gym-Vorlage trägt man je Übung einen Zielwert (100-%-Wert) ein plus
   "Intensität anwenden: ja|nein" (Olympic Lifts: nein).
3. Beim Einplanen wählt man Vorlage + Schema + Stufe. Bei Prozent-Stufen wird
   Gewicht = Zielwert × Prozent OHNE Rundung geschrieben. Bei RIR-Stufen wird
   die RIR als Hinweis angezeigt; Gewicht bleibt Richtwert/leer.
4. Der Titel entsteht automatisch (z. B. "Gym A · Stufe 2/4").
5. "Serie einplanen": Dialog mit Vorlage(n), Schema, Startdatum, Wochentagen —
   legt alle Einheiten der Serie auf einmal an; danach einzeln verschiebbar.
6. Die Stufe klebt an der Einheit; Verschieben/Auslassen ändert die Progression
   nicht; kein Nachrücken.
7. "Offene Einheiten neu berechnen": Ändert man den Zielwert, werden nur
   Einheiten mit status === 'offen' angepasst; erledigte und Protokolle nie.
8. Default-Modus für neue Schemata/Übungen ist RIR.

## Etappe 5 — Ziele + Messungen

**Als** Nico **möchte ich** Ergebnis- und Trainingsziele mit Werten und Terminen
führen und Messungen erfassen, **damit** ich meinen Fortschritt sehe.

Akzeptanzkriterien:
1. Neue Tabelle `goals`: Titel, Typ Ergebnis|Training, Einheit (cm/kg/Platz/…),
   Startwert, Zielwert, optional Etappenwert, Zieltermin, optionale Phase, Status.
2. Neue Tabelle `goalEntries`: Datum, Wert, Versuche, Erfolge, Notiz.
3. Anzeige: Fortschrittsbalken Start→Ziel, Diagramm der Messungen, Tage bis Termin.
4. Für "sicher (4/5)"-Ziele zeigt die App die Erfolgsquote statt nur den Bestwert.
5. WENN eine Einheit mit Max-Versuche-artigen Werten abgeschlossen wird, DANN
   bietet die App optional an, den Höchstwert als Messung einem Ziel zuzuordnen.

## Nicht-Ziele (bewusst ausgeschlossen)

- Keine Server-/Cloud-Funktionen, kein Login.
- Keine Gewichts-Rundungslogik.
- Keine automatische Umstrukturierung bestehender Daten.
- Saison-Planung (nach 21.03.) ist nicht Teil dieser Spec.

## Dauer-Konventionen für Musterdaten (ab V1.6, verbindlich)

Diese Regeln gelten für jede künftige Generierung von `src/data/demoData.ts`
(Skript: `scripts/genDemo.mjs`):

1. Die Musterdaten müssen stets zur aktuellen App-Version (Schema/Features) und
   zu Nicos beschriebener Trainingsstruktur passen. Bei Änderungen am Datenmodell
   oder an der Trainingsbeschreibung werden die Musterdaten mit nachgezogen.
2. Zwei Gym-Einheiten liegen mindestens 3 Tage auseinander.
3. Alle 3–5 Tage steht ein kompletter Restday ohne Einheit (höchstens ein
   lockerer Lauf oder Mobility ist erlaubt).
