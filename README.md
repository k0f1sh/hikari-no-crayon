# Hikari-no-Crayon

加算合成による発光表現が特徴のブラウザペイントツールです。  
クレヨン風の線から個性的なエフェクトまで、さまざまな描き心地のペンを使ってブラウザ上で手軽に楽しめます。

## Demo
- https://k0f1sh.github.io/hikari-no-crayon/

## Screenshot
![Hikari-no-Crayon demo](./demo.png)

## Development
1. Install dependencies:
   - `npm install`
2. Start dev server:
   - `npm run dev`
3. Build production bundle:
   - `npm run build`
4. Preview production build:
   - `npm run preview`
5. Run type check:
   - `npm run typecheck`

## Modernization Notes
- Legacy source files (`hc.js`, `hc.css`) were removed after modernization cleanup.
- Current runtime entry is `index.html` + `src/main.ts`.
- `jQuery` and `underscore` dependencies were removed from runtime code.
- Source is split into:
  - `src/core` (state, draw, color, math)
  - `src/tools` (pen implementations)
  - `src/effects` (effect implementations)
  - `src/ui` (DOM bindings)
- Baseline smoke checks are documented in `docs/baseline-smoke-checklist.md`.
