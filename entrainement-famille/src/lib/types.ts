export type GoalId = 'perte-poids' | 'masse' | 'force' | 'endurance' | 'tonus' | 'sante';
export type MuscleGroup = 'dos' | 'pectoraux' | 'epaules' | 'bras' | 'jambes' | 'fessiers' | 'tronc' | 'cardio';
export type Equipment = 'machine' | 'poulie' | 'halteres' | 'barre' | 'smith' | 'poids-corps' | 'cardio';
export type Level = 'debutant' | 'intermediaire' | 'avance';

export interface Exercise {
  id: string;
  name: string;
  nameEn: string;
  group: MuscleGroup;
  equipment: Equipment;
  zone: 'reguliere' | 'platine';
  kind: 'force' | 'cardio' | 'gainage';
  muscles: string[];
  cues: string[];
  mistake: string;
  visual: string;
  highlight: string;
}

export interface Member {
  id: string;
  name: string;
  color: string;
  goalId: GoalId;
  level: Level;
  daysPerWeek: number;
  /** 0 = dimanche ... 6 = samedi */
  preferredDays: number[];
  platine: boolean;
  shareWeight: boolean;
  targetWeight?: number;
  createdAt: string;
}

export interface WorkoutItem {
  exerciseId: string;
  sets: number;
  reps: string;
  restSec: number;
  note?: string;
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  description: string;
  /** null = entraînement du programme (généré) */
  ownerId: string | null;
  goalIds: GoalId[];
  focus: string;
  items: WorkoutItem[];
  createdAt: string;
  source?: 'programme' | 'perso' | 'ia';
}

export interface SetLog {
  reps: number;
  weight: number;
  done: boolean;
}

export interface ExerciseLog {
  exerciseId: string;
  sets: SetLog[];
  minutes?: number;
  /** cardio : marqué comme terminé */
  done?: boolean;
}

export interface Session {
  id: string;
  memberId: string;
  date: string; // yyyy-MM-dd
  time?: string; // HH:mm
  templateId: string;
  status: 'planifie' | 'complete';
  auto?: boolean;
  /** Membres avec qui la séance a été faite */
  partnerIds: string[];
  /** Groupe partagé lorsqu'une invitation est acceptée */
  groupId?: string;
  feelingBefore?: number;
  energyBefore?: number;
  feelingAfter?: number;
  effort?: number;
  notes?: string;
  durationMin?: number;
  logs?: ExerciseLog[];
  completedAt?: string;
  xp?: number;
}

export interface Invitation {
  id: string;
  fromId: string;
  toId: string;
  sessionId: string;
  date: string;
  time?: string;
  templateId: string;
  message?: string;
  status: 'en-attente' | 'acceptee' | 'refusee';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  memberId: string;
  type: 'invitation' | 'reponse' | 'badge' | 'famille' | 'rappel';
  title: string;
  body: string;
  createdAt: string;
  read: boolean;
  invitationId?: string;
}

export interface HealthEntry {
  id: string;
  memberId: string;
  date: string;
  weight?: number;
  sleepHours?: number;
  restingHr?: number;
  systolic?: number;
  diastolic?: number;
  stress?: number;
  soreness?: number;
  note?: string;
}

export interface LinkedPlaylist {
  id: string;
  memberId: string;
  name: string;
  url: string;
  spotifyId: string;
  kind: 'playlist' | 'album' | 'show' | 'episode' | 'track';
  /** focus d'entraînement associé (ex. « Jambes ») ou template */
  tag?: string;
  createdAt: string;
}

export interface AppState {
  version: number;
  currentMemberId: string | null;
  members: Member[];
  templates: WorkoutTemplate[];
  sessions: Session[];
  invitations: Invitation[];
  notifications: AppNotification[];
  health: HealthEntry[];
  unlocked: Record<string, Record<string, string>>;
  playlists: LinkedPlaylist[];
}
