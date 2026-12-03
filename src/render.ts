import { classFits } from './data/classRules';
import { LEVEL_GATES } from './data/levelGates';
import { CLASSES, SOURCES, facilityByName, gatesAtLevel, isSelectedElsewhere, optionsForLevel, slotConflict } from './state';
import { LEVELS, SLOTS, type AppState, type Hero, type LevelRow } from './types';

export function render(app: HTMLElement, state: AppState): void {
  app.replaceChildren(renderTop(state), renderTable(state), renderLegend());
}

export function renderCard(card: HTMLElement, state: AppState): void {
  const selected = state.selected;
  const hero = selected === null ? undefined : state.heroes.find((h) => h.id === selected.heroId);
  const name =
    hero !== undefined && selected !== null ? hero.choices[selected.level][selected.slot] ?? null : null;
  const facility = name === null ? undefined : facilityByName(name);
  card.replaceChildren();
  if (facility === undefined) {
    card.classList.add('empty');
    const p = document.createElement('p');
    p.textContent = 'Select a facility in the table to see its properties.';
    card.appendChild(p);
    return;
  }
  card.classList.remove('empty');
  const h2 = document.createElement('h2');
  h2.textContent = facility.name;
  card.appendChild(h2);
  const meta = document.createElement('dl');
  meta.className = 'meta';
  const rows: [string, string][] = [
    ['Source', facility.source + ', p. ' + String(facility.page)],
    ['Level', String(facility.level)],
    ['Space', facility.space],
    ['Hirelings', facility.hirelings],
    ['Orders', facility.orders],
    ['Prerequisite', facility.prerequisite],
  ];
  for (const [term, value] of rows) {
    const dt = document.createElement('dt');
    dt.textContent = term;
    const dd = document.createElement('dd');
    dd.textContent = value;
    meta.append(dt, dd);
  }
  card.appendChild(meta);
  const text = document.createElement('div');
  text.className = 'facility-text';
  for (const paragraph of facility.text) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    text.appendChild(p);
  }
  card.appendChild(text);
  const gates = LEVEL_GATES[facility.name];
  if (gates !== undefined && gates.length > 0) {
    const h3 = document.createElement('h3');
    h3.textContent = 'Level Unlocks';
    const ul = document.createElement('ul');
    ul.className = 'gates';
    for (const gate of [...gates].sort((a, b) => a.level - b.level)) {
      const li = document.createElement('li');
      li.textContent = 'Level ' + String(gate.level) + ': ' + gate.text;
      ul.appendChild(li);
    }
    card.append(h3, ul);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (className !== undefined) element.className = className;
  return element;
}

function renderTop(state: AppState): HTMLElement {
  const top = el('div', 'top');
  const h1 = document.createElement('h1');
  h1.textContent = 'D&D 2024 Bastion Planner';
  top.appendChild(h1);
  const bar = el('div', 'sources');
  for (const source of SOURCES) {
    const label = document.createElement('label');
    label.className = 'source';
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = state.sources[source];
    checkbox.dataset.role = 'source';
    checkbox.dataset.source = source;
    label.append(checkbox, document.createTextNode(source));
    bar.appendChild(label);
  }
  const reset = el('button', 'reset');
  reset.type = 'button';
  reset.textContent = 'Reset';
  reset.dataset.action = 'reset';
  bar.appendChild(reset);
  top.appendChild(bar);
  return top;
}

function renderHeroHead(state: AppState, hero: Hero): HTMLElement {
  const th = el('th', 'hero-head');
  const name = document.createElement('input');
  name.type = 'text';
  name.className = 'hero-name';
  name.value = hero.name;
  name.placeholder = 'Hero name';
  name.dataset.role = 'hero-name';
  name.dataset.hero = hero.id;
  const controls = el('div', 'controls');
  const cls = document.createElement('select');
  cls.className = 'hero-class';
  cls.dataset.role = 'hero-class';
  cls.dataset.hero = hero.id;
  for (const heroClass of CLASSES) {
    const option = document.createElement('option');
    option.value = heroClass;
    option.textContent = heroClass === '' ? '— class —' : heroClass;
    option.selected = hero.heroClass === heroClass;
    cls.appendChild(option);
  }
  const remove = el('button', 'remove-hero');
  remove.type = 'button';
  remove.textContent = '×';
  remove.title = 'Remove hero';
  remove.dataset.action = 'remove-hero';
  remove.dataset.hero = hero.id;
  remove.disabled = state.heroes.length <= 1;
  controls.append(cls, remove);
  th.append(name, controls);
  return th;
}

function renderTable(state: AppState): HTMLElement {
  const table = el('table', 'plan');
  const thead = document.createElement('thead');
  const headRow = el('tr');
  const corner = el('th', 'corner');
  corner.textContent = 'Level';
  headRow.appendChild(corner);
  for (const hero of state.heroes) headRow.appendChild(renderHeroHead(state, hero));
  const addCol = el('th', 'add-col');
  const add = el('button', 'add-hero');
  add.type = 'button';
  add.textContent = '+ Hero';
  add.dataset.action = 'add-hero';
  addCol.appendChild(add);
  headRow.appendChild(addCol);
  thead.appendChild(headRow);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  for (const level of LEVELS) {
    const row = el('tr');
    const th = el('th', 'level');
    th.append(document.createTextNode('Lvl. ' + String(level)));
    if (SLOTS[level] > 1) {
      const hint = el('span', 'slots-hint');
      hint.textContent = '×' + String(SLOTS[level]);
      th.appendChild(hint);
    }
    row.appendChild(th);
    for (const hero of state.heroes) row.appendChild(renderCell(state, hero, level));
    row.appendChild(el('td', 'spacer'));
    tbody.appendChild(row);
  }
  table.appendChild(tbody);
  const wrap = el('div', 'table-wrap');
  wrap.appendChild(table);
  return wrap;
}

function renderCell(state: AppState, hero: Hero, level: LevelRow): HTMLElement {
  const td = el('td', 'cell');
  td.dataset.hero = hero.id;
  td.dataset.level = String(level);
  const choices = hero.choices[level];
  for (let slot = 0; slot < SLOTS[level]; slot += 1) {
    const name = choices[slot] ?? null;
    const slotDiv = el('div', 'slot');
    const selected = state.selected;
    if (selected !== null && selected.heroId === hero.id && selected.level === level && selected.slot === slot) {
      slotDiv.classList.add('selected');
    }
    if (name !== null && slotConflict(state, hero.id, level, slot)) slotDiv.classList.add('invalid');
    if (name !== null && isSelectedElsewhere(state, hero.id, level, slot)) slotDiv.classList.add('duplicate');
    const select = document.createElement('select');
    select.className = 'facility';
    select.dataset.role = 'facility';
    select.dataset.hero = hero.id;
    select.dataset.level = String(level);
    select.dataset.slot = String(slot);
    const empty = document.createElement('option');
    empty.value = '';
    empty.textContent = '—';
    empty.selected = name === null;
    select.appendChild(empty);
    for (const facility of optionsForLevel(state, hero.id, level)) {
      const option = document.createElement('option');
      option.value = facility.name;
      const fits = classFits(hero.heroClass, facility.prerequisite);
      option.textContent = facility.name + ' · ' + facility.source + (fits ? '' : ' *');
      option.selected = name === facility.name;
      select.appendChild(option);
    }
    slotDiv.appendChild(select);
    td.appendChild(slotDiv);
  }
  for (const gate of gatesAtLevel(state, hero.id, level)) {
    const div = el('div', 'gate');
    const span = el('span', 'gate-name');
    span.textContent = gate.facility;
    div.append(span, document.createTextNode(' ' + gate.text));
    td.appendChild(div);
  }
  return td;
}

function renderLegend(): HTMLElement {
  const legend = el('div', 'legend');
  legend.textContent =
    'Red border — the facility cannot be built by the hero\u2019s class. Yellow border — the facility is already chosen in another cell (a different hero, a different slot, or a different level). * — does not fit the current class.';
  return legend;
}
