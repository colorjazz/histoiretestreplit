import type { GoalId, Level } from '@/lib/types';

export interface Goal {
  id: GoalId;
  label: string;
  short: string;
  description: string;
  sets: number;
  reps: string;
  restSec: number;
  cardioMin: number;
  /** requête Spotify pour les suggestions de musique */
  musicQuery: string;
  tips: string[];
}

export const GOALS: Goal[] = [
  {
    id: 'perte-poids',
    label: 'Perte de poids',
    short: 'Perte de poids',
    description: 'Circuits en machines avec repos courts et cardio en fin de séance pour augmenter la dépense.',
    sets: 3,
    reps: '12-15',
    restSec: 45,
    cardioMin: 20,
    musicQuery: 'workout cardio high energy',
    tips: [
      'Vise un déficit modéré : 300 à 500 kcal par jour, pas plus.',
      'Les protéines (1,6 g par kg) aident à garder le muscle pendant la perte.',
      'Le cardio en fin de séance compte, mais la régularité compte davantage.',
    ],
  },
  {
    id: 'masse',
    label: 'Prise de masse musculaire',
    short: 'Masse',
    description: 'Volume élevé, 8 à 12 répétitions, progression de charge semaine après semaine.',
    sets: 4,
    reps: '8-12',
    restSec: 90,
    cardioMin: 0,
    musicQuery: 'gym motivation hip hop',
    tips: [
      'Ajoute 5 lb quand tu réussis toutes les répétitions deux séances de suite.',
      'Un léger surplus calorique (200 à 300 kcal) suffit.',
      'Dors 7 à 9 heures : c’est là que le muscle se construit.',
    ],
  },
  {
    id: 'force',
    label: 'Force',
    short: 'Force',
    description: 'Mouvements de base lourds, peu de répétitions, longs repos. Zone Platine recommandée.',
    sets: 5,
    reps: '4-6',
    restSec: 150,
    cardioMin: 0,
    musicQuery: 'heavy lifting rock metal',
    tips: [
      'Garde 1 à 2 répétitions en réserve sur la plupart des séries.',
      'Échauffe-toi avec 2 ou 3 séries légères avant les séries lourdes.',
      'Note tes charges : la progression se voit sur des semaines, pas des jours.',
    ],
  },
  {
    id: 'endurance',
    label: 'Endurance et cardio',
    short: 'Endurance',
    description: 'Séries longues, repos courts et blocs cardio de 25 minutes.',
    sets: 3,
    reps: '15-20',
    restSec: 30,
    cardioMin: 25,
    musicQuery: 'running 170 bpm',
    tips: [
      'La plupart du cardio devrait se faire à une intensité où tu peux parler.',
      'Augmente la durée avant d’augmenter l’intensité.',
      'Une séance d’intervalles par semaine suffit.',
    ],
  },
  {
    id: 'tonus',
    label: 'Tonification',
    short: 'Tonus',
    description: 'Travail complet du corps, 10 à 15 répétitions, accent fessiers et tronc.',
    sets: 3,
    reps: '10-15',
    restSec: 60,
    cardioMin: 10,
    musicQuery: 'pop workout',
    tips: [
      'La tonification, c’est du muscle et un peu moins de gras : les deux comptent.',
      'Contrôle la descente de chaque répétition, 2 à 3 secondes.',
      'Ne crains pas les charges : finis chaque série proche de l’échec.',
    ],
  },
  {
    id: 'sante',
    label: 'Santé générale et mobilité',
    short: 'Santé',
    description: 'Programme équilibré et accessible, machines guidées et cardio modéré.',
    sets: 2,
    reps: '10-12',
    restSec: 75,
    cardioMin: 15,
    musicQuery: 'feel good workout',
    tips: [
      '150 minutes d’activité modérée par semaine : c’est la cible de santé publique.',
      'Deux séances de musculation par semaine protègent les os et les articulations.',
      'Un entraînement court vaut mieux qu’un entraînement manqué.',
    ],
  },
];

export const GOAL_BY_ID = Object.fromEntries(GOALS.map((g) => [g.id, g])) as Record<GoalId, Goal>;

export const LEVEL_LABEL: Record<Level, string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Avancé',
};

export const DAY_SHORT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];
export const MEMBER_COLORS = ['#f2a33a', '#5aa9e6', '#7bc47f', '#e0719a', '#b39ddb', '#4fc1b9', '#e57f5b'];
