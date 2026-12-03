import type { HeroClass } from '../types';
import { COMPOUND_FACTION, FACTIONS } from './factions';

export const PREREQ_CLASSES: Record<string, readonly HeroClass[]> = {
  'Arcane Focus/Spellcasting Tool': ['Artificer', 'Sorcerer', 'Warlock', 'Wizard'],
  'Spellcasting Focus': ['Artificer', 'Bard', 'Cleric', 'Druid', 'Paladin', 'Ranger', 'Sorcerer', 'Warlock', 'Wizard'],
  'Holy Symbol/Druidic Focus': ['Cleric', 'Druid', 'Paladin'],
  'Fighting Style/Unarmored Defense': ['Barbarian', 'Fighter', 'Monk', 'Paladin', 'Ranger'],
  'Skill Expertise': ['Bard', 'Rogue'],
  'Artisan’s Tools': ['Artificer'],
  Medicine: ['Cleric', 'Druid', 'Paladin', 'Wizard'],
};

export const COMPOUND_PREREQ_FEATURES: Record<string, readonly string[]> = {
  'Horizon Weavers, Arcane Focus/Holy Symbol/Spellcasting Tool': [
    'Arcane Focus/Spellcasting Tool',
    'Holy Symbol/Druidic Focus',
    'Spellcasting Focus',
  ],
  'Red Wizards, Spellcasting Focus': ['Spellcasting Focus'],
};

export const MULTIPLE_ALLOWED: readonly string[] = ['Barrack', 'Garden', 'Stable', 'Training Area'];

export function classFits(heroClass: HeroClass, prerequisite: string): boolean {
  if (heroClass === '') return true;
  const direct = PREREQ_CLASSES[prerequisite];
  if (direct !== undefined) return direct.includes(heroClass);
  const compound = COMPOUND_PREREQ_FEATURES[prerequisite];
  if (compound !== undefined) return compound.some((p) => classFits(heroClass, p));
  return true;
}

export function facilityFits(heroClass: HeroClass, factions: readonly string[], prerequisite: string): boolean {
  if (prerequisite === '—') return true;
  const direct = PREREQ_CLASSES[prerequisite];
  if (direct !== undefined) return heroClass === '' || direct.includes(heroClass);
  const compound = COMPOUND_PREREQ_FEATURES[prerequisite];
  if (compound !== undefined) {
    const faction = COMPOUND_FACTION[prerequisite];
    if (faction !== undefined && factions.includes(faction)) return true;
    return compound.some((p) => classFits(heroClass, p));
  }
  if (FACTIONS.includes(prerequisite)) return factions.includes(prerequisite);
  return true;
}
