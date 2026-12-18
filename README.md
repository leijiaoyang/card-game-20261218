# Emberfall Covenant

![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)
![rank](https://make.fun/badge/best-card-game-20261218-0000/leijiaoyang/card-game-20261218/rank.svg)
![reward](https://make.fun/badge/best-card-game-20261218-0000/leijiaoyang/card-game-20261218/reward.svg)

An original single-player deck-building card battler, built for the
[make.fun "Make the best card game" bounty](https://make.fun/bounty/best-card-game-20261218-0000).

You are the last Warden of the Emberfall Covenant. Climb the three acts of the
ashen tower, draft a deck card by card, and burn the Hollow King off his throne.

## Play

Open `game/index.html` in a desktop browser — no build step, no network, no
dependencies. Or serve it locally:

```
node serve.ts
```

## What's inside

- 36 original cards across four suits (Ember, Aegis, Verdant, Void) and three
  rarities, with upgrades at rest sites
- Branching node maps over 3 acts: battles, elites, rests, shops, events,
  treasure, and a boss
- 11 enemy kinds with telegraphed intents and distinct move patterns
- Status effects (Burn, Weaken, Vulnerable, Strength, Regen), block, energy,
  draw/discard/exhaust piles
- Relics, potions, gold, card removal, difficulty select, seeded runs
- Procedural SVG card/enemy art, WebAudio-synthesised sound, keyboard play
- Best-run records kept in localStorage

## Controls

Click a card to play it (click an enemy to aim when asked), or use number keys
1–9, `E` to end the turn, `H` for help, `M` to mute, `Esc` to pause.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to the output directory and writes `dossier.json` with the vendored make.fun
library:

```
MAKEFUN_OUTPUT_DIR=/tmp/emberfall-out node main.ts
```

MIT licensed; see `LICENSE`.
