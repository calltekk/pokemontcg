import './styles.css';
import { openPack, type OpenedCard, type PackMood } from './packEngine';

const app = document.querySelector<HTMLDivElement>('#app');

if (!app) {
  throw new Error('Missing #app root');
}

type CollectionCard = OpenedCard & { openedAt: number };

const state = {
  opening: false,
  cards: [] as OpenedCard[],
  collection: loadCollection(),
  packsOpened: Number(localStorage.getItem('packs-opened') ?? '0'),
  mood: 'balanced' as PackMood,
  error: '',
};

function loadCollection(): CollectionCard[] {
  try {
    return JSON.parse(localStorage.getItem('tcg-collection') ?? '[]') as CollectionCard[];
  } catch {
    return [];
  }
}

function saveCollection() {
  localStorage.setItem('tcg-collection', JSON.stringify(state.collection.slice(0, 240)));
  localStorage.setItem('packs-opened', String(state.packsOpened));
}

function rarityClass(card: OpenedCard) {
  if (card.pullTag === 'Shiny Legendary') return 'shiny-legendary';
  if (card.pullTag === 'Shiny') return 'shiny';
  if (card.pullTag === 'Legendary') return 'legendary';
  if (card.rarity?.includes('Rare')) return 'rare';
  return 'regular';
}

function cardTemplate(card: OpenedCard) {
  const image = escapeAttribute(card.images.large || card.images.small);
  const name = escapeHtml(card.name);
  const setName = escapeHtml(card.set.name);
  const rarity = escapeHtml(card.rarity ?? 'Unknown');
  const pullTag = escapeHtml(card.pullTag);
  const types = card.types?.map((type) => `<span>${escapeHtml(type)}</span>`).join('') || '<span>Card</span>';
  const price = card.cardmarket?.prices.averageSellPrice
    ? `$${card.cardmarket.prices.averageSellPrice.toFixed(2)}`
    : 'Market pending';

  return `
    <article class="card ${rarityClass(card)}">
      <div class="card-image-wrap">
        <img src="${image}" alt="${escapeAttribute(card.name)} Pokemon card" loading="lazy" />
      </div>
      <div class="card-copy">
        <div>
          <p class="pull-tag">${pullTag}</p>
          <h3>${name}</h3>
        </div>
        <div class="type-row">${types}</div>
        <dl>
          <div><dt>Rarity</dt><dd>${rarity}</dd></div>
          <div><dt>Set</dt><dd>${setName}</dd></div>
          <div><dt>Value</dt><dd>${price}</dd></div>
        </dl>
      </div>
    </article>
  `;
}

function render() {
  const hits = state.collection.filter((card) =>
    ['Shiny', 'Legendary', 'Shiny Legendary'].includes(card.pullTag),
  ).length;

  app.innerHTML = `
    <main>
      <section class="opener-shell">
        <aside class="control-panel">
          <div class="brand-lockup">
            <p>Pokemon TCG API</p>
            <h1>Pack Opener</h1>
          </div>

          <div class="pack-art" aria-hidden="true">
            <div class="pack-top"></div>
            <div class="pack-face">
              <span>TCG</span>
              <strong>Random Booster</strong>
            </div>
          </div>

          <label class="field">
            <span>Pack energy</span>
            <select id="mood">
              <option value="balanced" ${state.mood === 'balanced' ? 'selected' : ''}>Balanced pulls</option>
              <option value="chaos" ${state.mood === 'chaos' ? 'selected' : ''}>Chaos odds</option>
              <option value="legendary" ${state.mood === 'legendary' ? 'selected' : ''}>Legend hunt</option>
            </select>
          </label>

          <button id="open-pack" ${state.opening ? 'disabled' : ''}>
            ${state.opening ? 'Opening...' : 'Open Pack'}
          </button>

          <div class="stats">
            <div><strong>${state.packsOpened}</strong><span>Packs</span></div>
            <div><strong>${state.collection.length}</strong><span>Cards</span></div>
            <div><strong>${hits}</strong><span>Hits</span></div>
          </div>

          ${state.error ? `<p class="error">${state.error}</p>` : ''}
        </aside>

        <section class="results-panel">
          <div class="toolbar">
            <div>
              <p>Latest pack</p>
              <h2>${state.cards.length ? 'Fresh pulls' : 'Ready to rip'}</h2>
            </div>
            <button id="clear" ${state.collection.length ? '' : 'disabled'} title="Clear collection">Reset</button>
          </div>

          <div class="card-grid ${state.opening ? 'is-opening' : ''}">
            ${
              state.cards.length
                ? state.cards.map(cardTemplate).join('')
                : `<div class="empty-state">
                    <h3>No pack opened yet</h3>
                    <p>Press Open Pack to fetch real Pokemon cards and roll the shiny and legendary tables.</p>
                  </div>`
            }
          </div>
        </section>
      </section>

      <section class="collection-strip">
        <div>
          <p>Collection</p>
          <h2>Recent keepers</h2>
        </div>
        <div class="mini-row">
          ${
            state.collection.slice(0, 18).map((card) => `
              <img class="${rarityClass(card)}" src="${escapeAttribute(card.images.small)}" alt="${escapeAttribute(card.name)}" title="${escapeAttribute(`${card.name} - ${card.pullTag}`)}" />
            `).join('') || '<span class="muted">Your pulled cards will appear here.</span>'
          }
        </div>
      </section>
    </main>
  `;

  document.querySelector<HTMLButtonElement>('#open-pack')?.addEventListener('click', handleOpen);
  document.querySelector<HTMLButtonElement>('#clear')?.addEventListener('click', () => {
    state.collection = [];
    state.cards = [];
    state.packsOpened = 0;
    saveCollection();
    render();
  });
  document.querySelector<HTMLSelectElement>('#mood')?.addEventListener('change', (event) => {
    state.mood = (event.currentTarget as HTMLSelectElement).value as PackMood;
  });
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return entities[character];
  });
}

function escapeAttribute(value: string) {
  return escapeHtml(value);
}

async function handleOpen() {
  state.opening = true;
  state.error = '';
  render();

  try {
    const cards = await openPack(state.mood);
    state.cards = cards;
    state.collection = [
      ...cards.map((card) => ({ ...card, openedAt: Date.now() })),
      ...state.collection,
    ];
    state.packsOpened += 1;
    saveCollection();
  } catch (error) {
    state.error = error instanceof Error ? error.message : 'Pack opening failed.';
  } finally {
    state.opening = false;
    render();
  }
}

render();
