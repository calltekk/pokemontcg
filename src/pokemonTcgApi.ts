export type PokemonCard = {
  id: string;
  name: string;
  supertype: string;
  subtypes?: string[];
  types?: string[];
  rarity?: string;
  images: {
    small: string;
    large: string;
  };
  set: {
    id: string;
    name: string;
    series: string;
  };
  cardmarket?: {
    prices: {
      averageSellPrice?: number;
      trendPrice?: number;
    };
  };
};

type ApiListResponse<T> = {
  data: T[];
  page: number;
  pageSize: number;
  count: number;
  totalCount: number;
};

const baseUrl = 'https://api.pokemontcg.io/v2';
const apiKey = import.meta.env.VITE_POKEMON_TCG_API_KEY as string | undefined;
const cardPoolCache = new Map<string, PokemonCard[]>();

export async function findRandomCards(query: string, amount: number): Promise<PokemonCard[]> {
  const cached = cardPoolCache.get(query);
  if (cached?.length) {
    return sample(cached, amount);
  }

  const pageSize = Math.min(250, Math.max(amount * 20, 60));
  const page = await fetchCards(query, 1, pageSize);
  if (!page.data.length) {
    throw new Error(`No cards found for query: ${query}`);
  }

  cardPoolCache.set(query, page.data);
  return sample(page.data, amount);
}

const REQUEST_TIMEOUT_MS = 15000;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 700;

async function fetchCards(query: string, page: number, pageSize: number): Promise<ApiListResponse<PokemonCard>> {
  const url = new URL(`${baseUrl}/cards`);
  url.searchParams.set('q', query);
  url.searchParams.set('page', String(page));
  url.searchParams.set('pageSize', String(pageSize));
  url.searchParams.set('orderBy', '-set.releaseDate');
  url.searchParams.set('select', [
    'id',
    'name',
    'supertype',
    'subtypes',
    'types',
    'rarity',
    'images',
    'set',
    'cardmarket',
  ].join(','));

  let lastError: Error = new Error('Pokemon TCG API request failed.');

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        headers: apiKey ? { 'X-Api-Key': apiKey } : undefined,
        signal: controller.signal,
      });

      if (!response.ok) {
        if (response.status >= 500 && attempt < MAX_ATTEMPTS) {
          lastError = new Error(`Pokemon TCG API returned ${response.status}.`);
          await delay(RETRY_DELAY_MS * attempt);
          continue;
        }
        throw new Error(`Pokemon TCG API returned ${response.status}. Try again in a moment.`);
      }

      return (await response.json()) as ApiListResponse<PokemonCard>;
    } catch (error) {
      const isAbort = error instanceof DOMException && error.name === 'AbortError';
      lastError = isAbort
        ? new Error('Pokemon TCG API took too long to respond.')
        : error instanceof Error
          ? error
          : lastError;

      if (attempt < MAX_ATTEMPTS) {
        await delay(RETRY_DELAY_MS * attempt);
        continue;
      }
    } finally {
      window.clearTimeout(timeout);
    }
  }

  throw new Error(`${lastError.message} The card database is having trouble right now — try again in a moment.`);
}

function delay(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function sample<T>(items: T[], amount: number) {
  const copy = [...items];
  const selected: T[] = [];

  while (selected.length < amount && copy.length) {
    selected.push(copy.splice(randomInt(0, copy.length - 1), 1)[0]);
  }

  return selected;
}

function randomInt(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}
