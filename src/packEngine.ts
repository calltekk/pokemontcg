import { findRandomCards, type PokemonCard } from './pokemonTcgApi';

export type PackMood = 'balanced' | 'chaos' | 'legendary';

export type PullTag =
  | 'Common'
  | 'Uncommon'
  | 'Rare'
  | 'Holo Rare'
  | 'Ultra Rare'
  | 'Legendary'
  | 'Shiny'
  | 'Shiny Legendary';

export type OpenedCard = PokemonCard & {
  pullTag: PullTag;
};

type Slot = {
  label: PullTag;
  count: number;
  query: string;
};

const legendaryNames = [
  'Articuno',
  'Zapdos',
  'Moltres',
  'Mewtwo',
  'Mew',
  'Raikou',
  'Entei',
  'Suicune',
  'Lugia',
  'Ho-Oh',
  'Celebi',
  'Kyogre',
  'Groudon',
  'Rayquaza',
  'Jirachi',
  'Dialga',
  'Palkia',
  'Giratina',
  'Darkrai',
  'Reshiram',
  'Zekrom',
  'Kyurem',
  'Xerneas',
  'Yveltal',
  'Zygarde',
  'Solgaleo',
  'Lunala',
  'Necrozma',
  'Zacian',
  'Zamazenta',
  'Eternatus',
  'Koraidon',
  'Miraidon',
];

const shinyQuery = '(name:shiny OR name:radiant OR subtypes:Shiny)';
const pokemonOnly = 'supertype:Pokémon';

const baseSlots: Slot[] = [
  { label: 'Common', count: 6, query: `${pokemonOnly} rarity:Common` },
  { label: 'Uncommon', count: 3, query: `${pokemonOnly} rarity:Uncommon` },
];

const rareTables: Record<PackMood, Array<{ tag: PullTag; odds: number; query: string }>> = {
  balanced: [
    { tag: 'Shiny Legendary', odds: 0.004, query: shinyLegendaryQuery() },
    { tag: 'Shiny', odds: 0.014, query: `${pokemonOnly} ${shinyQuery}` },
    { tag: 'Legendary', odds: 0.024, query: legendaryQuery() },
    { tag: 'Ultra Rare', odds: 0.058, query: `${pokemonOnly} (rarity:"Rare Ultra" OR rarity:"Rare Secret" OR rarity:"Rare Rainbow" OR rarity:"Rare Holo V" OR rarity:"Rare Holo VMAX" OR rarity:"Rare Holo VSTAR" OR rarity:"Double Rare" OR rarity:"Special Illustration Rare")` },
    { tag: 'Holo Rare', odds: 0.125, query: `${pokemonOnly} rarity:"Rare Holo"` },
  ],
  chaos: [
    { tag: 'Shiny Legendary', odds: 0.018, query: shinyLegendaryQuery() },
    { tag: 'Shiny', odds: 0.05, query: `${pokemonOnly} ${shinyQuery}` },
    { tag: 'Legendary', odds: 0.06, query: legendaryQuery() },
    { tag: 'Ultra Rare', odds: 0.15, query: `${pokemonOnly} (rarity:"Rare Ultra" OR rarity:"Rare Secret" OR rarity:"Rare Rainbow" OR rarity:"Rare Holo V" OR rarity:"Rare Holo VMAX" OR rarity:"Rare Holo VSTAR" OR rarity:"Double Rare" OR rarity:"Special Illustration Rare")` },
    { tag: 'Holo Rare', odds: 0.22, query: `${pokemonOnly} rarity:"Rare Holo"` },
  ],
  legendary: [
    { tag: 'Shiny Legendary', odds: 0.012, query: shinyLegendaryQuery() },
    { tag: 'Shiny', odds: 0.018, query: `${pokemonOnly} ${shinyQuery}` },
    { tag: 'Legendary', odds: 0.14, query: legendaryQuery() },
    { tag: 'Ultra Rare', odds: 0.075, query: `${pokemonOnly} (rarity:"Rare Ultra" OR rarity:"Rare Secret" OR rarity:"Rare Rainbow" OR rarity:"Rare Holo V" OR rarity:"Rare Holo VMAX" OR rarity:"Rare Holo VSTAR" OR rarity:"Double Rare" OR rarity:"Special Illustration Rare")` },
    { tag: 'Holo Rare', odds: 0.14, query: `${pokemonOnly} rarity:"Rare Holo"` },
  ],
};

export const moodCopy: Record<PackMood, { label: string; description: string }> = {
  balanced: {
    label: 'Balanced pulls',
    description: 'Standard booster odds. A steady mix of holos with the occasional legendary.',
  },
  chaos: {
    label: 'Chaos odds',
    description: 'Volatility mode. Rares and ultra rares show up far more often.',
  },
  legendary: {
    label: 'Legend hunt',
    description: 'Odds skewed hard toward legendary and mythical Pokemon.',
  },
};

export function getRareOdds(mood: PackMood) {
  return rareTables[mood].map((entry) => ({ tag: entry.tag, odds: entry.odds }));
}

export async function openPack(mood: PackMood): Promise<OpenedCard[]> {
  const baseCards = await Promise.all(
    baseSlots.map(async (slot) => {
      const cards = await findRandomCards(slot.query, slot.count);
      return cards.map((card) => tagCard(card, slot.label));
    }),
  );

  const rarePull = await pullRare(mood);
  return shuffle([...baseCards.flat(), rarePull]);
}

async function pullRare(mood: PackMood): Promise<OpenedCard> {
  const roll = Math.random();
  let runningTotal = 0;

  for (const entry of rareTables[mood]) {
    runningTotal += entry.odds;
    if (roll <= runningTotal) {
      const cards = await findRandomCards(entry.query, 1).catch(() => []);
      if (cards[0]) return tagCard(cards[0], entry.tag);
      break;
    }
  }

  const fallback = await findRandomCards(`${pokemonOnly} rarity:Rare`, 1);
  return tagCard(fallback[0], 'Rare');
}

function tagCard(card: PokemonCard, tag: PullTag): OpenedCard {
  return { ...card, pullTag: tag };
}

function legendaryQuery() {
  return `${pokemonOnly} (${legendaryNames.map((name) => `name:${name}`).join(' OR ')})`;
}

function shinyLegendaryQuery() {
  return `${pokemonOnly} ${shinyQuery} (${legendaryNames.map((name) => `name:${name}`).join(' OR ')})`;
}

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}
