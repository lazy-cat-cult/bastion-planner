export interface BastionEvent {
  min: number;
  max: number;
  name: string;
  text: string;
}

export const EVENTS: readonly BastionEvent[] = [
  { min: 1, max: 50, name: 'All Is Well', text: 'Life at the Bastion continues peacefully.' },
  {
    min: 51,
    max: 55,
    name: 'Attack',
    text: 'Hostile forces attack the Bastion; defenders are lost on a roll of 1 per die.',
  },
  {
    min: 56,
    max: 58,
    name: 'Criminal Hireling',
    text: 'A hireling is caught skimming funds; bribe them or dismiss them.',
  },
  {
    min: 59,
    max: 63,
    name: 'Extraordinary Opportunity',
    text: 'A rare opportunity arises: pay 500 GP to reroll this event once.',
  },
  {
    min: 64,
    max: 72,
    name: 'Friendly Visitors',
    text: 'Visitors pay for the use of a facility for the day.',
  },
  {
    min: 73,
    max: 76,
    name: 'Guest',
    text: 'A notable guest asks for hospitality and offers a favor in return.',
  },
  {
    min: 77,
    max: 79,
    name: 'Lost Hirelings',
    text: 'A random special facility loses its hirelings until your next Bastion turn.',
  },
  {
    min: 80,
    max: 83,
    name: 'Magical Discovery',
    text: 'The Bastion yields a free Uncommon potion or a spell scroll.',
  },
  {
    min: 84,
    max: 91,
    name: 'Refugees',
    text: 'Refugees arrive at the Bastion seeking aid.',
  },
  {
    min: 92,
    max: 98,
    name: 'Request for Aid',
    text: 'A local leader asks for help; send Bastion Defenders (roll 1d6 each, total 10 or higher earns a reward).',
  },
  {
    min: 99,
    max: 100,
    name: 'Treasure',
    text: 'The Bastion yields an art object or a magic item.',
  },
];
