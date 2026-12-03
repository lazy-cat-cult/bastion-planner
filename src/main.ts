import { basicAddCost, basicEnlargeCost, defaultState, decodeState, encodeState, heroSpent, loadState, newHero, parseState, resolveTurn, saveState } from './state';
import { heroSummaryText, render, renderDmTools, sharedSummaryText } from './render';
import { WALL_SQUARE } from './data/basics';
import { EVENTS } from './data/events';
import { LEVELS, SLOTS } from './types';
import type { AppState, BasicSize, Hero, HeroClass, LevelRow, SourceId } from './types';

const SHARE_PREFIX = '#p=';
const MAX_HEROES = 12;

const storage = window.localStorage;
const openPanels = new Set<string>();
const dmLog: string[] = [];

function stateFromShareLink(): AppState | null {
  if (!window.location.hash.startsWith(SHARE_PREFIX)) return null;
  return decodeState(window.location.hash.slice(SHARE_PREFIX.length));
}

let state: AppState = stateFromShareLink() ?? loadState(storage);
const app = document.getElementById('app') as HTMLElement;
const dm = document.getElementById('dm-tools') as HTMLElement;

let saveTimer = 0;

function scheduleSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => saveState(storage, state), 150);
}

function renderAll(): void {
  render(app, state, openPanels);
}

function update(mutate: (s: AppState) => void): void {
  mutate(state);
  scheduleSave();
  renderAll();
}

function findHero(s: AppState, heroId: string): Hero | undefined {
  return s.heroes.find((h) => h.id === heroId);
}

function forgetUnchosen(hero: Hero, name: string): void {
  const chosenNames = new Set<string>();
  for (const level of LEVELS) {
    for (const n of hero.choices[level]) chosenNames.add(n);
  }
  if (!chosenNames.has(name)) {
    hero.enlarged = hero.enlarged.filter((x) => x !== name);
    hero.orders = hero.orders.filter((x) => x !== name);
  }
}

window.addEventListener('beforeunload', () => saveState(storage, state));

app.addEventListener('change', (ev) => {
  const target = ev.target as HTMLElement;
  const role = target.dataset.role;
  if (role === 'source') {
    const checkbox = target as HTMLInputElement;
    const source = checkbox.dataset.source as SourceId;
    update((s) => {
      s.sources[source] = checkbox.checked;
    });
  } else if (role === 'hero-class') {
    const select = target as HTMLSelectElement;
    const heroId = select.dataset.hero as string;
    const heroClass = select.value as HeroClass;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero !== undefined) hero.heroClass = heroClass;
    });
  } else if (role === 'hero-level') {
    const select = target as HTMLSelectElement;
    const heroId = select.dataset.hero as string;
    const level = Number(select.value) as LevelRow;
    if (!LEVELS.includes(level)) return;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero !== undefined) hero.level = level;
    });
  } else if (role === 'facility') {
    const select = target as HTMLSelectElement;
    const heroId = select.dataset.hero as string;
    const level = Number(select.dataset.level) as LevelRow;
    const slot = Number(select.dataset.slot);
    if (!LEVELS.includes(level) || !Number.isInteger(slot) || slot < 0 || slot >= SLOTS[level]) return;
    const name = select.value === '' ? null : select.value;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined) return;
      const previous = hero.choices[level][slot] ?? null;
      if (name === null) {
        hero.choices[level].splice(slot, 1);
      } else {
        while (hero.choices[level].length < slot) hero.choices[level].push('');
        hero.choices[level][slot] = name;
        hero.choices[level] = hero.choices[level].filter((n) => n !== '');
      }
      if (previous !== null && previous !== name) forgetUnchosen(hero, previous);
      if (name === null && previous !== null) forgetUnchosen(hero, previous);
      s.selected = { heroId, level, slot };
    });
  } else if (role === 'faction') {
    const checkbox = target as HTMLInputElement;
    const heroId = checkbox.dataset.hero as string;
    const faction = checkbox.dataset.faction as string;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined) return;
      if (checkbox.checked) {
        if (!hero.factions.includes(faction)) hero.factions.push(faction);
      } else {
        hero.factions = hero.factions.filter((f) => f !== faction);
      }
    });
  } else if (role === 'order-toggle') {
    const checkbox = target as HTMLInputElement;
    const heroId = checkbox.dataset.hero as string;
    const name = checkbox.dataset.name as string;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined) return;
      if (checkbox.checked) {
        if (!hero.orders.includes(name)) hero.orders.push(name);
      } else {
        hero.orders = hero.orders.filter((n) => n !== name);
      }
    });
  } else if (role === 'shared') {
    const checkbox = target as HTMLInputElement;
    update((s) => {
      s.shared = checkbox.checked;
      if (!s.shared && s.bastionName !== '') {
        for (const h of s.heroes) {
          if (h.bastionName === '') h.bastionName = s.bastionName;
        }
      }
    });
  } else if (role === 'walls-enclosed') {
    const checkbox = target as HTMLInputElement;
    const heroId = checkbox.dataset.hero as string;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero !== undefined) hero.walls.enclosed = checkbox.checked;
    });
  }
});

app.addEventListener('input', (ev) => {
  const target = ev.target as HTMLElement;
  const role = target.dataset.role;
  if (role === 'shared-name') {
    state.bastionName = (target as HTMLInputElement).value;
    scheduleSave();
    refreshSharedSummary();
    refreshPanelSummaries();
    return;
  }
  const heroId = target.dataset.hero;
  if (heroId === undefined) return;
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return;
  if (role === 'hero-name') {
    hero.name = (target as HTMLInputElement).value;
    scheduleSave();
    refreshPanelSummary(heroId);
  } else if (role === 'bastion-name') {
    hero.bastionName = (target as HTMLInputElement).value;
    scheduleSave();
    refreshPanelSummary(heroId);
  } else if (role === 'defenders') {
    const value = Math.max(0, Math.floor(Number((target as HTMLInputElement).value) || 0));
    hero.defenders = Math.min(value, 999);
    scheduleSave();
    refreshSharedSummary();
  } else if (role === 'walls-squares') {
    const value = Math.max(0, Math.floor(Number((target as HTMLInputElement).value) || 0));
    hero.walls.squares = Math.min(value, 999);
    scheduleSave();
    refreshSharedSummary();
    refreshPanelLines(heroId);
  }
});

app.addEventListener('click', (ev) => {
  const target = ev.target as HTMLElement;
  const action = target.dataset.action;
  if (action === undefined) return;
  if (action === 'add-hero') {
    update((s) => {
      if (s.heroes.length < MAX_HEROES) s.heroes.push(newHero());
    });
  } else if (action === 'remove-hero') {
    const heroId = target.dataset.hero as string;
    update((s) => {
      if (s.heroes.length <= 1) return;
      s.heroes = s.heroes.filter((h) => h.id !== heroId);
      if (s.selected !== null && s.selected.heroId === heroId) s.selected = null;
    });
    openPanels.delete(heroId);
  } else if (action === 'reset') {
    if (window.confirm('Reset all planning?')) {
      state = defaultState();
      openPanels.clear();
      saveState(storage, state);
      renderAll();
    }
  } else if (action === 'basic-add') {
    const heroId = target.dataset.hero as string;
    const box = target.closest('.basics-add') as HTMLElement | null;
    const typeSelect = box?.querySelector('[data-role=basic-type]') as HTMLSelectElement | null;
    const sizeSelect = box?.querySelector('[data-role=basic-size]') as HTMLSelectElement | null;
    if (typeSelect === null || sizeSelect === null) return;
    const size = sizeSelect.value as BasicSize;
    if (size !== 'Cramped' && size !== 'Roomy' && size !== 'Vast') return;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined || hero.basics.length >= 12) return;
      const cost = basicAddCost(hero, size);
      hero.basics.push({ type: typeSelect.value, size, gp: cost.gp, days: cost.days });
    });
  } else if (action === 'basic-remove') {
    const heroId = target.dataset.hero as string;
    const index = Number(target.dataset.index);
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined || index < 0 || index >= hero.basics.length) return;
      hero.basics.splice(index, 1);
    });
  } else if (action === 'basic-enlarge') {
    const heroId = target.dataset.hero as string;
    const index = Number(target.dataset.index);
    update((s) => {
      const hero = findHero(s, heroId);
      const basic = hero?.basics[index];
      if (hero === undefined || basic === undefined) return;
      const enlarge = basicEnlargeCost(basic.size);
      if (enlarge === null) return;
      basic.size = enlarge.to;
      basic.gp += enlarge.gp;
      basic.days += enlarge.days;
    });
  } else if (action === 'enlarge-special') {
    const heroId = target.dataset.hero as string;
    const name = target.dataset.name as string;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined) return;
      if (hero.enlarged.includes(name)) {
        hero.enlarged = hero.enlarged.filter((n) => n !== name);
      } else {
        hero.enlarged.push(name);
      }
    });
  } else if (action === 'take-turn') {
    const heroId = target.dataset.hero as string;
    const result = resolveTurn(state, heroId);
    openPanels.add(heroId);
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero === undefined) return;
      let remaining = result.defendersLost;
      const own = Math.min(hero.defenders, remaining);
      hero.defenders -= own;
      remaining -= own;
      if (s.shared) {
        for (const other of s.heroes) {
          if (remaining === 0) break;
          if (other.id === heroId) continue;
          const take = Math.min(other.defenders, remaining);
          other.defenders -= take;
          remaining -= take;
        }
      }
      hero.eventLog.unshift(result.entry);
      if (hero.eventLog.length > 20) hero.eventLog.length = 20;
    });
  } else if (action === 'clear-log') {
    const heroId = target.dataset.hero as string;
    update((s) => {
      const hero = findHero(s, heroId);
      if (hero !== undefined) hero.eventLog = [];
    });
  } else if (action === 'share-link') {
    const code = encodeState(state);
    const url = window.location.origin + window.location.pathname + SHARE_PREFIX + code;
    window.history.replaceState(null, '', SHARE_PREFIX + code);
    const clipboard = navigator.clipboard;
    if (clipboard !== undefined && clipboard !== null) {
      clipboard.writeText(url).catch(() => window.prompt('Copy this link:', url));
    } else {
      window.prompt('Copy this link:', url);
    }
  } else if (action === 'export-json') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const anchor = document.createElement('a');
    anchor.href = URL.createObjectURL(blob);
    anchor.download = 'bastion-planner.json';
    anchor.click();
    URL.revokeObjectURL(anchor.href);
  } else if (action === 'import-json') {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.onchange = () => {
      const file = input.files?.[0];
      if (file === undefined || file === null) return;
      const reader = new FileReader();
      reader.onload = () => {
        const raw = String(reader.result);
        try {
          JSON.parse(raw);
        } catch {
          window.alert('Invalid bastion-planner file.');
          return;
        }
        state = parseState(raw);
        openPanels.clear();
        saveState(storage, state);
        renderAll();
      };
      reader.readAsText(file);
    };
    input.click();
  }
});

app.addEventListener('focusin', (ev) => {
  const target = ev.target as HTMLElement;
  if (target.dataset.role !== 'facility') return;
  const heroId = target.dataset.hero as string;
  const level = Number(target.dataset.level) as LevelRow;
  const slot = Number(target.dataset.slot);
  if (
    state.heroes.some((h) => h.id === heroId) &&
    LEVELS.includes(level) &&
    Number.isInteger(slot) &&
    slot >= 0 &&
    slot < SLOTS[level]
  ) {
    state.selected = { heroId, level, slot };
    app.querySelectorAll('.slot.selected').forEach((s) => s.classList.remove('selected'));
    const slotDiv = target.closest('.slot');
    if (slotDiv !== null) slotDiv.classList.add('selected');
  }
});

function refreshSharedSummary(): void {
  const summary = app.querySelector('.shared-summary');
  if (summary !== null) summary.textContent = sharedSummaryText(state);
}

function refreshPanelSummaries(): void {
  for (const hero of state.heroes) refreshPanelSummary(hero.id);
}

function refreshPanelSummary(heroId: string): void {
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return;
  const summary = app.querySelector(`details.hero-panel[data-hero="${heroId}"] summary`);
  if (summary !== null) summary.textContent = heroSummaryText(state, hero);
}

function refreshPanelLines(heroId: string): void {
  const panel = app.querySelector(`details.hero-panel[data-hero="${heroId}"]`);
  if (panel === null) return;
  const hero = state.heroes.find((h) => h.id === heroId);
  if (hero === undefined) return;
  const wallCost = panel.querySelector('[data-role=wall-cost]');
  if (wallCost !== null) {
    wallCost.textContent = `Walls: ${hero.walls.squares * WALL_SQUARE.gp} GP · ${hero.walls.squares * WALL_SQUARE.days} days (250 GP / 10 days per square)`;
  }
  const spentTotal = panel.querySelector('[data-role=spent-total]');
  if (spentTotal !== null) {
    const totals = heroSpent(hero);
    spentTotal.textContent = `Total spent: ${totals.gp} GP · ${totals.days} days`;
  }
}

app.addEventListener(
  'toggle',
  (ev) => {
    const target = ev.target as HTMLDetailsElement;
    if (target.tagName !== 'DETAILS') return;
    const heroId = target.dataset.hero ?? '';
    if (heroId === '') return;
    if (target.open) openPanels.add(heroId);
    else openPanels.delete(heroId);
  },
  true,
);

dm.addEventListener('click', (ev) => {
  const target = ev.target as HTMLElement;
  const action = target.dataset.action;
  if (action === 'dm-event') {
    const roll = Math.floor(Math.random() * 100) + 1;
    const event = EVENTS.find((e) => roll >= e.min && roll <= e.max) ?? EVENTS[0]!;
    pushDm(`d100 ${roll}: ${event.name} — ${event.text}`);
  } else if (action === 'dm-attack') {
    const diceInput = dm.querySelector('[data-role=dm-dice]') as HTMLInputElement | null;
    const dieSelect = dm.querySelector('[data-role=dm-die]') as HTMLSelectElement | null;
    const dice = Math.max(1, Math.min(20, Math.floor(Number(diceInput?.value ?? '6')) || 6));
    const sides = Number(dieSelect?.value ?? '6') === 8 ? 8 : 6;
    const rolls: number[] = [];
    for (let i = 0; i < dice; i += 1) rolls.push(Math.floor(Math.random() * sides) + 1);
    const lost = rolls.filter((r) => r === 1).length;
    pushDm(`Attack ${dice}d${sides}: [${rolls.join(', ')}] — ${lost} defender(s) lost on 1s`);
  }
});

function pushDm(text: string): void {
  dmLog.unshift(text);
  if (dmLog.length > 10) dmLog.length = 10;
  renderDmTools(dm, dmLog);
}

renderAll();
renderDmTools(dm, dmLog);
