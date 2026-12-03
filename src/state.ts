import { facilityFits, MULTIPLE_ALLOWED } from './data/classRules';
import { BASIC_COST, BASIC_TYPES, ENLARGE_COST, SPECIAL_ENLARGE_GP, WALL_SQUARE } from './data/basics';
import { EVENTS } from './data/events';
import { FACTIONS } from './data/factions';
import { FACILITIES } from './data/facilities.gen';
import { LEVEL_GATES } from './data/levelGates';
import { LEVELS, SLOTS, type AppState, type BasicFacility, type BasicSize, type Facility, type Hero, type HeroClass, type HeroEventEntry, type LevelRow, type SourceId } from './types';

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

export interface ChosenFacility {
  name: string;
  facility: Facility;
}

export interface TurnResult {
  entry: HeroEventEntry;
  defendersLost: number;
  offline: string | null;
}

const BY_NAME = new Map<string, Facility>(FACILITIES.map((f) => [f.name, f]));

let heroSeq = 0;

export function newHero(): Hero {
  heroSeq += 1;
  return {
    id: 'h' + String(heroSeq),
    name: 'Hero ' + String(heroSeq),
    bastionName: '',
    heroClass: '',
    level: 17,
    choices: { 5: [], 9: [], 13: [], 17: [] },
    enlarged: [],
    factions: [],
    basics: [],
    walls: { squares: 0, enclosed: false },
    defenders: 0,
    orders: [],
    eventLog: [],
  };
}

export function defaultState(): AppState {
  heroSeq = 0;
  return {
    sources: Object.fromEntries(SOURCES.map((s) => [s, true])) as Record<SourceId, boolean>,
    shared: true,
    bastionName: '',
    heroes: [newHero(), newHero(), newHero(), newHero()],
    selected: null,
  };
}

export function facilityByName(name: string): Facility | undefined {
  return BY_NAME.get(name);
}

function normalizeHero(raw: Partial<Hero> | undefined, index: number): Hero {
  const choices: Hero['choices'] = { 5: [], 9: [], 13: [], 17: [] };
  for (const level of LEVELS) {
    const rawValue = raw?.choices?.[level];
    let names: string[] = [];
    if (typeof rawValue === 'string') {
      names = [rawValue];
    } else if (Array.isArray(rawValue)) {
      names = rawValue.filter((v): v is string => typeof v === 'string');
    }
    choices[level] = names.filter((n) => BY_NAME.has(n)).slice(0, SLOTS[level]);
  }
  const basics: BasicFacility[] = Array.isArray(raw?.basics)
    ? raw.basics.filter(
        (b): b is BasicFacility =>
          b !== null &&
          typeof b === 'object' &&
          typeof b.type === 'string' &&
          BASIC_TYPES.includes(b.type) &&
          (b.size === 'Cramped' || b.size === 'Roomy' || b.size === 'Vast') &&
          typeof b.gp === 'number' &&
          Number.isFinite(b.gp) &&
          b.gp >= 0 &&
          typeof b.days === 'number' &&
          Number.isFinite(b.days) &&
          b.days >= 0,
      )
    : [];
  const eventLog: HeroEventEntry[] = Array.isArray(raw?.eventLog)
    ? raw.eventLog.filter(
        (e): e is HeroEventEntry =>
          e !== null &&
          typeof e === 'object' &&
          typeof e.roll === 'number' &&
          typeof e.name === 'string' &&
          typeof e.text === 'string',
      )
    : [];
  const rawClass = raw?.heroClass;
  const rawLevel = raw?.level;
  const rawWalls = raw?.walls;
  return {
    id: typeof raw?.id === 'string' && raw.id !== '' ? raw.id : 'h' + String(index + 1),
    name: typeof raw?.name === 'string' ? raw.name : 'Hero ' + String(index + 1),
    bastionName: typeof raw?.bastionName === 'string' ? raw.bastionName : '',
    heroClass: CLASSES.includes(rawClass as HeroClass) ? (rawClass as HeroClass) : '',
    level: LEVELS.includes(rawLevel as LevelRow) ? (rawLevel as LevelRow) : 17,
    choices,
    enlarged: Array.isArray(raw?.enlarged)
      ? raw.enlarged.filter((n): n is string => typeof n === 'string' && BY_NAME.has(n))
      : [],
    factions: Array.isArray(raw?.factions)
      ? raw.factions.filter((f): f is string => typeof f === 'string' && FACTIONS.includes(f))
      : [],
    basics,
    walls:
      rawWalls !== null &&
      typeof rawWalls === 'object' &&
      typeof rawWalls.squares === 'number' &&
      Number.isFinite(rawWalls.squares) &&
      rawWalls.squares >= 0 &&
      typeof rawWalls.enclosed === 'boolean'
        ? { squares: Math.floor(rawWalls.squares), enclosed: rawWalls.enclosed }
        : { squares: 0, enclosed: false },
    defenders:
      typeof raw?.defenders === 'number' && Number.isFinite(raw.defenders) && raw.defenders >= 0
        ? Math.floor(raw.defenders)
        : 0,
    orders: Array.isArray(raw?.orders)
      ? raw.orders.filter((n): n is string => typeof n === 'string' && BY_NAME.has(n))
      : [],
    eventLog: eventLog.slice(0, 20),
  };
}

export function parseState(raw: string): AppState {
  try {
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
      typeof sel.slot === 'number' &&
      Number.isInteger(sel.slot) &&
      sel.slot >= 0 &&
      sel.slot < SLOTS[sel.level] &&
      heroes.some((h) => h.id === sel.heroId)
    ) {
      selected = { heroId: sel.heroId, level: sel.level, slot: sel.slot };
    }
    return {
      sources,
      shared: typeof parsed.shared === 'boolean' ? parsed.shared : true,
      bastionName: typeof parsed.bastionName === 'string' ? parsed.bastionName : '',
      heroes,
      selected,
    };
  } catch {
    return defaultState();
  }
}

export function loadState(storage: Storage): AppState {
  const raw = storage.getItem(STORAGE_KEY);
  if (raw === null) return defaultState();
  return parseState(raw);
}

export function saveState(storage: Storage, state: AppState): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    return;
  }
}

export function encodeState(state: AppState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(state));
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i] ?? 0);
  return btoa(binary);
}

export function decodeState(code: string): AppState | null {
  try {
    const binary = atob(code);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    return parseState(json);
  } catch {
    return null;
  }
}

export function chosenFacilities(hero: Hero): ChosenFacility[] {
  const out: ChosenFacility[] = [];
  for (const level of LEVELS) {
    for (const name of hero.choices[level]) {
      const facility = BY_NAME.get(name);
      if (facility !== undefined) out.push({ name, facility });
    }
  }
  return out;
}

function intsIn(value: string): number[] {
  return [...value.matchAll(/\d+/g)].map((m) => Number(m[0]));
}

export function facilitySpace(facility: Facility, enlarged: boolean): number {
  const ns = intsIn(facility.space);
  if (ns.length === 0) return 0;
  return enlarged ? Math.max(...ns) : Math.min(...ns);
}

export function facilityHirelings(facility: Facility, enlarged: boolean): number {
  const ns = intsIn(facility.hirelings);
  if (ns.length === 0) return 0;
  return enlarged ? Math.max(...ns) : Math.min(...ns);
}

export function heroHirelings(hero: Hero): number {
  return chosenFacilities(hero).reduce(
    (sum, { facility }) => sum + facilityHirelings(facility, hero.enlarged.includes(facility.name)),
    0,
  );
}

export function heroArea(hero: Hero): number {
  return chosenFacilities(hero).reduce(
    (sum, { facility }) => sum + facilitySpace(facility, hero.enlarged.includes(facility.name)),
    0,
  );
}

export function defendersCapacity(hero: Hero): number | null {
  let cap: number | null = null;
  for (const { name } of chosenFacilities(hero)) {
    if (name === 'Barrack') cap = (cap ?? 0) + (hero.enlarged.includes('Barrack') ? 25 : 12);
    else if (name === 'Menagerie') cap = (cap ?? 0) + 4;
    else if (name === 'Emerald Enclave Grove') cap = (cap ?? 0) + 8;
  }
  return cap;
}

export function bastionDefenders(state: AppState, heroId: string): number {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return 0;
  if (!state.shared) return hero.defenders;
  return state.heroes.reduce((sum, h) => sum + h.defenders, 0);
}

export function basicAddCost(hero: Hero, size: BasicSize): { gp: number; days: number } {
  if (size === 'Vast') return BASIC_COST.Vast;
  const hasSize = hero.basics.some((b) => b.size === size);
  return hasSize ? BASIC_COST[size] : { gp: 0, days: 0 };
}

export function basicEnlargeCost(size: BasicSize): { to: BasicSize; gp: number; days: number } | null {
  if (size === 'Cramped') return { to: 'Roomy', ...ENLARGE_COST['Cramped>Roomy'] };
  if (size === 'Roomy') return { to: 'Vast', ...ENLARGE_COST['Roomy>Vast'] };
  return null;
}

export function heroSpent(hero: Hero): { gp: number; days: number } {
  let gp = 0;
  let days = 0;
  for (const b of hero.basics) {
    gp += b.gp;
    days += b.days;
  }
  gp += hero.enlarged.length * SPECIAL_ENLARGE_GP;
  gp += hero.walls.squares * WALL_SQUARE.gp;
  days += hero.walls.squares * WALL_SQUARE.days;
  return { gp, days };
}

export function optionsForLevel(state: AppState, heroId: string, level: LevelRow): Facility[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  const list = FACILITIES.filter((f) => f.level <= level && state.sources[f.source]);
  if (hero === undefined) return list;
  for (const name of hero.choices[level]) {
    if (!list.some((f) => f.name === name)) {
      const facility = BY_NAME.get(name);
      if (facility !== undefined) list.push(facility);
    }
  }
  return list;
}

export function slotConflict(state: AppState, heroId: string, level: LevelRow, slot: number): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return false;
  const name = hero.choices[level][slot];
  if (name === undefined) return false;
  const facility = BY_NAME.get(name);
  if (facility === undefined) return false;
  return !facilityFits(hero.heroClass, hero.factions, facility.prerequisite);
}

export function isSelectedElsewhere(state: AppState, heroId: string, level: LevelRow, slot: number): boolean {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return false;
  const name = hero.choices[level][slot];
  if (name === undefined || MULTIPLE_ALLOWED.includes(name)) return false;
  return state.heroes.some((h) =>
    LEVELS.some((lv) => {
      const choices = h.choices[lv];
      for (let i = 0; i < choices.length; i += 1) {
        if (choices[i] === name && (h.id !== heroId || lv !== level || i !== slot)) return true;
      }
      return false;
    }),
  );
}

export function gatesAtLevel(state: AppState, heroId: string, level: LevelRow): GateEntry[] {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return [];
  const result: GateEntry[] = [];
  const seen = new Set<string>();
  for (const chosenLevel of LEVELS) {
    if (chosenLevel >= level) continue;
    for (const name of hero.choices[chosenLevel]) {
      if (seen.has(name)) continue;
      seen.add(name);
      const gates = LEVEL_GATES[name];
      if (gates === undefined) continue;
      for (const gate of gates) {
        if (gate.level === level) result.push({ facility: name, text: gate.text });
      }
    }
  }
  return result;
}

export function resolveTurn(state: AppState, heroId: string, rng: () => number = Math.random): TurnResult {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) {
    return { entry: { roll: 0, name: 'Unknown Hero', text: '' }, defendersLost: 0, offline: null };
  }
  const roll = Math.floor(rng() * 100) + 1;
  const event = EVENTS.find((e) => roll >= e.min && roll <= e.max) ?? EVENTS[0]!;
  const details: string[] = [];
  let defendersLost = 0;
  let offline: string | null = null;
  const names = chosenFacilities(hero).map((c) => c.name);
  const pool = bastionDefenders(state, heroId);
  const die = (sides: number): number => Math.floor(rng() * sides) + 1;
  const pickFacility = (): string | null => {
    if (names.length === 0) return null;
    return names[Math.floor(rng() * names.length)] ?? null;
  };
  switch (event.name) {
    case 'Attack': {
      const dice = hero.walls.enclosed ? 4 : 6;
      const sides = names.includes('Armory') ? 8 : 6;
      const rolls: number[] = [];
      for (let i = 0; i < dice; i += 1) rolls.push(die(sides));
      defendersLost = rolls.filter((r) => r === 1).length;
      details.push(`rolled ${dice}d${sides}: [${rolls.join(', ')}] — ${defendersLost} defender(s) lost`);
      if (pool === 0 || pool - defendersLost <= 0) offline = pickFacility();
      if (offline !== null) details.push(`${offline} is shut down until your next Bastion turn`);
      break;
    }
    case 'Criminal Hireling': {
      details.push(`bribe costs ${die(6) * 100} GP (or dismiss the hireling)`);
      break;
    }
    case 'Extraordinary Opportunity': {
      details.push('pay 500 GP to reroll this event once');
      break;
    }
    case 'Friendly Visitors': {
      details.push(`visitors pay ${die(6) * 100} GP`);
      break;
    }
    case 'Guest': {
      details.push('settle the favor with your DM');
      break;
    }
    case 'Lost Hirelings': {
      offline = pickFacility();
      if (offline !== null) details.push(`${offline} is offline until your next Bastion turn`);
      break;
    }
    case 'Magical Discovery': {
      details.push('choose an Uncommon potion or a spell scroll');
      break;
    }
    case 'Refugees': {
      details.push(`refugee aid costs ${die(6) * 100} GP`);
      break;
    }
    case 'Request for Aid': {
      const sent = Math.min(2, pool);
      if (sent === 0) {
        details.push('no defenders available to send');
        break;
      }
      const rolls: number[] = [];
      for (let i = 0; i < sent; i += 1) rolls.push(die(6));
      const total = rolls.reduce((a, b) => a + b, 0);
      if (total >= 10) {
        details.push(`sent ${sent} defender(s), rolled [${rolls.join(', ')}] = ${total} — success, reward ${die(6) * 100} GP`);
      } else {
        defendersLost = 1;
        details.push(
          `sent ${sent} defender(s), rolled [${rolls.join(', ')}] = ${total} — half reward ${Math.floor((die(6) * 100) / 2)} GP, 1 defender lost`,
        );
      }
      break;
    }
    case 'Treasure': {
      details.push('choose an art object or a magic item with your DM');
      break;
    }
    default:
      break;
  }
  return {
    entry: { roll, name: event.name, text: [event.text, ...details].join(' ') },
    defendersLost,
    offline,
  };
}
