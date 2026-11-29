import raw from './exercises.json';
import type { Exercise, MuscleGroup, Equipment } from '@/lib/types';

export const EXERCISES = raw as Exercise[];
export const EXERCISE_BY_ID: Record<string, Exercise> = Object.fromEntries(EXERCISES.map((e) => [e.id, e]));
export const exerciseImage = (id: string) => `${import.meta.env.BASE_URL}exercises/${id}.webp`;

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  dos: 'Dos',
  pectoraux: 'Pectoraux',
  epaules: 'Épaules',
  bras: 'Bras',
  jambes: 'Jambes',
  fessiers: 'Fessiers',
  tronc: 'Abdos et tronc',
  cardio: 'Cardio',
};

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  machine: 'Machine guidée',
  poulie: 'Poulie',
  halteres: 'Haltères',
  barre: 'Barre',
  smith: 'Smith Machine',
  'poids-corps': 'Poids du corps',
  cardio: 'Appareil cardio',
};
