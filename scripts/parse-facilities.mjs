import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const csvPath = join(root, 'Facilities.csv');
const outDir = join(root, 'src', 'data');
const outPath = join(outDir, 'facilities.gen.ts');

if (!existsSync(csvPath)) throw new Error(`Facilities.csv not found: ${csvPath}`);

const raw = readFileSync(csvPath, 'utf8');
const text = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

function parseCsv(input) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    if (quoted) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      quoted = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  rows.push(row);
  return rows;
}

const COLUMNS = ['Name', 'Source', 'Page', 'Level', 'Prerequisite', 'Space', 'Hirelings', 'Orders', 'Text'];
const rows = parseCsv(text);
const header = rows.shift();
for (let i = 0; i < COLUMNS.length; i += 1) {
  if (header[i] !== COLUMNS[i]) {
    throw new Error(`Unexpected header column ${i}: ${header[i]}, expected ${COLUMNS[i]}`);
  }
}

const facilities = [];
for (const r of rows) {
  if (r.length === 1 && r[0] === '') continue;
  if (r.length !== COLUMNS.length) {
    throw new Error(`Bad row (${r.length} columns): ${r[0]}`);
  }
  const textParas = r[8].split('\n').map((p) => p.trim()).filter(Boolean);
  const facility = {
    name: r[0],
    source: r[1],
    page: Number(r[2]),
    level: Number(r[3]),
    prerequisite: r[4],
    space: r[5],
    hirelings: r[6],
    orders: r[7],
    text: textParas,
  };
  const enlargeNote = textParas.find((p) => p.startsWith('Enlarging the Facility.'));
  if (enlargeNote !== undefined) facility.enlargeNote = enlargeNote;
  facilities.push(facility);
}

const VALID_LEVELS = [5, 9, 13, 17];
const VALID_SOURCES = ["DMG'24", 'AU', 'EFA', 'FRHoF', 'RHW'];
const sourceCounts = {};
const levelCounts = {};
for (const f of facilities) {
  sourceCounts[f.source] = (sourceCounts[f.source] ?? 0) + 1;
  levelCounts[f.level] = (levelCounts[f.level] ?? 0) + 1;
  if (!VALID_SOURCES.includes(f.source)) throw new Error(`Unknown source: ${f.name} -> ${f.source}`);
  if (!VALID_LEVELS.includes(f.level)) throw new Error(`Bad level: ${f.name} -> ${f.level}`);
  if (!Number.isFinite(f.page) || f.page <= 0) throw new Error(`Bad page: ${f.name} -> ${f.page}`);
  if (f.text.length === 0) throw new Error(`Empty text: ${f.name}`);
}
if (facilities.length !== 64) throw new Error(`Expected 64 facilities, got ${facilities.length}`);

console.log(`facilities: ${facilities.length}`);
console.log(`sources: ${JSON.stringify(sourceCounts)}`);
console.log(`levels: ${JSON.stringify(levelCounts)}`);

const out = `// AUTO-GENERATED from Facilities.csv via scripts/parse-facilities.mjs. Do not edit.
import type { Facility } from '../types';

export const FACILITIES: readonly Facility[] = ${JSON.stringify(facilities, null, 2)};
`;
mkdirSync(outDir, { recursive: true });
writeFileSync(outPath, out, 'utf8');
console.log('written: src/data/facilities.gen.ts');
