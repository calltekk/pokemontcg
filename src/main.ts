import './styles.css';
import { openPack, getRareOdds, moodCopy, type OpenedCard, type PackMood, type PullTag } from './packEngine';

const app = document.querySelector<HTMLDivElement>('#app')!;

if (!app) {
  throw new Error('Missing #app root');
}

type CollectionCard = OpenedCard & { openedAt: number };
type Toast = { id: number; message: string };
type CollectionFilter = 'all' | 'hits' | 'legendary' | 'shiny';

const HIT_TAGS: PullTag[] = ['Ultra Rare', 'Legendary', 'Shiny', 'Shiny Legendary'];

let toastId = 0;

const state = {
  opening: false,
  cards: [] as OpenedCard[],
  collection: loadCollection(),
  packsOpened: Number(localStorage.getItem('packs-opened') ?? '0'),
  mood: 'balanced' as PackMood,
  collectionFilter: 'all' as CollectionFilter,
  toasts: [] as Toast[],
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

function tierSlug(card: OpenedCard) {
  return card.pullTag.toLowerCase().replace(/\s+/g, '-');
}

function pushToast(message: string) {
  const id = ++toastId;
  state.toasts = [...state.toasts, { id, message }];
  render();
  window.setTimeout(() => {
    state.toasts = state.toasts.filter((toast) => toast.id !== id);
    render();
  }, 4800);
}

function formatCurrency(value: number) {
  return `$${value.toFixed(2)}`;
}

function collectionValue() {
  return state.collection.reduce((sum, card) => sum + (card.cardmarket?.prices.averageSellPrice ?? 0), 0);
}

function filteredCollection() {
  switch (state.collectionFilter) {
    case 'hits':
      return state.collection.filter((card) => HIT_TAGS.includes(card.pullTag));
    case 'legendary':
      return state.collection.filter((card) => card.pullTag === 'Legendary' || card.pullTag === 'Shiny Legendary');
    case 'shiny':
      return state.collection.filter((card) => card.pullTag === 'Shiny' || card.pullTag === 'Shiny Legendary');
    default:
      return state.collection;
  }
}

function cardTemplate(card: OpenedCard, index: number) {
  const image = escapeAttribute(card.images.large || card.images.small);
  const name = escapeHtml(card.name);
  const setName = escapeHtml(card.set.name);
  const rarity = escapeHtml(card.rarity ?? 'Unknown');
  const pullTag = escapeHtml(card.pullTag);
  const tier = tierSlug(card);
  const types = card.types?.map((type) => `<span>${escapeHtml(type)}</span>`).join('') || '<span>Card</span>';
  const price = card.cardmarket?.prices.averageSellPrice
    ? formatCurrency(card.cardmarket.prices.averageSellPrice)
    : 'Market pending';

  return `
    <article class="pull-card tier-${tier}" style="--stagger:${index * 55}ms">
      <div class="pull-card-image">
        <img src="${image}" alt="${escapeAttribute(card.name)} Pokemon card" loading="lazy" />
      </div>
      <div class="pull-card-body">
        <div>
          <p class="pull-tag rarity-${tier}">${pullTag}</p>
          <h3>${name}</h3>
        </div>
        <div class="type-row">${types}</div>
        <dl class="card-meta">
          <div><dt>Rarity</dt><dd>${rarity}</dd></div>
          <div><dt>Set</dt><dd>${setName}</dd></div>
          <div><dt>Value</dt><dd>${price}</dd></div>
        </dl>
      </div>
    </article>
  `;
}

function skeletonTemplate(index: number) {
  return `
    <div class="skeleton-card" style="--stagger:${index * 55}ms">
      <div class="skeleton-shine"></div>
      <div class="skeleton-lines">
        <div class="skeleton-line w-60"></div>
        <div class="skeleton-line w-40"></div>
      </div>
    </div>
  `;
}

function oddsTemplate(mood: PackMood) {
  const rows = getRareOdds(mood).slice(0, 5);
  return rows
    .map(
      (row) => `
        <div class="odds-row">
          <span class="odds-row-label"><span class="odds-dot rarity-${row.tag.toLowerCase().replace(/\s+/g, '-')}"></span>${escapeHtml(row.tag)}</span>
          <span class="odds-row-value">${(row.odds * 100).toFixed(1)}%</span>
        </div>
      `,
    )
    .join('');
}

function filterChip(label: string, value: CollectionFilter) {
  return `<button class="chip ${state.collectionFilter === value ? 'is-active' : ''}" data-filter="${value}">${label}</button>`;
}

function render() {
  const hits = state.collection.filter((card) => HIT_TAGS.includes(card.pullTag)).length;
  const value = collectionValue();
  const collectionForStrip = filteredCollection().slice(0, 24);

  app.innerHTML = `
    <div class="app-shell">
      <header class="topbar">
        <div class="topbar-brand">
          <div class="brand-mark">PK</div>
          <div class="topbar-brand-text">
            <strong>Pokemon TCG</strong>
            <span>Pack Opener Console</span>
          </div>
        </div>
        <div class="topbar-metrics">
          <div class="topbar-metric">
            <strong>${formatCurrency(value)}</strong>
            <span>Est. Value</span>
          </div>
          <div class="topbar-metric">
            <strong>${state.collection.length}</strong>
            <span>Cards Owned</span>
          </div>
          <span class="status-pill">Live API</span>
        </div>
      </header>

      <section class="opener-shell">
        <aside class="panel control-panel">
          <div>
            <p class="panel-eyebrow">Pokemon TCG API</p>
            <h1 class="panel-title">Pack Opener</h1>
            <p class="panel-sub">Rip a real 10-card booster pulled live from the Pokemon TCG database, weighted by the odds table below.</p>
          </div>

          <div class="pack-art ${state.opening ? 'is-opening' : ''}" aria-hidden="true">
            <div class="pack-art-inner">
              <div class="pack-face">
                <div class="pack-face-content">
                  <span class="pack-emblem">TCG</span>
                  <strong>Random Booster</strong>
                </div>
              </div>
            </div>
          </div>

          <label class="field">
            <span class="field-label">Pack energy</span>
            <div class="select-wrap">
              <select id="mood">
                ${(['balanced', 'chaos', 'legendary'] as PackMood[])
                  .map((mood) => `<option value="${mood}" ${state.mood === mood ? 'selected' : ''}>${moodCopy[mood].label}</option>`)
                  .join('')}
              </select>
            </div>
            <p class="mood-desc">${moodCopy[state.mood].description}</p>
          </label>

          <button id="open-pack" class="btn-primary" ${state.opening ? 'disabled' : ''}>
            ${state.opening ? '<span class="spinner"></span> Opening pack' : 'Open Pack'}
          </button>

          <div class="stats">
            <div class="stat-tile"><strong>${state.packsOpened}</strong><span>Packs</span></div>
            <div class="stat-tile"><strong>${state.collection.length}</strong><span>Cards</span></div>
            <div class="stat-tile"><strong>${hits}</strong><span>Hits</span></div>
          </div>

          <div class="field">
            <span class="field-label">Rare slot odds <small>${moodCopy[state.mood].label}</small></span>
            <div class="odds-table">${oddsTemplate(state.mood)}</div>
          </div>
        </aside>

        <section class="panel results-panel">
          <div class="toolbar">
            <div class="toolbar-title">
              <p>Latest pack</p>
              <h2>${state.cards.length ? 'Fresh pulls' : state.opening ? 'Ripping pack...' : 'Ready to rip'}</h2>
            </div>
            <div class="toolbar-actions">
              <button id="clear" class="btn-ghost" ${state.collection.length ? '' : 'disabled'}>Reset collection</button>
            </div>
          </div>

          <div class="card-grid ${state.opening ? 'is-loading' : ''}">
            ${
              state.opening
                ? Array.from({ length: 10 }, (_, index) => skeletonTemplate(index)).join('')
                : state.cards.length
                  ? state.cards.map((card, index) => cardTemplate(card, index)).join('')
                  : `<div class="empty-state">
                      <div class="empty-icon">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                          <rect x="4" y="3" width="16" height="18" rx="2"></rect>
                          <path d="M8 7h8M8 11h8M8 15h5"></path>
                        </svg>
                      </div>
                      <h3>No pack opened yet</h3>
                      <p>Press Open Pack to fetch real Pokemon cards and roll the shiny and legendary tables.</p>
                    </div>`
            }
          </div>
        </section>
      </section>

      <section class="panel collection-panel">
        <div class="collection-head">
          <div>
            <p class="panel-eyebrow">Collection</p>
            <h2 class="toolbar-title" style="margin:0;font-family:var(--font-display);font-size:1.4rem;letter-spacing:-0.02em;">Recent keepers</h2>
          </div>
          <div class="collection-filters">
            ${filterChip('All', 'all')}
            ${filterChip('Hits', 'hits')}
            ${filterChip('Legendary', 'legendary')}
            ${filterChip('Shiny', 'shiny')}
          </div>
        </div>
        <div class="mini-row">
          ${
            collectionForStrip.length
              ? collectionForStrip
                  .map(
                    (card) => `
                      <div class="mini-card tier-${tierSlug(card)}" title="${escapeAttribute(`${card.name} - ${card.pullTag}`)}">
                        <img src="${escapeAttribute(card.images.small)}" alt="${escapeAttribute(card.name)}" loading="lazy" />
                      </div>
                    `,
                  )
                  .join('')
              : '<span class="muted">No cards match this filter yet.</span>'
          }
        </div>
      </section>

      <footer class="app-footer">
        <span>Data via <a href="https://pokemontcg.io" target="_blank" rel="noreferrer">pokemontcg.io</a></span>
        <span>Collection saved locally in your browser</span>
      </footer>
    </div>

    <div class="toast-stack">
      ${state.toasts.map((toast) => `<div class="toast">${escapeHtml(toast.message)}</div>`).join('')}
    </div>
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
    render();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-filter]').forEach((button) => {
    button.addEventListener('click', () => {
      state.collectionFilter = button.dataset.filter as CollectionFilter;
      render();
    });
  });

  attachHoloEffect();
}

function attachHoloEffect() {
  document.querySelectorAll<HTMLElement>('.pull-card').forEach((card) => {
    card.addEventListener('pointermove', (event) => {
      const rect = card.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty('--mx', `${x}%`);
      card.style.setProperty('--my', `${y}%`);
    });
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--mx', '50%');
      card.style.setProperty('--my', '50%');
    });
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
    pushToast(error instanceof Error ? error.message : 'Pack opening failed.');
  } finally {
    state.opening = false;
    render();
  }
}

render();
