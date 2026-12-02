# Latency Inc.: an AI shop tycoon about how AI answers you

You run an AI shop. Customers walk in with questions, sit at your GPU, and leave happy or angry.
Every day something breaks, and the fix is a real idea that inference engineers use:
tokens, model memory, prefill and decode, the KV cache, batching, continuous batching, paged memory,
quantization, grouped-query attention, prefix caching, speculative decoding, FlashAttention,
tensor parallelism and sampling, then a launch-day finale that combines them.

The original step-by-step puzzles are still there as **Classic puzzle mode** (linked from the map and from every discovery card).

Built with React 19, TypeScript and Tailwind CSS 4 (Vite).

## Run

```bash
npm install
npm run dev        # local development server (http://localhost:5173)
npm run build      # type-check, then build dist/index.html
```

`npm run build` inlines everything (code, styles, fonts, sprites) into **one self-contained `dist/index.html`** that works offline.

## Where things live

| Path | What it holds |
| --- | --- |
| `src/tycoon/sim.ts` | The serving simulator: GPUs, models, customers, prefill/decode passes, KV memory, scheduling |
| `src/tycoon/levels.ts` | **All tycoon content** (the `DAYS` array and `CONTROLS`): boss briefs, setups, goals, hints, discovery cards |
| `src/tycoon/diagnose.ts` | The live "What's slowing us down?" explanation |
| `src/tycoon/Play.tsx`, `Scene.tsx`, `Map.tsx` | The day screen, the animated shop floor and the map |
| `src/tycoon/sprites/` | Character and emote images with their license files |
| `src/data/chapters.ts` | Classic puzzle content (the `CHAPTERS` array) |
| `src/data/physics.ts`, `glossary.ts`, `formulas.ts` | Shared numbers, "Explain this" definitions, scratchpad formulas |
| `src/components/`, `src/viz/` | Classic-mode screens, drawer (glossary, notebook, map, scratchpad, save), charts |
| `src/store.tsx` | Game state; progress is also kept in this browser, and **Save code** exports it |

## Credits

- Characters ("Mini Characters") and emotes ("Emotes") by Kenney, www.kenney.nl. License: CC0 1.0 (public domain); see `src/tycoon/sprites/LICENSE-*.txt`.
- Fonts: Pixelify Sans and Atkinson Hyperlegible, SIL Open Font License 1.1 (via @fontsource).

All game numbers are simplified models of real systems, labelled as such in the game.
