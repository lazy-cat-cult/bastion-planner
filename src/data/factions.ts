import type { SourceId } from '../types';

export interface FactionGroup {
  source: SourceId;
  items: readonly string[];
}

export const FACTION_GROUPS: readonly FactionGroup[] = [
  {
    source: 'FRHoF',
    items: [
      'Harpers',
      'Zhentarim',
      'Emerald Enclave',
      "Lords' Alliance",
      'Order of the Gauntlet',
      'Cult of the Dragon',
      'Purple Dragon Knights',
      'Red Wizards',
    ],
  },
  {
    source: 'AU',
    items: [
      'Bejeweled Conclave',
      'Bringers of Cosmic Dawn',
      'Covenant of the Grave',
      'Crucible Keepers',
      'Ninth Quill',
      'Phantasmic Circus',
      'Seers of Sea and Sky',
      'Sheltering Hands',
      'Horizon Weavers',
    ],
  },
  {
    source: 'EFA',
    items: [
      'Dragonmarked House Renown 10+',
      'House Kundarak Renown 15+',
      'House Lyrandar Renown 25+',
      'House Orien Renown 15+',
    ],
  },
];

export const FACTIONS: readonly string[] = FACTION_GROUPS.flatMap((g) => g.items);

export const COMPOUND_FACTION: Record<string, string> = {
  'Horizon Weavers, Arcane Focus/Holy Symbol/Spellcasting Tool': 'Horizon Weavers',
  'Red Wizards, Spellcasting Focus': 'Red Wizards',
};
