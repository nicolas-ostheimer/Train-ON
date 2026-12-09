// Generator für den Musterdatensatz "Nicos Offseason".
// Erzeugt src/data/demoData.ts (JSON als escaptes String-Literal).
// Lauf: node scripts/genDemo.mjs
import { writeFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'

const uid = () => randomUUID()
const TS = Date.parse('2026-11-09T08:00:00.000Z')
let tick = 0
const stamp = () => TS + tick++ * 1000

// ---- Helfer für Parameterdefinitionen ----
const pText = (name, unit) => ({ id: uid(), name, type: 'text', unit: unit ?? '' })
const pNum = (name, unit) => ({ id: uid(), name, type: 'number', unit: unit ?? '' })

// ---------- Kategorien (wie DEFAULT_CATEGORIES) ----------
const categories = [
  { key: 'trial', label: 'Trial', color: '#ff7a1a', order: 0 },
  { key: 'gym', label: 'Gym', color: '#6fb3ff', order: 1 },
  { key: 'ausdauer', label: 'Ausdauer', color: '#5fd089', order: 2 },
  { key: 'sonstiges', label: 'Sonstiges', order: 3 },
]

// ---------- Trainingsarten ----------
const tt = (name, category) => ({ id: uid(), name, category, createdAt: stamp(), updatedAt: stamp() })
const ttTechnik = tt('Trial Technik', 'trial')
const ttPower = tt('Trial Power', 'trial')
const ttAusdauerTrial = tt('Trial Ausdauer', 'trial')
const ttFrei = tt('Trial (frei)', 'trial')
const ttGym = tt('Gym', 'gym')
const ttAusdauer = tt('Ausdauer', 'ausdauer')
const ttSonstiges = tt('Sonstiges', 'sonstiges')
const trainingTypes = [ttTechnik, ttPower, ttAusdauerTrial, ttFrei, ttGym, ttAusdauer, ttSonstiges]

// ---------- Übungen ----------
const ex = (name, category, params, extra = {}) => ({
  id: uid(),
  name,
  category,
  description: extra.description,
  equipment: extra.equipment,
  parameters: params,
  createdAt: stamp(),
  updatedAt: stamp(),
})

// Gym: 6 generische Übungen
const exWeightlifting = ex('Weightlifting', 'gym', [pText('Übung'), pNum('Wiederholungen'), pNum('Gewicht', 'kg'), pNum('Intensität', '%')], { equipment: 'Langhantel' })
const exKraft = ex('Kraftübung', 'gym', [pText('Übung'), pNum('Wiederholungen'), pNum('Gewicht', 'kg'), pNum('Intensität', '%')])
const exPlyo = ex('Plyo-Übung', 'gym', [pText('Übung'), pNum('Wiederholungen'), pNum('Höhe/Weite', 'cm'), pNum('Intensität', '%')])
const exStabi = ex('Stabi-Zirkel', 'gym', [pText('Beschreibung')])
const exCore = ex('Core-Zirkel', 'gym', [pText('Beschreibung')])
const exWarmup = ex('Warmup', 'gym', [])

// Trial
const exTechnik = ex('Techniktraining', 'trial', [pText('Fokus')], { equipment: 'Bike', description: 'Fahrtechnik, Balance, komplexe Moves.' })
const exPower = ex('Powertraining', 'trial', [pText('Fokus')], { equipment: 'Bike', description: 'Höhe/Weite mit sauberen Power-Moves.' })
const exSektionen = ex('Sektionstraining', 'trial', [pText('Fokus')], { equipment: 'Bike', description: 'Mehrere Sektoren am Stück, Wettkampfnähe.' })
const exTrialFrei = ex('Trial Training', 'trial', [pText('Inhalt')], { equipment: 'Bike', description: 'Freies Trial-Training.' })
const exMaxVersuche = ex('Max-Versuche', 'trial', [pText('Technik'), pNum('Versuche'), pNum('Erfolge'), pNum('Höhe/Distanz', 'cm')], { equipment: 'Bike' })

// Ausdauer / Sonstiges
const exLauf = ex('Lauf', 'ausdauer', [pNum('Distanz', 'km'), pNum('Zeit', 'min')])
const exSkitour = ex('Skitour', 'ausdauer', [pNum('Dauer', 'min'), pNum('Höhenmeter', 'm')])
const exSkifahren = ex('Skifahren', 'sonstiges', [pNum('Dauer', 'min')])
const exHomeworkout = ex('Homeworkout', 'gym', [pText('Inhalt')], { description: 'Stabi & Core zu Hause.' })

const exercises = [
  exWeightlifting, exKraft, exPlyo, exStabi, exCore, exWarmup,
  exTechnik, exPower, exSektionen, exTrialFrei, exMaxVersuche,
  exLauf, exSkitour, exSkifahren, exHomeworkout,
]

// ---- Werte-Helfer: baut ParameterValue-Liste aus Übungsdef + Werten (nach Param-Name) ----
function values(def, byName) {
  return def.parameters.map((p) => ({
    paramId: p.id,
    name: p.name,
    type: p.type,
    unit: p.unit,
    value: byName[p.name] != null ? String(byName[p.name]) : '',
  }))
}

// Einfache WorkoutExercise (keine Satz-Variation)
function we(def, byName, opts = {}) {
  return {
    id: uid(),
    exerciseId: def.id,
    name: def.name,
    category: def.category,
    description: def.description,
    equipment: def.equipment,
    values: values(def, byName),
    setCount: opts.setCount ?? 1,
    perSetParamIds: [],
    sets: [],
  }
}

// WorkoutExercise mit Sätzen: setsRows = Array von byName-Objekten (ein Objekt je Satz),
// perSet = Namen der Parameter, die pro Satz variieren.
function weSets(def, baseByName, setsRows, perSet) {
  const base = we(def, baseByName, { setCount: setsRows.length })
  const perSetParamIds = def.parameters.filter((p) => perSet.includes(p.name)).map((p) => p.id)
  base.perSetParamIds = perSetParamIds
  base.sets = setsRows.map((row) => ({ id: uid(), values: values(def, { ...baseByName, ...row }) }))
  return base
}

// ---- Scheduled + Log Builder ----
const scheduled = []
const logs = []

// Erledigte Einheit (Historie): erzeugt Scheduled (status erledigt) + Log.
function done({ date, title, category, trainingTypeId, exercises: exs = [], durationMin, note }) {
  const sid = uid()
  const lid = uid()
  const sw = {
    id: sid,
    title,
    category,
    trainingTypeId,
    notes: note,
    exercises: exs,
    date,
    durationMin,
    status: 'erledigt',
    logId: lid,
    createdAt: stamp(),
    updatedAt: stamp(),
  }
  const log = {
    id: lid,
    scheduledId: sid,
    title,
    category,
    trainingTypeId,
    date,
    completedAt: stamp(),
    outcome: 'erledigt',
    note,
    exercises: exs.map((e) => ({
      name: e.name,
      planned: JSON.parse(JSON.stringify(e.values)),
      actual: JSON.parse(JSON.stringify(e.values)),
      plannedExercise: JSON.parse(JSON.stringify(e)),
      actualExercise: JSON.parse(JSON.stringify(e)),
    })),
  }
  scheduled.push(sw)
  logs.push(log)
}

// Offene, geplante Einheit (Zukunft).
function plan({ date, title, category, trainingTypeId, exercises: exs = [], durationMin }) {
  scheduled.push({
    id: uid(),
    title,
    category,
    trainingTypeId,
    exercises: exs,
    date,
    durationMin,
    status: 'offen',
    createdAt: stamp(),
    updatedAt: stamp(),
  })
}

// Dauer "h:mm" oder Minuten -> Minuten
const hm = (h, m = 0) => h * 60 + m

// ======================= HISTORIE (dokumentiert) =======================

// Gym-Übungs-Shortcuts für Sätze
const WL = (uebung, sets) => weSets(exWeightlifting, { 'Übung': uebung }, sets, ['Wiederholungen', 'Gewicht', 'Intensität'])
const KR = (uebung, sets) => weSets(exKraft, { 'Übung': uebung }, sets, ['Wiederholungen', 'Gewicht', 'Intensität'])
const row = (w, g, i) => ({ 'Wiederholungen': w, 'Gewicht': g, 'Intensität': i })
const warm = (min) => we(exWarmup, {})
const core = (txt = 'Core-Zirkel') => we(exCore, { 'Beschreibung': txt })
const stabi = (txt = 'Stabi-Zirkel') => we(exStabi, { 'Beschreibung': txt })
const trialFrei = (txt) => we(exTrialFrei, { 'Inhalt': txt ?? 'Freies Training' })
const lauf = (km) => we(exLauf, { 'Distanz': km })
const skitour = (min) => we(exSkitour, { 'Dauer': min })
const skifahren = (min) => we(exSkifahren, { 'Dauer': min })

// 21.11. Gym A (freies Comeback, 90-100%)
done({ date: '2026-11-21', title: 'Gym A', category: 'gym', trainingTypeId: ttGym.id, durationMin: 120, exercises: [
  warm(20),
  KR('Squat', [row(8, 60, 90), row(6, 80, 95), row(4, 100, 100)]),
  KR('RDL', [row(8, 70, 90), row(6, 80, 95), row(4, 90, 100)]),
  KR('Bench Press', [row(8, 60, 90), row(6, 70, 95), row(3, 80, 100)]),
  KR('Pull-up', [row(10, 8, 90), row(6, 12, 95), row(4, 16, 100)]),
  stabi(), core(),
], note: 'Freies Comeback-Training, Intensität 90-100%.' })
done({ date: '2026-11-21', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 80, exercises: [trialFrei()] })

// 22.11.
done({ date: '2026-11-22', title: 'Lauf', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 18, exercises: [lauf(3)] })
done({ date: '2026-11-22', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 120, exercises: [trialFrei()] })

// 23.11.
done({ date: '2026-11-23', title: 'Lauf', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 18, exercises: [lauf(3)] })
done({ date: '2026-11-23', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 120, exercises: [trialFrei()] })

// 25.11. Gym B1 (Ziel 60%, Snatch 50%)
done({ date: '2026-11-25', title: 'Gym B1', category: 'gym', trainingTypeId: ttGym.id, durationMin: 90, exercises: [
  warm(25),
  WL('Snatch', [row(3, 30, 50), row(3, 30, 50), row(3, 30, 50)]),
  KR('Bulgarian Split Squat', [row(8, 30, 80), row(6, 30, 60), row(4, 35, 60)]),
  KR('Hip Thruster', [row(8, 70, 70), row(6, 80, 80), row(4, 80, 60)]),
  KR('Shoulder Press', [row(8, 20, 60), row(6, 30, 70), row(4, 35, 60)]),
  KR('Brustgestütztes Rudern', [row(8, 20, 60), row(6, 30, 70), row(4, 35, 60)]),
  stabi(), core(),
], note: 'Ziel 60% (Snatch 50%), Gewicht teils Schätzung.' })
done({ date: '2026-11-25', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 120, exercises: [trialFrei()] })

// 26.-28.11. Trial
done({ date: '2026-11-26', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 70, exercises: [trialFrei()] })
done({ date: '2026-11-27', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 156, exercises: [trialFrei()] })
done({ date: '2026-11-28', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 105, exercises: [trialFrei()] })

// 29.11. Skitour
done({ date: '2026-11-29', title: 'Skitour', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 60, exercises: [skitour(60)] })

// 30.11. Gym A1 (Ziel 60%, Clean 50%, Pull-up Rechenfehler dokumentiert)
done({ date: '2026-11-30', title: 'Gym A1', category: 'gym', trainingTypeId: ttGym.id, durationMin: 110, exercises: [
  warm(20),
  WL('Clean', [row(3, 40, 50), row(3, 40, 50), row(3, 40, 50)]),
  KR('Squat', [row(8, 50, 60), row(6, 60, 60), row(4, 70, 60)]),
  KR('RDL', [row(8, 50, 60), row(6, 55, 60), row(4, 60, 60)]),
  KR('Bench Press', [row(8, 35, 60), row(6, 45, 60), row(3, 50, 60)]),
  KR('Pull-up', [row(8, 8, 90), row(6, 10, 90), row(4, 12, 90)]),
  stabi(), core(),
], note: 'Ziel 60% (Clean 50%). Pull-up: Körpergewicht 80kg nicht eingerechnet -> faktisch höher als 60%.' })
done({ date: '2026-11-30', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 110, exercises: [trialFrei()] })

// 1.12.
done({ date: '2026-12-01', title: 'Lauf', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 18, exercises: [lauf(3)] })
done({ date: '2026-12-01', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 90, exercises: [trialFrei()] })

// 2.12.
done({ date: '2026-12-02', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 90, exercises: [trialFrei()] })
done({ date: '2026-12-02', title: 'Lauf', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 18, exercises: [lauf(3)] })

// 4.12. Skitour
done({ date: '2026-12-04', title: 'Skitour', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 60, exercises: [skitour(60)] })

// 6.12. Trial
done({ date: '2026-12-06', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 120, exercises: [trialFrei()] })

// 7.12. Skifahren, Trial, Gym B2
done({ date: '2026-12-07', title: 'Skifahren', category: 'sonstiges', trainingTypeId: ttSonstiges.id, durationMin: 90, exercises: [skifahren(90)] })
done({ date: '2026-12-07', title: 'Trial Training', category: 'trial', trainingTypeId: ttFrei.id, durationMin: 80, exercises: [trialFrei()] })
done({ date: '2026-12-07', title: 'Gym B2', category: 'gym', trainingTypeId: ttGym.id, durationMin: 90, exercises: [
  WL('Snatch', [row(3, 50, 80), row(3, 50, 80), row(3, 50, 80)]),
  KR('Bulgarian Split Squat', [row(8, 30, 80), row(6, 40, 80), row(4, 45, 80)]),
  KR('Hip Thruster', [row(8, 80, 80), row(6, 90, 80), row(4, 100, 80)]),
  KR('Shoulder Press', [row(8, 30, 80), row(6, 40, 80), row(4, 45, 80)]),
  KR('Row', [row(8, 40, 80), row(6, 50, 80), row(4, 60, 80)]),
  core(),
], note: 'Ziel 80%.' })

// ======================= PHASEN & TERMINE =======================
const ph = (name, start, end, color, focus, status, notes) => ({
  id: uid(), name, start, end, color, focus, status, notes, createdAt: stamp(), updatedAt: stamp(),
})
const comeback = ph('Comeback & Basis', '2026-11-09', '2026-12-20', '#5fd089', 'Basis & Grundkraft, Wiedereinstieg nach Verletzung', 'ausgearbeitet', 'Trial 5x/Wo (2,5 Technik, 2 Power, 0,5 Sektionen), Gym 2x (Grundkraft 8-6-4), 1x Homeworkout, ~2x Ausdauer.')
// Wochensoll je Trainingsart (0,5 Sektionen = Trial Ausdauer alle 2 Wochen)
comeback.weeklyTarget = {
  [ttTechnik.id]: 2.5,
  [ttPower.id]: 2,
  [ttAusdauerTrial.id]: 0.5,
  [ttGym.id]: 2,
  [ttAusdauer.id]: 2,
}
const phases = [
  comeback,
  ph('Power', '2026-12-21', '2027-01-31', '#ff7a1a', 'Max-/Explosivkraft, OL-Rekorde (Snatch/Clean), Power-Moves', 'skizze', 'Wird am Ende der Basis-Phase ausgeplant.'),
  ph('Ausdauer', '2027-02-01', '2027-02-14', '#6fb3ff', 'Sektionsausdauer, Leistungskonstanz; Gym minimiert, mehr Stabi', 'skizze', 'Kurze Akzentphase (2 Wochen).'),
  ph('Wettkampfvorbereitung', '2027-02-15', '2027-03-21', '#c792ea', 'Peaking: kurze intensive Gym-Sessions, Plyo, evtl. Kontrast', 'skizze', 'Peaking bis zum ersten Wettkampf.'),
]

const events = [
  { id: uid(), type: 'wettkampf', title: 'Erster Wettkampf (Saisonstart)', date: '2027-03-21', notes: 'Voraussichtlicher erster Wettkampf der Saison.', createdAt: stamp(), updatedAt: stamp() },
]

// ======================= ZUKUNFT: Comeback & Basis bis 20.12. =======================
// Gym-Zielgewichte (100%) laut Plan:
//  Gym A: Clean 3x3 @80 | Squat 8-6-4 80-95-110 | RDL 80-90-100 | Bench 60-70-80 | Pull-up +12/+16/+18
//  Gym B: Snatch 3x3 @60 | Bulgarian SS 40-50-60 | Hip Thruster 90-100-110 | Shoulder Press 35-45-55 | Row 35-45-60
// Rampe: A1/B1=60%, A2/B2=80%, A3/B3=90%, A4/B4=100%. Gewicht = Ziel * f (ohne Rundung).
const f = { 1: 0.6, 2: 0.8, 3: 0.9, 4: 1.0 }
const olf = { 1: 0.5, 2: 0.6, 3: 0.7, 4: 0.8 } // Olympic Lifts: niedriger, techniklastig

function gymA(stage, date) {
  const F = f[stage], O = olf[stage], pc = Math.round(F * 100)
  plan({ date, title: `Gym A · Stufe ${stage}/4`, category: 'gym', trainingTypeId: ttGym.id, durationMin: 110, exercises: [
    warm(20),
    WL('Clean', [[3, 80 * O], [3, 80 * O], [3, 80 * O]].map(([w, g]) => row(w, Math.round(g), Math.round(O * 100)))),
    KR('Squat', [row(8, Math.round(80 * F), pc), row(6, Math.round(95 * F), pc), row(4, Math.round(110 * F), pc)]),
    KR('RDL', [row(8, Math.round(80 * F), pc), row(6, Math.round(90 * F), pc), row(4, Math.round(100 * F), pc)]),
    KR('Bench Press', [row(8, Math.round(60 * F), pc), row(6, Math.round(70 * F), pc), row(4, Math.round(80 * F), pc)]),
    KR('Pull-up', [row(8, Math.round(12 * F), pc), row(6, Math.round(16 * F), pc), row(4, Math.round(18 * F), pc)]),
    stabi(), core(),
  ] })
}

function gymB(stage, date) {
  const F = f[stage], O = olf[stage], pc = Math.round(F * 100)
  plan({ date, title: `Gym B · Stufe ${stage}/4`, category: 'gym', trainingTypeId: ttGym.id, durationMin: 90, exercises: [
    warm(20),
    WL('Snatch', [[3, 60 * O], [3, 60 * O], [3, 60 * O]].map(([w, g]) => row(w, Math.round(g), Math.round(O * 100)))),
    KR('Bulgarian Split Squat', [row(8, Math.round(40 * F), pc), row(6, Math.round(50 * F), pc), row(4, Math.round(60 * F), pc)]),
    KR('Hip Thruster', [row(8, Math.round(90 * F), pc), row(6, Math.round(100 * F), pc), row(4, Math.round(110 * F), pc)]),
    KR('Shoulder Press', [row(8, Math.round(35 * F), pc), row(6, Math.round(45 * F), pc), row(4, Math.round(55 * F), pc)]),
    KR('Row', [row(8, Math.round(35 * F), pc), row(6, Math.round(45 * F), pc), row(4, Math.round(60 * F), pc)]),
    stabi(), core(),
  ] })
}

// Trial-/Home-/Ausdauer-Helfer für die Zukunft (geplant, status offen)
const planTechnik = (date, fokus) => plan({ date, title: 'Techniktraining', category: 'trial', trainingTypeId: ttTechnik.id, durationMin: 120, exercises: [we(exTechnik, { 'Fokus': fokus })] })
const planPower = (date, fokus) => plan({ date, title: 'Powertraining', category: 'trial', trainingTypeId: ttPower.id, durationMin: 120, exercises: [we(exPower, { 'Fokus': fokus })] })
const planSektionen = (date) => plan({ date, title: 'Sektionstraining', category: 'trial', trainingTypeId: ttAusdauerTrial.id, durationMin: 120, exercises: [we(exSektionen, { 'Fokus': 'Mehrere Sektoren am Stück, Leistungskonstanz' })] })
const planHome = (date) => plan({ date, title: 'Homeworkout', category: 'gym', trainingTypeId: ttGym.id, durationMin: 40, exercises: [we(exHomeworkout, { 'Inhalt': 'Stabi & Core' })] })
const planLauf = (date) => plan({ date, title: 'Lauf', category: 'ausdauer', trainingTypeId: ttAusdauer.id, durationMin: 20, exercises: [we(exLauf, { 'Distanz': 3 })] })

// Regeln: Gym-Einheiten >= 3 Tage auseinander; alle 3-5 Tage ein kompletter
// Restday (hoechstens lockerer Lauf). Vorherige Gym-Einheit: B2 (80%) am 07.12.
//
// --- Woche Mo 08.12. - So 14.12. ---
// Mo08 Technik+Lauf | Di09 Power | Mi10 GymA2+Technik | Do11 REST
// Fr12 Power | Sa13 GymB3+Sektionen | So14 REST
planTechnik('2026-12-08', 'Balance-Lines & Hook-Technik')
planLauf('2026-12-08')
planPower('2026-12-09', 'Sidehop & Hinterrad-Gap, saubere Technik')
gymA(2, '2026-12-10')             // Gym A Stufe 2 (80%) – 07->10 = 3 Tage
planTechnik('2026-12-10', 'Rausziehen & Front-to-back Switch')
planHome('2026-12-10')
// Do 11.12. Restday (frei)
planPower('2026-12-12', 'Hop&Go, Pedal up to front – Höhe')
gymB(3, '2026-12-13')             // Gym B Stufe 3 (90%) – 10->13 = 3 Tage
planSektionen('2026-12-13')       // 0,5 -> diese Woche 1x Sektionen
// So 14.12. Restday (frei)

// --- Woche Mo 15.12. - So 20.12. --- (Phasenende 20.12.)
// Mo15 Technik+Lauf | Di16 GymA3+Power | Mi17 Technik+Home | Do18 REST
// Fr19 GymB4+Power | Sa20 Technik
planTechnik('2026-12-15', 'Balance on rear wheel, schmale Hindernisse')
planLauf('2026-12-15')
gymA(3, '2026-12-16')             // Gym A Stufe 3 (90%) – 12->16 = 4 Tage
planPower('2026-12-16', 'Sidehop Max-Annäherung @70-80%')
planTechnik('2026-12-17', 'Technik-Lines, Präzision')
planHome('2026-12-17')
// Do 18.12. Restday (frei)
gymB(4, '2026-12-19')             // Gym B Stufe 4 (100%) – 16->19 = 3 Tage
planPower('2026-12-19', 'Hinterrad-Gap Weite, Treter')
planTechnik('2026-12-20', 'Freie Technik-Challenge')

// ======================= PROGRAMM & GYM-VORLAGEN (Etappe 4) =======================
const program = {
  id: uid(),
  name: 'Basis 4 Stufen',
  stages: [
    { id: uid(), label: 'A1', mode: 'prozent', value: 60, reps: '8-6-4' },
    { id: uid(), label: 'A2', mode: 'prozent', value: 80, reps: '8-6-4' },
    { id: uid(), label: 'A3', mode: 'prozent', value: 90, reps: '8-6-4' },
    { id: uid(), label: 'A4', mode: 'prozent', value: 100, reps: '8-6-4' },
  ],
  createdAt: stamp(),
  updatedAt: stamp(),
}
const programs = [program]

// Gym-Übung für eine Vorlage: generische Übung + Zielgewicht + applyIntensity.
function tplEx(def, uebung, target, applyIntensity) {
  const w = we(def, { 'Übung': uebung }, { setCount: 3 })
  w.targetValue = target
  w.applyIntensity = applyIntensity
  return w
}
const tpl = (title, exs) => ({
  id: uid(), title, category: 'gym', trainingTypeId: ttGym.id,
  exercises: exs, createdAt: stamp(), updatedAt: stamp(),
})

const templates = [
  tpl('Gym A', [
    we(exWarmup, {}),
    tplEx(exWeightlifting, 'Clean', 80, false),   // Olympic Lift: Intensität aus
    tplEx(exKraft, 'Squat', 110, true),
    tplEx(exKraft, 'RDL', 100, true),
    tplEx(exKraft, 'Bench Press', 80, true),
    tplEx(exKraft, 'Pull-up', 18, true),
    we(exStabi, { 'Beschreibung': 'Stabi-Zirkel' }),
    we(exCore, { 'Beschreibung': 'Core-Zirkel' }),
  ]),
  tpl('Gym B', [
    we(exWarmup, {}),
    tplEx(exWeightlifting, 'Snatch', 60, false),
    tplEx(exKraft, 'Bulgarian Split Squat', 60, true),
    tplEx(exKraft, 'Hip Thruster', 110, true),
    tplEx(exKraft, 'Shoulder Press', 55, true),
    tplEx(exKraft, 'Row', 60, true),
    we(exStabi, { 'Beschreibung': 'Stabi-Zirkel' }),
    we(exCore, { 'Beschreibung': 'Core-Zirkel' }),
  ]),
]

// ======================= ZIELE (Etappe 5) =======================
const goal = (title, kind, unit, startValue, targetValue, dueDate, notes) => ({
  id: uid(), title, kind, unit, startValue, targetValue, dueDate,
  phaseId: undefined, status: 'offen', notes, createdAt: stamp(), updatedAt: stamp(),
})
const goals = [
  // Power-Ziele (Offseason-Ende). Zieltermine grob ans Power-Phasenende gelegt.
  goal('145 cm Hop&Go / Pedal up to front sicher (4/5)', 'training', 'cm', 130, 145, '2027-01-31', 'Sicher = ca. 4 von 5 Versuchen.'),
  goal('155 cm Hop&Go oder Treter (1x)', 'training', 'cm', 140, 155, '2027-01-31', 'Einmal schaffen.'),
  goal('140 cm Sidehop (1x)', 'training', 'cm', 125, 140, '2027-01-31', 'Einmal schaffen.'),
  goal('300 cm Hinterrad-Gap (1x)', 'training', 'cm', 270, 300, '2027-01-31', 'Einmal schaffen.'),
  // Technik/Balance (Halten/Sichern) + Ausdauer
  goal('Technik: bestehende Techniken sichern + neue erarbeiten', 'training', '', undefined, undefined, '2027-03-21', 'Niveau halten, Repertoire erweitern.'),
  goal('Balance beibehalten und sichern', 'training', '', undefined, undefined, '2027-03-21', undefined),
  goal('Leistungskonstanz in Sektionen', 'training', '', undefined, undefined, '2027-03-21', 'Ausdauer/Wiederholbarkeit.'),
  // Ergebnisziele Saison 2027
  goal('Weltrangliste Top 14 halten', 'ergebnis', 'Platz', 12, 14, '2027-10-31', 'Saisonziel 2027.'),
  goal('Staatsmeister werden', 'ergebnis', '', undefined, 1, '2027-10-31', 'Saisonziel 2027.'),
]
const goalEntries = []

// ======================= SERIALISIERUNG =======================
const backup = {
  app: 'trial-training-planner',
  version: 7,
  exportedAt: '2026-12-07T20:00:00.000Z',
  exercises,
  templates,
  scheduled,
  logs,
  trainingTypes,
  categories,
  phases,
  events,
  weekOverrides: [],
  programs,
  goals,
  goalEntries,
}

const min = JSON.stringify(backup)
const esc = min.replace(/\\/g, '\\\\').replace(/'/g, "\\'")
const out =
  '// AUTO-GENERATED von scripts/genDemo.mjs – nicht von Hand bearbeiten.\n' +
  '// Musterdatensatz "Nicos Offseason" (echte Historie + Phasenplanung).\n' +
  "import type { BackupData } from '../db/backup'\n\n" +
  "const DEMO_JSON = '" + esc + "'\n\n" +
  'export const demoData: BackupData = JSON.parse(DEMO_JSON) as BackupData\n'

writeFileSync(new URL('../src/data/demoData.ts', import.meta.url), out, { encoding: 'utf8' })
console.log('demoData.ts geschrieben:', {
  exercises: exercises.length,
  scheduled: scheduled.length,
  logs: logs.length,
  phases: phases.length,
  events: events.length,
  trainingTypes: trainingTypes.length,
  bytes: out.length,
})
