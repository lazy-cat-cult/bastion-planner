import { BASIC_TYPES, SPECIAL_ENLARGE_GP, WALL_SQUARE } from './data/basics';
import { facilityFits, MULTIPLE_ALLOWED } from './data/classRules';
import { FACTION_GROUPS } from './data/factions';
import { LEVEL_GATES } from './data/levelGates';
import {
  CLASSES,
  SOURCES,
  basicEnlargeCost,
  chosenFacilities,
  defendersCapacity,
  facilityByName,
  facilityHirelings,
  gatesAtLevel,
  heroArea,
  heroHirelings,
  heroSpent,
  isSelectedElsewhere,
  optionsForLevel,
  slotConflict,
} from './state';
import { LEVELS, SLOTS, type AppState, type Facility, type Hero, type LevelRow } from './types';

export function render(app: HTMLElement, state: AppState, openPanels: ReadonlySet<string>): void {
  app.replaceChildren(renderTop(state), renderTable(state), renderLegend(), renderPanels(state, openPanels));
}

export function buildCellCard(facility: Facility, enlarged: boolean): HTMLElement {
  const card = el('div', 'cell-card');
  const h4 = el('h4');
  h4.textContent = `${facility.name} · ${facility.source}, p. ${String(facility.page)}`;
  card.appendChild(h4);
  const facts = el('div', 'facts');
  const rows: [string, string][] = [
    ['Level', String(facility.level)],
    ['Space', enlarged ? facility.space + ' (enlarged)' : facility.space],
    ['Hirelings', facility.hirelings],
    ['Order', facility.orders],
    ['Prerequisite', facility.prerequisite],
  ];
  for (const [term, value] of rows) {
    const line = el('div');
    line.textContent = `${term}: ${value}`;
    facts.appendChild(line);
  }
  card.appendChild(facts);
  const text = el('div', 'facility-text');
  for (const paragraph of facility.text) {
    const p = document.createElement('p');
    p.textContent = paragraph;
    text.appendChild(p);
  }
  card.appendChild(text);
  const gates = LEVEL_GATES[facility.name];
  if (gates !== undefined && gates.length > 0) {
    const h5 = el('h5');
    h5.textContent = 'Level Unlocks';
    const ul = el('ul', 'gates');
    for (const gate of [...gates].sort((a, b) => a.level - b.level)) {
      const li = document.createElement('li');
      li.textContent = 'Level ' + String(gate.level) + ': ' + gate.text;
      ul.appendChild(li);
    }
    card.append(h5, ul);
  }
  return card;
}

export function renderDmTools(box: HTMLElement, log: readonly string[]): void {
  box.replaceChildren();
  const h2 = document.createElement('h2');
  h2.textContent = 'DM Tools — Bastion Events';
  box.appendChild(h2);
  const controls = document.createElement('div');
  controls.className = 'dm-controls';
  const eventBtn = el('button', 'dm-event');
  eventBtn.type = 'button';
  eventBtn.textContent = 'Roll Bastion Event (d100)';
  eventBtn.dataset.action = 'dm-event';
  const dice = document.createElement('input');
  dice.type = 'number';
  dice.className = 'dm-dice';
  dice.dataset.role = 'dm-dice';
  dice.value = '6';
  dice.min = '1';
  dice.max = '20';
  const die = document.createElement('select');
  die.dataset.role = 'dm-die';
  for (const sides of [6, 8]) {
    const option = document.createElement('option');
    option.value = String(sides);
    option.textContent = 'd' + String(sides);
    die.appendChild(option);
  }
  const attackBtn = el('button', 'dm-attack');
  attackBtn.type = 'button';
  attackBtn.textContent = 'Roll Attack Dice';
  attackBtn.dataset.action = 'dm-attack';
  controls.append(eventBtn, document.createTextNode(' Attack dice: '), dice, die, attackBtn);
  box.appendChild(controls);
  if (die.options.length > 0) die.selectedIndex = 0;
  const ul = el('ul', 'dm-log');
  for (const entry of log) {
    const li = document.createElement('li');
    li.textContent = entry;
    ul.appendChild(li);
  }
  box.appendChild(ul);
  if (log.length === 0) {
    const p = el('p', 'hint');
    p.textContent = 'Roll on the Bastion Events table (Maintain order) or resolve an attack without tracking a specific hero.';
    box.appendChild(p);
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
  const share = el('button', 'bar-btn');
  share.type = 'button';
  share.textContent = 'Share Link';
  share.dataset.action = 'share-link';
  bar.appendChild(share);
  const exportBtn = el('button', 'bar-btn');
  exportBtn.type = 'button';
  exportBtn.textContent = 'Export JSON';
  exportBtn.dataset.action = 'export-json';
  bar.appendChild(exportBtn);
  const importBtn = el('button', 'bar-btn');
  importBtn.type = 'button';
  importBtn.textContent = 'Import JSON';
  importBtn.dataset.action = 'import-json';
  bar.appendChild(importBtn);
  top.appendChild(bar);
  top.appendChild(renderBastionBar(state));
  return top;
}

export function sharedSummaryText(state: AppState): string {
  const totalSpecials = state.heroes.reduce((n, h) => n + chosenFacilities(h).length, 0);
  const totalHirelings = state.heroes.reduce((n, h) => n + heroHirelings(h), 0);
  const totalArea = state.heroes.reduce((n, h) => n + heroArea(h), 0);
  const totalDefenders = state.heroes.reduce((n, h) => n + h.defenders, 0);
  const totalGp = state.heroes.reduce((n, h) => n + heroSpent(h).gp, 0);
  const label = state.bastionName === '' ? 'unnamed' : state.bastionName;
  return `"${label}" — ${totalSpecials} special facilities · ${totalHirelings} hirelings · ${totalArea} sq · ${totalDefenders} defenders · ${totalGp} GP`;
}

function renderBastionBar(state: AppState): HTMLElement {
  const bar = el('div', 'bastion-bar');
  const toggle = document.createElement('label');
  toggle.className = 'shared-toggle';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.dataset.role = 'shared';
  checkbox.checked = state.shared;
  toggle.append(checkbox, document.createTextNode(' One shared Bastion'));
  bar.appendChild(toggle);
  if (state.shared) {
    const name = document.createElement('input');
    name.type = 'text';
    name.className = 'bastion-name-global';
    name.value = state.bastionName;
    name.placeholder = 'Bastion name';
    name.dataset.role = 'shared-name';
    const summary = el('span', 'shared-summary');
    summary.textContent = sharedSummaryText(state);
    bar.append(name, summary);
  }
  return bar;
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
  const level = document.createElement('select');
  level.className = 'hero-level';
  level.title = 'Current level';
  level.dataset.role = 'hero-level';
  level.dataset.hero = hero.id;
  for (const lv of LEVELS) {
    const option = document.createElement('option');
    option.value = String(lv);
    option.textContent = 'Lvl ' + String(lv);
    option.selected = hero.level === lv;
    level.appendChild(option);
  }
  const remove = el('button', 'remove-hero');
  remove.type = 'button';
  remove.textContent = '×';
  remove.title = 'Remove hero';
  remove.dataset.action = 'remove-hero';
  remove.dataset.hero = hero.id;
  remove.disabled = state.heroes.length <= 1;
  controls.append(cls, level, remove);
  if (state.shared) {
    th.append(name, controls);
  } else {
    const bastion = document.createElement('input');
    bastion.type = 'text';
    bastion.className = 'bastion-name';
    bastion.value = hero.bastionName;
    bastion.placeholder = 'Bastion name';
    bastion.dataset.role = 'bastion-name';
    bastion.dataset.hero = hero.id;
    th.append(name, bastion, controls);
  }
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
  if (level > hero.level) {
    td.classList.add('future');
    td.title = 'Above the hero\u2019s current level';
  }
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
      const fits = facilityFits(hero.heroClass, hero.factions, facility.prerequisite);
      option.textContent = facility.name + ' · ' + facility.source + (fits ? '' : ' *');
      option.selected = name === facility.name;
      select.appendChild(option);
    }
    slotDiv.appendChild(select);
    td.appendChild(slotDiv);
    if (name !== null) {
      const facility = facilityByName(name);
      if (facility !== undefined) {
        td.appendChild(buildCellCard(facility, hero.enlarged.includes(name)));
      }
    }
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
    'Red border — the facility is not available to the hero\u2019s class or unchecked faction. Yellow border — the facility is already chosen in another cell (a different hero, a different slot, or a different level). * — does not fit the hero\u2019s class or factions. Dimmed cells are above the hero\u2019s current level. Barrack, Garden, Stable, and Training Area may legally repeat (' +
    MULTIPLE_ALLOWED.join(', ') +
    ') — the yellow flag on them is just a reminder.';
  return legend;
}

function renderPanels(state: AppState, openPanels: ReadonlySet<string>): HTMLElement {
  const wrap = el('div', 'panels');
  for (const hero of state.heroes) wrap.appendChild(renderHeroPanel(state, hero, openPanels));
  return wrap;
}

export function heroSummaryText(state: AppState, hero: Hero): string {
  const spent = heroSpent(hero);
  const chosenCount = chosenFacilities(hero).length;
  const bastionLabel =
    state.shared
      ? state.bastionName === ''
        ? 'no bastion name'
        : state.bastionName
      : hero.bastionName === ''
        ? 'no bastion name'
        : hero.bastionName;
  return `${hero.name} — ${bastionLabel} · Lvl ${String(hero.level)} · ${chosenCount} special(s) · ${spent.gp} GP`;
}

function renderHeroPanel(state: AppState, hero: Hero, openPanels: ReadonlySet<string>): HTMLElement {
  const details = el('details', 'hero-panel');
  details.dataset.hero = hero.id;
  details.open = openPanels.has(hero.id);
  const summary = el('summary');
  summary.textContent = heroSummaryText(state, hero);
  details.appendChild(summary);
  const grid = el('div', 'panel-grid');
  grid.append(renderBasicsBlock(hero), renderSpecialsBlock(hero), renderFactionsBlock(state, hero), renderDefenseBlock(state, hero));
  details.appendChild(grid);
  return details;
}

function renderBasicsBlock(hero: Hero): HTMLElement {
  const block = el('section', 'panel-block');
  const h3 = el('h3');
  h3.textContent = 'Basic Facilities';
  block.appendChild(h3);
  if (hero.basics.length === 0) {
    const p = el('p', 'hint');
    p.textContent = 'A Bastion starts with two free basics: the first Cramped and the first Roomy cost nothing.';
    block.appendChild(p);
  }
  const ul = el('ul', 'basics-list');
  hero.basics.forEach((b, index) => {
    const li = el('li');
    const label = el('span');
    label.textContent =
      b.gp === 0 && b.days === 0
        ? `${b.type} — ${b.size} (free)`
        : `${b.type} — ${b.size} (${b.gp} GP, ${b.days} days)`;
    li.appendChild(label);
    const enlarge = basicEnlargeCost(b.size);
    if (enlarge !== null) {
      const btn = el('button', 'small-btn');
      btn.type = 'button';
      btn.textContent = `Enlarge to ${enlarge.to} (+${enlarge.gp} GP / ${enlarge.days}d)`;
      btn.dataset.action = 'basic-enlarge';
      btn.dataset.hero = hero.id;
      btn.dataset.index = String(index);
      li.appendChild(btn);
    }
    const remove = el('button', 'small-btn danger');
    remove.type = 'button';
    remove.textContent = '×';
    remove.title = 'Remove';
    remove.dataset.action = 'basic-remove';
    remove.dataset.hero = hero.id;
    remove.dataset.index = String(index);
    li.appendChild(remove);
    ul.appendChild(li);
  });
  block.appendChild(ul);
  const add = el('div', 'basics-add');
  const type = document.createElement('select');
  type.dataset.role = 'basic-type';
  for (const t of BASIC_TYPES) {
    const option = document.createElement('option');
    option.value = t;
    option.textContent = t;
    type.appendChild(option);
  }
  const size = document.createElement('select');
  size.dataset.role = 'basic-size';
  for (const s of ['Cramped', 'Roomy', 'Vast'] as const) {
    const option = document.createElement('option');
    option.value = s;
    option.textContent = s;
    size.appendChild(option);
  }
  const btn = el('button', 'small-btn');
  btn.type = 'button';
  btn.textContent = 'Add';
  btn.dataset.action = 'basic-add';
  btn.dataset.hero = hero.id;
  add.append(type, size, btn);
  block.appendChild(add);
  const totals = el('p', 'totals');
  const cost = heroSpent(hero);
  totals.textContent = `Basics: ${hero.basics.reduce((gp, b) => gp + b.gp, 0)} GP · ${hero.basics.reduce((d, b) => d + b.days, 0)} days`;
  block.appendChild(totals);
  return block;
}

function renderSpecialsBlock(hero: Hero): HTMLElement {
  const block = el('section', 'panel-block');
  const h3 = el('h3');
  h3.textContent = 'Special Facilities';
  block.appendChild(h3);
  const chosen = chosenFacilities(hero);
  if (chosen.length === 0) {
    const p = el('p', 'hint');
    p.textContent = 'Pick special facilities in the table above.';
    block.appendChild(p);
  }
  const ul = el('ul', 'specials-list');
  const seen = new Set<string>();
  for (const { name, facility } of chosen) {
    if (seen.has(name)) continue;
    seen.add(name);
    const li = el('li');
    const enlarged = hero.enlarged.includes(name);
    const line = el('span');
    line.textContent = `${name} (Lvl ${String(facility.level)}) — ${enlarged ? facility.space + ' (enlarged)' : facility.space}`;
    const metrics = el('span', 'metrics');
    metrics.textContent = `${facilityHirelings(facility, enlarged)} hireling(s) · Order: ${facility.orders}`;
    li.append(line, metrics);
    const orderLabel = document.createElement('label');
    orderLabel.className = 'order-label';
    const order = document.createElement('input');
    order.type = 'checkbox';
    order.dataset.role = 'order-toggle';
    order.dataset.hero = hero.id;
    order.dataset.name = name;
    order.checked = hero.orders.includes(name);
    orderLabel.append(order, document.createTextNode(` Issue order this turn`));
    li.appendChild(orderLabel);
    const canEnlarge = facility.enlargeNote !== undefined || facility.space.includes(' or ');
    if (canEnlarge) {
      const btn = el('button', 'small-btn');
      btn.type = 'button';
      btn.textContent = enlarged ? 'Undo enlarge' : `Enlarge (${SPECIAL_ENLARGE_GP} GP)`;
      btn.dataset.action = 'enlarge-special';
      btn.dataset.hero = hero.id;
      btn.dataset.name = name;
      li.appendChild(btn);
    }
    if (facility.enlargeNote !== undefined) {
      const note = el('div', 'note');
      note.textContent = facility.enlargeNote;
      li.appendChild(note);
    }
    ul.appendChild(li);
  }
  block.appendChild(ul);
  const totals = el('p', 'totals');
  totals.textContent = `Hirelings: ${heroHirelings(hero)} · Area: ${heroArea(hero)} sq · Enlarged: ${hero.enlarged.length} × ${SPECIAL_ENLARGE_GP} GP`;
  block.appendChild(totals);
  const hint = el('p', 'hint');
  hint.textContent = 'Whenever you gain a level, you may replace one chosen facility — just re-pick it in the table.';
  block.appendChild(hint);
  return block;
}

function renderFactionsBlock(state: AppState, hero: Hero): HTMLElement {
  const block = el('section', 'panel-block');
  const h3 = el('h3');
  h3.textContent = 'Factions & Renown';
  block.appendChild(h3);
  const visibleGroups = FACTION_GROUPS.filter((g) => state.sources[g.source]);
  if (visibleGroups.length === 0) {
    const empty = el('p', 'hint');
    empty.textContent = 'Enable a faction source (FRHoF, AU, or EFA) in the filter above to pick factions.';
    block.appendChild(empty);
    return block;
  }
  const hint = el('p', 'hint');
  hint.textContent = 'Facilities requiring a faction you have not joined get a red border.';
  block.appendChild(hint);
  for (const group of visibleGroups) {
    const groupDiv = el('div', 'faction-group');
    const label = el('span', 'group-label');
    label.textContent = group.source;
    groupDiv.appendChild(label);
    const chips = el('div', 'chips');
    for (const item of group.items) {
      const chip = document.createElement('label');
      chip.className = 'chip';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.role = 'faction';
      checkbox.dataset.hero = hero.id;
      checkbox.dataset.faction = item;
      checkbox.checked = hero.factions.includes(item);
      chip.append(checkbox, document.createTextNode(item));
      chips.appendChild(chip);
    }
    groupDiv.appendChild(chips);
    block.appendChild(groupDiv);
  }
  return block;
}

function renderDefenseBlock(state: AppState, hero: Hero): HTMLElement {
  const block = el('section', 'panel-block');
  const h3 = el('h3');
  h3.textContent = 'Defense & Bastion Turn';
  block.appendChild(h3);
  const defendersRow = el('div', 'row');
  const defendersLabel = document.createElement('span');
  defendersLabel.textContent = 'Defenders:';
  const defenders = document.createElement('input');
  defenders.type = 'number';
  defenders.min = '0';
  defenders.className = 'number-input';
  defenders.dataset.role = 'defenders';
  defenders.dataset.hero = hero.id;
  defenders.value = String(hero.defenders);
  const capacity = defendersCapacity(hero);
  const capacityHint = el('span', 'hint');
  capacityHint.textContent =
    capacity === null
      ? 'no defender facilities yet'
      : `capacity ≈ ${capacity} (Barrack 12, 25 if enlarged; Menagerie 4; Grove 8)`;
  defendersRow.append(defendersLabel, defenders, capacityHint);
  block.appendChild(defendersRow);
  const wallRow = el('div', 'row');
  const wallLabel = document.createElement('span');
  wallLabel.textContent = 'Defensive wall:';
  const squares = document.createElement('input');
  squares.type = 'number';
  squares.min = '0';
  squares.className = 'number-input';
  squares.dataset.role = 'walls-squares';
  squares.dataset.hero = hero.id;
  squares.value = String(hero.walls.squares);
  const squaresUnit = document.createElement('span');
  squaresUnit.textContent = '5-ft squares';
  const enclosed = document.createElement('label');
  enclosed.className = 'enclosed-label';
  const enclosedBox = document.createElement('input');
  enclosedBox.type = 'checkbox';
  enclosedBox.dataset.role = 'walls-enclosed';
  enclosedBox.dataset.hero = hero.id;
  enclosedBox.checked = hero.walls.enclosed;
  enclosed.append(enclosedBox, document.createTextNode(' fully enclosed (Attack rolls 4 dice instead of 6)'));
  wallRow.append(wallLabel, squares, squaresUnit, enclosed);
  block.appendChild(wallRow);
  const wallCost = el('p', 'hint');
  wallCost.dataset.role = 'wall-cost';
  wallCost.textContent = `Walls: ${hero.walls.squares * WALL_SQUARE.gp} GP · ${hero.walls.squares * WALL_SQUARE.days} days (250 GP / 10 days per square)`;
  block.appendChild(wallCost);
  const turnControls = el('div', 'turn-controls');
  const takeTurn = el('button', 'take-turn');
  takeTurn.type = 'button';
  takeTurn.textContent = 'Take Bastion Turn (Maintain → d100)';
  takeTurn.dataset.action = 'take-turn';
  takeTurn.dataset.hero = hero.id;
  const clearLog = el('button', 'small-btn');
  clearLog.type = 'button';
  clearLog.textContent = 'Clear log';
  clearLog.dataset.action = 'clear-log';
  clearLog.dataset.hero = hero.id;
  turnControls.append(takeTurn, clearLog);
  block.appendChild(turnControls);
  const log = el('ul', 'event-log');
  for (const entry of hero.eventLog) {
    const li = document.createElement('li');
    li.textContent = `d100 ${String(entry.roll)}: ${entry.name} — ${entry.text}`;
    log.appendChild(li);
  }
  block.appendChild(log);
  const spent = el('p', 'totals');
  spent.dataset.role = 'spent-total';
  const totals = heroSpent(hero);
  spent.textContent = `Total spent: ${totals.gp} GP · ${totals.days} days`;
  block.appendChild(spent);
  return block;
}
