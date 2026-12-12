# NEON SHOOTER

A desktop bullet hell with roguelite upgrades. One run, 50 stages, ten bosses, then an endless mode that never ends.

**Play:** open `index.html` in any modern browser. No build step, no dependencies, no assets: every sprite and sound is generated in code.

## How it plays

- **Always firing.** You steer, the guns never stop.
- **Focus (Shift)** slows you down, tightens your shots and shows your tiny hitbox. Only that white dot can be hit.
- **Graze** bullets (let them skim past you) for points, a bomb meter and chain time.
- **Bombs (X / K)** wipe the screen and turn bullets into points. Fill the meter to earn more.
- **Chain**: kills in quick succession raise your score multiplier up to x5. Dying resets it.
- **Draft an upgrade after every stage.** Pick 1 of 3 from 30 upgrades in four rarities. Boss stages roll better odds. Rerolls are earned from bosses.
- **One run.** 3 lives, +1 life for every sector boss. No shop, no money, no settings, no continues.

## Structure of a run

| Stages | Sector | Mid-boss (stage x5) | Boss (stage x0) |
|---|---|---|---|
| 1–10 | Neon Outskirts | Sentinel | Helix Warden |
| 11–20 | Crimson Nebula | Mauler | Prism Hydra |
| 21–30 | Iron Belt | Hammerhead | Iron Choir |
| 31–40 | Void Rift | Specter | Void Oracle |
| 41–50 | Sovereign Core | Paladin | The Neon Sovereign |

New enemy types join as you go deeper (16 in all: drones, snipers that telegraph, splitters, kamikaze dashers, laser frigates, carriers, mine layers, teleporting wraiths, curve-shooting weavers and more). Bosses fight in named phases, each with its own health bar and timer; beat a phase fast for a bonus.

Beat the Sovereign to see the ending, then continue into **Endless**: you keep your build, the 50 stages repeat, and each loop is only a little harder than the last. Enemy health partly tracks how strong your build has become, so no build can trivialize it, and none is ever hopeless.

## Ships

| Ship | Style | Bomb |
|---|---|---|
| Vanguard | balanced spread / stream | Nova Burst shockwave |
| Lancer | piercing needles | Spear of Light beam |
| Wasp | homing swarm, tiny hitbox | Hive Swarm missiles |
| Bastion | explosive shells, starts with a shield | Aegis Dome |
| Phantom | wide shots, grazing boosts damage | Stasis Field (freezes bullets) |
| Ember | close-range flames, huge damage | Inferno pulses |

## Controls

| Key | Action |
|---|---|
| Arrows / WASD | move |
| Shift | focus |
| X / K | bomb |
| Enter / Z / Space | confirm |
| 1 2 3, R | quick-pick and reroll upgrades |
| Esc / P | pause (Q quits the run) |
| M | mute |

## Code

Plain JavaScript, one global namespace `NS`, loaded in order by `index.html`:

`core` (constants, math, input) → `audio` (synth SFX + music) → `fx` (particles, background, score shards) → `bullets` (enemy bullets, lasers, player shots) → `ships` → `player` → `enemies` → `bosses` → `upgrades` → `stages` (stage builder + difficulty curve) → `game` (state machine, scoring) → `ui` (all drawing) → `main` (loop).

Tuning lives mostly in `stages.js` (`difficulty()`), the enemy table in `enemies.js`, boss phases in `bosses.js` and the upgrade list in `upgrades.js`.

## Tests

```
node tests/sim.test.js        # plays full runs headlessly: all 50 stages, the ending, endless loops, every ship, every upgrade
node tests/balance.js lancer 3  # a dodging bot plays real runs and reports where it dies (LAG=8 for human-ish reactions)
```
