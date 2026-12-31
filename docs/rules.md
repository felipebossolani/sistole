# Rules

**English** · [Português](regras.md) · [Español](reglas.md)

## What the original does

Summary of the River Raid material, in our own words.

- You fly up a river seen from above. It is split into sections, and each ends at a bridge.
- The stick steers, speeds up and slows down. Holding the button keeps firing.
- Fuel burns at a constant rate at any speed. Flying slowly over a depot gives more fuel, and depots get rarer upriver. An alarm sounds below a quarter tank.
- Hitting the bank or an enemy, or running dry, costs a jet. You resume at the last section whose bridge you have not destroyed.
- Points: ship 30, helicopter 60, depot 80, jet 100, bridge 500. An extra jet every 10,000 points, up to nine in reserve.
- Carol Shaw's tips: learn the river, put the next depot before a perfect score when far upriver, and shoot a depot halfway through refueling to get both fuel and points.
- The river came from an algorithm instead of stored maps, which is how it fit in 4 KB.

Sources read: the Atari 2600 manual (pages [77](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=77) and [78](https://audio.manualsonline.com/manuals/mfg/atari/cx2600.html?p=78)) and [Wikipedia](https://en.wikipedia.org/wiki/River_Raid).

Not read, because the sites answered 403: [arcade-history](https://www.arcade-history.com/game/50872/), [the AtariAge thread on the ending](https://forums.atariage.com/topic/86120-river-raid-ending/) and [the commented 2600 source](https://juanitogan.itch.io/river-raid-squadron/devlog/800979/my-commented-2600-source-code-released). Nothing here relies on them, and no code, table, sprite or map was copied.

## What Sístole does

| River Raid | Sístole |
|---|---|
| River and banks | Artery and its walls |
| Island | Fork |
| Bridge | Clot, 500 points |
| Fuel depot | Giant red cell, 80 points |
| Ship | Bacterium, 30 points |
| Helicopter | Virus, 60 points |
| Jet | Parasite, 100 points |

### The pulse

- Each beat has a systole, when the current speeds up, and a diastole, when it eases. The average speed barely depends on the bpm, so a faster heart means a jumpier ride, not a faster one.
- Brackets close around the ship as the beat approaches. While they are locked and white, a shot does double damage to the clot. The window is a third of the cycle.
- Tapping fires faster than holding, so keeping time pays off.

### Oxygen

- A full tank lasts 30 seconds at any speed.
- Braking over a red cell can fill an empty tank; at full speed it gives about a third.
- Red cells per section go from four to one as difficulty grows.

### Fairness

- Every section starts and ends at the same gate, so any two fit together.
- A test walks each section with the game's own rules. Arriving with 44% oxygen, the player must be able to leave with at least as much. If every section passes, the endless river always has a way on. Seeds are unlimited, so this is checked on thousands of sections, not proven for all of them.
- The test covers walls, clot approach and oxygen, at 60 and 150 bpm. Enemies are covered by an autopilot that beats all 20 stages in the real engine.
