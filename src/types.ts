export type SourceId = "DMG'24" | 'AU' | 'EFA' | 'FRHoF' | 'RHW';

export type LevelRow = 5 | 9 | 13 | 17;

export const LEVELS: readonly LevelRow[] = [5, 9, 13, 17];

export const SLOTS: Record<LevelRow, number> = { 5: 2, 9: 2, 13: 1, 17: 1 };

export interface Facility {
  readonly name: string;
  readonly source: SourceId;
  readonly page: number;
  readonly level: LevelRow;
  readonly prerequisite: string;
  readonly space: string;
  readonly hirelings: string;
  readonly orders: string;
  readonly text: readonly string[];
  readonly enlargeNote?: string;
}

export interface LevelGate {
  readonly level: LevelRow;
  readonly text: string;
}

export type BasicSize = 'Cramped' | 'Roomy' | 'Vast';

export interface BasicFacility {
  type: string;
  size: BasicSize;
  gp: number;
  days: number;
}

export interface HeroEventEntry {
  roll: number;
  name: string;
  text: string;
}

export type HeroClass =
  | ''
  | 'Artificer'
  | 'Barbarian'
  | 'Bard'
  | 'Cleric'
  | 'Druid'
  | 'Fighter'
  | 'Monk'
  | 'Paladin'
  | 'Ranger'
  | 'Rogue'
  | 'Sorcerer'
  | 'Warlock'
  | 'Wizard';

export interface Hero {
  id: string;
  name: string;
  bastionName: string;
  heroClass: HeroClass;
  level: LevelRow;
  choices: Record<LevelRow, string[]>;
  enlarged: string[];
  factions: string[];
  basics: BasicFacility[];
  walls: { squares: number; enclosed: boolean };
  defenders: number;
  orders: string[];
  eventLog: HeroEventEntry[];
}

export interface CellRef {
  heroId: string;
  level: LevelRow;
  slot: number;
}

export interface AppState {
  sources: Record<SourceId, boolean>;
  shared: boolean;
  bastionName: string;
  heroes: Hero[];
  selected: CellRef | null;
}
