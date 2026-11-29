import { ArrowDown, ArrowUp, Plus, Search, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { EXERCISES, EXERCISE_BY_ID, GROUP_LABEL } from '@/data/library';
import { saveTemplate } from '@/lib/store';
import type { Member, MuscleGroup, WorkoutItem, WorkoutTemplate } from '@/lib/types';
import { cn, uid } from '@/lib/utils';
import { Button, Chip, Field, Modal, inputCls } from './ui';
import { ExerciseImage } from './visuals';

export function WorkoutBuilder({ me, initial, open, onClose }: { me: Member; initial?: WorkoutTemplate | null; open: boolean; onClose: () => void }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [focus, setFocus] = useState(initial?.focus ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [items, setItems] = useState<WorkoutItem[]>(initial?.items ?? []);
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'tous'>('tous');
  const [picking, setPicking] = useState(!(initial?.items.length));

  const results = EXERCISES.filter(
    (e) => (group === 'tous' || e.group === group) && (me.platine || e.zone !== 'platine') && (`${e.name} ${e.nameEn} ${e.muscles.join(' ')}`.toLowerCase().includes(q.toLowerCase())),
  );
  const add = (id: string) => {
    const ex = EXERCISE_BY_ID[id]!;
    setItems((it) => [...it, ex.kind === 'cardio' ? { exerciseId: id, sets: 1, reps: '20 min', restSec: 0 } : ex.kind === 'gainage' ? { exerciseId: id, sets: 3, reps: '40 s', restSec: 45 } : { exerciseId: id, sets: 3, reps: '10-12', restSec: 75 }]);
  };
  const patch = (i: number, p: Partial<WorkoutItem>) => setItems((it) => it.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) =>
    setItems((it) => {
      const n = [...it];
      const j = i + d;
      if (j < 0 || j >= n.length) return it;
      [n[i], n[j]] = [n[j]!, n[i]!];
      return n;
    });

  const save = () => {
    saveTemplate({
      id: initial?.ownerId === me.id ? initial.id : uid(),
      name: name.trim(),
      focus: focus.trim() || 'Personnalisé',
      description: description.trim(),
      ownerId: me.id,
      goalIds: [me.goalId],
      items,
      createdAt: initial?.createdAt ?? new Date().toISOString(),
      source: initial?.source === 'ia' ? 'ia' : 'perso',
    });
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={initial?.ownerId === me.id ? 'Modifier l’entraînement' : 'Créer un entraînement'} wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Nom"><input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex. Jambes du dimanche" /></Field>
          <Field label="Focus"><input className={inputCls} value={focus} onChange={(e) => setFocus(e.target.value)} placeholder="Ex. Fessiers et ischios" /></Field>
        </div>
        <Field label="Description (facultatif)"><input className={inputCls} value={description} onChange={(e) => setDescription(e.target.value)} /></Field>

        <div>
          <p className="mb-2 text-xs font-medium text-muted">Exercices ({items.length})</p>
          <div className="space-y-2">
            {items.map((it, i) => {
              const ex = EXERCISE_BY_ID[it.exerciseId]!;
              return (
                <div key={i} className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface-2 p-2">
                  <ExerciseImage id={ex.id} alt="" className="h-12 w-20 rounded-lg" />
                  <div className="min-w-32 flex-1">
                    <p className="text-sm font-medium">{ex.name}</p>
                    <p className="text-xs text-muted">{GROUP_LABEL[ex.group]}</p>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-muted">
                    <input aria-label="Séries" className={cn(inputCls, 'h-8 w-12 px-2 text-center')} type="number" min={1} max={10} value={it.sets} onChange={(e) => patch(i, { sets: Math.max(1, Number(e.target.value)) })} />
                    ×
                    <input aria-label="Répétitions" className={cn(inputCls, 'h-8 w-20 px-2 text-center')} value={it.reps} onChange={(e) => patch(i, { reps: e.target.value })} />
                    <span className="ml-1">repos</span>
                    <input aria-label="Repos en secondes" className={cn(inputCls, 'h-8 w-14 px-2 text-center')} type="number" min={0} step={15} value={it.restSec} onChange={(e) => patch(i, { restSec: Number(e.target.value) })} />
                    s
                  </div>
                  <div className="flex">
                    <button className="rounded p-1.5 text-muted hover:text-ink" onClick={() => move(i, -1)} aria-label="Monter"><ArrowUp size={15} /></button>
                    <button className="rounded p-1.5 text-muted hover:text-ink" onClick={() => move(i, 1)} aria-label="Descendre"><ArrowDown size={15} /></button>
                    <button className="rounded p-1.5 text-muted hover:text-bad" onClick={() => setItems((x) => x.filter((_, k) => k !== i))} aria-label="Retirer"><Trash2 size={15} /></button>
                  </div>
                </div>
              );
            })}
          </div>
          {!picking && <Button className="mt-2" size="sm" onClick={() => setPicking(true)}><Plus size={14} /> Ajouter des exercices</Button>}
        </div>

        {picking && (
          <div className="rounded-2xl border border-line p-3">
            <div className="relative">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input className={cn(inputCls, 'pl-9')} placeholder="Chercher une machine ou un muscle" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <div className="scrollbar-none mt-2 flex gap-1.5 overflow-x-auto pb-1">
              <Chip active={group === 'tous'} onClick={() => setGroup('tous')}>Tous</Chip>
              {(Object.keys(GROUP_LABEL) as MuscleGroup[]).map((g) => <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{GROUP_LABEL[g]}</Chip>)}
            </div>
            <div className="mt-2 grid max-h-72 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {results.map((e) => {
                const count = items.filter((x) => x.exerciseId === e.id).length;
                return (
                  <button key={e.id} onClick={() => add(e.id)} className="flex items-center gap-2.5 rounded-xl border border-line p-1.5 text-left hover:border-faint">
                    <ExerciseImage id={e.id} alt="" className="h-10 w-16 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{e.name}</span>
                      <span className="block text-[11px] text-muted">{GROUP_LABEL[e.group]}</span>
                    </span>
                    {count > 0 ? <span className="mr-1 text-xs text-accent">{count}</span> : <Plus size={15} className="mr-1 text-faint" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <Button variant="primary" size="lg" className="w-full" disabled={!name.trim() || !items.length} onClick={save}>
          Enregistrer l’entraînement
        </Button>
      </div>
    </Modal>
  );
}
