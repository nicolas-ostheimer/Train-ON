import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Goal, GoalKind } from '../db/types'
import {
  createGoal,
  updateGoal,
  deleteGoal,
  addGoalEntry,
  deleteGoalEntry,
} from '../db/api'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/Confirm'
import { IconPlus, IconEdit, IconTrash, IconTarget } from '../components/icons'
import { todayISO, fromISODate, formatMediumDate, daysBetweenISO } from '../lib/date'

type GoalDraft = {
  id?: string
  title: string
  kind: GoalKind
  unit: string
  startValue: string
  targetValue: string
  dueDate: string
  notes: string
}

const emptyGoal = (): GoalDraft => ({
  title: '', kind: 'training', unit: 'cm', startValue: '', targetValue: '', dueDate: '', notes: '',
})

const num = (s: string) => {
  const n = Number(String(s).replace(',', '.'))
  return s.trim() === '' || Number.isNaN(n) ? undefined : n
}

export default function Goals() {
  const toast = useToast()
  const confirm = useConfirm()
  const goals = useLiveQuery(
    async () => {
      const gs = await db.goals.toArray()
      return gs.sort((a, b) => {
        const sa = a.status === 'offen' ? 0 : 1
        const sb = b.status === 'offen' ? 0 : 1
        if (sa !== sb) return sa - sb
        return (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999')
      })
    },
    [],
  )
  const allEntries = useLiveQuery(() => db.goalEntries.toArray(), [])

  const [draft, setDraft] = useState<GoalDraft | null>(null)
  const [entryFor, setEntryFor] = useState<Goal | null>(null)
  const [eDate, setEDate] = useState(todayISO())
  const [eValue, setEValue] = useState('')
  const [eAttempts, setEAttempts] = useState('')
  const [eSuccesses, setESuccesses] = useState('')
  const [eNote, setENote] = useState('')

  const saveGoal = async () => {
    if (!draft) return
    const title = draft.title.trim()
    if (!title) { toast.show('Bitte einen Titel eingeben.', 'error'); return }
    const payload = {
      title,
      kind: draft.kind,
      unit: draft.unit.trim() || undefined,
      startValue: num(draft.startValue),
      targetValue: num(draft.targetValue),
      dueDate: draft.dueDate || undefined,
      notes: draft.notes.trim() || undefined,
      status: 'offen' as const,
    }
    if (draft.id) {
      await updateGoal(draft.id, payload)
      toast.show('Ziel gespeichert.', 'success')
    } else {
      await createGoal(payload)
      toast.show('Ziel angelegt.', 'success')
    }
    setDraft(null)
  }

  const removeGoal = async (g: Goal) => {
    const ok = await confirm({ title: 'Ziel löschen', message: `"${g.title}" samt Messungen löschen?`, danger: true, confirmLabel: 'Löschen' })
    if (!ok) return
    await deleteGoal(g.id)
    toast.show('Gelöscht.', 'success')
  }

  const toggleStatus = async (g: Goal) => {
    await updateGoal(g.id, { status: g.status === 'erreicht' ? 'offen' : 'erreicht' })
  }

  const openEntry = (g: Goal) => {
    setEntryFor(g)
    setEDate(todayISO()); setEValue(''); setEAttempts(''); setESuccesses(''); setENote('')
  }

  const saveEntry = async () => {
    if (!entryFor) return
    await addGoalEntry({
      goalId: entryFor.id,
      date: eDate || todayISO(),
      value: num(eValue),
      attempts: num(eAttempts),
      successes: num(eSuccesses),
      note: eNote.trim() || undefined,
    })
    toast.show('Messung gespeichert.', 'success')
    setEntryFor(null)
  }

  const openEdit = (g: Goal) => setDraft({
    id: g.id, title: g.title, kind: g.kind, unit: g.unit ?? '',
    startValue: g.startValue != null ? String(g.startValue) : '',
    targetValue: g.targetValue != null ? String(g.targetValue) : '',
    dueDate: g.dueDate ?? '', notes: g.notes ?? '',
  })

  // Hilfen für Anzeige
  const entriesOf = (goalId: string) => (allEntries ?? []).filter((e) => e.goalId === goalId).sort((a, b) => a.date.localeCompare(b.date))
  const latestValue = (goalId: string) => {
    const es = entriesOf(goalId).filter((e) => e.value != null)
    return es.length ? es[es.length - 1].value! : undefined
  }
  const successRate = (goalId: string) => {
    const es = entriesOf(goalId).filter((e) => e.attempts && e.attempts > 0)
    if (!es.length) return undefined
    const att = es.reduce((s, e) => s + (e.attempts ?? 0), 0)
    const suc = es.reduce((s, e) => s + (e.successes ?? 0), 0)
    return att > 0 ? Math.round((suc / att) * 100) : undefined
  }
  const progressPct = (g: Goal) => {
    const cur = latestValue(g.id)
    if (g.startValue == null || g.targetValue == null || cur == null) return undefined
    const span = g.targetValue - g.startValue
    if (span === 0) return cur >= g.targetValue ? 100 : 0
    return Math.max(0, Math.min(100, Math.round(((cur - g.startValue) / span) * 100)))
  }

  return (
    <div>
      <PageHeader title="Ziele" back subtitle="Ergebnis- & Trainingsziele" />

      <div className="mb-4">
        <button className="btn-primary w-full" onClick={() => setDraft(emptyGoal())}>
          <IconPlus width={20} height={20} /> Neues Ziel
        </button>
      </div>

      {goals === undefined ? (
        <p className="text-text-muted">Lädt…</p>
      ) : goals.length === 0 ? (
        <div className="card text-center text-text-muted py-8">Noch keine Ziele.</div>
      ) : (
        <div className="flex flex-col gap-3">
          {goals.map((g) => {
            const pct = progressPct(g)
            const rate = successRate(g.id)
            const cur = latestValue(g.id)
            const dleft = g.dueDate ? daysBetweenISO(todayISO(), g.dueDate) : undefined
            return (
              <div key={g.id} className={`card ${g.status === 'erreicht' ? 'border-success/50' : ''}`}>
                <div className="flex items-start gap-2">
                  <button className="mt-0.5 shrink-0" onClick={() => toggleStatus(g)} aria-label="Status umschalten">
                    <IconTarget width={18} height={18} className={g.status === 'erreicht' ? 'text-success' : 'text-accent'} />
                  </button>
                  <div className="grow min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`font-semibold ${g.status === 'erreicht' ? 'line-through text-text-secondary' : ''}`}>{g.title}</span>
                      <span className="chip text-xs bg-surface-2 text-text-muted">{g.kind === 'ergebnis' ? 'Ergebnis' : 'Training'}</span>
                    </div>
                    <div className="text-sm text-text-muted mt-0.5">
                      {g.startValue != null && g.targetValue != null
                        ? `${g.startValue} → ${g.targetValue}${g.unit ? ' ' + g.unit : ''}`
                        : g.targetValue != null ? `Ziel: ${g.targetValue}${g.unit ? ' ' + g.unit : ''}` : ''}
                      {cur != null ? ` · aktuell ${cur}${g.unit ? ' ' + g.unit : ''}` : ''}
                    </div>
                    {pct != null && (
                      <div className="mt-2 h-2 rounded-full bg-surface-2 overflow-hidden">
                        <div className="h-full bg-accent" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                    <div className="flex items-center gap-3 mt-1.5 text-xs text-text-muted flex-wrap">
                      {rate != null && <span>Erfolgsquote {rate}%</span>}
                      {dleft != null && <span>{dleft < 0 ? 'Termin vorbei' : dleft === 0 ? 'heute fällig' : `in ${dleft} Tagen`} · {formatMediumDate(fromISODate(g.dueDate!))}</span>}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 shrink-0">
                    <button className="btn-icon text-text-secondary hover:bg-surface-2" onClick={() => openEdit(g)} aria-label="Bearbeiten">
                      <IconEdit width={18} height={18} />
                    </button>
                    <button className="btn-icon text-danger hover:bg-surface-2" onClick={() => removeGoal(g)} aria-label="Löschen">
                      <IconTrash width={18} height={18} />
                    </button>
                  </div>
                </div>
                <button className="btn-secondary w-full mt-2 py-2 text-sm" onClick={() => openEntry(g)}>
                  <IconPlus width={16} height={16} /> Messung
                </button>
              </div>
            )
          })}
        </div>
      )}

      {/* Ziel-Editor */}
      <Modal
        open={!!draft}
        title={draft?.id ? 'Ziel bearbeiten' : 'Neues Ziel'}
        onClose={() => setDraft(null)}
        footer={
          <>
            <button className="btn-secondary flex-1" onClick={() => setDraft(null)}>Abbrechen</button>
            <button className="btn-primary flex-1" onClick={saveGoal}>Speichern</button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Titel</label>
              <input value={draft.title} placeholder="z.B. 145 cm Hop&Go sicher" onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Art</label>
                <select value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value as GoalKind })}>
                  <option value="training">Trainingsziel</option>
                  <option value="ergebnis">Ergebnisziel</option>
                </select>
              </div>
              <div className="field">
                <label>Einheit</label>
                <input value={draft.unit} placeholder="cm, kg, Platz" onChange={(e) => setDraft({ ...draft, unit: e.target.value })} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Startwert</label>
                <input inputMode="decimal" value={draft.startValue} onChange={(e) => setDraft({ ...draft, startValue: e.target.value })} />
              </div>
              <div className="field">
                <label>Zielwert</label>
                <input inputMode="decimal" value={draft.targetValue} onChange={(e) => setDraft({ ...draft, targetValue: e.target.value })} />
              </div>
            </div>
            <div className="field">
              <label>Zieltermin (optional)</label>
              <input type="date" value={draft.dueDate} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value })} />
            </div>
            <div className="field">
              <label>Notizen (optional)</label>
              <textarea rows={2} value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} />
            </div>
          </div>
        )}
      </Modal>

      {/* Messung erfassen */}
      <Modal
        open={!!entryFor}
        title="Messung erfassen"
        onClose={() => setEntryFor(null)}
        footer={
          <>
            <button className="btn-secondary flex-1" onClick={() => setEntryFor(null)}>Abbrechen</button>
            <button className="btn-primary flex-1" onClick={saveEntry}>Speichern</button>
          </>
        }
      >
        {entryFor && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-text-secondary">„{entryFor.title}"</p>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Datum</label>
                <input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} />
              </div>
              <div className="field">
                <label>Wert ({entryFor.unit ?? '–'})</label>
                <input inputMode="decimal" placeholder="z.B. 140" value={eValue} onChange={(e) => setEValue(e.target.value)} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="field">
                <label>Versuche</label>
                <input inputMode="numeric" placeholder="z.B. 5" value={eAttempts} onChange={(e) => setEAttempts(e.target.value)} />
              </div>
              <div className="field">
                <label>Erfolge</label>
                <input inputMode="numeric" placeholder="z.B. 4" value={eSuccesses} onChange={(e) => setESuccesses(e.target.value)} />
              </div>
            </div>
            <div className="field">
              <label>Notiz (optional)</label>
              <textarea rows={2} value={eNote} onChange={(e) => setENote(e.target.value)} />
            </div>
            {entriesOf(entryFor.id).length > 0 && (
              <div>
                <label className="block text-sm text-text-muted mb-1">Bisherige Messungen</label>
                <div className="flex flex-col gap-1 max-h-40 overflow-auto">
                  {entriesOf(entryFor.id).slice().reverse().map((e) => (
                    <div key={e.id} className="flex items-center gap-2 text-sm bg-surface-2 rounded-lg px-2 py-1">
                      <span className="text-text-muted">{formatMediumDate(fromISODate(e.date))}</span>
                      <span className="grow">
                        {e.value != null ? `${e.value}${entryFor.unit ? ' ' + entryFor.unit : ''}` : ''}
                        {e.attempts ? ` · ${e.successes ?? 0}/${e.attempts}` : ''}
                      </span>
                      <button className="btn-icon text-danger hover:bg-border" onClick={() => deleteGoalEntry(e.id)} aria-label="Messung löschen">
                        <IconTrash width={14} height={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
