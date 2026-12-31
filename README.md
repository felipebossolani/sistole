# Sístole

[![Written in Blood](https://awesome-blood.com/badges/written-in-blood.svg)](https://awesome-blood.com/)

**English** · [Português](README.pt-BR.md) · [Español](README.es.md)

A browser game where you fly a nanoship up an artery to the heart. The current surges with every heartbeat, and a shot fired on the beat hits clots twice as hard.

**[Play now](https://felipebossolani.github.io/sistole/)**

[![Gameplay: the ship refuels and breaks a clot](docs/gameplay.gif)](https://felipebossolani.github.io/sistole/media/gameplay-en.mp4)

Click to watch the 30-second video with sound.

- **River of the Day:** one endless river per UTC date, the same for everyone. Add `?seed=ANYTHING` to the URL to play or share another one.
- **Campaign:** 20 stages, from the capillaries to the heart.
- Portuguese, English and Spanish. Keyboard and touch. Playable with the sound off.

## Controls

| Action | Keys |
|---|---|
| Steer | ← → or A D |
| Speed up / brake | ↑ ↓ or W S |
| Fire | Space (tap on the beat, or hold) |
| Pause / mute | P or Esc / M |

## Run it

You need [Blood](https://github.com/anomalyco/blood) **0.0.28** (pinned in `engine/package.blood`), Clang 16+ and `wasm-ld`. If they are not on your `PATH`, set `BLOOD`, `BLOOD_CC` and `BLOOD_WASM_LD`.

```sh
sh scripts/build.sh                      # writes web/game.wasm and prints its size
python3 -m http.server 8000 -d web       # then open http://localhost:8000
```

## Test it

```sh
(cd engine && blood test --release)      # rules, generator, solver and autopilot
node --test tests/*.test.mjs             # WASM, languages and the page; needs Node 22+ and Chrome
node tests/support/screenshots.mjs DIR   # plays the game and saves screenshots
```

## How it is built

- `engine/`: the whole simulation, in Blood. Integers only, a fixed 60 Hz step, no imports. Every tuning value is in `engine/rules.blood`.
- `web/`: plain JavaScript for input, canvas, audio and text. The engine only sends numbers; all text is in `web/i18n/`.
- Both modes use the same `generate_section(seed, index, difficulty)`. A solver checks thousands of sections for a way through with oxygen to spare, and an autopilot beats all 20 stages.

More: [rules](docs/rules.md) · [decisions](docs/decisions.md)

## Credits

Created by Felipe Bossolani: [X](https://x.com/felipebossolani) · [GitHub](https://github.com/felipebossolani)

Inspired by River Raid, designed by Carol Shaw (1982). Not affiliated with Activision. All code, art, sound and text are original.

## License

[MIT](LICENSE). Third-party items are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
