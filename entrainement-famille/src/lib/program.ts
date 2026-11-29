import { addDays, parseISO } from 'date-fns';
import { GOAL_BY_ID } from '@/data/goals';
import { EXERCISE_BY_ID } from '@/data/library';
import type { AppState, GoalId, Level, Member, Session, WorkoutItem, WorkoutTemplate } from './types';
import { dayKey, uid } from './utils';

interface Slot {
  id: string;
  name: string;
  focus: string;
  exercises: string[];
}

export const SLOTS: Record<string, Slot> = {
  'full-a': { id: 'full-a', name: 'Corps complet A', focus: 'Corps complet', exercises: ['leg-press', 'chest-press', 'lat-pulldown', 'shoulder-press', 'seated-leg-curl', 'ab-crunch'] },
  'full-b': { id: 'full-b', name: 'Corps complet B', focus: 'Corps complet', exercises: ['goblet-squat', 'seated-row', 'incline-db-press', 'glute-drive', 'lateral-raise-machine', 'back-extension'] },
  'full-c': { id: 'full-c', name: 'Corps complet C', focus: 'Corps complet', exercises: ['smith-squat', 'pec-fly', 'face-pull', 'db-rdl', 'triceps-pushdown', 'biceps-curl-machine', 'plank'] },
  'haut-a': { id: 'haut-a', name: 'Haut du corps A', focus: 'Haut du corps', exercises: ['chest-press', 'lat-pulldown', 'shoulder-press', 'seated-row', 'triceps-pushdown', 'biceps-curl-machine'] },
  'haut-b': { id: 'haut-b', name: 'Haut du corps B', focus: 'Haut du corps', exercises: ['db-bench-press', 'seated-row', 'lateral-raise-machine', 'reverse-fly', 'assisted-dips', 'hammer-curl'] },
  'bas-a': { id: 'bas-a', name: 'Bas du corps A', focus: 'Jambes et fessiers', exercises: ['leg-press', 'leg-extension', 'seated-leg-curl', 'glute-drive', 'standing-calf-raise', 'ab-crunch'] },
  'bas-b': { id: 'bas-b', name: 'Bas du corps B', focus: 'Jambes et fessiers', exercises: ['smith-squat', 'db-rdl', 'db-lunge', 'hip-abductor', 'hip-adductor', 'seated-calf-raise', 'torso-rotation'] },
  push: { id: 'push', name: 'Poussée', focus: 'Pectoraux, épaules, triceps', exercises: ['chest-press', 'incline-db-press', 'shoulder-press', 'lateral-raise-machine', 'pec-fly', 'triceps-extension-machine'] },
  pull: { id: 'pull', name: 'Tirage', focus: 'Dos et biceps', exercises: ['lat-pulldown', 'seated-row', 'face-pull', 'reverse-fly', 'biceps-curl-machine', 'hammer-curl'] },
  jambes: { id: 'jambes', name: 'Jambes', focus: 'Jambes et fessiers', exercises: ['leg-press', 'leg-extension', 'lying-leg-curl', 'glute-drive', 'standing-calf-raise', 'back-extension'] },
  'cardio-tronc': { id: 'cardio-tronc', name: 'Cardio et tronc', focus: 'Cardio', exercises: ['rower', 'cable-woodchop', 'plank', 'ab-crunch', 'torso-rotation'] },
};

const SPLITS: Record<number, string[]> = {
  1: ['full-a'],
  2: ['full-a', 'full-b'],
  3: ['full-a', 'full-b', 'full-c'],
  4: ['haut-a', 'bas-a', 'haut-b', 'bas-b'],
  5: ['push', 'pull', 'jambes', 'haut-b', 'bas-b'],
  6: ['push', 'pull', 'jambes', 'haut-b', 'bas-b', 'cardio-tronc'],
};

const PLATINE_SWAP: Record<string, string> = {
  'smith-squat': 'barbell-squat',
  'db-rdl': 'deadlift',
  'db-bench-press': 'heavy-db-press',
  'goblet-squat': 'barbell-squat',
};

const CARDIO_ROTATION = ['treadmill', 'elliptical', 'bike', 'stair-climber', 'rower'];

export function splitFor(member: Pick<Member, 'daysPerWeek' | 'goalId'>): string[] {
  const n = Math.max(1, Math.min(6, member.daysPerWeek));
  const split = [...SPLITS[n]!];
  if ((member.goalId === 'endurance' || member.goalId === 'perte-poids') && n >= 4) split[split.length - 1] = 'cardio-tronc';
  return split;
}

export const programTemplateId = (goal: GoalId, slot: string, level: Level, platine: boolean) =>
  `prog:${goal}:${slot}:${level}:${platine ? 'p' : 'r'}`;

export function buildProgramTemplate(goalId: GoalId, slotId: string, level: Level, platine: boolean): WorkoutTemplate {
  const goal = GOAL_BY_ID[goalId];
  const slot = SLOTS[slotId] ?? SLOTS['full-a']!;
  let ids = slot.exercises.map((id) => (platine && (goalId === 'force' || goalId === 'masse') && PLATINE_SWAP[id]) || id);
  if (level === 'debutant') ids = ids.slice(0, 5);
  const isCardioSlot = slotId === 'cardio-tronc';
  const items: WorkoutItem[] = ids.map((id, i) => {
    const ex = EXERCISE_BY_ID[id]!;
    if (ex.kind === 'cardio') return { exerciseId: id, sets: 1, reps: `${Math.max(goal.cardioMin, 15)} min`, restSec: 0 };
    if (ex.kind === 'gainage') return { exerciseId: id, sets: 3, reps: level === 'debutant' ? '30 s' : '45 s', restSec: 45 };
    let sets = goal.sets;
    let reps = goal.reps;
    let restSec = goal.restSec;
    if (goalId === 'force' && i >= 3) {
      sets = 3;
      reps = '8-10';
      restSec = 90;
    }
    if (level === 'debutant') sets = Math.max(2, sets - 1);
    if (level === 'avance' && i < 2) sets += 1;
    if (isCardioSlot) {
      sets = 3;
      reps = '15';
      restSec = 30;
    }
    return { exerciseId: id, sets, reps, restSec };
  });
  if (goal.cardioMin > 0 && !isCardioSlot) {
    const cardio = CARDIO_ROTATION[Object.keys(SLOTS).indexOf(slotId) % CARDIO_ROTATION.length]!;
    items.push({ exerciseId: cardio, sets: 1, reps: `${goal.cardioMin} min`, restSec: 0, note: 'Fin de séance' });
  }
  return {
    id: programTemplateId(goalId, slot.id, level, platine),
    name: slot.name,
    description: `${goal.label} · ${goal.description}`,
    ownerId: null,
    goalIds: [goalId],
    focus: slot.focus,
    items,
    createdAt: '2026-01-01',
    source: 'programme',
  };
}

export function templateById(state: Pick<AppState, 'templates'>, id: string): WorkoutTemplate | undefined {
  if (id.startsWith('prog:')) {
    const [, goal, slot, level, p] = id.split(':');
    return buildProgramTemplate(goal as GoalId, slot!, level as Level, p === 'p');
  }
  return state.templates.find((t) => t.id === id);
}

export function memberProgram(member: Member): WorkoutTemplate[] {
  return splitFor(member).map((slot) => buildProgramTemplate(member.goalId, slot, member.level, member.platine));
}

export const estimateMinutes = (t: WorkoutTemplate) =>
  Math.round(
    t.items.reduce((sum, it) => {
      const m = /(\d+)\s*min/.exec(it.reps);
      if (m) return sum + Number(m[1]);
      return sum + it.sets * (0.75 + it.restSec / 60);
    }, 5),
  );

/** Planifie les séances automatiques du programme sur les jours préférés. */
export function planAhead(state: AppState, memberId: string, from: string, weeks = 6): AppState {
  const member = state.members.find((m) => m.id === memberId);
  if (!member) return state;
  const kept = state.sessions.filter(
    (s) => !(s.memberId === memberId && s.auto && s.status === 'planifie' && !s.groupId && s.date >= from),
  );
  const split = splitFor(member);
  const days = [...member.preferredDays].sort((a, b) => a - b).slice(0, member.daysPerWeek);
  const busy = new Set(kept.filter((s) => s.memberId === memberId).map((s) => s.date));
  const last = kept
    .filter((s) => s.memberId === memberId && s.templateId.startsWith('prog:') && s.date < from)
    .sort((a, b) => a.date.localeCompare(b.date))
    .at(-1);
  let idx = last ? (split.indexOf(last.templateId.split(':')[2]!) + 1) % split.length : 0;
  if (idx < 0) idx = 0;
  const added: Session[] = [];
  const start = parseISO(from);
  for (let d = 0; d < weeks * 7; d++) {
    const date = addDays(start, d);
    if (!days.includes(date.getDay())) continue;
    const key = dayKey(date);
    if (busy.has(key)) continue;
    const slot = split[idx % split.length]!;
    idx++;
    added.push({
      id: uid(),
      memberId,
      date: key,
      templateId: programTemplateId(member.goalId, slot, member.level, member.platine),
      status: 'planifie',
      auto: true,
      partnerIds: [],
    });
  }
  return { ...state, sessions: [...kept, ...added] };
}

/** S'assure que chaque membre a au moins trois semaines de séances à venir. */
export function ensurePlanned(state: AppState): AppState {
  let next = state;
  const horizon = dayKey(addDays(new Date(), 21));
  for (const m of state.members) {
    const future = next.sessions.filter((s) => s.memberId === m.id && s.auto && s.status === 'planifie');
    const lastDate = future.map((s) => s.date).sort().at(-1);
    if (!lastDate || lastDate < horizon) {
      const today = dayKey(new Date());
      const after = lastDate ? dayKey(addDays(parseISO(lastDate), 1)) : today;
      const from = after > today ? after : today;
      next = planAhead(next, m.id, from, 6);
    }
  }
  return next;
}
