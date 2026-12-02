import { describe, expect, it } from 'vitest';
import { classFits } from '../src/data/classRules';
import { FACILITIES } from '../src/data/facilities.gen';
import {
  SOURCES,
  STORAGE_KEY,
  defaultState,
  gatesAtLevel,
  hasClassConflict,
  isSelectedElsewhere,
  loadState,
  newHero,
  optionsForCell,
  saveState,
} from '../src/state';
import type { AppState, Hero, HeroClass, LevelRow, SourceId } from '../src/types';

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

function hero(id: string, heroClass: HeroClass, choices: Partial<Record<LevelRow, string | null>> = {}): Hero {
  return {
    id,
    name: id,
    heroClass,
    choices: {
      5: choices[5] ?? null,
      9: choices[9] ?? null,
      13: choices[13] ?? null,
      17: choices[17] ?? null,
    },
  };
}

function stateWith(heroes: Hero[], sources: Partial<Record<SourceId, boolean>> = {}): AppState {
  const defaults = Object.fromEntries(SOURCES.map((s) => [s, true]));
  return {
    sources: { ...defaults, ...sources } as Record<SourceId, boolean>,
    heroes,
    selected: null,
  };
}

describe('classFits', () => {
  it('блокирует только классы без подходящей фичи', () => {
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

  it('составные требования проходят по любой подходящей фича-части', () => {
    const gateway = 'Horizon Weavers, Arcane Focus/Holy Symbol/Spellcasting Tool';
    expect(classFits('Cleric', gateway)).toBe(true);
    expect(classFits('Wizard', gateway)).toBe(true);
    expect(classFits('Rogue', gateway)).toBe(false);
    expect(classFits('Bard', 'Red Wizards, Spellcasting Focus')).toBe(true);
    expect(classFits('Fighter', 'Red Wizards, Spellcasting Focus')).toBe(false);
  });

  it('фракции, «—» и пустой класс не блокируют', () => {
    expect(classFits('Fighter', 'Harpers')).toBe(true);
    expect(classFits('Fighter', '—')).toBe(true);
    expect(classFits('', 'Arcane Focus/Spellcasting Tool')).toBe(true);
  });
});

describe('hasClassConflict', () => {
  it('конфликт только при несовпадении класса', () => {
    expect(hasClassConflict(stateWith([hero('h1', 'Cleric', { 5: 'Arcane Study' })]), 'h1', 5)).toBe(true);
    expect(hasClassConflict(stateWith([hero('h1', 'Wizard', { 5: 'Arcane Study' })]), 'h1', 5)).toBe(false);
    expect(hasClassConflict(stateWith([hero('h1', '', { 5: 'Arcane Study' })]), 'h1', 5)).toBe(false);
    expect(hasClassConflict(stateWith([hero('h1', 'Fighter', { 5: 'Harper Hideout' })]), 'h1', 5)).toBe(false);
    expect(hasClassConflict(stateWith([hero('h1', 'Cleric')]), 'h1', 5)).toBe(false);
  });
});

describe('isSelectedElsewhere', () => {
  it('подсвечивает дубли у разных героев', () => {
    const s = stateWith([hero('h1', '', { 5: 'Armory' }), hero('h2', '', { 5: 'Armory' })]);
    expect(isSelectedElsewhere(s, 'h1', 5)).toBe(true);
    expect(isSelectedElsewhere(s, 'h2', 5)).toBe(true);
  });

  it('не подсвечивает строения с допустимыми дублями', () => {
    const s = stateWith([hero('h1', '', { 5: 'Garden', 9: 'Garden' })]);
    expect(isSelectedElsewhere(s, 'h1', 5)).toBe(false);
    expect(isSelectedElsewhere(s, 'h1', 9)).toBe(false);
  });

  it('подсвечивает дубль у одного героя на разных уровнях', () => {
    const s = stateWith([hero('h1', '', { 5: 'Armory', 9: 'Armory' })]);
    expect(isSelectedElsewhere(s, 'h1', 5)).toBe(true);
    expect(isSelectedElsewhere(s, 'h1', 9)).toBe(true);
  });

  it('одиночный выбор не подсвечивается', () => {
    const s = stateWith([hero('h1', '', { 5: 'Armory' }), hero('h2', '', { 5: 'Garden' })]);
    expect(isSelectedElsewhere(s, 'h1', 5)).toBe(false);
    expect(isSelectedElsewhere(s, 'h2', 5)).toBe(false);
  });
});

describe('gatesAtLevel', () => {
  it('показывает гейты строго выше уровня выбора', () => {
    const s = stateWith([hero('h1', '', { 5: 'Harper Hideout' })]);
    expect(gatesAtLevel(s, 'h1', 5)).toEqual([]);
    expect(gatesAtLevel(s, 'h1', 9)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 13)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 17)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 9)[0]?.facility).toBe('Harper Hideout');
  });

  it('гейт уровня самого выбора скрыт', () => {
    const s = stateWith([hero('h1', '', { 9: 'Storehouse' })]);
    expect(gatesAtLevel(s, 'h1', 9)).toEqual([]);
    expect(gatesAtLevel(s, 'h1', 13)).toHaveLength(1);
    expect(gatesAtLevel(s, 'h1', 17)).toHaveLength(1);
  });
});

describe('optionsForCell', () => {
  it('фильтрует по уровню строки', () => {
    const s = stateWith([hero('h1', '')]);
    const options = optionsForCell(s, 'h1', 5);
    expect(options.every((f) => f.level <= 5)).toBe(true);
    expect(options).toHaveLength(FACILITIES.filter((f) => f.level <= 5).length);
    expect(optionsForCell(s, 'h1', 17)).toHaveLength(FACILITIES.length);
  });

  it('фильтрует по источникам, сохраняя текущий выбор', () => {
    const s = stateWith([hero('h1', '', { 5: 'Arcane Study' })], { "DMG'24": false });
    const options = optionsForCell(s, 'h1', 5);
    expect(options.some((f) => f.name === 'Arcane Study')).toBe(true);
    expect(options.some((f) => f.name === 'Armory')).toBe(false);
  });
});

describe('персистентность', () => {
  it('defaultState: 4 героя, все источники включены', () => {
    const s = defaultState();
    expect(s.heroes).toHaveLength(4);
    expect(s.heroes.map((h) => h.id)).toEqual(['h1', 'h2', 'h3', 'h4']);
    expect(Object.values(s.sources).every(Boolean)).toBe(true);
  });

  it('round-trip сохраняет состояние', () => {
    const storage = fakeStorage();
    const s = stateWith(
      [hero('h1', 'Wizard', { 5: 'Arcane Study' }), hero('h2', 'Fighter', { 9: 'Garden' })],
      { AU: false },
    );
    s.selected = { heroId: 'h2', level: 9 };
    saveState(storage, s);
    const loaded = loadState(storage);
    expect(loaded.heroes).toHaveLength(2);
    expect(loaded.heroes[0]?.name).toBe('h1');
    expect(loaded.heroes[0]?.heroClass).toBe('Wizard');
    expect(loaded.heroes[0]?.choices[5]).toBe('Arcane Study');
    expect(loaded.heroes[1]?.choices[9]).toBe('Garden');
    expect(loaded.sources.AU).toBe(false);
    expect(loaded.selected).toEqual({ heroId: 'h2', level: 9 });
  });

  it('пустое хранилище и битый JSON дают дефолт', () => {
    const storage = fakeStorage();
    expect(loadState(storage).heroes).toHaveLength(4);
    storage.setItem(STORAGE_KEY, '{oops');
    const loaded = loadState(storage);
    expect(loaded.heroes).toHaveLength(4);
    expect(loaded.sources["DMG'24"]).toBe(true);
  });

  it('отбрасывает неизвестные строения и классы', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [{ id: 'x1', name: 'Мистик', heroClass: 'Psion', choices: { 5: 'Not A Facility' } }],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes[0]?.name).toBe('Мистик');
    expect(loaded.heroes[0]?.heroClass).toBe('');
    expect(loaded.heroes[0]?.choices[5]).toBeNull();
  });

  it('id новых героев не конфликтуют с загруженными', () => {
    const storage = fakeStorage();
    storage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        heroes: [{ id: 'h7', name: 'А', heroClass: 'Bard', choices: { 5: null, 9: null, 13: null, 17: null } }],
      }),
    );
    const loaded = loadState(storage);
    expect(loaded.heroes.map((h) => h.id)).toContain('h7');
    expect(newHero().id).not.toBe('h7');
  });
});
