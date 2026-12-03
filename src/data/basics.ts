import type { BasicSize } from '../types';

export const BASIC_TYPES: readonly string[] = ['Bedroom', 'Dining Room', 'Parlor', 'Courtyard', 'Kitchen', 'Storage'];

export const BASIC_COST: Record<BasicSize, { gp: number; days: number }> = {
  Cramped: { gp: 500, days: 20 },
  Roomy: { gp: 1000, days: 45 },
  Vast: { gp: 3000, days: 125 },
};

export const ENLARGE_COST: Record<'Cramped>Roomy' | 'Roomy>Vast', { gp: number; days: number }> = {
  'Cramped>Roomy': { gp: 500, days: 25 },
  'Roomy>Vast': { gp: 2000, days: 80 },
};

export const SPECIAL_ENLARGE_GP = 2000;

export const WALL_SQUARE: { gp: number; days: number } = { gp: 250, days: 10 };
