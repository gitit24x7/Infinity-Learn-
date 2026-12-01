# Latency: A Puzzle Game About How AI Answers You

A calm puzzle game where you rediscover the ideas inference engineers use to make large language models answer quickly.
Built with React 19, TypeScript and Tailwind CSS 4 (Vite).

## Run

```bash
npm install
npm run dev        # local development server
npm run build      # type-check, then build dist/index.html
```

`npm run build` inlines all JavaScript and CSS into **one self-contained `dist/index.html`** (via `vite-plugin-singlefile`).
It works offline: open it directly in a browser.

## Where things live

| Path | What it holds |
| --- | --- |
| `src/data/chapters.ts` | **All puzzle content** (the `CHAPTERS` array): situations, predictions, controls, simulations, goals, hints, reveals, reflections |
| `src/data/physics.ts` | Reference GPU and model shapes, formatting, shared simulation helpers |
| `src/data/glossary.ts` | "Explain this" definitions and their "Go deeper" links |
| `src/data/formulas.ts` | Scratchpad formulas (step-by-step working) and the arithmetic evaluator |
| `src/engine/` | Goal checking, control-space sampling, Web Audio sounds |
| `src/viz/` | SVG renderers for each simulation type, and the solution distribution chart |
| `src/components/` | Screens (home, prologue, puzzle, chapter end), drawer (notebook, map, scratchpad, save), tooltips |
| `src/store.tsx` | In-memory game state, screen and drawer (React context) |

Progress is kept in memory only; use **Save code** to export and import it.
