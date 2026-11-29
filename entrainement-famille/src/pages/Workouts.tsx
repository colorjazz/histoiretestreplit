import { CalendarPlus, Copy, Gem, Pencil, Play, Plus, Search, Sparkles, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { GOAL_BY_ID, LEVEL_LABEL } from '@/data/goals';
import { EQUIPMENT_LABEL, EXERCISES, EXERCISE_BY_ID, GROUP_LABEL } from '@/data/library';
import { estimateMinutes, memberProgram } from '@/lib/program';
import { navigate } from '@/lib/router';
import { deleteTemplate, startNow, useApp } from '@/lib/store';
import type { Equipment, Member, MuscleGroup, WorkoutTemplate } from '@/lib/types';
import { cn, uid } from '@/lib/utils';
import { Avatar, Button, Card, Chip, Empty, Segmented, inputCls } from '@/components/ui';
import { ExerciseImage } from '@/components/visuals';
import { ExerciseModal } from '@/components/ExerciseModal';
import { WorkoutBuilder } from '@/components/WorkoutBuilder';
import { PlanModal } from '@/components/PlanModals';

type Tab = 'programme' | 'perso' | 'bibliotheque';

export function WorkoutsPage({ me }: { me: Member }) {
  const s = useApp();
  const [tab, setTab] = useState<Tab>('programme');
  const [exercise, setExercise] = useState<string | null>(null);
  const [builder, setBuilder] = useState<{ open: boolean; initial?: WorkoutTemplate | null; key: string }>({ open: false, key: '0' });
  const [plan, setPlan] = useState<string | null>(null);
  const program = useMemo(() => memberProgram(me), [me]);
  const mine = s.templates.filter((t) => t.ownerId === me.id);
  const family = s.templates.filter((t) => t.ownerId && t.ownerId !== me.id);
  const goal = GOAL_BY_ID[me.goalId];

  const openBuilder = (initial?: WorkoutTemplate | null) => setBuilder({ open: true, initial, key: uid() });
  const actions = (t: WorkoutTemplate) => ({
    start: () => navigate(`seance/${startNow(me.id, t.id)}`),
    plan: () => setPlan(t.id),
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight">Entraînements</h1>
          <p className="text-sm text-muted">Adaptés aux machines Éconofitness.</p>
        </div>
        <Button variant="primary" onClick={() => openBuilder(null)}><Plus size={16} /> Créer un entraînement</Button>
      </div>
      <Segmented value={tab} onChange={setTab} options={[{ value: 'programme', label: 'Mon programme' }, { value: 'perso', label: `Mes entraînements (${mine.length})` }, { value: 'bibliotheque', label: 'Exercices' }]} />

      {tab === 'programme' && (
        <>
          <Card className="p-4">
            <p className="text-xs font-medium uppercase tracking-wider text-faint">Objectif</p>
            <p className="mt-1 font-display text-lg font-semibold">{goal.label}</p>
            <p className="text-sm text-muted">{goal.description}</p>
            <p className="mt-2 text-xs text-muted">
              {LEVEL_LABEL[me.level]} · {me.daysPerWeek} séances par semaine · {goal.sets} × {goal.reps}, repos {goal.restSec} s{me.platine ? ' · Zone Platine incluse' : ''}
            </p>
            <Button size="sm" variant="ghost" className="mt-2 -ml-2" onClick={() => navigate('profil')}>Changer d’objectif</Button>
          </Card>
          <div className="grid gap-4 md:grid-cols-2">
            {program.map((t, i) => (
              <TemplateCard key={t.id} t={t} label={`Jour ${i + 1}`} onExercise={setExercise} {...actions(t)} onCopy={() => openBuilder({ ...t, id: uid(), ownerId: null, name: `${t.name} (perso)` })} />
            ))}
          </div>
        </>
      )}

      {tab === 'perso' && (
        <>
          {mine.length === 0 ? (
            <Empty
              title="Aucun entraînement personnalisé"
              body="Crée tes propres séances avec les machines du gym pour y accéder en un clic, ou demande au coach IA d’en générer une."
              action={<div className="flex justify-center gap-2"><Button variant="primary" onClick={() => openBuilder(null)}><Plus size={16} /> Créer</Button><Button onClick={() => navigate('coach')}><Sparkles size={16} /> Coach IA</Button></div>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {mine.map((t) => (
                <TemplateCard key={t.id} t={t} label={t.source === 'ia' ? 'Généré par IA' : 'Personnalisé'} onExercise={setExercise} {...actions(t)} onEdit={() => openBuilder(t)} onDelete={() => deleteTemplate(t.id)} />
              ))}
            </div>
          )}
          {family.length > 0 && (
            <div>
              <p className="mb-2 mt-4 text-sm font-semibold">Entraînements de la famille</p>
              <div className="grid gap-4 md:grid-cols-2">
                {family.map((t) => {
                  const owner = s.members.find((m) => m.id === t.ownerId);
                  return <TemplateCard key={t.id} t={t} label={<span className="flex items-center gap-1.5"><Avatar member={owner} size={16} />{owner?.name}</span>} onExercise={setExercise} {...actions(t)} onCopy={() => openBuilder({ ...t, id: uid(), ownerId: null })} />;
                })}
              </div>
            </div>
          )}
        </>
      )}

      {tab === 'bibliotheque' && <Library me={me} onOpen={setExercise} />}

      <ExerciseModal id={exercise} memberId={me.id} onClose={() => setExercise(null)} />
      {builder.open && <WorkoutBuilder key={builder.key} me={me} initial={builder.initial} open onClose={() => setBuilder((b) => ({ ...b, open: false }))} />}
      <PlanModal me={me} open={!!plan} templateId={plan ?? undefined} onClose={() => setPlan(null)} />
    </div>
  );
}

function TemplateCard({ t, label, onExercise, start, plan, onCopy, onEdit, onDelete }: { t: WorkoutTemplate; label: React.ReactNode; onExercise: (id: string) => void; start: () => void; plan: () => void; onCopy?: () => void; onEdit?: () => void; onDelete?: () => void }) {
  return (
    <Card className="flex flex-col p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-faint">{label}</p>
          <p className="font-display text-lg font-semibold">{t.name}</p>
          <p className="text-xs text-muted">{t.focus} · {t.items.length} exercices · environ {estimateMinutes(t)} min</p>
        </div>
        <div className="flex">
          {onCopy && <button className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" title="Personnaliser une copie" onClick={onCopy}><Copy size={15} /></button>}
          {onEdit && <button className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" title="Modifier" onClick={onEdit}><Pencil size={15} /></button>}
          {onDelete && <button className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-bad" title="Supprimer" onClick={onDelete}><Trash2 size={15} /></button>}
        </div>
      </div>
      <div className="mt-3 flex-1 divide-y divide-line">
        {t.items.map((it, i) => {
          const ex = EXERCISE_BY_ID[it.exerciseId];
          if (!ex) return null;
          return (
            <button key={i} onClick={() => onExercise(ex.id)} className="flex w-full items-center gap-3 py-2 text-left hover:opacity-80">
              <ExerciseImage id={ex.id} alt="" className="h-10 w-16 shrink-0 rounded-md" />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5 truncate text-sm">{ex.name}{ex.zone === 'platine' && <Gem size={12} className="text-[#9fe3dc]" />}</span>
                {it.note && <span className="block text-[11px] text-faint">{it.note}</span>}
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted">{ex.kind === 'cardio' ? it.reps : `${it.sets} × ${it.reps}`}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" className="flex-1" onClick={start}><Play size={15} /> Commencer</Button>
        <Button className="flex-1" onClick={plan}><CalendarPlus size={15} /> Planifier</Button>
      </div>
    </Card>
  );
}

function Library({ me, onOpen }: { me: Member; onOpen: (id: string) => void }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'tous'>('tous');
  const [equip, setEquip] = useState<Equipment | 'tous'>('tous');
  const list = EXERCISES.filter((e) => (group === 'tous' || e.group === group) && (equip === 'tous' || e.equipment === equip) && `${e.name} ${e.nameEn} ${e.muscles.join(' ')}`.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="space-y-3">
      <div className="relative max-w-md">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
        <input className={cn(inputCls, 'pl-9')} placeholder="Chercher (ex. Leg Press, fessiers)" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
        <Chip active={group === 'tous'} onClick={() => setGroup('tous')}>Tous les muscles</Chip>
        {(Object.keys(GROUP_LABEL) as MuscleGroup[]).map((g) => <Chip key={g} active={group === g} onClick={() => setGroup(g)}>{GROUP_LABEL[g]}</Chip>)}
      </div>
      <div className="scrollbar-none flex gap-1.5 overflow-x-auto">
        <Chip active={equip === 'tous'} onClick={() => setEquip('tous')}>Tout l’équipement</Chip>
        {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((g) => <Chip key={g} active={equip === g} onClick={() => setEquip(g)}>{EQUIPMENT_LABEL[g]}</Chip>)}
      </div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
        {list.map((e) => (
          <button key={e.id} onClick={() => onOpen(e.id)} className={cn('overflow-hidden rounded-2xl border border-line bg-surface text-left transition-colors hover:border-faint', e.zone === 'platine' && !me.platine && 'opacity-60')}>
            <ExerciseImage id={e.id} alt={e.name} className="aspect-video w-full" />
            <div className="p-3">
              <p className="text-sm font-medium leading-tight">{e.name}</p>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted">
                {GROUP_LABEL[e.group]} · {EQUIPMENT_LABEL[e.equipment]}
                {e.zone === 'platine' && <><Gem size={11} className="text-[#9fe3dc]" /> Platine</>}
              </p>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
