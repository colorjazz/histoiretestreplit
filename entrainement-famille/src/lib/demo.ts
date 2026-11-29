import { addDays, addWeeks, parseISO, setHours } from 'date-fns';
import { EXERCISE_BY_ID } from '@/data/library';
import { MEMBER_COLORS } from '@/data/goals';
import type { AppState, ExerciseLog, HealthEntry, Invitation, Member } from './types';
import { planAhead, templateById } from './program';
import { sessionXp } from './gamification';
import { emptyState } from './store';
import { dayKey, todayKey } from './utils';

/** PRNG déterministe pour une démo stable. */
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const BASE: Record<string, number> = {
  'leg-press': 180, 'chest-press': 70, 'lat-pulldown': 80, 'shoulder-press': 50, 'seated-leg-curl': 60, 'ab-crunch': 50,
  'goblet-squat': 35, 'seated-row': 75, 'incline-db-press': 30, 'glute-drive': 90, 'lateral-raise-machine': 30, 'back-extension': 0,
  'smith-squat': 95, 'pec-fly': 60, 'face-pull': 30, 'db-rdl': 35, 'triceps-pushdown': 35, 'biceps-curl-machine': 40,
  'db-bench-press': 35, 'reverse-fly': 40, 'assisted-dips': 0, 'hammer-curl': 20, 'leg-extension': 60, 'standing-calf-raise': 100,
  'db-lunge': 20, 'hip-abductor': 70, 'hip-adductor': 70, 'seated-calf-raise': 45, 'torso-rotation': 50,
  'triceps-extension-machine': 45, 'lying-leg-curl': 50, 'barbell-squat': 135, deadlift: 185, 'heavy-db-press': 65, 'cable-woodchop': 25,
};

export function buildDemo(): AppState {
  const r = rng(42);
  const created = addWeeks(new Date(), -10).toISOString();
  const members: Member[] = [
    { id: 'm-marc', name: 'Marc', color: MEMBER_COLORS[0]!, goalId: 'masse', level: 'intermediaire', daysPerWeek: 4, preferredDays: [1, 2, 4, 5], platine: true, shareWeight: false, createdAt: created },
    { id: 'm-julie', name: 'Julie', color: MEMBER_COLORS[1]!, goalId: 'perte-poids', level: 'intermediaire', daysPerWeek: 3, preferredDays: [1, 3, 6], platine: false, shareWeight: true, targetWeight: 150, createdAt: created },
    { id: 'm-lea', name: 'Léa', color: MEMBER_COLORS[3]!, goalId: 'tonus', level: 'debutant', daysPerWeek: 3, preferredDays: [2, 4, 0], platine: false, shareWeight: false, createdAt: created },
    { id: 'm-thomas', name: 'Thomas', color: MEMBER_COLORS[2]!, goalId: 'force', level: 'avance', daysPerWeek: 3, preferredDays: [1, 3, 5], platine: true, shareWeight: true, createdAt: created },
  ];
  const strength: Record<string, number> = { 'm-marc': 1.15, 'm-julie': 0.7, 'm-lea': 0.55, 'm-thomas': 1.35 };
  const adherence: Record<string, number> = { 'm-marc': 0.9, 'm-julie': 0.85, 'm-lea': 0.7, 'm-thomas': 0.95 };

  let s: AppState = { ...emptyState(), members, currentMemberId: null };
  const start = dayKey(addWeeks(new Date(), -9));
  for (const m of members) s = planAhead(s, m.id, start, 9);
  const today = todayKey();

  // Séances passées : complétées (ou manquées) avec journal.
  s.sessions = s.sessions
    .filter((x) => x.date < today)
    .map((x) => {
      if (r() > adherence[x.memberId]!) return x;
      const t = templateById(s, x.templateId)!;
      const week = Math.floor((parseISO(x.date).getTime() - parseISO(start).getTime()) / (7 * 864e5));
      const logs: ExerciseLog[] = t.items.map((it) => {
        const ex = EXERCISE_BY_ID[it.exerciseId]!;
        if (ex.kind === 'cardio') return { exerciseId: it.exerciseId, sets: [], minutes: parseInt(it.reps) || 20 };
        const reps = parseInt(it.reps) || 10;
        const base = (BASE[it.exerciseId] ?? 40) * strength[x.memberId]!;
        const w = base ? Math.round((base * (1 + week * 0.025)) / 5) * 5 : 0;
        return {
          exerciseId: it.exerciseId,
          sets: Array.from({ length: it.sets }, (_, i) => ({ reps: Math.max(1, reps + (i === it.sets - 1 && r() < 0.4 ? -2 : 0)), weight: w, done: true })),
        };
      });
      const before = 2 + Math.round(r() * 3);
      const data = {
        logs,
        feelingBefore: Math.min(5, before),
        energyBefore: Math.min(5, 2 + Math.round(r() * 3)),
        feelingAfter: Math.min(5, before + (r() < 0.8 ? 1 : 0)),
        effort: 6 + Math.round(r() * 3),
        durationMin: 45 + Math.round(r() * 25),
        partnerIds: [] as string[],
        notes: '',
      };
      const done = setHours(parseISO(x.date), r() < 0.2 ? 7 : 18);
      return { ...x, ...data, status: 'complete' as const, completedAt: done.toISOString(), xp: 0 };
    });

  // Entraînements partagés : mêmes jours → parfois ensemble.
  const byDate = new Map<string, typeof s.sessions>();
  s.sessions.filter((x) => x.status === 'complete').forEach((x) => byDate.set(x.date, [...(byDate.get(x.date) ?? []), x]));
  for (const list of byDate.values()) {
    if (list.length < 2 || r() < 0.4) continue;
    const ids = list.map((x) => x.memberId);
    list.forEach((x) => (x.partnerIds = ids.filter((id) => id !== x.memberId)));
  }
  s.sessions.forEach((x) => {
    if (x.status === 'complete') x.xp = sessionXp(x);
  });

  // Journal santé hebdomadaire.
  const health: HealthEntry[] = [];
  const weight: Record<string, [number, number]> = { 'm-marc': [172, 0.35], 'm-julie': [168, -0.9], 'm-lea': [128, -0.1], 'm-thomas': [195, 0.2] };
  members.forEach((m) => {
    for (let w = 0; w <= 9; w++) {
      const date = dayKey(addDays(parseISO(start), w * 7 + 1));
      if (date > today) break;
      const [w0, slope] = weight[m.id]!;
      health.push({
        id: `h-${m.id}-${w}`,
        memberId: m.id,
        date,
        weight: Math.round((w0 + slope * w + (r() - 0.5) * 1.2) * 10) / 10,
        sleepHours: Math.round((6.2 + r() * 2) * 10) / 10,
        restingHr: Math.round(58 + r() * 12),
        stress: 1 + Math.round(r() * 3),
        soreness: 1 + Math.round(r() * 3),
      });
    }
  });
  s.health = health;

  // Avenir : programme + invitation en attente.
  for (const m of members) s = planAhead(s, m.id, today, 6);
  const future = s.sessions.find((x) => x.memberId === 'm-marc' && x.date > today && x.status === 'planifie');
  if (future) {
    const inv: Invitation = {
      id: 'inv-demo', fromId: 'm-marc', toId: 'm-julie', sessionId: future.id, date: future.date, time: '18:00',
      templateId: future.templateId, message: 'On y va ensemble après le souper?', status: 'en-attente', createdAt: new Date().toISOString(),
    };
    future.time = '18:00';
    s.invitations = [inv];
    s.notifications = [
      { id: 'n-demo', memberId: 'm-julie', type: 'invitation', title: 'Marc t’invite à t’entraîner', body: `${templateById(s, future.templateId)?.name} · ${future.date} à 18:00`, createdAt: inv.createdAt, read: false, invitationId: inv.id },
    ];
  }
  s.templates = [
    {
      id: 'tpl-julie-express', name: 'Express du midi', description: '35 minutes, tout en machines, pour les journées chargées.', ownerId: 'm-julie',
      goalIds: ['perte-poids'], focus: 'Corps complet', source: 'perso', createdAt: created,
      items: [
        { exerciseId: 'leg-press', sets: 3, reps: '15', restSec: 40 },
        { exerciseId: 'chest-press', sets: 3, reps: '12', restSec: 40 },
        { exerciseId: 'lat-pulldown', sets: 3, reps: '12', restSec: 40 },
        { exerciseId: 'treadmill', sets: 1, reps: '12 min', restSec: 0 },
      ],
    },
  ];
  return s;
}
