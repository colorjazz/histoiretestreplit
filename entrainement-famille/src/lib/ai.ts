import { subDays } from 'date-fns';
import { GOAL_BY_ID, LEVEL_LABEL } from '@/data/goals';
import { EXERCISES, EXERCISE_BY_ID, GROUP_LABEL } from '@/data/library';
import type { AppState, Member, MuscleGroup, WorkoutTemplate } from './types';
import { memberStats } from './gamification';
import { templateById } from './program';
import { dayKey, uid } from './utils';

const MODEL = import.meta.env.VITE_GEMINI_MODEL || 'gemini-flash-latest';

export interface Insight {
  tone: 'positif' | 'attention' | 'conseil';
  title: string;
  body: string;
}

/** Résumé compact des données d'un membre, utilisé par l'IA et les règles locales. */
export function memberDigest(state: AppState, member: Member) {
  const stats = memberStats(state, member.id);
  const since = dayKey(subDays(new Date(), 28));
  const recent = stats.completed.filter((s) => s.date >= since);
  const planned = state.sessions.filter((s) => s.memberId === member.id && s.date >= since && s.date < dayKey(new Date()));
  const groupSets: Partial<Record<MuscleGroup, number>> = {};
  for (const s of recent)
    for (const l of s.logs ?? []) {
      const ex = EXERCISE_BY_ID[l.exerciseId];
      if (ex) groupSets[ex.group] = (groupSets[ex.group] ?? 0) + Math.max(l.sets.filter((x) => x.done).length, l.minutes ? 1 : 0);
    }
  const weights = state.health.filter((h) => h.memberId === member.id && h.weight).map((h) => ({ date: h.date, weight: h.weight! }));
  const sleep = state.health.filter((h) => h.memberId === member.id && h.sleepHours && h.date >= since).map((h) => h.sleepHours!);
  const avg = (a: number[]) => (a.length ? Math.round((a.reduce((x, y) => x + y, 0) / a.length) * 10) / 10 : null);
  const progressions = EXERCISES.filter((e) => e.kind === 'force')
    .map((e) => {
      const pts = stats.completed
        .flatMap((s) => (s.logs ?? []).filter((l) => l.exerciseId === e.id).map((l) => ({ date: s.date, top: Math.max(0, ...l.sets.filter((x) => x.done).map((x) => x.weight)) })))
        .filter((p) => p.top > 0);
      if (pts.length < 2) return null;
      return { exercice: e.name, debut: pts[0]!.top, actuel: pts.at(-1)!.top, seances: pts.length };
    })
    .filter(Boolean)
    .slice(0, 12);
  return {
    stats,
    data: {
      prenom: member.name,
      objectif: GOAL_BY_ID[member.goalId].label,
      niveau: LEVEL_LABEL[member.level],
      seancesParSemaineVisees: member.daysPerWeek,
      accesZonePlatine: member.platine,
      poidsCible: member.targetWeight ?? null,
      seancesTotales: stats.total,
      serieSemaines: stats.streak,
      meilleureSerie: stats.bestStreak,
      niveauXp: stats.level,
      quatreDernieresSemaines: {
        seancesFaites: recent.length,
        seancesPrevues: planned.length,
        ressentiAvantMoyen: avg(recent.map((s) => s.feelingBefore ?? 0).filter(Boolean)),
        ressentiApresMoyen: avg(recent.map((s) => s.feelingAfter ?? 0).filter(Boolean)),
        effortMoyen: avg(recent.map((s) => s.effort ?? 0).filter(Boolean)),
        seriesParGroupe: Object.fromEntries(Object.entries(groupSets).map(([g, n]) => [GROUP_LABEL[g as MuscleGroup], n])),
        sommeilMoyen: avg(sleep),
      },
      poids: weights.slice(-10),
      progressionCharges: progressions,
      seancesAvecFamille: stats.partnerSessions,
    },
  };
}

/** Recommandations sans IA externe : toujours disponibles. */
export function localInsights(state: AppState, member: Member): Insight[] {
  const { stats, data } = memberDigest(state, member);
  const out: Insight[] = [];
  const r = data.quatreDernieresSemaines;
  const goal = GOAL_BY_ID[member.goalId];
  if (r.seancesPrevues > 0) {
    const pct = Math.round((r.seancesFaites / r.seancesPrevues) * 100);
    if (pct >= 85) out.push({ tone: 'positif', title: `Assiduité de ${pct} %`, body: `Tu as fait ${r.seancesFaites} séances sur ${r.seancesPrevues} prévues depuis 4 semaines. C’est le facteur numéro un de progression.` });
    else if (pct < 60) out.push({ tone: 'attention', title: `Assiduité de ${pct} %`, body: `Seulement ${r.seancesFaites} séances sur ${r.seancesPrevues}. Essaie de réduire à ${Math.max(2, member.daysPerWeek - 1)} jours par semaine : un plan tenu vaut mieux qu’un plan ambitieux.` });
  }
  if (stats.streak >= 2) out.push({ tone: 'positif', title: `Série de ${stats.streak} semaines`, body: 'Ne casse pas la chaîne : même une séance courte cette semaine compte si tu atteins ton objectif.' });
  if (r.ressentiAvantMoyen && r.ressentiAvantMoyen < 2.8) out.push({ tone: 'attention', title: 'Tu arrives souvent fatigué', body: `Ton ressenti moyen avant l’entraînement est de ${r.ressentiAvantMoyen} sur 5. Regarde ton sommeil${r.sommeilMoyen ? ` (moyenne ${r.sommeilMoyen} h)` : ''} et envisage une semaine plus légère.` });
  if (r.ressentiApresMoyen && r.ressentiAvantMoyen && r.ressentiApresMoyen > r.ressentiAvantMoyen) out.push({ tone: 'positif', title: 'L’entraînement te fait du bien', body: `Ton ressenti passe en moyenne de ${r.ressentiAvantMoyen} à ${r.ressentiApresMoyen} sur 5 après la séance.` });
  const w = data.poids;
  if (w.length >= 3) {
    const delta = Math.round((w.at(-1)!.weight - w[0]!.weight) * 10) / 10;
    if (member.goalId === 'perte-poids') {
      out.push(delta < 0
        ? { tone: 'positif', title: `${delta} lb depuis le début du suivi`, body: 'Une perte de 0,5 à 1 % du poids par semaine est idéale pour préserver le muscle.' }
        : { tone: 'conseil', title: 'Poids stable', body: 'Pour la perte de poids, l’alimentation fait la différence. Ajoute 10 minutes de cardio en fin de séance et surveille les portions.' });
    }
    if (member.goalId === 'masse' && delta <= 0) out.push({ tone: 'conseil', title: 'Pas de gain de poids', body: 'Pour la prise de masse, vise un gain de 0,5 à 1 lb par semaine. Ajoute une collation riche en protéines.' });
  }
  const sets = r.seriesParGroupe as Record<string, number>;
  const legs = (sets['Jambes'] ?? 0) + (sets['Fessiers'] ?? 0);
  const upper = (sets['Pectoraux'] ?? 0) + (sets['Dos'] ?? 0) + (sets['Épaules'] ?? 0) + (sets['Bras'] ?? 0);
  if (upper > 0 && legs < upper * 0.4) out.push({ tone: 'conseil', title: 'Équilibre haut / bas', body: 'Le bas du corps reçoit beaucoup moins de séries que le haut. Ajoute la presse à cuisses ou le Glute Drive.' });
  for (const p of data.progressionCharges.slice(0, 2) as { exercice: string; debut: number; actuel: number }[]) {
    if (p.actuel > p.debut) out.push({ tone: 'positif', title: p.exercice, body: `De ${p.debut} lb à ${p.actuel} lb. Continue d’ajouter 5 lb quand toutes les répétitions sont réussies.` });
  }
  out.push({ tone: 'conseil', title: `Conseil ${goal.short.toLowerCase()}`, body: goal.tips[new Date().getDate() % goal.tips.length]! });
  return out.slice(0, 6);
}

// ---------- Gemini ----------

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}

async function gemini(system: string, messages: ChatMessage[], json = false): Promise<string> {
  const res = await fetch(`/api/gemini/models/${MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      generationConfig: { temperature: 0.7, ...(json ? { responseMimeType: 'application/json' } : {}) },
    }),
  });
  if (!res.ok) throw new Error(`Gemini ${res.status}`);
  const data = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ?? '';
  if (!text) throw new Error('Réponse vide');
  return text;
}

const BASE_RULES = `Tu es le coach d'une application familiale d'entraînement. Les membres s'entraînent chez Éconofitness (Québec).
Équipement disponible : machines guidées (Lat Pulldown, Seated Row, Pec Fly / Reverse Fly, Shoulder Press, Lateral Raise, Biceps Curl, Triceps Extension, dips assistés, Leg Press, Leg Extension, Leg Curl assis et couché, Hip Abductor / Adductor, Glute Drive, mollets assis et debout, Ab Crunch, Torso Rotation, Back Extension), tours à poulies, haltères jusqu'à 75 lb, bancs, barres fixes, Smith Machine et appareils cardio. La Zone Platine (cages à squat, soulevé de terre, haltères jusqu'à 100 lb) n'est accessible qu'aux membres Platine.
Réponds en français québécois soigné, ton adulte et direct, sans émojis, sans emphase excessive. Utilise les livres (lb). Tu n'es pas médecin : en cas de douleur ou de symptôme, recommande un professionnel de la santé.`;

export async function askCoach(state: AppState, member: Member, history: ChatMessage[]): Promise<string> {
  const { data } = memberDigest(state, member);
  const upcoming = state.sessions
    .filter((s) => s.memberId === member.id && s.status === 'planifie' && s.date >= dayKey(new Date()))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 5)
    .map((s) => ({ date: s.date, seance: templateById(state, s.templateId)?.name }));
  const system = `${BASE_RULES}\nDonnées du membre (JSON) : ${JSON.stringify({ ...data, prochainesSeances: upcoming })}\nRéponds en 180 mots maximum, avec des listes courtes au besoin.`;
  return gemini(system, history);
}

export async function analyzeProgress(state: AppState, member: Member): Promise<Insight[]> {
  const { data } = memberDigest(state, member);
  const system = `${BASE_RULES}\nAnalyse la progression du membre et renvoie un tableau JSON de 4 à 6 objets { "tone": "positif" | "attention" | "conseil", "title": string (max 6 mots), "body": string (max 40 mots) }. Sois précis et chiffré à partir des données.`;
  const text = await gemini(system, [{ role: 'user', text: JSON.stringify(data) }], true);
  const parsed = JSON.parse(text);
  const arr = Array.isArray(parsed) ? parsed : parsed.insights ?? parsed.items ?? [];
  return (arr as Insight[]).filter((i) => i && i.title && i.body).slice(0, 6);
}

export async function suggestWorkout(state: AppState, member: Member, request: string): Promise<WorkoutTemplate> {
  const { data } = memberDigest(state, member);
  const allowed = EXERCISES.filter((e) => member.platine || e.zone !== 'platine').map((e) => `${e.id} (${e.name}, ${GROUP_LABEL[e.group]})`);
  const system = `${BASE_RULES}
Crée UN entraînement adapté au membre en utilisant UNIQUEMENT ces identifiants d'exercices : ${allowed.join('; ')}.
Renvoie un objet JSON : { "name": string (max 5 mots), "focus": string, "description": string (max 25 mots), "items": [ { "exerciseId": string, "sets": number, "reps": string (ex. "10-12", "45 s" ou "20 min"), "restSec": number, "note": string optionnelle } ] } avec 4 à 8 exercices.`;
  const text = await gemini(system, [{ role: 'user', text: `Profil : ${JSON.stringify(data)}\nDemande : ${request || 'Propose ma prochaine séance idéale.'}` }], true);
  const p = JSON.parse(text);
  const items = (p.items ?? []).filter((it: { exerciseId: string }) => EXERCISE_BY_ID[it.exerciseId]);
  if (!items.length) throw new Error('Aucun exercice valide');
  return {
    id: uid(),
    name: String(p.name ?? 'Séance IA'),
    focus: String(p.focus ?? 'Personnalisé'),
    description: String(p.description ?? ''),
    ownerId: member.id,
    goalIds: [member.goalId],
    items: items.map((it: { exerciseId: string; sets: number; reps: string; restSec: number; note?: string }) => ({
      exerciseId: it.exerciseId,
      sets: Math.max(1, Math.min(6, Number(it.sets) || 3)),
      reps: String(it.reps ?? '10'),
      restSec: Math.max(0, Number(it.restSec) || 60),
      note: it.note,
    })),
    createdAt: new Date().toISOString(),
    source: 'ia',
  };
}

export async function suggestMusicQueries(member: Member, focus: string): Promise<string[]> {
  const system = `${BASE_RULES}\nPropose 4 requêtes de recherche Spotify (en anglais ou en français) pour trouver des listes de lecture adaptées à une séance « ${focus} » pour l'objectif « ${GOAL_BY_ID[member.goalId].label} ». Renvoie un tableau JSON de chaînes.`;
  const text = await gemini(system, [{ role: 'user', text: 'Suggestions' }], true);
  const arr = JSON.parse(text);
  return (Array.isArray(arr) ? arr : arr.queries ?? []).map(String).slice(0, 4);
}
