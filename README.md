# Type Circuit

A browser prototype of a handheld-style trading-card gym crawl. Walk the circuit, duel leaders,
earn seals, open boosters, rebuild your deck. All names, art and text are original placeholders.

```
npm i && npm run dev
```

Needs Node 22.18 or newer.

**Controls:** arrows or WASD to move, Z / Enter to confirm, X / Esc for back and menu. Mouse and touch work everywhere.

| Command | What it does |
|---|---|
| `npm run check` | Types, tests with engine coverage, content check, build |
| `npm run import -- cards.json` | Converts API-shaped card data and writes `import-report.md` |
| `npm run audit:seed` | Runs the seed cards through the importer and writes `seed-import-report.md` |
| `npm run replay examples/duel-gym1.json` | Replays a duel and checks its hash |
| `npm run replay:record` | Records an AI duel |
| `npm run validate:content` | Checks `content/`, art manifest and the IP firewall |
| `npm run schema` / `npm run art` | Regenerates JSON Schemas / tiles, splash and manifest |

Working rules are in [CLAUDE.md](CLAUDE.md). To swap art or import cards, read [HANDOFF.md](HANDOFF.md).
