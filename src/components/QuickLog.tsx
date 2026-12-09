import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { quickLog } from '../db/api'
import { Modal } from './Modal'
import { useToast } from './Toast'
import { todayISO } from '../lib/date'

interface Props {
  open: boolean
  onClose: () => void
  onSaved?: () => void
}

/**
 * Schnell-Erfassung eines bereits absolvierten Trainings (Etappe 1).
 * Jede Trainingsart ist wählbar, Datum ist auf heute vorbelegt, alle weiteren
 * Felder sind optional. Beim Speichern entsteht direkt eine erledigte Einheit.
 */
export function QuickLog({ open, onClose, onSaved }: Props) {
  const toast = useToast()
  const types = useLiveQuery(() => db.trainingTypes.orderBy('name').toArray(), [])

  const [trainingTypeId, setTrainingTypeId] = useState<string>('')
  const [date, setDate] = useState<string>(todayISO())
  const [duration, setDuration] = useState<string>('')
  const [distance, setDistance] = useState<string>('')
  const [note, setNote] = useState<string>('')
  const [busy, setBusy] = useState(false)

  // Beim Öffnen Felder zurücksetzen (Datum auf heute).
  useEffect(() => {
    if (open) {
      setTrainingTypeId('')
      setDate(todayISO())
      setDuration('')
      setDistance('')
      setNote('')
    }
  }, [open])

  const save = async () => {
    setBusy(true)
    try {
      const durationMin = duration.trim() ? Number(duration.replace(',', '.')) : undefined
      const distanceKm = distance.trim() ? Number(distance.replace(',', '.')) : undefined
      await quickLog({
        trainingTypeId: trainingTypeId || undefined,
        date: date || todayISO(),
        durationMin: durationMin !== undefined && !Number.isNaN(durationMin) ? durationMin : undefined,
        distanceKm: distanceKm !== undefined && !Number.isNaN(distanceKm) ? distanceKm : undefined,
        note: note.trim() || undefined,
      })
      toast.show('Training erfasst.', 'success')
      onSaved?.()
      onClose()
    } catch (e) {
      console.error(e)
      toast.show('Konnte nicht gespeichert werden.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Schnell erfassen"
      onClose={onClose}
      footer={
        <>
          <button className="btn-secondary flex-1" disabled={busy} onClick={onClose}>
            Abbrechen
          </button>
          <button className="btn-primary flex-1" disabled={busy} onClick={save}>
            Erfassen
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <div className="field">
          <label>Trainingsart</label>
          <select value={trainingTypeId} onChange={(e) => setTrainingTypeId(e.target.value)}>
            <option value="">— ohne —</option>
            {(types ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Datum</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="field">
            <label>Dauer (min)</label>
            <input
              type="number"
              inputMode="numeric"
              placeholder="optional"
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
            />
          </div>
          <div className="field">
            <label>Distanz (km)</label>
            <input
              type="number"
              inputMode="decimal"
              placeholder="optional"
              value={distance}
              onChange={(e) => setDistance(e.target.value)}
            />
          </div>
        </div>

        <div className="field">
          <label>Notiz</label>
          <textarea
            rows={2}
            placeholder="optional"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <p className="text-xs text-text-muted">
          Wird direkt als erledigtes Training gespeichert. Alle Felder außer dem Datum sind optional.
        </p>
      </div>
    </Modal>
  )
}
