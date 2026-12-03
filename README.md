# Bastion Planner — D&D 2024

A single-page planner for character Bastions from the 2024 *Dungeon Master's Guide* (chapter 8). Runs entirely in the browser — no server, no accounts; the current plan is kept in `localStorage`.

Live: <https://lazy-cat-cult.github.io/bastion-planner/>

## Features

- Party planning table: one column per hero (class, bastion name, current level), rows for levels 5/9/13/17 with 2/2/1/1 special facility slots (2 → 4 → 5 → 6 total).
- One shared Bastion option (on by default): a single bastion name for the whole party and a pooled defender count for Bastion events; turn it off to give each hero their own bastion.
- Source filter (DMG'24, AU, EFA, FRHoF, RHW); facilities unavailable to the hero's class or faction get a red border, picks duplicated in another cell get a yellow one.
- Every chosen facility keeps its description right below its own dropdown — full text plus per-level unlock entries for facilities that improve at higher levels.
- Basic facilities with the DMG costs (the first Cramped and the first Roomy are free), special facility enlargement (2,000 GP), defensive walls, hirelings/area/defender summaries.
- Bastion turn tracker: issue orders to facilities, roll the d100 Bastion Events table with automatic Attack resolution (stocked Armory rolls d8s, enclosed walls reduce the dice pool), per-hero event log.
- DM tools: standalone d100 event rolls and attack dice.
- Sharing: share link (the plan is encoded in the URL), JSON export/import.

## Development

```
npm install
npm run dev        # vite dev server
npm run test       # vitest
npm run typecheck  # tsc --noEmit
npm run build      # -> dist/index.html (single self-contained file, works via file://)
npm run gen        # regenerate src/data/facilities.gen.ts from Facilities.csv
```

`Facilities.csv` is the source of truth for facility data; `npm run gen` compiles it into the app (64 facilities).

## License

[MIT](LICENSE). Facility text is quoted from the published D&D 2024 rulebooks for personal planning use.
