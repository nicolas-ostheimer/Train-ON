import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Phase, TrainingEvent, EventType } from '../db/types'
import {
  createPhase,
  updatePhase,
  deletePhase,
  shiftPhase,
  createEvent,
  updateEvent,
  deleteEvent,
} from '../db/api'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/Confirm'
import { IconPlus, IconEdit, IconTrash, IconMove } from '../components/icons'
import { fromISODate, formatMediumDate, daysBetweenISO, todayISO } from '../lib/date'
import { phaseTotalWeeks } from '../lib/phases'

const EVENT_LABEL: Record<EventType, string> = {
  wettkampf: 'Wettkampf',
  test: 'Test',
  trainingslager: 'Trainingslager',
}

const PHASE_COLORS = ['#ff7a1a', '#6fb3ff', '#5fd089', '#c792ea', '#f6c177', '#e06c75']

type PhaseDraft = {
  id?: string
  name: string
  start: string
  end: string
  color: string
  focus: string
  status: 'skizze' | 'ausgearbeitet'
  notes: string
  weeklyTarget: Record<string, string> // als Strings fürs Formular (leer = 0)
}

type EventDraft = {
  id?: string
  type: EventType
  title: string
  date: string
  endDate: string
  notes: string
}

const emptyPhase = (): PhaseDraft => ({
  name: '',
  start: todayISO(),
  end: todayISO(),
  color: PHASE_COLORS[0],
  focus: '',
  status: 'skizze',
  notes: '',
  weeklyTarget: {},
})

const emptyEvent = (): EventDraft => ({
  type: 'wettkampf',
  title: '',
  date: todayISO(),
  endDate: '',
  notes: '',
})

export default function Phases() {
  const toast = useToast()
  const confirm = useConfirm()

  const phases = useLiveQuery(() => db.phases.orderBy('start').toArray(), [])
  const events = useLiveQuery(() => db.events.orderBy('date').toArray(), [])
  const trainingTypes = useLiveQuery(() => db.trainingTypes.orderBy('name').toArray(), [])

  const [phaseDraft, setPhaseDraft] = useState<PhaseDraft | null>(null)
  const [eventDraft, setEventDraft] = useState<EventDraft | null>(null)
  const [shiftItem, setShiftItem] = useState<Phase | null>(null)
  const [shiftTarget, setShiftTarget] = useState<string>('')

  const savePhase = async () => {
    if (!phaseDraft) return
    const name = phaseDraft.name.trim()
    if (!name) { toast.show('Bitte einen Namen eingeben.', 'error'); return }
    if (phaseDraft.end < phaseDraft.start) { toast.show('Ende liegt vor dem Start.', 'error'); return }
    const weeklyTarget: Record<string, number> = {}
    for (const [k, v] of Object.entries(phaseDraft.weeklyTarget)) {
      const n = Number(String(v).replace(',', '.'))
      if (v !== '' && !Number.isNaN(n) && n > 0) weeklyTarget[k] = n
    }
    const payload = {
      name,
      start: phaseDraft.start,
      end: phaseDraft.end,
      color: phaseDraft.color,
      focus: phaseDraft.focus.trim() || undefined,
      status: phaseDraft.status,
      notes: phaseDraft.notes.trim() || undefined,
      weeklyTarget,
    }
    if (phaseDraft.id) {
      await updatePhase(phaseDraft.id, payload)
      toast.show('Phase gespeichert.', 'success')
    } else {
      await createPhase(payload)
      toast.show('Phase angelegt.', 'success')
    }
    setPhaseDraft(null)
  }

  const removePhase = async (p: Phase) => {
    const ok = await confirm({
      title: 'Phase löschen',
      message: `"${p.name}" löschen? Trainings bleiben erhalten.`,
      danger: true,
      confirmLabel: 'Löschen',
    })
    if (!ok) return
    await deletePhase(p.id)
    toast.show('Gelöscht.', 'success')
  }

  const doShift = async (moveOpen: boolean) => {
    if (!shiftItem || !shiftTarget) return
    const delta = daysBetweenISO(shiftItem.start, shiftTarget)
    if (delta === 0) { setShiftItem(null); return }
    await shiftPhase(shiftItem.id, delta, moveOpen)
    toast.show('Phase verschoben.', 'success')
    setShiftItem(null)
  }

  const saveEvent = async () => {
    if (!eventDraft) return
    const title = eventDraft.title.trim()
    if (!title) { toast.show('Bitte einen Titel eingeben.', 'error'); return }
    const payload = {
      type: eventDraft.type,
      title,
      date: eventDraft.date,
      endDate: eventDraft.endDate.trim() || undefined,
      notes: eventDraft.notes.trim() || undefined,
    }
    if (eventDraft.id) {
      await updateEvent(eventDraft.id, payload)
      toast.show('Termin gespeichert.', 'success')
    } else {
      await createEvent(payload)
      toast.show('Termin angelegt.', 'success')
    }
    setEventDraft(null)
  }

  const removeEvent = async (e: TrainingEvent) => {
    const ok = await confirm({
      title: 'Termin löschen',
      message: `"${e.title}" löschen?`,
      danger: true,
      confirmLabel: 'Löschen',
    })
    if (!ok) return
    await deleteEvent(e.id)
    toast.show('Gelöscht.', 'success')
  }

  // Zeitleiste: gemeinsamer Bereich von erster Phase bis letztem Termin/Phase.
  const timeline = useMemo(() => {
    const ps = phases ?? []
    const es = events ?? []
    if (ps.length === 0 && es.length === 0) return null
    const starts = [...ps.map((p) => p.start), ...es.map((e) => e.date)]
    const ends = [...ps.map((p) => p.end), ...es.map((e) => e.endDate ?? e.date)]
    const min = starts.sort()[0]
    const max = ends.sort()[ends.length - 1]
    const span = Math.max(1, daysBetweenISO(min, max))
    const pct = (iso: string) => `${(daysBetweenISO(min, iso) / span) * 100}%`
    const width = (a: string, b: string) => `${(Math.max(0, daysBetweenISO(a, b)) / span) * 100}%`
    return { min, max, span, pct, width }
  }, [phases, events])

  return (
    <div>
      <PageHeader title="Phasen & Termine" back subtitle="Offseason strukturieren" />

      {/* Zeitleiste */}
      {timeline && (
        <div className="card mb-4">
          <h2 className="font-bold mb-3">Zeitleiste</h2>
          <div className="relative h-8 rounded-lg bg-surface-2 overflow-hidden">
            {(phases ?? []).map((p) => (
              <div
                key={p.id}
                className="absolute top-0 bottom-0 opacity-80"
                style={{ left: timeline.pct(p.start), width: timeline.width(p.start, p.end), backgroundColor: p.color ?? '#555' }}
                title={p.name}
              />
            ))}
          </div>
          <div className="relative h-4 mt-1">
            {(events ?? []).map((e) => (
              <div
                key={e.id}
                className="absolute -top-1 w-0.5 h-5 bg-text-secondary"
                style={{ left: timeline.pct(e.date) }}
                title={`${EVENT_LABEL[e.type]}: ${e.title}`}
              />
            ))}
          </div>
          <div className="flex justify-between text-xs text-text-muted mt-1">
            <span>{formatMediumDate(fromISODate(timeline.min))}</span>
            <span>{formatMediumDate(fromISODate(timeline.max))}</span>
          </div>
        </div>
      )}

      {/* Phasen */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xl font-bold">Phasen</h2>
        <button className="btn-secondary px-3" onClick={() => setPhaseDraft(emptyPhase())}>
          <IconPlus width={18} height={18} /> Neu
        </button>
      </div>
      {phases === undefined ? (
        <p className="text-text-muted">Lädt…</p>
      ) : phases.length === 0 ? (
        <div className="card text-center text-text-muted py-6 mb-4">Noch keine Phasen.</div>
      ) : (
        <div className="flex flex-col gap-2 mb-6">
          {phases.map((p) => (
            <div key={p.id} className="card">
              <div className="flex items-start gap-3">
                <span className="w-3 h-3 rounded-full mt-1.5 shrink-0" style={{ backgroundColor: p.color ?? '#555' }} />
                <div className="grow min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-semibold">{p.name}</span>
                    <span className={`chip text-xs ${p.status === 'ausgearbeitet' ? 'bg-success/20 text-success' : 'bg-surface-2 text-text-muted'}`}>
                      {p.status === 'ausgearbeitet' ? 'ausgearbeitet' : 'Skizze'}
                    </span>
                  </div>
                  <div className="text-sm text-text-muted mt-0.5">
                    {formatMediumDate(fromISODate(p.start))} – {formatMediumDate(fromISODate(p.end))} · {phaseTotalWeeks(p)} Wochen
                  </div>
                  {p.focus && <div className="text-sm text-text-secondary mt-1">{p.focus}</div>}
                </div>
                <div className="flex gap-1 shrink-0">
                  <button className="btn-icon text-text-muted hover:bg-surface-2" onClick={() => { setShiftItem(p); setShiftTarget(p.start) }} aria-label="Verschieben">
                    <IconMove width={18} height={18} />
                  </button>
                  <button className="btn-icon text-text-secondary hover:bg-surface-2" onClick={() => setPhaseDraft({ id: p.id, name: p.name, start: p.start, end: p.end, color: p.color ?? PHASE_COLORS[0], focus: p.focus ?? '', status: p.status, notes: p.notes ?? '', weeklyTarget: Object.fromEntries(Object.entries(p.weeklyTarget ?? {}).map(([k, v]) => [k, String(v).replace('.', ',')])) })} aria-label="Bearbeiten">
                    <IconEdit width={18} height={18} />
                  </button>
                  <button className="btn-icon text-danger hover:bg-surface-2" onClick={() => removePhase(p)} aria-label="Löschen">
                    <IconTrash width={18} height={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Termine */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-xl font-bold">Termine</h2>
        <button className="btn-secondary px-3" onClick={() => setEventDraft(emptyEvent())}>
          <IconPlus width={18} height={18} /> Neu
        </button>
      </div>
      {events === undefined ? (
        <p className="text-text-muted">Lädt…</p>
      ) : events.length === 0 ? (
        <div className="card text-center text-text-muted py-6">Noch keine Termine.</div>
      ) : (
        <div className="flex flex-col gap-2">
          {events.map((e) => (
            <div key={e.id} className="card flex items-start gap-3">
              <div className="grow min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="chip text-xs bg-accent-soft text-accent">{EVENT_LABEL[e.type]}</span>
                  <span className="font-semibold truncate">{e.title}</span>
                </div>
                <div className="text-sm text-text-muted mt-0.5">
                  {formatMediumDate(fromISODate(e.date))}
                  {e.endDate ? ` – ${formatMediumDate(fromISODate(e.endDate))}` : ''}
                </div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button className="btn-icon text-text-secondary hover:bg-surface-2" onClick={() => setEventDraft({ id: e.id, type: e.type, title: e.title, date: e.date, endDate: e.endDate ?? '', notes: e.notes ?? '' })} aria-label="Bearbeiten">
                  <IconEdit width={18} height={18} />
                </button>
                <button className="btn-icon text-danger hover:bg-surface-2" onClick={() => removeEvent(e)} aria-label="Löschen">
                  <IconTrash width={18} height={18} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Phasen-Editor */}
      <Modal
        open={!!phaseDraft}
        title={phaseDraft?.id ? 'Phase bearbeiten' : 'Neue Phase'}
        onClose={() => setPhaseDraft(null)}
        footer={
          <>
            <button className="btn-secondary flex-1" onClick={() => setPhaseDraft(null)}>Abbrechen</button>
            <button className="btn-primary flex-1" onClick={savePhase}>Speichern</button>
          </>
        }
      >
        {phaseDraft && (
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Name</label>
              <input value={phaseDraft.name} placeholder="z.B. Comeback & Basis" onChange={(e) => setPhaseDraft({ ...phaseDraft, name: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Start</label>
                <input type="date" value={phaseDraft.start} onChange={(e) => setPhaseDraft({ ...phaseDraft, start: e.target.value })} />
              </div>
              <div className="field">
                <label>Ende</label>
                <input type="date" value={phaseDraft.end} onChange={(e) => setPhaseDraft({ ...phaseDraft, end: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>Farbe</label>
              <div className="flex gap-2 flex-wrap">
                {PHASE_COLORS.map((c) => (
                  <button key={c} type="button" onClick={() => setPhaseDraft({ ...phaseDraft, color: c })}
                    className={`w-8 h-8 rounded-full border-2 ${phaseDraft.color === c ? 'border-text-primary' : 'border-transparent'}`}
                    style={{ backgroundColor: c }} aria-label={`Farbe ${c}`} />
                ))}
              </div>
            </div>
            <div className="field">
              <label>Schwerpunkt (optional)</label>
              <input value={phaseDraft.focus} placeholder="z.B. Grundkraft, Basis" onChange={(e) => setPhaseDraft({ ...phaseDraft, focus: e.target.value })} />
            </div>
            <div className="field">
              <label>Status</label>
              <select value={phaseDraft.status} onChange={(e) => setPhaseDraft({ ...phaseDraft, status: e.target.value as 'skizze' | 'ausgearbeitet' })}>
                <option value="skizze">Skizze</option>
                <option value="ausgearbeitet">ausgearbeitet</option>
              </select>
            </div>
            <div className="field">
              <label>Wochensoll je Trainingsart</label>
              <p className="text-xs text-text-muted mb-2">Leer = kein Soll. Bruch = „X-mal in N Wochen" (z.B. 0,5 = alle 2 Wo.).</p>
              <div className="flex flex-col gap-2">
                {(trainingTypes ?? []).map((t) => (
                  <div key={t.id} className="flex items-center gap-2">
                    <span className="grow text-sm">{t.name}</span>
                    <input
                      className="w-24 text-right"
                      inputMode="decimal"
                      placeholder="–"
                      value={phaseDraft.weeklyTarget[t.id] ?? ''}
                      onChange={(e) => setPhaseDraft({ ...phaseDraft, weeklyTarget: { ...phaseDraft.weeklyTarget, [t.id]: e.target.value } })}
                    />
                  </div>
                ))}
                {(trainingTypes ?? []).length === 0 && (
                  <p className="text-sm text-text-muted">Keine Trainingsarten vorhanden.</p>
                )}
              </div>
            </div>
            <div className="field">
              <label>Notizen (optional)</label>
              <textarea rows={2} value={phaseDraft.notes} onChange={(e) => setPhaseDraft({ ...phaseDraft, notes: e.target.value })} />
            </div>
          </div>
        )}
      </Modal>

      {/* Termin-Editor */}
      <Modal
        open={!!eventDraft}
        title={eventDraft?.id ? 'Termin bearbeiten' : 'Neuer Termin'}
        onClose={() => setEventDraft(null)}
        footer={
          <>
            <button className="btn-secondary flex-1" onClick={() => setEventDraft(null)}>Abbrechen</button>
            <button className="btn-primary flex-1" onClick={saveEvent}>Speichern</button>
          </>
        }
      >
        {eventDraft && (
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Art</label>
              <select value={eventDraft.type} onChange={(e) => setEventDraft({ ...eventDraft, type: e.target.value as EventType })}>
                <option value="wettkampf">Wettkampf</option>
                <option value="test">Test</option>
                <option value="trainingslager">Trainingslager</option>
              </select>
            </div>
            <div className="field">
              <label>Titel</label>
              <input value={eventDraft.title} placeholder="z.B. Weltcup Auftakt" onChange={(e) => setEventDraft({ ...eventDraft, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Datum</label>
                <input type="date" value={eventDraft.date} onChange={(e) => setEventDraft({ ...eventDraft, date: e.target.value })} />
              </div>
              <div className="field">
                <label>Ende (optional)</label>
                <input type="date" value={eventDraft.endDate} onChange={(e) => setEventDraft({ ...eventDraft, endDate: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>Notizen (optional)</label>
              <textarea rows={2} value={eventDraft.notes} onChange={(e) => setEventDraft({ ...eventDraft, notes: e.target.value })} />
            </div>
          </div>
        )}
      </Modal>

      {/* Phase verschieben */}
      <Modal
        open={!!shiftItem}
        title="Phase verschieben"
        onClose={() => setShiftItem(null)}
      >
        {shiftItem && (
          <div className="flex flex-col gap-3">
            <p className="text-text-secondary text-sm">
              Neuer Startzeitpunkt für „{shiftItem.name}". Das Ende verschiebt sich um denselben Zeitraum mit.
            </p>
            <div className="field">
              <label>Neuer Start</label>
              <input type="date" value={shiftTarget} onChange={(e) => setShiftTarget(e.target.value)} />
            </div>
            <p className="text-sm text-text-muted">
              Sollen offene (noch nicht erledigte) Einheiten im alten Zeitraum mitwandern?
            </p>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1" onClick={() => doShift(false)}>Nur Phase</button>
              <button className="btn-primary flex-1" onClick={() => doShift(true)}>Mit Einheiten</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
