import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import type { Program, ProgramStage, IntensityMode } from '../db/types'
import { createProgram, updateProgram, deleteProgram } from '../db/api'
import { newId } from '../db/util'
import { PageHeader } from '../components/PageHeader'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { useConfirm } from '../components/Confirm'
import { IconPlus, IconEdit, IconTrash } from '../components/icons'

type StageDraft = { id: string; label: string; mode: IntensityMode; value: string; reps: string }
type ProgramDraft = { id?: string; name: string; stages: StageDraft[] }

const emptyStage = (label: string): StageDraft => ({ id: newId(), label, mode: 'rir', value: '3', reps: '' })

const defaultProgram = (): ProgramDraft => ({
  name: '',
  stages: [emptyStage('A1'), emptyStage('A2'), emptyStage('A3'), emptyStage('A4')],
})

export default function Programs() {
  const toast = useToast()
  const confirm = useConfirm()
  const programs = useLiveQuery(() => db.programs.orderBy('name').toArray(), [])
  const [draft, setDraft] = useState<ProgramDraft | null>(null)

  const addStage = () => {
    if (!draft) return
    const n = draft.stages.length + 1
    setDraft({ ...draft, stages: [...draft.stages, emptyStage(`A${n}`)] })
  }
  const removeStage = (id: string) => {
    if (!draft) return
    setDraft({ ...draft, stages: draft.stages.filter((s) => s.id !== id) })
  }
  const patchStage = (id: string, patch: Partial<StageDraft>) => {
    if (!draft) return
    setDraft({ ...draft, stages: draft.stages.map((s) => (s.id === id ? { ...s, ...patch } : s)) })
  }

  const save = async () => {
    if (!draft) return
    const name = draft.name.trim()
    if (!name) { toast.show('Bitte einen Namen eingeben.', 'error'); return }
    if (draft.stages.length === 0) { toast.show('Mindestens eine Stufe nötig.', 'error'); return }
    const stages: ProgramStage[] = draft.stages.map((s) => ({
      id: s.id,
      label: s.label.trim() || '–',
      mode: s.mode,
      value: Number(String(s.value).replace(',', '.')) || 0,
      reps: s.reps.trim() || undefined,
    }))
    if (draft.id) {
      await updateProgram(draft.id, { name, stages })
      toast.show('Schema gespeichert.', 'success')
    } else {
      await createProgram({ name, stages })
      toast.show('Schema angelegt.', 'success')
    }
    setDraft(null)
  }

  const remove = async (p: Program) => {
    const ok = await confirm({ title: 'Schema löschen', message: `"${p.name}" löschen?`, danger: true, confirmLabel: 'Löschen' })
    if (!ok) return
    await deleteProgram(p.id)
    toast.show('Gelöscht.', 'success')
  }

  const openEdit = (p: Program) => {
    setDraft({
      id: p.id,
      name: p.name,
      stages: p.stages.map((s) => ({ id: s.id, label: s.label, mode: s.mode, value: String(s.value).replace('.', ','), reps: s.reps ?? '' })),
    })
  }

  return (
    <div>
      <PageHeader title="Progressionsschemata" back subtitle="Gym-Stufen (Prozent oder RIR)" />

      <div className="mb-4">
        <button className="btn-primary w-full" onClick={() => setDraft(defaultProgram())}>
          <IconPlus width={20} height={20} /> Neues Schema
        </button>
      </div>

      {programs === undefined ? (
        <p className="text-text-muted">Lädt…</p>
      ) : programs.length === 0 ? (
        <div className="card text-center text-text-muted py-8">
          <p>Noch keine Schemata.</p>
          <p className="text-sm mt-1">Lege z.B. „Basis 4 Stufen" mit A1–A4 an.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {programs.map((p) => (
            <div key={p.id} className="card">
              <div className="flex items-start gap-2">
                <div className="grow min-w-0">
                  <div className="font-semibold">{p.name}</div>
                  <div className="text-sm text-text-muted mt-0.5 flex flex-wrap gap-1">
                    {p.stages.map((s) => (
                      <span key={s.id} className="chip bg-surface-2 text-text-secondary text-xs">
                        {s.label}: {s.mode === 'prozent' ? `${s.value}%` : `RIR ${s.value}`}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex gap-1 shrink-0">
                  <button className="btn-icon text-text-secondary hover:bg-surface-2" onClick={() => openEdit(p)} aria-label="Bearbeiten">
                    <IconEdit width={18} height={18} />
                  </button>
                  <button className="btn-icon text-danger hover:bg-surface-2" onClick={() => remove(p)} aria-label="Löschen">
                    <IconTrash width={18} height={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={!!draft}
        title={draft?.id ? 'Schema bearbeiten' : 'Neues Schema'}
        onClose={() => setDraft(null)}
        footer={
          <>
            <button className="btn-secondary flex-1" onClick={() => setDraft(null)}>Abbrechen</button>
            <button className="btn-primary flex-1" onClick={save}>Speichern</button>
          </>
        }
      >
        {draft && (
          <div className="flex flex-col gap-3">
            <div className="field">
              <label>Name</label>
              <input value={draft.name} placeholder="z.B. Basis 4 Stufen" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-2">Stufen</label>
              <div className="flex flex-col gap-2">
                {draft.stages.map((s) => (
                  <div key={s.id} className="bg-surface-2 border border-border rounded-xl p-2 flex items-center gap-2">
                    <input className="w-14 py-2 text-center" value={s.label} onChange={(e) => patchStage(s.id, { label: e.target.value })} />
                    <select className="py-2" value={s.mode} onChange={(e) => patchStage(s.id, { mode: e.target.value as IntensityMode })}>
                      <option value="rir">RIR</option>
                      <option value="prozent">%</option>
                    </select>
                    <input className="w-16 py-2 text-right" inputMode="decimal" value={s.value} onChange={(e) => patchStage(s.id, { value: e.target.value })} />
                    <input className="w-20 py-2 text-center" placeholder="Wdh." value={s.reps} onChange={(e) => patchStage(s.id, { reps: e.target.value })} />
                    <button className="btn-icon text-danger hover:bg-border shrink-0" onClick={() => removeStage(s.id)} aria-label="Stufe entfernen">
                      <IconTrash width={16} height={16} />
                    </button>
                  </div>
                ))}
              </div>
              <button className="btn-secondary w-full mt-2 py-2 text-sm" onClick={addStage}>
                <IconPlus width={16} height={16} /> Stufe
              </button>
              <p className="text-xs text-text-muted mt-2">
                Modus je Stufe: RIR (Anstrengung, Standard) oder % (vom Zielgewicht). Wdh. optional, z.B. „8-6-4".
              </p>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
