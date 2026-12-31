# Decisions

Choices made without asking, each easy to reverse. Newest last.

| Decision | Why | To change it |
|---|---|---|
| Clang 18 and `wasm-ld` were unpacked into `~/.local/llvm18` from the Ubuntu packages | They were missing, and this needs no root and touches no system file | Install `clang` and `lld` with apt, drop `BLOOD_CC` and `BLOOD_WASM_LD` |
| The spec's `gerar_secao` is `generate_section` | All code is in English | Rename in `engine/` |
| A campaign stage is three sections | One section lasts about 20 s, too short for a stage | `SECTIONS_PER_STAGE` in `engine/modes.blood` |
| Each stage starts with 3 spare lives and score 0 | The spec does not say; it keeps stages independent | `Game.new` in `engine/game.blood` |
| Open and forked sections alternate by index parity | The generator only receives seed, index and difficulty | `generate_section` |
| Speed averages the same at any bpm | Otherwise a faster heart would also shorten every section and break the oxygen balance | `current` in `engine/rules.blood` |
| Tapping fires faster than holding | Without it, holding the button would beat playing to the pulse | `RELOAD_TAP`, `RELOAD_HELD` |
| Clots show a pale yellow mesh over dark red | Red is scenery only, and the clot must stand out | `web/js/sprites.js`, `web/js/render.js` |
| `docs/` has the rules in three languages; this log is English only | It is an engineering log | Translate it |
| `web/game.wasm` is not in git | It is a build product | Remove it from `.gitignore` |
| Link previews point to `https://felipebossolani.github.io/sistole/` | They need an absolute URL, and this is where GitHub Pages serves the game | `web/index.html` |
| Link previews are in English for every language | Crawlers do not run JavaScript, so `?lang=` cannot change them on a static site | Generate one HTML file per language |
| PolyForm Noncommercial 1.0.0 | The owner asked for reuse without commercial purposes, and this license is written for software | Replace `LICENSE.md` |
| Every push to `main` is tested, then published by GitHub Actions | `game.wasm` is not in git, so it must be built somewhere | `.github/workflows/pages.yml` |
| Stages 2 and 4 were inferred as "enemies, oxygen, scoring and clots" and "campaign" | The part of the brief listing them never arrived | Compare with the original list |
| Stages 1 to 4 were built and pushed together, not one by one | The engine was already complete when the stage-by-stage rule arrived, and both modes share all of its rules | Nothing to undo |
