import { defaultState, loadState, newHero, saveState } from './state';
import { render, renderCard } from './render';
import { LEVELS, SLOTS } from './types';
import type { AppState, HeroClass, LevelRow, SourceId } from './types';

const storage = window.localStorage;
let state: AppState = loadState(storage);
const app = document.getElementById('app') as HTMLElement;
const card = document.getElementById('facility-card') as HTMLElement;

let saveTimer = 0;

function scheduleSave(): void {
  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => saveState(storage, state), 150);
}

function renderAll(): void {
  render(app, state);
  renderCard(card, state);
}

function update(mutate: (s: AppState) => void): void {
  mutate(state);
  scheduleSave();
  renderAll();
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
      const hero = s.heroes.find((h) => h.id === heroId);
      if (hero !== undefined) hero.heroClass = heroClass;
    });
  } else if (role === 'facility') {
    const select = target as HTMLSelectElement;
    const heroId = select.dataset.hero as string;
    const level = Number(select.dataset.level) as LevelRow;
    const slot = Number(select.dataset.slot);
    const name = select.value === '' ? null : select.value;
    update((s) => {
      const hero = s.heroes.find((h) => h.id === heroId);
      if (hero !== undefined) {
        const current = hero.choices[level];
        if (name === null) {
          current.splice(slot, 1);
        } else {
          while (current.length < slot) current.push('');
          current[slot] = name;
          hero.choices[level] = current.filter((n) => n !== '');
        }
      }
      s.selected = { heroId, level, slot };
    });
  }
});

app.addEventListener('input', (ev) => {
  const target = ev.target as HTMLElement;
  if (target.dataset.role !== 'hero-name') return;
  const input = target as HTMLInputElement;
  const hero = state.heroes.find((h) => h.id === input.dataset.hero);
  if (hero !== undefined) {
    hero.name = input.value;
    scheduleSave();
  }
});

app.addEventListener('click', (ev) => {
  const target = ev.target as HTMLElement;
  const action = target.dataset.action;
  if (action === 'add-hero') {
    update((s) => {
      s.heroes.push(newHero());
    });
  } else if (action === 'remove-hero') {
    const heroId = target.dataset.hero as string;
    update((s) => {
      if (s.heroes.length <= 1) return;
      s.heroes = s.heroes.filter((h) => h.id !== heroId);
      if (s.selected !== null && s.selected.heroId === heroId) s.selected = null;
    });
  } else if (action === 'reset') {
    if (window.confirm('Сбросить всё планирование?')) {
      state = defaultState();
      saveState(storage, state);
      renderAll();
    }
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
    renderCard(card, state);
  }
});

renderAll();
