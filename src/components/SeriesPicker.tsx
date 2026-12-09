import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { WorkoutTemplate } from '../db/types'
import { scheduleSeries } from '../db/api'
import { Modal } from './Modal'
import { useToast } from './Toast'
import { todayISO } from '../lib/date'
import { stageHint } from '../lib/progression'

interface Props {
  open: boolean
  template: WorkoutTemplate
  onClose: () => void
  onScheduled?: () => void
}

/** Plant eine Vorlage als ganze Progressions-Serie ein (eine Einheit je Stufe). */
export function SeriesPicker({ open, template, onClose, onScheduled }: Props) {
  const toast = useToast()
  const programs = useLiveQuery(() => db.programs.orderBy('name').toArray(), [])
  const [programId, setProgramId] = useState('')
  const [startDate, setStartDate] = useState(todayISO())
  const [everyDays, setEveryDays] = useState('3')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setStartDate(todayISO())
      setEveryDays('3')
      setProgramId('')
    }
  }, [open])

  const selected = (programs ?? []).find((p) => p.id === programId)

  const run = async () => {
    if (!selected) { toast.show('Bitte ein Schema wählen.', 'error'); return }
    setBusy(true)
    try {
      const n = Math.max(1, Number(everyDays) || 3)
      const created = await scheduleSeries(template, selected, startDate || todayISO(), n)
      toast.show(`${created.length} Einheiten eingeplant.`, 'success')
      onScheduled?.()
      onClose()
    } catch (e) {
      console.error(e)
      toast.show('Einplanen fehlgeschlagen.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Als Serie einplanen"
      onClose={onClose}
      footer={
        <>
          <button className="btn-secondary flex-1" disabled={busy} onClick={onClose}>Abbrechen</button>
          <button className="btn-primary flex-1" disabled={busy} onClick={run}>Einplanen</button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="bg-surface-2 border border-border rounded-xl p-3">
          <div className="font-semibold">{template.title}</div>
          <div className="text-sm text-text-muted mt-0.5">{template.exercises.length} Übungen</div>
        </div>
        <div className="field">
          <label>Progressionsschema</label>
          <select value={programId} onChange={(e) => setProgramId(e.target.value)}>
            <option value="">— wählen —</option>
            {(programs ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.name} ({p.stages.length} Stufen)</option>
            ))}
          </select>
        </div>
        {selected && (
          <div className="text-xs text-text-muted flex flex-wrap gap-1">
            {selected.stages.map((s) => (
              <span key={s.id} className="chip bg-surface-2 text-text-secondary">
                {s.label}: {stageHint(s)}
              </span>
            ))}
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label>Startdatum</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          </div>
          <div className="field">
            <label>Abstand (Tage)</label>
            <input type="number" inputMode="numeric" value={everyDays} onChange={(e) => setEveryDays(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-text-muted">
          Je Stufe wird eine Einheit angelegt (Titel „… · Stufe x/n"), danach im Wochenplan einzeln verschiebbar.
          Prozent-Stufen berechnen das Gewicht aus dem Zielgewicht; RIR-Stufen lassen das Gewicht offen.
        </p>
      </div>
    </Modal>
  )
}
