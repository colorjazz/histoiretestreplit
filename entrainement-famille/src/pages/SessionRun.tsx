import { ArrowLeft, Check, ChevronDown, Clock, Music2, Plus, Timer, TrendingUp, Users } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXERCISE_BY_ID } from '@/data/library';
import { BADGES, memberStats, sessionVolume } from '@/lib/gamification';
import { templateById } from '@/lib/program';
import { navigate } from '@/lib/router';
import { completeSession, getState, lastLogFor, useApp } from '@/lib/store';
import { embedUrl } from '@/lib/spotify';
import type { ExerciseLog, Member, Session } from '@/lib/types';
import { capitalize, cn, fmt } from '@/lib/utils';
import { Avatar, Button, Card, Empty, Field, inputCls } from '@/components/ui';
import { BadgeMedal, ExerciseImage, FeelingScale, Flame, feelingColor, feelingLabel } from '@/components/visuals';
import { ExerciseModal } from '@/components/ExerciseModal';

const ENERGY = ['Vide', 'Basse', 'Moyenne', 'Bonne', 'Pleine'];
const maxReps = (r: string) => Math.max(...(r.match(/\d+/g) ?? ['10']).map(Number));

interface Draft {
  step: 'avant' | 'seance' | 'apres';
  startedAt?: number;
  feelingBefore?: number;
  energyBefore?: number;
  feelingAfter?: number;
  effort: number;
  notes: string;
  partnerIds: string[];
  logs: ExerciseLog[];
}

export function SessionPage({ me, id }: { me: Member; id: string }) {
  const s = useApp();
  const session = s.sessions.find((x) => x.id === id);
  // On garde le déroulement affiché après la fin pour montrer la célébration.
  const [startedAsRunner] = useState(() => session?.status === 'planifie' && session.memberId === me.id);
  if (!session) return <Empty title="Séance introuvable" action={<Button onClick={() => navigate('calendrier')}>Retour au calendrier</Button>} />;
  if (!startedAsRunner) return <SessionSummary session={session} />;
  return <SessionRunner me={me} session={session} />;
}

function SessionRunner({ me, session }: { me: Member; session: Session }) {
  const s = useApp();
  const t = templateById(s, session.templateId)!;
  const draftKey = `cadence-draft-${session.id}`;
  const groupPartners = session.groupId ? s.sessions.filter((x) => x.groupId === session.groupId && x.memberId !== me.id).map((x) => x.memberId) : [];
  const [d, setD] = useState<Draft>(() => {
    const saved = localStorage.getItem(draftKey);
    if (saved) return JSON.parse(saved);
    return {
      step: 'avant',
      effort: 7,
      notes: '',
      partnerIds: groupPartners,
      logs: t.items.map((it) => {
        const ex = EXERCISE_BY_ID[it.exerciseId]!;
        const last = lastLogFor(s, me.id, it.exerciseId);
        if (ex.kind === 'cardio') return { exerciseId: it.exerciseId, sets: [], minutes: parseInt(it.reps) || 20 };
        const lastSets = last?.log.sets.filter((x) => x.done) ?? [];
        const lastW = lastSets.length ? Math.max(...lastSets.map((x) => x.weight)) : 0;
        const hitAll = lastSets.length >= it.sets && lastSets.every((x) => x.reps >= maxReps(it.reps));
        const w = lastW ? lastW + (hitAll && ex.kind === 'force' ? 5 : 0) : 0;
        return { exerciseId: it.exerciseId, sets: Array.from({ length: it.sets }, () => ({ reps: ex.kind === 'gainage' ? parseInt(it.reps) || 30 : maxReps(it.reps), weight: w, done: false })) };
      }),
    };
  });
  useEffect(() => localStorage.setItem(draftKey, JSON.stringify(d)), [d, draftKey]);
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }));
  const [now, setNow] = useState(Date.now());
  const [rest, setRest] = useState<{ until: number; total: number } | null>(null);
  const [exercise, setExercise] = useState<string | null>(null);
  const [celebrate, setCelebrate] = useState<null | { xp: number; badges: string[]; streak: number }>(null);
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);
  const elapsed = d.startedAt ? Math.floor((now - d.startedAt) / 1000) : 0;
  const restLeft = rest ? Math.max(0, Math.ceil((rest.until - now) / 1000)) : 0;
  useEffect(() => {
    if (rest && restLeft === 0) {
      navigator.vibrate?.(300);
      setRest(null);
    }
  }, [rest, restLeft]);

  const playlist = s.playlists.find((p) => p.memberId === me.id && (p.tag === t.focus || p.tag === t.name)) ?? s.playlists.find((p) => p.memberId === me.id && (!p.tag || p.tag === 'Toutes les séances'));
  const others = s.members.filter((m) => m.id !== me.id);
  const doneSets = d.logs.reduce((a, l) => a + l.sets.filter((x) => x.done).length, 0);
  const totalSets = d.logs.reduce((a, l) => a + l.sets.length, 0);

  const updateSet = (li: number, si: number, p: Partial<{ reps: number; weight: number; done: boolean }>) => {
    setD((x) => ({ ...x, logs: x.logs.map((l, i) => (i === li ? { ...l, sets: l.sets.map((st, k) => (k === si ? { ...st, ...p } : st)) } : l)) }));
    if (p.done) {
      const r = t.items[li]?.restSec ?? 60;
      if (r > 0) setRest({ until: Date.now() + r * 1000, total: r });
    }
  };

  const finish = () => {
    const before = getState();
    const unlockedBefore = Object.keys(before.unlocked[me.id] ?? {});
    const durationMin = Math.max(1, Math.round(elapsed / 60));
    completeSession(session.id, { logs: d.logs, partnerIds: d.partnerIds, feelingBefore: d.feelingBefore, energyBefore: d.energyBefore, feelingAfter: d.feelingAfter, effort: d.effort, notes: d.notes.trim() || undefined, durationMin });
    localStorage.removeItem(draftKey);
    const after = getState();
    const xp = after.sessions.find((x) => x.id === session.id)?.xp ?? 0;
    const newBadges = Object.keys(after.unlocked[me.id] ?? {}).filter((b) => !unlockedBefore.includes(b));
    setCelebrate({ xp, badges: newBadges, streak: memberStats(after, me.id).streak });
  };

  if (celebrate) return <Celebration {...celebrate} onClose={() => navigate('accueil')} onSummary={() => setCelebrate(null)} />;

  const PartnerPicker = (
    <Field label="Avec qui t’entraînes-tu?">
      <div className="flex flex-wrap gap-2">
        {others.map((m) => {
          const on = d.partnerIds.includes(m.id);
          return (
            <button key={m.id} type="button" onClick={() => set({ partnerIds: on ? d.partnerIds.filter((x) => x !== m.id) : [...d.partnerIds, m.id] })} className={cn('flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-sm', on ? 'border-accent bg-accent/10' : 'border-line text-muted')}>
              <Avatar member={m} size={24} /> {m.name}
            </button>
          );
        })}
        {others.length === 0 && <span className="text-xs text-muted">Seul aujourd’hui.</span>}
      </div>
    </Field>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => history.back()} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Retour"><ArrowLeft size={18} /></button>
        <div className="flex-1">
          <p className="text-xs text-muted">{capitalize(fmt(session.date, 'EEEE d MMMM'))}{session.time && ` · ${session.time}`}</p>
          <h1 className="font-display text-xl font-semibold tracking-tight">{t.name}</h1>
        </div>
        {d.step === 'seance' && (
          <div className="text-right">
            <p className="flex items-center gap-1.5 font-mono text-lg tabular-nums"><Clock size={15} className="text-muted" />{Math.floor(elapsed / 60)}:{String(elapsed % 60).padStart(2, '0')}</p>
            <p className="text-[11px] text-muted">{doneSets} / {totalSets} séries</p>
          </div>
        )}
      </div>

      {d.step === 'avant' && (
        <Card className="space-y-5 p-5">
          <Field label="Comment te sens-tu avant de commencer?"><FeelingScale value={d.feelingBefore} onChange={(v) => set({ feelingBefore: v })} /></Field>
          <Field label="Niveau d’énergie"><FeelingScale value={d.energyBefore} onChange={(v) => set({ energyBefore: v })} labels={ENERGY} /></Field>
          {PartnerPicker}
          {d.feelingBefore && d.feelingBefore <= 2 && (
            <p className="rounded-xl bg-warn/10 p-3 text-sm text-warn">Journée difficile : vise une séance plus légère (une série de moins, même charge). Bouger reste une victoire.</p>
          )}
          <Button variant="primary" size="lg" className="w-full" onClick={() => set({ step: 'seance', startedAt: Date.now() })}>Commencer la séance</Button>
        </Card>
      )}

      {d.step !== 'avant' && playlist && <MusicPanel kind={playlist.kind} id={playlist.spotifyId} name={playlist.name} />}

      {d.step === 'seance' && (
        <>
          {d.logs.map((l, li) => {
            const ex = EXERCISE_BY_ID[l.exerciseId]!;
            const it = t.items[li];
            const last = lastLogFor(s, me.id, l.exerciseId);
            const complete = ex.kind === 'cardio' ? Boolean(l.done) : l.sets.length > 0 && l.sets.every((x) => x.done);
            return (
              <Card key={li} className={cn('overflow-hidden', complete && 'border-ok/40')}>
                <div className="flex gap-3 p-3">
                  <button onClick={() => setExercise(ex.id)} className="shrink-0"><ExerciseImage id={ex.id} alt={ex.name} className="h-20 w-36 rounded-xl" /></button>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium">{complete && <Check size={16} className="text-ok" />}{ex.name}</p>
                    <p className="text-xs text-muted">Cible : {ex.kind === 'cardio' ? it?.reps : `${it?.sets} × ${it?.reps}`}{it?.restSec ? ` · repos ${it.restSec} s` : ''}</p>
                    {last && ex.kind !== 'cardio' && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-muted"><TrendingUp size={12} />Dernière fois : {last.log.sets.filter((x) => x.done).map((x) => `${x.reps}×${x.weight}`).join(', ')}</p>
                    )}
                    <button onClick={() => setExercise(ex.id)} className="mt-1 text-xs text-accent">Voir la technique</button>
                  </div>
                </div>
                {ex.kind === 'cardio' ? (
                  <div className="flex items-center gap-3 border-t border-line p-3">
                    <input type="number" inputMode="numeric" className={cn(inputCls, 'w-24')} value={l.minutes ?? 0} onChange={(e) => setD((x) => ({ ...x, logs: x.logs.map((y, i) => (i === li ? { ...y, minutes: Number(e.target.value) } : y)) }))} />
                    <span className="text-sm text-muted">minutes</span>
                    <Button size="sm" className="ml-auto" variant={complete ? 'secondary' : 'primary'} onClick={() => setD((x) => ({ ...x, logs: x.logs.map((y, i) => (i === li ? { ...y, done: !y.done } : y)) }))}>
                      <Check size={14} /> {complete ? 'Fait' : 'Terminer'}
                    </Button>
                  </div>
                ) : (
                  <div className="border-t border-line">
                    <div className="grid grid-cols-[2rem_1fr_1fr_3rem] gap-2 px-3 pt-2 text-[11px] font-medium uppercase tracking-wider text-faint">
                      <span>Série</span><span>{ex.kind === 'gainage' ? 'Lest (lb)' : 'Charge (lb)'}</span><span>{ex.kind === 'gainage' ? 'Secondes' : 'Répétitions'}</span><span />
                    </div>
                    {l.sets.map((st, si) => (
                      <div key={si} className={cn('grid grid-cols-[2rem_1fr_1fr_3rem] items-center gap-2 px-3 py-1.5', st.done && 'bg-ok/5')}>
                        <span className="text-sm tabular-nums text-muted">{si + 1}</span>
                        <input type="number" inputMode="decimal" step={5} className={cn(inputCls, 'h-9')} value={st.weight} onChange={(e) => updateSet(li, si, { weight: Number(e.target.value) })} />
                        <input type="number" inputMode="numeric" className={cn(inputCls, 'h-9')} value={st.reps} onChange={(e) => updateSet(li, si, { reps: Number(e.target.value) })} />
                        <button onClick={() => updateSet(li, si, { done: !st.done })} className={cn('flex h-9 w-full items-center justify-center rounded-xl border', st.done ? 'border-ok bg-ok text-bg' : 'border-line text-faint hover:text-ink')} aria-label="Série faite">
                          <Check size={16} />
                        </button>
                      </div>
                    ))}
                    <button onClick={() => setD((x) => ({ ...x, logs: x.logs.map((y, i) => (i === li ? { ...y, sets: [...y.sets, { ...(y.sets.at(-1) ?? { reps: 10, weight: 0 }), done: false }] } : y)) }))} className="flex w-full items-center justify-center gap-1.5 py-2.5 text-xs text-muted hover:text-ink">
                      <Plus size={13} /> Ajouter une série
                    </button>
                  </div>
                )}
              </Card>
            );
          })}
          <Button variant="primary" size="lg" className="w-full" onClick={() => set({ step: 'apres' })}>Passer au bilan</Button>
        </>
      )}

      {d.step === 'apres' && (
        <Card className="space-y-5 p-5">
          <Field label="Comment te sens-tu après la séance?"><FeelingScale value={d.feelingAfter} onChange={(v) => set({ feelingAfter: v })} /></Field>
          <Field label={`Effort perçu : ${d.effort} / 10`}>
            <input type="range" min={1} max={10} value={d.effort} onChange={(e) => set({ effort: Number(e.target.value) })} className="w-full accent-[var(--color-accent)]" />
            <div className="flex justify-between text-[11px] text-faint"><span>Très facile</span><span>Maximal</span></div>
          </Field>
          {PartnerPicker}
          <Field label="Notes (facultatif)">
            <textarea className={cn(inputCls, 'h-20 py-2')} value={d.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Douleur, machine occupée, record…" />
          </Field>
          <div className="flex gap-2">
            <Button onClick={() => set({ step: 'seance' })}>Retour</Button>
            <Button variant="primary" size="lg" className="flex-1" onClick={finish}><Flame size={18} /> Terminer la séance</Button>
          </div>
        </Card>
      )}

      {rest && (
        <div className="fixed inset-x-3 bottom-20 z-40 mx-auto max-w-md lg:bottom-6">
          <div className="rise flex items-center gap-3 rounded-2xl border border-line bg-surface-2 p-3 shadow-2xl">
            <Timer size={18} className="text-accent" />
            <div className="flex-1">
              <p className="text-sm font-medium">Repos : {restLeft} s</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full bg-accent transition-[width] duration-1000 ease-linear" style={{ width: `${(restLeft / rest.total) * 100}%` }} /></div>
            </div>
            <Button size="sm" variant="ghost" onClick={() => setRest((r) => (r ? { ...r, until: r.until + 15000, total: r.total + 15 } : r))}>+15 s</Button>
            <Button size="sm" onClick={() => setRest(null)}>Passer</Button>
          </div>
        </div>
      )}
      <ExerciseModal id={exercise} memberId={me.id} onClose={() => setExercise(null)} />
    </div>
  );
}

function MusicPanel({ kind, id, name }: { kind: string; id: string; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <Card className="overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <Music2 size={17} className="text-ok" />
        <span className="flex-1 text-sm"><span className="font-medium">Musique</span> <span className="text-muted">· {name}</span></span>
        <ChevronDown size={16} className={cn('text-muted transition-transform', open && 'rotate-180')} />
      </button>
      {open && <iframe title={name} src={embedUrl(kind, id)} className="h-[152px] w-full border-0" allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="lazy" />}
    </Card>
  );
}

function Celebration({ xp, badges, streak, onClose, onSummary }: { xp: number; badges: string[]; streak: number; onClose: () => void; onSummary: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div ref={ref} className="mx-auto flex max-w-md flex-col items-center py-10 text-center">
      <div className="rise relative flex h-36 w-36 items-center justify-center rounded-full bg-accent/10">
        <Flame size={92} live />
      </div>
      <h1 className="mt-6 font-display text-3xl font-semibold tracking-tight">Séance terminée</h1>
      <p className="mt-1 text-muted">+{xp} XP · série de {streak} semaine{streak > 1 ? 's' : ''}</p>
      {badges.length > 0 && (
        <div className="mt-8 w-full">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-faint">Nouveau{badges.length > 1 ? 'x' : ''} badge{badges.length > 1 ? 's' : ''}</p>
          <div className="flex flex-wrap justify-center gap-4">
            {badges.map((id) => {
              const b = BADGES.find((x) => x.id === id)!;
              return (
                <div key={id} className="rise w-28">
                  <BadgeMedal badge={b} unlocked size={72} />
                  <p className="mt-2 text-sm font-medium">{b.name}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}
      <div className="mt-10 flex gap-2">
        <Button onClick={onSummary}>Voir le résumé</Button>
        <Button variant="primary" onClick={onClose}>Retour à l’accueil</Button>
      </div>
    </div>
  );
}

export function SessionSummary({ session }: { session: Session }) {
  const s = useApp();
  const t = templateById(s, session.templateId);
  const member = s.members.find((m) => m.id === session.memberId);
  const partners = session.partnerIds.map((id) => s.members.find((m) => m.id === id)!).filter(Boolean);
  const volume = useMemo(() => sessionVolume(session), [session]);
  const done = session.status === 'complete';
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center gap-3">
        <button onClick={() => history.back()} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-ink" aria-label="Retour"><ArrowLeft size={18} /></button>
        <Avatar member={member} size={34} />
        <div className="flex-1">
          <p className="text-xs text-muted">{member?.name} · {capitalize(fmt(session.date, 'EEEE d MMMM'))}</p>
          <h1 className="font-display text-xl font-semibold tracking-tight">{t?.name}</h1>
        </div>
        {done && <Flame size={30} />}
      </div>
      {!done ? (
        <Card className="p-5 text-sm text-muted">Séance prévue{session.time ? ` à ${session.time}` : ''}. {t?.items.length} exercices · {t?.focus}.</Card>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Card className="p-4"><p className="text-[11px] uppercase tracking-wider text-faint">Durée</p><p className="mt-1 font-display text-xl font-semibold">{session.durationMin ?? '—'} min</p></Card>
            <Card className="p-4"><p className="text-[11px] uppercase tracking-wider text-faint">Volume</p><p className="mt-1 font-display text-xl font-semibold">{volume.toLocaleString('fr-CA')} lb</p></Card>
            <Card className="p-4"><p className="text-[11px] uppercase tracking-wider text-faint">Ressenti</p><p className="mt-1 text-sm font-semibold"><span style={{ color: feelingColor(session.feelingBefore) }}>{feelingLabel(session.feelingBefore)}</span> <span className="text-faint">→</span> <span style={{ color: feelingColor(session.feelingAfter) }}>{feelingLabel(session.feelingAfter)}</span></p></Card>
            <Card className="p-4"><p className="text-[11px] uppercase tracking-wider text-faint">XP</p><p className="mt-1 font-display text-xl font-semibold">+{session.xp ?? 0}</p></Card>
          </div>
          {partners.length > 0 && (
            <Card className="flex items-center gap-3 p-4 text-sm"><Users size={16} className="text-muted" />Entraînement fait avec {partners.map((p) => p.name).join(', ')}</Card>
          )}
          <Card className="divide-y divide-line">
            {(session.logs ?? []).map((l, i) => {
              const ex = EXERCISE_BY_ID[l.exerciseId];
              if (!ex) return null;
              return (
                <div key={i} className="flex items-center gap-3 p-3">
                  <ExerciseImage id={ex.id} alt="" className="h-10 w-16 rounded-md" />
                  <span className="flex-1 text-sm">{ex.name}</span>
                  <span className="text-right text-xs tabular-nums text-muted">{ex.kind === 'cardio' ? `${l.minutes ?? 0} min` : l.sets.filter((x) => x.done).map((x) => `${x.reps}×${x.weight}`).join('  ') || '—'}</span>
                </div>
              );
            })}
          </Card>
          {session.notes && <Card className="p-4 text-sm text-muted">« {session.notes} »</Card>}
        </>
      )}
    </div>
  );
}
