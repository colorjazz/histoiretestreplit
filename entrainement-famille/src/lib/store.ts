import { useSyncExternalStore } from 'react';
import { addDays, parseISO } from 'date-fns';
import type { AppNotification, AppState, ExerciseLog, HealthEntry, Invitation, LinkedPlaylist, Member, Session, WorkoutTemplate } from './types';
import { ensurePlanned, planAhead, templateById } from './program';
import { sessionXp, syncBadges } from './gamification';
import { dayKey, fmt, todayKey, uid } from './utils';

const KEY = 'cadence-famille-v1';

export const emptyState = (): AppState => ({
  version: 1,
  currentMemberId: null,
  members: [],
  templates: [],
  sessions: [],
  invitations: [],
  notifications: [],
  health: [],
  unlocked: {},
  playlists: [],
});

function load(): AppState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return ensurePlanned({ ...emptyState(), ...JSON.parse(raw) });
  } catch {
    /* état corrompu : on repart à neuf */
  }
  return emptyState();
}

let state: AppState = load();
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

export function getState() {
  return state;
}

export function update(fn: (s: AppState) => AppState) {
  const next = syncBadges(fn(state));
  if (next === state) return;
  const newNotifs = next.notifications.filter((n) => !state.notifications.some((o) => o.id === n.id));
  state = next;
  localStorage.setItem(KEY, JSON.stringify(state));
  emit();
  newNotifs.forEach(systemNotify);
}

export function replaceState(next: AppState) {
  const synced = syncBadges(ensurePlanned(next));
  // Les badges déjà mérités dans les données importées ne génèrent pas de rafale de notifications.
  const known = new Set(next.notifications.map((n) => n.id));
  state = { ...synced, notifications: synced.notifications.map((n) => (known.has(n.id) ? n : { ...n, read: true })) };
  localStorage.setItem(KEY, JSON.stringify(state));
  emit();
}

// Synchronisation entre onglets (plusieurs membres sur le même appareil).
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY && e.newValue) {
      state = JSON.parse(e.newValue);
      emit();
    }
  });
}

export function useApp(): AppState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export function useCurrentMember(): Member | undefined {
  const s = useApp();
  return s.members.find((m) => m.id === s.currentMemberId);
}

function systemNotify(n: AppNotification) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  if (n.memberId !== state.currentMemberId && n.type !== 'invitation') return;
  try {
    new Notification(n.title, { body: n.body, icon: '/icon.svg', tag: n.id });
  } catch {
    /* certains navigateurs mobiles exigent un service worker */
  }
}

const notif = (memberId: string, type: AppNotification['type'], title: string, body: string, invitationId?: string): AppNotification => ({
  id: uid(),
  memberId,
  type,
  title,
  body,
  invitationId,
  createdAt: new Date().toISOString(),
  read: false,
});

const nameOf = (s: AppState, id: string) => s.members.find((m) => m.id === id)?.name ?? 'Un membre';

// ---------- Membres ----------

export function addMember(data: Omit<Member, 'id' | 'createdAt'>) {
  const id = uid();
  update((s) => {
    const next = { ...s, members: [...s.members, { ...data, id, createdAt: new Date().toISOString() }], currentMemberId: s.currentMemberId ?? id };
    return planAhead(next, id, todayKey());
  });
  return id;
}

export function updateMember(id: string, patch: Partial<Member>) {
  update((s) => {
    const before = s.members.find((m) => m.id === id);
    const next = { ...s, members: s.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) };
    const replan =
      before &&
      ['goalId', 'level', 'daysPerWeek', 'preferredDays', 'platine'].some(
        (k) => JSON.stringify((patch as Record<string, unknown>)[k] ?? (before as unknown as Record<string, unknown>)[k]) !== JSON.stringify((before as unknown as Record<string, unknown>)[k]),
      );
    return replan ? planAhead(next, id, todayKey()) : next;
  });
}

export function removeMember(id: string) {
  update((s) => ({
    ...s,
    members: s.members.filter((m) => m.id !== id),
    sessions: s.sessions.filter((x) => x.memberId !== id).map((x) => ({ ...x, partnerIds: x.partnerIds.filter((p) => p !== id) })),
    invitations: s.invitations.filter((i) => i.fromId !== id && i.toId !== id),
    notifications: s.notifications.filter((n) => n.memberId !== id),
    health: s.health.filter((h) => h.memberId !== id),
    templates: s.templates.filter((t) => t.ownerId !== id),
    playlists: s.playlists.filter((p) => p.memberId !== id),
    currentMemberId: s.currentMemberId === id ? (s.members.find((m) => m.id !== id)?.id ?? null) : s.currentMemberId,
  }));
}

export const setCurrentMember = (id: string) => update((s) => ({ ...s, currentMemberId: id }));

// ---------- Séances ----------

function createInvitations(s: AppState, session: Session, toIds: string[], message?: string): AppState {
  const t = templateById(s, session.templateId);
  const invitations: Invitation[] = [];
  const notifications: AppNotification[] = [];
  for (const toId of toIds) {
    if (s.invitations.some((i) => i.sessionId === session.id && i.toId === toId && i.status === 'en-attente')) continue;
    const inv: Invitation = {
      id: uid(),
      fromId: session.memberId,
      toId,
      sessionId: session.id,
      date: session.date,
      time: session.time,
      templateId: session.templateId,
      message,
      status: 'en-attente',
      createdAt: new Date().toISOString(),
    };
    invitations.push(inv);
    notifications.push(
      notif(
        toId,
        'invitation',
        `${nameOf(s, session.memberId)} t’invite à t’entraîner`,
        `${t?.name ?? 'Entraînement'} · ${fmt(session.date, 'EEEE d MMMM')}${session.time ? ` à ${session.time}` : ''}${message ? ` · « ${message} »` : ''}`,
        inv.id,
      ),
    );
  }
  return { ...s, invitations: [...s.invitations, ...invitations], notifications: [...notifications, ...s.notifications] };
}

export function scheduleSession(input: { memberId: string; date: string; time?: string; templateId: string; inviteIds?: string[]; message?: string }) {
  const session: Session = {
    id: uid(),
    memberId: input.memberId,
    date: input.date,
    time: input.time || undefined,
    templateId: input.templateId,
    status: 'planifie',
    partnerIds: [],
  };
  update((s) => {
    const next = { ...s, sessions: [...s.sessions, session] };
    return input.inviteIds?.length ? createInvitations(next, session, input.inviteIds, input.message) : next;
  });
  return session.id;
}

export function inviteToSession(sessionId: string, toIds: string[], message?: string) {
  update((s) => {
    const session = s.sessions.find((x) => x.id === sessionId);
    return session ? createInvitations(s, session, toIds, message) : s;
  });
}

export function respondInvitation(invitationId: string, accept: boolean) {
  update((s) => {
    const inv = s.invitations.find((i) => i.id === invitationId);
    if (!inv || inv.status !== 'en-attente') return s;
    let sessions = s.sessions;
    if (accept) {
      const host = s.sessions.find((x) => x.id === inv.sessionId);
      const groupId = host?.groupId ?? uid();
      sessions = sessions.map((x) => (x.id === inv.sessionId ? { ...x, groupId } : x));
      // Remplace une éventuelle séance automatique du même jour.
      sessions = sessions.filter((x) => !(x.memberId === inv.toId && x.date === inv.date && x.auto && x.status === 'planifie'));
      sessions = [
        ...sessions,
        { id: uid(), memberId: inv.toId, date: inv.date, time: inv.time, templateId: inv.templateId, status: 'planifie', partnerIds: [], groupId },
      ];
    }
    const t = templateById(s, inv.templateId);
    return {
      ...s,
      sessions,
      invitations: s.invitations.map((i) => (i.id === invitationId ? { ...i, status: accept ? 'acceptee' : 'refusee' } : i)),
      notifications: [
        notif(
          inv.fromId,
          'reponse',
          `${nameOf(s, inv.toId)} a ${accept ? 'accepté' : 'décliné'} ton invitation`,
          `${t?.name ?? 'Entraînement'} · ${fmt(inv.date, 'EEEE d MMMM')}`,
        ),
        ...s.notifications.map((n) => (n.invitationId === invitationId ? { ...n, read: true } : n)),
      ],
    };
  });
}

export function startNow(memberId: string, templateId: string): string {
  const s = getState();
  const today = todayKey();
  const existing = s.sessions.find((x) => x.memberId === memberId && x.date === today && x.templateId === templateId && x.status === 'planifie');
  if (existing) return existing.id;
  return scheduleSession({ memberId, date: today, templateId });
}

export function completeSession(
  sessionId: string,
  data: { logs: ExerciseLog[]; partnerIds: string[]; feelingBefore?: number; energyBefore?: number; feelingAfter?: number; effort?: number; notes?: string; durationMin?: number },
) {
  update((s) => ({
    ...s,
    sessions: s.sessions.map((x) =>
      x.id === sessionId
        ? { ...x, ...data, status: 'complete', completedAt: new Date().toISOString(), xp: sessionXp({ ...x, ...data }) }
        : x,
    ),
  }));
}

export const deleteSession = (id: string) =>
  update((s) => ({ ...s, sessions: s.sessions.filter((x) => x.id !== id), invitations: s.invitations.filter((i) => i.sessionId !== id) }));

export const moveSession = (id: string, date: string) =>
  update((s) => ({ ...s, sessions: s.sessions.map((x) => (x.id === id ? { ...x, date, auto: false } : x)) }));

export function lastLogFor(s: AppState, memberId: string, exerciseId: string, beforeDate?: string): { date: string; log: ExerciseLog } | undefined {
  const list = s.sessions
    .filter((x) => x.memberId === memberId && x.status === 'complete' && (!beforeDate || x.date <= beforeDate))
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const x of list) {
    const log = x.logs?.find((l) => l.exerciseId === exerciseId && (l.sets.some((st) => st.done) || l.minutes));
    if (log) return { date: x.date, log };
  }
  return undefined;
}

// ---------- Entraînements personnalisés ----------

export function saveTemplate(t: WorkoutTemplate) {
  update((s) => ({ ...s, templates: s.templates.some((x) => x.id === t.id) ? s.templates.map((x) => (x.id === t.id ? t : x)) : [...s.templates, t] }));
}
export const deleteTemplate = (id: string) => update((s) => ({ ...s, templates: s.templates.filter((t) => t.id !== id) }));

// ---------- Santé ----------

export function saveHealth(entry: Omit<HealthEntry, 'id'> & { id?: string }) {
  update((s) => {
    const existing = s.health.find((h) => h.memberId === entry.memberId && h.date === entry.date);
    const merged: HealthEntry = { ...(existing ?? {}), ...entry, id: existing?.id ?? entry.id ?? uid() } as HealthEntry;
    return { ...s, health: [...s.health.filter((h) => h.id !== merged.id), merged].sort((a, b) => a.date.localeCompare(b.date)) };
  });
}
export const deleteHealth = (id: string) => update((s) => ({ ...s, health: s.health.filter((h) => h.id !== id) }));

// ---------- Notifications ----------

export const markAllRead = (memberId: string) =>
  update((s) => ({ ...s, notifications: s.notifications.map((n) => (n.memberId === memberId && n.type !== 'invitation' ? { ...n, read: true } : n)) }));

// ---------- Musique ----------

export const addPlaylist = (p: Omit<LinkedPlaylist, 'id' | 'createdAt'>) =>
  update((s) => ({ ...s, playlists: [...s.playlists, { ...p, id: uid(), createdAt: new Date().toISOString() }] }));
export const removePlaylist = (id: string) => update((s) => ({ ...s, playlists: s.playlists.filter((p) => p.id !== id) }));

export function resetAll() {
  localStorage.removeItem(KEY);
  state = emptyState();
  emit();
}

export const isPast = (date: string) => date < todayKey();
export const tomorrowKey = () => dayKey(addDays(new Date(), 1));
export const shiftKey = (date: string, n: number) => dayKey(addDays(parseISO(date), n));
