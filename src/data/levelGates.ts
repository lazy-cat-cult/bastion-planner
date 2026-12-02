import type { LevelGate } from '../types';

export const LEVEL_GATES: Record<string, readonly LevelGate[]> = {
  'Arcane Study': [
    {
      level: 9,
      text: "Craft: Magic Item (Arcana): if you are level 9+, you can commission the facility's hireling to craft a Common or an Uncommon magic item chosen by you from the Arcana tables in chapter 7.",
    },
  ],
  'Harper Hideout': [
    {
      level: 9,
      text: 'At level 9 the Hideout can be connected to your Bastion by a magic doorway instead of a tunnel (passing through it emerges from a specific door in your Bastion), and it can be located anywhere within 100 miles of your Bastion.',
    },
    { level: 13, text: 'The facility can be located anywhere in Faerûn.' },
    { level: 17, text: 'The magic doorway works across planes, and the facility can be anywhere in the multiverse.' },
  ],
  Infirmary: [
    {
      level: 13,
      text: 'When you reach level 13, you can provide up to two Potions of Healing (greater), each of which becomes a Potion of Healing (superior).',
    },
  ],
  'Kundarak Vault': [
    { level: 13, text: 'The maximum value of the items purchased increases to 5,000 GP, and the selling profit increases to 50 percent.' },
    { level: 17, text: 'The selling profit increases to 100 percent.' },
  ],
  Smithy: [
    {
      level: 9,
      text: "Craft: Magic Item (Armament): if you are level 9+, you can commission the facility's hirelings to craft a Common or an Uncommon magic item chosen by you from the Armaments tables in chapter 7.",
    },
  ],
  Stable: [
    { level: 13, text: 'The selling profit increases to 50 percent.' },
    { level: 17, text: 'The selling profit increases to 100 percent.' },
  ],
  Storehouse: [
    { level: 9, text: 'The maximum value of the items purchased increases to 2,000 GP, and the selling profit increases to 20 percent.' },
    { level: 13, text: 'The maximum value of the items purchased increases to 5,000 GP, and the selling profit increases to 50 percent.' },
    { level: 17, text: 'The selling profit increases to 100 percent.' },
  ],
  'Teleportation Circle': [
    { level: 17, text: 'The maximum level of the Wizard spell the spellcaster casts for you increases to 8.' },
  ],
  Theater: [
    { level: 13, text: 'The Theater die changes to a d8.' },
    { level: 17, text: 'The Theater die changes to a d10.' },
  ],
  Workshop: [
    {
      level: 9,
      text: "Craft: Magic Item (Implement): if you are level 9+, you can commission the facility's hirelings to craft a Common or an Uncommon magic item chosen by you from the Implements tables in chapter 7.",
    },
  ],
};
