# Pokemon TCG Pack Opener

A TypeScript pack-opening app powered by the public [Pokemon TCG API](https://pokemontcg.io/).

## Run

```bash
npm install
npm run dev
```

Open the local Vite URL shown in the terminal.

## Optional API Key

The app works without a key, but the API has higher limits with one. Create `.env`:

```bash
VITE_POKEMON_TCG_API_KEY=your_key_here
```

## Pack Odds

Each pack opens 10 cards:

- 6 commons
- 3 uncommons
- 1 rare slot

The rare slot rolls independently for special targets:

- Shiny Legendary: 0.4%
- Shiny: 1.4%
- Legendary: 2.4%
- Ultra rare: 5.8%
- Holo rare: 12.5%
- Standard rare: remainder

When a shiny roll cannot find a card with a shiny-like name from the API, the app applies a special shiny treatment to the pulled card so the pack still honors the odds.
