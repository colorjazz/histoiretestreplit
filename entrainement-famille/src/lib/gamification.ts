import { addWeeks, endOfWeek, parseISO, startOfWeek } from 'date-fns';
import { EXERCISE_BY_ID } from '@/data/library';
import type { AppState, Session } from './types';
import { dayKey } from './utils';

const WEEK = { weekStartsOn: 1 as const };

export interface MemberStats {
  completed: Session[];
  total: number;
  volume: number;
  cardioMinutes: number;
  minutes: number;
  weekDone: number;
  weekTarget: number;
  weekPlanned: number;
  streak: number;
  bestStreak: number;
  xp: number;
  level: number;
  levelFloor: number;
  levelCeil: number;
  partnerSessions: number;
  partners: Set<string>;
  feelingsLogged: number;
  earlyBird: number;
  platine: number;
  healthEntries: number;
  customTemplates: number;
  invitesAccepted: number;
  lastSession?: Session;
}

export function sessionVolume(s: Session) {
  return (s.logs ?? []).reduce(
    (sum, l) => sum + l.sets.reduce((a, set) => a + (set.done ? set.reps * set.weight : 0), 0),
    0,
  );
}

export function sessionXp(s: Pick<Session, 'logs' | 'partnerIds' | 'feelingBefore' | 'feelingAfter'>) {
  let xp = 100;
  xp += (s.logs ?? []).filter((l) => l.sets.some((x) => x.done) || (l.minutes ?? 0) > 0).length * 10;
  if (s.partnerIds.length) xp += 25;
  if (s.feelingBefore && s.feelingAfter) xp += 15;
  return xp;
}

export const xpForLevel = (n: number) => (n <= 1 ? 0 : 150 * (n - 1) * (n + 2) / 2 + 0);

export function levelFromXp(xp: number) {
  let level = 1;
  while (xpForLevel(level + 1) <= xp) level++;
  return { level, floor: xpForLevel(level), ceil: xpForLevel(level + 1) };
}

export function memberStats(state: AppState, memberId: string, now = new Date()): MemberStats {
  const member = state.members.find((m) => m.id === memberId);
  const target = member?.daysPerWeek ?? 3;
  const completed = state.sessions
    .filter((s) => s.memberId === memberId && s.status === 'complete')
    .sort((a, b) => a.date.localeCompare(b.date));

  const weekCount = (weekStart: Date) => {
    const a = dayKey(weekStart);
    const b = dayKey(endOfWeek(weekStart, WEEK));
    return completed.filter((s) => s.date >= a && s.date <= b).length;
  };
  const thisWeek = startOfWeek(now, WEEK);
  const weekDone = weekCount(thisWeek);
  const weekPlanned = state.sessions.filter(
    (s) => s.memberId === memberId && s.date >= dayKey(thisWeek) && s.date <= dayKey(endOfWeek(now, WEEK)),
  ).length;

  // Série : semaines consécutives où l'objectif hebdomadaire est atteint.
  let streak = weekDone >= target ? 1 : 0;
  for (let w = addWeeks(thisWeek, -1); ; w = addWeeks(w, -1)) {
    if (weekCount(w) >= target) streak++;
    else break;
  }
  let bestStreak = streak;
  if (completed.length) {
    let run = 0;
    for (let w = startOfWeek(parseISO(completed[0]!.date), WEEK); w <= thisWeek; w = addWeeks(w, 1)) {
      if (weekCount(w) >= target) {
        run++;
        bestStreak = Math.max(bestStreak, run);
      } else if (w.getTime() !== thisWeek.getTime()) run = 0;
    }
  }

  const unlockedCount = Object.keys(state.unlocked[memberId] ?? {}).length;
  const xp = completed.reduce((a, s) => a + (s.xp ?? sessionXp(s)), 0) + unlockedCount * 50;
  const lv = levelFromXp(xp);
  const partners = new Set<string>();
  completed.forEach((s) => s.partnerIds.forEach((p) => partners.add(p)));

  let cardioMinutes = 0;
  let platine = 0;
  for (const s of completed) {
    for (const l of s.logs ?? []) {
      const ex = EXERCISE_BY_ID[l.exerciseId];
      if (ex?.kind === 'cardio') cardioMinutes += l.minutes ?? 0;
    }
    if ((s.logs ?? []).some((l) => EXERCISE_BY_ID[l.exerciseId]?.zone === 'platine' && l.sets.some((x) => x.done))) platine++;
  }

  return {
    completed,
    total: completed.length,
    volume: completed.reduce((a, s) => a + sessionVolume(s), 0),
    cardioMinutes,
    minutes: completed.reduce((a, s) => a + (s.durationMin ?? 0), 0),
    weekDone,
    weekTarget: target,
    weekPlanned,
    streak,
    bestStreak,
    xp,
    level: lv.level,
    levelFloor: lv.floor,
    levelCeil: lv.ceil,
    partnerSessions: completed.filter((s) => s.partnerIds.length > 0).length,
    partners,
    feelingsLogged: completed.filter((s) => s.feelingBefore && s.feelingAfter).length,
    earlyBird: completed.filter((s) => s.completedAt && new Date(s.completedAt).getHours() < 8).length,
    platine,
    healthEntries: state.health.filter((h) => h.memberId === memberId).length,
    customTemplates: state.templates.filter((t) => t.ownerId === memberId).length,
    invitesAccepted: state.invitations.filter((i) => i.fromId === memberId && i.status === 'acceptee').length,
    lastSession: completed.at(-1),
  };
}

export type BadgeTier = 'bronze' | 'argent' | 'or' | 'platine';

export interface BadgeDef {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: BadgeTier;
  progress: (s: MemberStats, familySize: number) => [number, number];
}

export const BADGES: BadgeDef[] = [
  { id: 'premier-pas', name: 'Premier pas', description: 'Terminer un premier entraînement.', icon: 'footprints', tier: 'bronze', progress: (s) => [s.total, 1] },
  { id: 'regulier-10', name: 'Régulier', description: 'Terminer 10 entraînements.', icon: 'calendar-check', tier: 'bronze', progress: (s) => [s.total, 10] },
  { id: 'assidu-25', name: 'Assidu', description: 'Terminer 25 entraînements.', icon: 'dumbbell', tier: 'argent', progress: (s) => [s.total, 25] },
  { id: 'pilier-50', name: 'Pilier du gym', description: 'Terminer 50 entraînements.', icon: 'landmark', tier: 'or', progress: (s) => [s.total, 50] },
  { id: 'centurion-100', name: 'Centurion', description: 'Terminer 100 entraînements.', icon: 'crown', tier: 'platine', progress: (s) => [s.total, 100] },
  { id: 'serie-2', name: 'Lancé', description: 'Atteindre ton objectif hebdomadaire 2 semaines de suite.', icon: 'flame', tier: 'bronze', progress: (s) => [s.bestStreak, 2] },
  { id: 'serie-4', name: 'Un mois sans faille', description: 'Série de 4 semaines.', icon: 'flame', tier: 'argent', progress: (s) => [s.bestStreak, 4] },
  { id: 'serie-12', name: 'Trimestre de fer', description: 'Série de 12 semaines.', icon: 'flame', tier: 'or', progress: (s) => [s.bestStreak, 12] },
  { id: 'duo', name: 'En duo', description: 'S’entraîner avec un membre de la famille.', icon: 'users', tier: 'bronze', progress: (s) => [s.partnerSessions, 1] },
  { id: 'equipe-10', name: 'Esprit d’équipe', description: '10 entraînements accompagnés.', icon: 'handshake', tier: 'argent', progress: (s) => [s.partnerSessions, 10] },
  { id: 'famille-complete', name: 'Toute la famille', description: 'S’entraîner au moins une fois avec chaque membre.', icon: 'house', tier: 'or', progress: (s, n) => [s.partners.size, Math.max(1, n - 1)] },
  { id: 'rassembleur', name: 'Rassembleur', description: '3 invitations acceptées.', icon: 'send', tier: 'argent', progress: (s) => [s.invitesAccepted, 3] },
  { id: 'volume-10k', name: '10 000 lb', description: 'Soulever 10 000 lb au total.', icon: 'weight', tier: 'bronze', progress: (s) => [Math.round(s.volume), 10000] },
  { id: 'volume-100k', name: '100 000 lb', description: 'Soulever 100 000 lb au total.', icon: 'mountain', tier: 'or', progress: (s) => [Math.round(s.volume), 100000] },
  { id: 'cardio-300', name: 'Cœur solide', description: '300 minutes de cardio.', icon: 'heart-pulse', tier: 'argent', progress: (s) => [s.cardioMinutes, 300] },
  { id: 'createur', name: 'Architecte', description: 'Créer ton propre entraînement.', icon: 'pencil-ruler', tier: 'bronze', progress: (s) => [s.customTemplates, 1] },
  { id: 'journal-10', name: 'Carnet de santé', description: '10 entrées dans le journal santé.', icon: 'notebook-pen', tier: 'bronze', progress: (s) => [s.healthEntries, 10] },
  { id: 'a-l-ecoute', name: 'À l’écoute', description: 'Noter ton ressenti avant et après 10 séances.', icon: 'activity', tier: 'argent', progress: (s) => [s.feelingsLogged, 10] },
  { id: 'leve-tot', name: 'Lève-tôt', description: 'Terminer 5 séances avant 8 h.', icon: 'sunrise', tier: 'argent', progress: (s) => [s.earlyBird, 5] },
  { id: 'zone-platine', name: 'Zone Platine', description: 'Faire un exercice de la Zone Platine.', icon: 'gem', tier: 'platine', progress: (s) => [s.platine, 1] },
];

/** Débloque les badges atteints et crée les notifications associées. */
export function syncBadges(state: AppState): AppState {
  let changed = false;
  const unlocked = { ...state.unlocked };
  const notifications = [...state.notifications];
  for (const m of state.members) {
    const stats = memberStats(state, m.id);
    const mine = { ...(unlocked[m.id] ?? {}) };
    for (const b of BADGES) {
      if (mine[b.id]) continue;
      const [cur, goal] = b.progress(stats, state.members.length);
      if (b.id === 'famille-complete' && state.members.length < 2) continue;
      if (cur >= goal) {
        mine[b.id] = new Date().toISOString();
        changed = true;
        notifications.unshift({
          id: `badge-${m.id}-${b.id}`,
          memberId: m.id,
          type: 'badge',
          title: `Badge débloqué : ${b.name}`,
          body: b.description,
          createdAt: new Date().toISOString(),
          read: false,
        });
      }
    }
    unlocked[m.id] = mine;
  }
  return changed ? { ...state, unlocked, notifications } : state;
}
