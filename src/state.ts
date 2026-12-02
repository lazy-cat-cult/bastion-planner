import { classFits, MULTIPLE_ALLOWED } from './data/classRules';
import { FACILITIES } from './data/facilities.gen';
import { LEVEL_GATES } from './data/levelGates';
import { LEVELS, type AppState, type Facility, type Hero, type HeroClass, type LevelRow, type SourceId } from './types';

export const STORAGE_KEY = 'bastions-planner-v1';
export const SOURCES: readonly SourceId[] = ["DMG'24", 'AU', 'EFA', 'FRHoF', 'RHW'];
export const CLASSES: readonly HeroClass[] = [
  '',
  'Artificer',
  'Barbarian',
  'Bard',
  'Cleric',
  'Druid',
  'Fighter',
  'Monk',
  'Paladin',
  'Ranger',
  'Rogue',
  'Sorcerer',
  'Warlock',
  'Wizard',
];

export interface GateEntry {
  facility: string;
  text: string;
}

const BY_NAME = new Map<string, Facility>(FACILITIES.map((f) => [f.name, f]));

let heroSeq = 0;

export function newHero(): Hero {
  heroSeq += 1;
  return {
    id: 'h' + String(heroSeq),
    name: 'Герой ' + String(heroSeq),
    heroClass: '',
    choices: { 5: null, 9: null, 13: null, 17: null },
  };
}

export function defaultState(): AppState {
  heroSeq = 0;
  return {
    sources: Object.fromEntries(SOURCES.map((s) => [s, true])) as Record<SourceId, boolean>,
    heroes: [newHero(), newHero(), newHero(), newHero()],
    selected: null,
  };
}

export function facilityByName(name: string): Facility | undefined {
  return BY_NAME.get(name);
}

function normalizeHero(raw: Partial<Hero> | undefined, index: number): Hero {
  const choices: Hero['choices'] = { 5: null, 9: null, 13: null, 17: null };
  for (const level of LEVELS) {
    const value = raw?.choices?.[level];
    if (typeof value === 'string' && BY_NAME.has(value)) choices[level] = value;
  }
  const rawClass = raw?.heroClass;
  return {
    id: typeof raw?.id === 'string' && raw.id !== '' ? raw.id : 'h' + String(index + 1),
    name: typeof raw?.name === 'string' ? raw.name : 'Герой ' + String(index + 1),
    heroClass: CLASSES.includes(rawClass as HeroClass) ? (rawClass as HeroClass) : '',
    choices,
  };
}

export function loadState(storage: Storage): AppState {
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (raw === null) return defaultState();
    const parsed = JSON.parse(raw) as Partial<AppState> | null;
    if (parsed === null || !Array.isArray(parsed.heroes) || parsed.heroes.length === 0) {
      return defaultState();
    }
    const heroes = parsed.heroes.slice(0, 12).map((h, i) => normalizeHero(h, i));
    heroSeq = Math.max(0, ...heroes.map((h) => Number(h.id.slice(1)) || 0));
    const sources = Object.fromEntries(
      SOURCES.map((s) => [s, parsed.sources?.[s] !== false]),
    ) as Record<SourceId, boolean>;
    const sel = parsed.selected;
    let selected: AppState['selected'] = null;
    if (
      sel !== null &&
      sel !== undefined &&
      typeof sel.heroId === 'string' &&
      LEVELS.includes(sel.level) &&
      heroes.some((h) => h.id === sel.heroId)
    ) {
      selected = { heroId: sel.heroId, level: sel.level };
    }
    return { sources, heroes, selected };
  } catch {
    return defaultState();
  }
}

export function saveState(storage: Storage, state: AppState): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return;
  }
}

export function optionsForCell(state: AppState, heroId: string, level: LevelRow): Facility[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  const list = FACILITIES.filter((f) => f.level <= level && state.sources[f.source]);
  const current = hero === undefined ? null : hero.choices[level];
  if (current !== null && !list.some((f) => f.name === current)) {
    const facility = BY_NAME.get(current);
    if (facility !== undefined) list.push(facility);
  }
  return list;
}

export function hasClassConflict(state: AppState, heroId: string, level: LevelRow): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return false;
  const name = hero.choices[level];
  if (name === null) return false;
  const facility = BY_NAME.get(name);
  if (facility === undefined) return false;
  return !classFits(hero.heroClass, facility.prerequisite);
}

export function isSelectedElsewhere(state: AppState, heroId: string, level: LevelRow): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return false;
  const name = hero.choices[level];
  if (name === null || MULTIPLE_ALLOWED.includes(name)) return false;
  return state.heroes.some((h) =>
    LEVELS.some((lv) => (h.id !== heroId || lv !== level) && h.choices[lv] === name),
  );
}

export function gatesAtLevel(state: AppState, heroId: string, level: LevelRow): GateEntry[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return [];
  const result: GateEntry[] = [];
  for (const chosenLevel of LEVELS) {
    if (chosenLevel >= level) continue;
    const name = hero.choices[chosenLevel];
    if (name === null) continue;
    const gates = LEVEL_GATES[name];
    if (gates === undefined) continue;
    for (const gate of gates) {
      if (gate.level === level) result.push({ facility: name, text: gate.text });
    }
  }
  return result;
}
