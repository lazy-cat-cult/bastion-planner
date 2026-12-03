import { describe, expect, it } from 'vitest';
import { classFits, COMPOUND_PREREQ_FEATURES, facilityFits, PREREQ_CLASSES } from '../src/data/classRules';
import { BASIC_COST, BASIC_TYPES, ENLARGE_COST } from '../src/data/basics';
import { EVENTS } from '../src/data/events';
import { FACTIONS } from '../src/data/factions';
import { FACILITIES } from '../src/data/facilities.gen';
import {
  SOURCES,
  STORAGE_KEY,
  bastionDefenders,
  basicAddCost,
  basicEnlargeCost,
  chosenFacilities,
  decodeState,
  defaultState,
  defendersCapacity,
  encodeState,
  facilityByName,
  facilityHirelings,
  facilitySpace,
  gatesAtLevel,
  heroArea,
  heroHirelings,
  heroSpent,
  isSelectedElsewhere,
  loadState,
  newHero,
  optionsForLevel,
  parseState,
  resolveTurn,
  saveState,
  slotConflict,
} from '../src/state';
import type { AppState, BasicSize, Hero, HeroClass, LevelRow, SourceId } from '../src/types';

function fakeStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (key: string) => map.get(key) ?? null,
    key: (index: number) => [...map.keys()][index] ?? null,
    removeItem: (key: string) => {
      map.delete(key);
    },
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
  } as unknown as Storage;
}

function hero(
  id: string,
  heroClass: HeroClass,
  choices: Partial<Record<LevelRow, string[]>> = {},
  extra: Partial<Hero> = {},
): Hero {
  return {
    id,
    name: id,
    bastionName: '',
    heroClass,
    level: 17,
    choices: {
      5: choices[5] ?? [],
      9: choices[9] ?? [],
      13: choices[13] ?? [],
      17: choices[17] ?? [],
    },
    enlarged: [],
    factions: [],
    basics: [],
    walls: { squares: 0, enclosed: false },
    defenders: 0,
    orders: [],
    eventLog: [],
    ...extra,
  };
}

function stateWith(heroes: Hero[], sources: Partial<Record<SourceId, boolean>> = {}, shared = false): AppState {
  const defaults = Object.fromEntries(SOURCES.map((s) => [s, true]));
  return {
    sources: { ...defaults, ...sources } as Record<SourceId, boolean>,
    shared,
    bastionName: '',
    heroes,
    selected: null,
  };
}

describe('classFits', () => {
  it('blocks only classes without the required feature', () => {
    expect(classFits('Wizard', 'Arcane Focus/Spellcasting Tool')).toBe(true);
    expect(classFits('Cleric', 'Arcane Focus/Spellcasting Tool')).toBe(false);
    expect(classFits('Cleric', 'Holy Symbol/Druidic Focus')).toBe(true);
    expect(classFits('Paladin', 'Holy Symbol/Druidic Focus')).toBe(true);
    expect(classFits('Artificer', 'Artisan’s Tools')).toBe(true);
    expect(classFits('Fighter', 'Artisan’s Tools')).toBe(false);
    expect(classFits('Monk', 'Fighting Style/Unarmored Defense')).toBe(true);
    expect(classFits('Rogue', 'Skill Expertise')).toBe(true);
    expect(classFits('Wizard', 'Medicine')).toBe(true);
    expect(classFits('Bard', 'Spellcasting Focus')).toBe(true);
  });

  it('compound requirements pass via any matching feature part', () => {
    const gateway = 'Horizon Weavers, Arcane Focus/Holy Symbol/Spellcasting Tool';
    expect(classFits('Cleric', gateway)).toBe(true);
    expect(classFits('Wizard', gateway)).toBe(true);
    expect(classFits('Rogue', gateway)).toBe(false);
    expect(classFits('Bard', 'Red Wizards, Spellcasting Focus')).toBe(true);
    expect(classFits('Fighter', 'Red Wizards, Spellcasting Focus')).toBe(false);
  });

  it('factions, the em dash prerequisite, and the empty class never block class fitting', () => {
    expect(classFits('Fighter', 'Harpers')).toBe(true);
    expect(classFits('Fighter', '—')).toBe(true);
    expect(classFits('', 'Arcane Focus/Spellcasting Tool')).toBe(true);
  });
});

describe('facilityFits', () => {
  it('combines class features and faction membership', () => {
    expect(facilityFits('Wizard', [], 'Arcane Focus/Spellcasting Tool')).toBe(true);
    expect(facilityFits('Cleric', [], 'Arcane Focus/Spellcasting Tool')).toBe(false);
    expect(facilityFits('', [], 'Arcane Focus/Spellcasting Tool')).toBe(true);
    expect(facilityFits('Fighter', [], 'Harpers')).toBe(false);
    expect(facilityFits('Fighter', ['Harpers'], 'Harpers')).toBe(true);
    expect(facilityFits('Fighter', [], '—')).toBe(true);
    expect(facilityFits('Fighter', [], 'Dragonmarked House Renown 10+')).toBe(false);
    expect(facilityFits('Fighter', ['Dragonmarked House Renown 10+'], 'Dragonmarked House Renown 10+')).toBe(true);
  });

  it('compound requirements pass via faction or class', () => {
    const necropolis = 'Red Wizards, Spellcasting Focus';
    expect(facilityFits('Fighter', [], necropolis)).toBe(false);
    expect(facilityFits('Fighter', ['Red Wizards'], necropolis)).toBe(true);
    expect(facilityFits('Bard', [], necropolis)).toBe(true);
  });
});

describe('slotConflict', () => {
  it('conflicts when neither class nor faction qualifies', () => {
    expect(slotConflict(stateWith([hero('h1', 'Cleric', { 5: ['Arcane Study'] })]), 'h1', 5, 0)).toBe(true);
    expect(slotConflict(stateWith([hero('h1', 'Wizard', { 5: ['Arcane Study'] })]), 'h1', 5, 0)).toBe(false);
    expect(slotConflict(stateWith([hero('h1', '', { 5: ['Arcane Study'] })]), 'h1', 5, 0)).toBe(false);
    expect(slotConflict(stateWith([hero('h1', 'Fighter', { 5: ['Harper Hideout'] })]), 'h1', 5, 0)).toBe(true);
    expect(
      slotConflict(stateWith([hero('h1', 'Fighter', { 5: ['Harper Hideout'] }, { factions: ['Harpers'] })]), 'h1', 5, 0),
    ).toBe(false);
    expect(slotConflict(stateWith([hero('h1', 'Cleric')]), 'h1', 5, 0)).toBe(false);
    expect(slotConflict(stateWith([hero('h1', 'Cleric', { 5: ['Arcane Study', 'Library'] })]), 'h1', 5, 1)).toBe(false);
  });

  it('a nonexistent slot never conflicts', () => {
    expect(slotConflict(stateWith([hero('h1', 'Cleric', { 5: ['Arcane Study'] })]), 'h1', 5, 5)).toBe(false);
  });
});

describe('isSelectedElsewhere', () => {
  it('flags duplicates between heroes', () => {
    const s = stateWith([hero('h1', '', { 5: ['Armory'] }), hero('h2', '', { 5: ['Armory'] })]);
    expect(isSelectedElsewhere(s, 'h1', 5, 0)).toBe(true);
    expect(isSelectedElsewhere(s, 'h2', 5, 0)).toBe(true);
  });

  it('flags repeats of facilities that legally allow multiples', () => {
    const s = stateWith([hero('h1', '', { 5: ['Garden', 'Garden'] })]);
    expect(isSelectedElsewhere(s, 'h1', 5, 0)).toBe(true);
    expect(isSelectedElsewhere(s, 'h1', 5, 1)).toBe(true);
    const cross = stateWith([hero('h1', '', { 5: ['Garden'] }), hero('h2', '', { 9: ['Garden'] })]);
    expect(isSelectedElsewhere(cross, 'h1', 5, 0)).toBe(true);
    expect(isSelectedElsewhere(cross, 'h2', 9, 0)).toBe(true);
  });

  it('flags a duplicate in another slot of the same level', () => {
    const s = stateWith([hero('h1', '', { 5: ['Armory', 'Armory'] })]);
    expect(isSelectedElsewhere(s, 'h1', 5, 0)).toBe(true);
    expect(isSelectedElsewhere(s, 'h1', 5, 1)).toBe(true);
  });

  it('flags a duplicate on another level of the same hero', () => {
    const s = stateWith([hero('h1', '', { 5: ['Armory'], 9: ['Armory'] })]);
    expect(isSelectedElsewhere(s, 'h1', 5, 0)).toBe(true);
    expect(isSelectedElsewhere(s, 'h1', 9, 0)).toBe(true);
  });

  it('single choices are not flagged', () => {
    const s = stateWith([hero('h1', '', { 5: ['Armory', 'Library'] }), hero('h2', '', { 5: ['Garden'] })]);
    expect(isSelectedElsewhere(s, 'h1', 5, 0)).toBe(false);
    expect(isSelectedElsewhere(s, 'h1', 5, 1)).toBe(false);
    expect(isSelectedElsewhere(s, 'h2', 5, 0)).toBe(false);
  });
});

describe('gatesAtLevel', () => {
  it('shows gates strictly above the level of the choice', () => {
    const s = stateWith([hero('h1', '', { 5: ['Harper Hideout'] })]);
    expect(gatesAtLevel(s, 'h1', 5)).toEqual([]);
    expect(gatesAtLevel(s, 'h1', 9)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 13)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 17)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 9)[0]?.facility).toBe('Harper Hideout');
  });

  it('hides the gate at the level of the choice itself', () => {
    const s = stateWith([hero('h1', '', { 9: ['Storehouse'] })]);
    expect(gatesAtLevel(s, 'h1', 9)).toEqual([]);
    expect(gatesAtLevel(s, 'h1', 13)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 17)).toHaveLength(1);
  });

  it('collects gates from both slots without repeating the same facility', () => {
    const two = stateWith([hero('h1', '', { 5: ['Storehouse', 'Arcane Study'] })]);
    expect(gatesAtLevel(two, 'h1', 9)).toHaveLength(2);
    const dup = stateWith([hero('h1', '', { 5: ['Harper Hideout', 'Harper Hideout'] })]);
    expect(gatesAtLevel(dup, 'h1', 9)).toHaveLength(1);
  });
});

describe('optionsForLevel', () => {
  it('filters by row level', () => {
    const s = stateWith([hero('h1', '')]);
    const options = optionsForLevel(s, 'h1', 5);
    expect(options.every((f) => f.level <= 5)).toBe(true);
    expect(options).toHaveLength(FACILITIES.filter((f) => f.level <= 5).length);
    expect(optionsForLevel(s, 'h1', 17)).toHaveLength(FACILITIES.length);
  });

  it('filters by sources while keeping current choices', () => {
    const s = stateWith([hero('h1', '', { 5: ['Arcane Study', 'Armory'] })], { "DMG'24": false });
    const options = optionsForLevel(s, 'h1', 5);
    expect(options.some((f) => f.name === 'Arcane Study')).toBe(true);
    expect(options.some((f) => f.name === 'Armory')).toBe(true);
    expect(options.some((f) => f.name === 'Gaming Hall')).toBe(false);
  });
});

describe('space and hirelings parsing', () => {
  it('parses square footage with enlargement', () => {
    const armory = facilityByName('Armory');
    expect(armory).toBeDefined();
    expect(facilitySpace(armory!, false)).toBe(16);
    expect(facilitySpace(armory!, true)).toBe(16);
    const garden = facilityByName('Garden')!;
    expect(facilitySpace(garden, false)).toBe(16);
    expect(facilitySpace(garden, true)).toBe(36);
    const morgue = facilityByName('Morgue')!;
    expect(facilitySpace(morgue, false)).toBe(4);
    expect(facilitySpace(morgue, true)).toBe(16);
  });

  it('parses hireling counts with enlargement', () => {
    const garden = facilityByName('Garden')!;
    expect(facilityHirelings(garden, false)).toBe(1);
    expect(facilityHirelings(garden, true)).toBe(2);
    const museum = facilityByName('Museum')!;
    expect(facilityHirelings(museum, false)).toBe(1);
    expect(facilityHirelings(museum, true)).toBe(3);
    const barrack = facilityByName('Barrack')!;
    expect(facilityHirelings(barrack, false)).toBe(1);
  });

  it('counts duplicates per slot', () => {
    const h = hero('h1', '', { 5: ['Garden', 'Garden'] });
    expect(chosenFacilities(h)).toHaveLength(2);
    expect(heroHirelings(h)).toBe(2);
    expect(heroArea(h)).toBe(32);
  });

  it('sums hirelings and area across all levels', () => {
    const h = hero('h1', '', { 5: ['Garden'], 9: ['Gaming Hall'] });
    expect(heroHirelings(h)).toBe(5);
    expect(heroArea(h)).toBe(52);
  });
});

describe('basic facilities', () => {
  it('first Cramped and first Roomy are free, Vast is always paid', () => {
    const h = hero('h1', '');
    expect(basicAddCost(h, 'Cramped')).toEqual({ gp: 0, days: 0 });
    expect(basicAddCost(h, 'Roomy')).toEqual({ gp: 0, days: 0 });
    expect(basicAddCost(h, 'Vast')).toEqual({ gp: 3000, days: 125 });
    const withCramped = hero('h1', '', {}, { basics: [{ type: 'Bedroom', size: 'Cramped', gp: 0, days: 0 }] });
    expect(basicAddCost(withCramped, 'Cramped')).toEqual(BASIC_COST.Cramped);
  });

  it('enlargement steps and costs', () => {
    expect(basicEnlargeCost('Cramped')).toEqual({ to: 'Roomy', gp: ENLARGE_COST['Cramped>Roomy'].gp, days: 25 });
    expect(basicEnlargeCost('Roomy')).toEqual({ to: 'Vast', gp: 2000, days: 80 });
    expect(basicEnlargeCost('Vast')).toBeNull();
  });

  it('basic types list matches the rules', () => {
    expect(BASIC_TYPES).toEqual(['Bedroom', 'Dining Room', 'Parlor', 'Courtyard', 'Kitchen', 'Storage']);
  });

  it('totals include basics, special enlargements, and walls', () => {
    const h = hero('h1', '', { 5: ['Garden'] }, {
      basics: [
        { type: 'Bedroom', size: 'Cramped', gp: 0, days: 0 },
        { type: 'Kitchen', size: 'Roomy', gp: 1000, days: 45 },
      ],
      enlarged: ['Garden'],
      walls: { squares: 8, enclosed: false },
    });
    expect(heroSpent(h)).toEqual({ gp: 1000 + 2000 + 8 * 250, days: 45 + 8 * 10 });
  });
});

describe('defenders', () => {
  it('capacity comes from Barrack, Menagerie, and Grove', () => {
    expect(defendersCapacity(hero('h1', ''))).toBeNull();
    expect(defendersCapacity(hero('h1', '', { 5: ['Barrack'] }))).toBe(12);
    expect(defendersCapacity(hero('h1', '', { 5: ['Barrack'] }, { enlarged: ['Barrack'] }))).toBe(25);
    expect(defendersCapacity(hero('h1', '', { 5: ['Barrack'], 13: ['Menagerie'] }))).toBe(16);
    expect(defendersCapacity(hero('h1', '', { 9: ['Emerald Enclave Grove'] }))).toBe(8);
  });
});

describe('resolveTurn', () => {
  it('rolls on the d100 event table', () => {
    const s = stateWith([hero('h1', '')]);
    const seq = [0.0];
    let i = 0;
    const result = resolveTurn(s, 'h1', () => seq[i++] ?? 0.0);
    expect(result.entry.roll).toBe(1);
    expect(result.entry.name).toBe('All Is Well');
    expect(result.defendersLost).toBe(0);
    expect(result.offline).toBeNull();
  });

  it('resolves an attack with walls and armory adjustments', () => {
    const s = stateWith([
      hero('h1', 'Fighter', { 5: ['Armory'], 9: ['Garden'] }, { defenders: 5, walls: { squares: 10, enclosed: true } }),
    ]);
    const seq = [0.515, 0.0, 0.9, 0.9, 0.9, 0.9];
    let i = 0;
    const result = resolveTurn(s, 'h1', () => seq[i++] ?? 0.9);
    expect(result.entry.name).toBe('Attack');
    expect(result.defendersLost).toBe(1);
    expect(result.entry.text).toContain('4d8');
  });

  it('a Bastion without defenders loses a random facility in an attack', () => {
    const s = stateWith([hero('h1', '', { 5: ['Library'] }, { defenders: 0 })]);
    const seq = [0.515, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.0];
    let i = 0;
    const result = resolveTurn(s, 'h1', () => seq[i++] ?? 0.5);
    expect(result.defendersLost).toBe(0);
    expect(result.offline).toBe('Library');
    expect(result.entry.text).toContain('Library');
  });

  it('resolves a request for aid', () => {
    const s = stateWith([hero('h1', '', { 5: ['Barrack'] }, { defenders: 2 })]);
    const seq = [0.95, 0.55, 0.85, 0.3];
    let i = 0;
    const result = resolveTurn(s, 'h1', () => seq[i++] ?? 0.5);
    expect(result.entry.name).toBe('Request for Aid');
    expect(result.entry.text).toContain('success');
    expect(result.entry.text).toContain('200 GP');
    expect(result.defendersLost).toBe(0);
  });

  it('covers every d100 result with an event', () => {
    for (let roll = 1; roll <= 100; roll += 1) {
      const fraction = (roll - 1) / 100 + 0.0001;
      const s = stateWith([hero('h1', '', { 5: ['Armory'] }, { defenders: 3, walls: { squares: 4, enclosed: true } })]);
      const result = resolveTurn(s, 'h1', () => fraction);
      expect(EVENTS.some((e) => e.name === result.entry.name)).toBe(true);
      expect(result.defendersLost).toBeLessThanOrEqual(4);
    }
  });
});

describe('persistence', () => {
  it('defaultState: 4 heroes, empty choices, all sources enabled', () => {
    const s = defaultState();
    expect(s.heroes).toHaveLength(4);
    expect(s.heroes.map((h) => h.id)).toEqual(['h1', 'h2', 'h3', 'h4']);
    expect(s.heroes.every((h) => LEVELS_EMPTY(h.choices))).toBe(true);
    expect(Object.values(s.sources).every(Boolean)).toBe(true);
  });

  it('round-trip preserves state', () => {
    const storage = fakeStorage();
    const s = stateWith(
      [hero('h1', 'Wizard', { 5: ['Arcane Study', 'Armory'] }, { bastionName: 'Tower of Dawn' }), hero('h2', 'Fighter', { 9: ['Garden'] })],
      { AU: false },
    );
    s.selected = { heroId: 'h2', level: 9, slot: 0 };
    saveState(storage, s);
    const loaded = loadState(storage);
    expect(loaded.heroes).toHaveLength(2);
    expect(loaded.heroes[0]?.name).toBe('h1');
    expect(loaded.heroes[0]?.bastionName).toBe('Tower of Dawn');
    expect(loaded.heroes[0]?.heroClass).toBe('Wizard');
    expect(loaded.heroes[0]?.choices[5]).toEqual(['Arcane Study', 'Armory']);
    expect(loaded.heroes[1]?.choices[9]).toEqual(['Garden']);
    expect(loaded.sources.AU).toBe(false);
    expect(loaded.selected).toEqual({ heroId: 'h2', level: 9, slot: 0 });
  });

  it('migrates the legacy format (string/null) to arrays', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [{ id: 'x1', name: 'Old', heroClass: 'Wizard', choices: { 5: 'Armory', 9: null } }],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes[0]?.choices[5]).toEqual(['Armory']);
    expect(loaded.heroes[0]?.choices[9]).toEqual([]);
  });

  it('trims extra slots and drops unknown facilities', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [
          {
            id: 'x1',
            name: 'Greedy',
            heroClass: '',
            choices: { 5: ['Armory', 'Garden', 'Library'], 9: ['Armory', 'Not A Facility'] },
          },
        ],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes[0]?.choices[5]).toEqual(['Armory', 'Garden']);
    expect(loaded.heroes[0]?.choices[9]).toEqual(['Armory']);
  });

  it('defaults the new hero fields when absent', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [{ id: 'x1', name: 'Old', heroClass: 'Wizard', choices: { 5: ['Armory'] } }],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes[0]?.bastionName).toBe('');
    expect(loaded.heroes[0]?.level).toBe(17);
    expect(loaded.heroes[0]?.factions).toEqual([]);
    expect(loaded.heroes[0]?.basics).toEqual([]);
    expect(loaded.heroes[0]?.walls).toEqual({ squares: 0, enclosed: false });
    expect(loaded.heroes[0]?.defenders).toBe(0);
    expect(loaded.heroes[0]?.orders).toEqual([]);
    expect(loaded.heroes[0]?.eventLog).toEqual([]);
  });

  it('drops an unknown class, faction, basic type, and out-of-range slot', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [
          {
            id: 'x1',
            name: 'Mystic',
            heroClass: 'Psion',
            choices: { 5: ['Armory'] },
            factions: ['Harpers', 'Not A Faction'],
            basics: [{ type: 'Sauna', size: 'Vast', gp: 1, days: 1 }],
          },
        ],
        selected: { heroId: 'x1', level: 5, slot: 5 },
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes[0]?.heroClass).toBe('');
    expect(loaded.heroes[0]?.factions).toEqual(['Harpers']);
    expect(loaded.heroes[0]?.basics).toEqual([]);
    expect(loaded.selected).toBeNull();
  });

  it('empty storage and broken JSON fall back to the default state', () => {
    const storage = fakeStorage();
    expect(loadState(storage).heroes).toHaveLength(4);
    storage.setItem(STORAGE_KEY, '{oops');
    const loaded = loadState(storage);
    expect(loaded.heroes).toHaveLength(4);
    expect(loaded.sources["DMG'24"]).toBe(true);
  });

  it('new hero ids never conflict with loaded ones', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [{ id: 'h7', name: 'A', heroClass: 'Bard', choices: { 5: [], 9: [], 13: [], 17: [] } }],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes.map((h) => h.id)).toContain('h7');
    expect(newHero().id).not.toBe('h7');
  });
});

describe('shared bastion', () => {
  it('defaults to a shared bastion and preserves both values', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({ heroes: [{ id: 'x1', name: 'A', heroClass: '', choices: { 5: [] } }] }),
    );
    expect(loadState(storage).shared).toBe(true);
    expect(loadState(storage).bastionName).toBe('');
    const s = stateWith([hero('h1', '')], {}, false);
    s.bastionName = 'The Keep';
    saveState(storage, s);
    const loaded = loadState(storage);
    expect(loaded.shared).toBe(false);
    expect(loaded.bastionName).toBe('The Keep');
  });

  it('pools defenders across heroes when shared', () => {
    const s1 = stateWith([hero('h1', '', {}, { defenders: 2 }), hero('h2', '', {}, { defenders: 5 })], {}, true);
    expect(bastionDefenders(s1, 'h1')).toBe(7);
    const s2 = stateWith([hero('h1', '', {}, { defenders: 2 }), hero('h2', '', {}, { defenders: 5 })], {}, false);
    expect(bastionDefenders(s2, 'h1')).toBe(2);
  });

  it('an attack keeps a shared bastion online while the pool has defenders', () => {
    const heroes = () => [
      hero('h1', '', { 5: ['Library'] }, { defenders: 0 }),
      hero('h2', '', {}, { defenders: 5 }),
    ];
    const roll = () => {
      const seq = [0.515, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.0];
      let i = 0;
      return () => seq[i++] ?? 0.5;
    };
    const sharedResult = resolveTurn(stateWith(heroes(), {}, true), 'h1', roll());
    expect(sharedResult.entry.name).toBe('Attack');
    expect(sharedResult.offline).toBeNull();
    const soloResult = resolveTurn(stateWith(heroes(), {}, false), 'h1', roll());
    expect(soloResult.offline).toBe('Library');
  });

  it('a request for aid uses the shared defender pool', () => {
    const s = stateWith(
      [hero('h1', '', { 5: ['Barrack'] }, { defenders: 0 }), hero('h2', '', {}, { defenders: 3 })],
      {},
      true,
    );
    const seq = [0.95, 0.55, 0.85, 0.3];
    let i = 0;
    const result = resolveTurn(s, 'h1', () => seq[i++] ?? 0.5);
    expect(result.entry.name).toBe('Request for Aid');
    expect(result.entry.text).toContain('success');
    expect(result.defendersLost).toBe(0);
  });
});

describe('sharing', () => {
  it('encodeState/decodeState round-trip preserves heroes', () => {
    const s = stateWith([
      hero('h1', 'Wizard', { 5: ['Arcane Study'] }, { bastionName: 'Café Dragonrest', factions: ['Harpers'] }),
    ]);
    const restored = decodeState(encodeState(s));
    expect(restored).not.toBeNull();
    expect(restored!.heroes).toHaveLength(1);
    expect(restored!.heroes[0]?.bastionName).toBe('Café Dragonrest');
    expect(restored!.heroes[0]?.factions).toEqual(['Harpers']);
    expect(restored!.heroes[0]?.choices[5]).toEqual(['Arcane Study']);
  });

  it('parseState defaults on garbage, decodeState fails on garbage base64', () => {
    expect(parseState('{oops').heroes).toHaveLength(4);
    expect(decodeState('!!!not-base64!!!')).toBeNull();
  });

  it('every CSV prerequisite is classified by class rules, compound rules, or factions', () => {
    for (const f of FACILITIES) {
      const known =
        f.prerequisite === '—' ||
        PREREQ_CLASSES[f.prerequisite] !== undefined ||
        COMPOUND_PREREQ_FEATURES[f.prerequisite] !== undefined ||
        FACTIONS.includes(f.prerequisite);
      expect(known, f.prerequisite).toBe(true);
    }
  });
});

function LEVELS_EMPTY(choices: Record<number, string[]>): boolean {
  return [5, 9, 13, 17].every((lv) => choices[lv] !== undefined && choices[lv].length === 0);
}
