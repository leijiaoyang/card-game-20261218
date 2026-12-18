// engine.js — the rules of Emberfall Covenant: run state, the branching
// tower map, battles (energy, block, Burn/Weak/Vulnerable/Strength/Regen,
// telegraphed enemy intents), rewards, shops and events. Pure logic: it
// mutates state and records log lines + effect events; ui.js renders them.

import { Rng, clamp } from './rng.js';
import { CARD_BY_ID, REWARD_POOL, RELICS, POTIONS, cardFx } from './cards.js';
import { ENEMY_BY_ID, ENCOUNTERS, ELITES, GATEKEEPERS } from './enemies.js';

export const DIFFICULTIES = {
  pilgrim: { name: 'Pilgrim', blurb: 'A gentler climb. 84 HP, foes hit softer.', heroHp: 84, enemyDmg: -2, enemyHp: 0.9 },
  warden: { name: 'Warden', blurb: 'The Covenant as intended. 72 HP.', heroHp: 72, enemyDmg: 0, enemyHp: 1 },
  ashen: { name: 'Ashen', blurb: 'For the crown-hungry. 66 HP, foes hit harder.', heroHp: 66, enemyDmg: 2, enemyHp: 1.15 },
};

let uidCounter = 1;
export const makeCard = (id, up = false) => ({ uid: uidCounter++, id, up });

export function newRun(seedText, difficultyKey) {
  const diff = DIFFICULTIES[difficultyKey] || DIFFICULTIES.warden;
  const rng = new Rng(seedText);
  const deck = [
    ...Array.from({ length: 5 }, () => makeCard('strike')),
    ...Array.from({ length: 4 }, () => makeCard('guard')),
    makeCard('spark'),
  ];
  return {
    seedText, difficulty: difficultyKey, rng,
    act: 1, hp: diff.heroHp, maxHp: diff.heroHp, gold: 60,
    deck, relics: [], potions: ['fire'],
    map: generateMap(rng, 1), pos: null, visited: new Set(),
    floorsCleared: 0, kills: 0, cardsPlayed: 0, battlesWon: 0,
    secondWindUsed: false, removeCost: 75, over: null,
  };
}

export const hasRelic = (run, id) => run.relics.includes(id);

// ---------- the tower map ----------
export function generateMap(rng, act) {
  const rows = 6, cols = 3;
  const grid = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let type = 'battle';
      if (r === rows - 1) type = 'rest';
      else if (r > 0) {
        type = rng.weighted([
          { w: 46, t: 'battle' }, { w: 13, t: 'elite' }, { w: 11, t: 'rest' },
          { w: 12, t: 'shop' }, { w: 13, t: 'event' }, { w: 5, t: 'treasure' },
        ]).t;
      }
      row.push({ row: r, col: c, type, edges: [] });
    }
    grid.push(row);
  }
  // Guarantee a shop and an elite somewhere in the middle rows.
  const mid = () => grid[rng.int(1, rows - 2)][rng.int(0, cols - 1)];
  if (!grid.flat().some((n) => n.type === 'shop')) mid().type = 'shop';
  if (!grid.flat().some((n) => n.type === 'elite')) mid().type = 'elite';
  for (let r = 0; r < rows - 1; r++) {
    for (const node of grid[r]) {
      const options = [node.col - 1, node.col, node.col + 1].filter((c) => c >= 0 && c < cols);
      const shuffled = rng.shuffle(options);
      node.edges = shuffled.slice(0, rng.chance(0.55) ? 2 : 1).sort();
    }
    // Every node in the next row must be reachable from somewhere.
    for (const next of grid[r + 1]) {
      if (!grid[r].some((n) => n.edges.includes(next.col))) {
        const from = grid[r][clamp(next.col + rng.pick([-1, 0, 1]), 0, cols - 1)];
        if (!from.edges.includes(next.col)) from.edges.push(next.col);
        from.edges.sort();
      }
    }
  }
  const boss = { row: rows, col: 1, type: act === 3 ? 'boss' : 'gate', edges: [] };
  for (const node of grid[rows - 1]) node.edges = [1];
  return { rows: [...grid, [null, boss, null]], bossRow: rows };
}

export function reachableNodes(run) {
  const map = run.map;
  if (!run.pos) return map.rows[0].filter(Boolean);
  const here = map.rows[run.pos.row][run.pos.col];
  return here.edges.map((c) => map.rows[run.pos.row + 1][c]).filter(Boolean);
}

// ---------- battles ----------
function spawnEnemy(run, defId) {
  const def = ENEMY_BY_ID[defId];
  const diff = DIFFICULTIES[run.difficulty];
  const actScale = [1, 1, 1.1, 1.18][run.act];
  const hp = Math.round(run.rng.int(def.hp[0], def.hp[1]) * actScale * diff.enemyHp);
  return {
    defId, name: def.name, art: def.art, hue: def.hue,
    hp, maxHp: hp, block: 0, str: 0, burn: 0, weaken: 0, vuln: 0,
    intent: null, recentKinds: [], dead: false,
  };
}

function chooseIntent(run, enemy) {
  const def = ENEMY_BY_ID[enemy.defId];
  let moves = def.moves;
  const last = enemy.recentKinds.slice(-2);
  if (last.length === 2 && last[0] === last[1]) {
    const filtered = moves.filter((m) => m.kind !== last[0]);
    if (filtered.length) moves = filtered;
  }
  enemy.intent = run.rng.weighted(moves);
  enemy.recentKinds.push(enemy.intent.kind);
}

export function startBattle(run, kind) {
  let group;
  if (kind === 'boss') group = ['hollowKing'];
  else if (kind === 'gate') group = [GATEKEEPERS[run.act]];
  else if (kind === 'elite') group = [run.rng.pick(ELITES[run.act])];
  else group = run.rng.pick(ENCOUNTERS[run.act]);
  const battle = {
    kind, turn: 0, over: null,
    enemies: group.map((id) => spawnEnemy(run, id)),
    draw: run.rng.shuffle(run.deck.map((c) => ({ ...c }))),
    hand: [], discard: [], exhaust: [],
    energy: 0, maxEnergy: 3,
    heroBlock: 0, heroStr: 0, heroBurn: 0, heroWeaken: 0, heroVuln: 0,
    heroRegen: 0, thorns: 0, powers: [], log: [], fx: [], justDrew: new Set(),
  };
  if (hasRelic(run, 'ironOath')) battle.heroBlock += 8;
  if (hasRelic(run, 'warDrum')) battle.heroStr += 1;
  if (hasRelic(run, 'thornCrown')) battle.thorns += 3;
  if (hasRelic(run, 'emberCharm')) for (const e of battle.enemies) e.burn += 3;
  for (const e of battle.enemies) chooseIntent(run, e);
  log(battle, `${battle.enemies.map((e) => e.name).join(' and ')} ${battle.enemies.length > 1 ? 'bar' : 'bars'} the way.`);
  beginPlayerTurn(run, battle, true);
  return battle;
}

function log(battle, text) {
  battle.log.push(text);
  if (battle.log.length > 40) battle.log.shift();
}
function fx(battle, event) { battle.fx.push(event); }

export function drawCards(run, battle, n) {
  for (let i = 0; i < n; i++) {
    if (battle.hand.length >= 10) return;
    if (battle.draw.length === 0) {
      if (battle.discard.length === 0) return;
      battle.draw = run.rng.shuffle(battle.discard);
      battle.discard = [];
      log(battle, 'The discard pile is shuffled back in.');
    }
    const card = battle.draw.pop();
    battle.hand.push(card);
    battle.justDrew.add(card.uid);
  }
}

function beginPlayerTurn(run, battle, first = false) {
  battle.turn++;
  battle.energy = battle.maxEnergy;
  if (!battle.powers.includes('aegisPrime')) battle.heroBlock = 0;
  if (battle.heroBurn > 0) {
    hurtHero(run, battle, battle.heroBurn, 'Burn', true);
    battle.heroBurn = Math.max(0, battle.heroBurn - 1);
    if (checkHeroDeath(run, battle)) return;
  }
  if (battle.heroRegen > 0) {
    healHero(run, battle, battle.heroRegen);
    battle.heroRegen--;
  }
  if (battle.powers.includes('stoneSkin')) battle.heroBlock += 4;
  if (battle.powers.includes('wildGrowth')) healHero(run, battle, 2);
  if (battle.powers.includes('crownShard')) battle.heroStr += 1;
  if (battle.powers.includes('heartfire')) {
    for (const e of battle.enemies) if (!e.dead) { e.burn += 2; fx(battle, { type: 'status', target: e, text: 'Burn +2' }); }
  }
  let draw = 5 + (battle.powers.includes('overgrowth') ? 1 : 0);
  if (first && hasRelic(run, 'pilgrimBoots')) draw += 1;
  drawCards(run, battle, draw);
  fx(battle, { type: 'turn' });
}

export function healHero(run, battle, amount) {
  const healed = Math.min(amount, run.maxHp - run.hp);
  run.hp += healed;
  if (battle && healed > 0) { fx(battle, { type: 'heal', target: 'hero', amount: healed }); log(battle, `You recover ${healed} HP.`); }
  return healed;
}

function hurtHero(run, battle, amount, source, piercing = false) {
  let remaining = amount;
  if (!piercing && battle.heroBlock > 0) {
    const blocked = Math.min(battle.heroBlock, remaining);
    battle.heroBlock -= blocked;
    remaining -= blocked;
    if (blocked > 0) fx(battle, { type: 'blocked', target: 'hero', amount: blocked });
  }
  if (remaining > 0) {
    run.hp -= remaining;
    fx(battle, { type: 'hurt', target: 'hero', amount: remaining });
    log(battle, `${source} deals ${remaining} damage to you.`);
  } else if (amount > 0) {
    log(battle, `Your Block absorbs ${source}.`);
  }
  return remaining;
}

function checkHeroDeath(run, battle) {
  if (run.hp > 0) return false;
  if (hasRelic(run, 'secondWind') && !run.secondWindUsed) {
    run.secondWindUsed = true;
    run.hp = 10;
    log(battle, 'Second Wind! The Covenant refuses to let you fall.');
    fx(battle, { type: 'heal', target: 'hero', amount: 10 });
    return false;
  }
  run.hp = 0;
  battle.over = 'lost';
  run.over = 'lost';
  return true;
}

function damageEnemy(run, battle, enemy, base, opts = {}) {
  if (enemy.dead) return 0;
  let amount = base;
  if (!opts.raw) {
    amount += battle.heroStr;
    if (battle.heroWeaken > 0) amount = Math.floor(amount * 0.75);
    if (enemy.vuln > 0) amount = Math.floor(amount * 1.5);
  }
  amount = Math.max(0, amount);
  let remaining = amount;
  if (enemy.block > 0) {
    const blocked = Math.min(enemy.block, remaining);
    enemy.block -= blocked;
    remaining -= blocked;
    if (blocked > 0) fx(battle, { type: 'blocked', target: enemy, amount: blocked });
  }
  if (remaining > 0) {
    enemy.hp -= remaining;
    fx(battle, { type: 'hit', target: enemy, amount: remaining, big: remaining >= 14 });
    log(battle, `${enemy.name} takes ${remaining} damage.`);
  } else if (amount > 0) {
    log(battle, `${enemy.name}'s Block absorbs the blow.`);
  }
  if (enemy.hp <= 0 && !enemy.dead) {
    enemy.hp = 0;
    enemy.dead = true;
    run.kills++;
    fx(battle, { type: 'death', target: enemy });
    log(battle, `${enemy.name} is unmade.`);
    if (hasRelic(run, 'vampireFang')) healHero(run, battle, 2);
    if (opts.healOnKill) healHero(run, battle, opts.healOnKill);
    if (battle.enemies.every((e) => e.dead)) battle.over = 'won';
  }
  return remaining;
}

export function playCard(run, battle, handIndex, targetIndex) {
  if (battle.over) return { ok: false, reason: 'The battle is over.' };
  const inst = battle.hand[handIndex];
  if (!inst) return { ok: false, reason: 'No such card.' };
  const card = CARD_BY_ID[inst.id];
  if (card.cost > battle.energy) return { ok: false, reason: 'Not enough Energy.' };
  const alive = battle.enemies.filter((e) => !e.dead);
  let target = null;
  if (card.target === 'enemy') {
    target = battle.enemies[targetIndex];
    if (!target || target.dead) target = alive[0];
    if (!target) return { ok: false, reason: 'No target.' };
  }
  battle.energy -= card.cost;
  battle.hand.splice(handIndex, 1);
  run.cardsPlayed++;
  const fxDef = cardFx(card, inst.up);
  fx(battle, { type: 'play', card: inst, suit: card.suit });
  log(battle, `You play ${card.name}${inst.up ? '+' : ''}.`);

  const targets = card.target === 'all' ? alive : target ? [target] : [];
  if (fxDef.dmg) {
    const hits = fxDef.hits || 1;
    for (let h = 0; h < hits; h++) {
      for (const t of targets) {
        let base = fxDef.dmg;
        if (fxDef.bonusVsBurning && t.burn > 0) base += fxDef.bonusVsBurning;
        if (fxDef.dmgPerBlock) base += Math.floor(battle.heroBlock * fxDef.dmgPerBlock);
        damageEnemy(run, battle, t, base, { healOnKill: fxDef.healOnKill });
      }
    }
  }
  for (const t of targets) {
    if (t.dead) continue;
    if (fxDef.burn) { t.burn += fxDef.burn; fx(battle, { type: 'status', target: t, text: `Burn +${fxDef.burn}` }); }
    if (fxDef.weaken) { t.weaken += fxDef.weaken; fx(battle, { type: 'status', target: t, text: `Weak +${fxDef.weaken}` }); }
    if (fxDef.vuln) { t.vuln += fxDef.vuln; fx(battle, { type: 'status', target: t, text: `Vuln +${fxDef.vuln}` }); }
  }
  if (fxDef.block) { battle.heroBlock += fxDef.block; fx(battle, { type: 'block', target: 'hero', amount: fxDef.block }); }
  if (fxDef.thorns) { battle.thorns += fxDef.thorns; fx(battle, { type: 'status', target: 'hero', text: `Thorns ${battle.thorns}` }); }
  if (fxDef.strength) { battle.heroStr += fxDef.strength; fx(battle, { type: 'status', target: 'hero', text: `Str +${fxDef.strength}` }); }
  if (fxDef.regen) battle.heroRegen += fxDef.regen;
  if (fxDef.heal) healHero(run, battle, fxDef.heal);
  if (fxDef.energy) battle.energy += fxDef.energy;
  if (fxDef.power && !battle.powers.includes(fxDef.power)) battle.powers.push(fxDef.power);
  if (fxDef.selfHarm) { hurtHero(run, battle, fxDef.selfHarm, card.name, true); checkHeroDeath(run, battle); }
  if (fxDef.draw) drawCards(run, battle, fxDef.draw);

  if (card.type === 'power' || fxDef.exhaust) battle.exhaust.push(inst);
  else battle.discard.push(inst);
  return { ok: true };
}

export function drinkPotion(run, battle, potionIndex) {
  const id = run.potions[potionIndex];
  if (!id || battle.over) return { ok: false };
  run.potions.splice(potionIndex, 1);
  const mult = hasRelic(run, 'alchemistBelt') ? 2 : 1;
  fx(battle, { type: 'potion' });
  const alive = battle.enemies.filter((e) => !e.dead);
  switch (id) {
    case 'fire': if (alive.length) damageEnemy(run, battle, run.rng.pick(alive), 14 * mult, { raw: true }); break;
    case 'iron': battle.heroBlock += 14 * mult; fx(battle, { type: 'block', target: 'hero', amount: 14 * mult }); break;
    case 'swift': battle.energy += 2 * mult; drawCards(run, battle, 2 * mult); break;
    case 'mending': healHero(run, battle, 12 * mult); break;
    case 'fury': battle.heroStr += 2 * mult; fx(battle, { type: 'status', target: 'hero', text: `Str +${2 * mult}` }); break;
    case 'venom': for (const e of alive) { e.weaken += 3 * mult; e.vuln += 2 * mult; fx(battle, { type: 'status', target: e, text: 'Cursed' }); } break;
  }
  log(battle, 'You drink a draught.');
  return { ok: true };
}

export function endTurn(run, battle) {
  if (battle.over) return;
  battle.discard.push(...battle.hand);
  battle.hand = [];
  if (battle.heroWeaken > 0) battle.heroWeaken--;
  if (battle.heroVuln > 0) battle.heroVuln--;
  const diff = DIFFICULTIES[run.difficulty];

  for (const enemy of battle.enemies) {
    if (enemy.dead || battle.over) continue;
    if (enemy.burn > 0) {
      const burnDmg = enemy.burn;
      enemy.burn = Math.max(0, enemy.burn - 1);
      fx(battle, { type: 'burn', target: enemy, amount: burnDmg });
      log(battle, `${enemy.name} burns for ${burnDmg}.`);
      enemy.hp -= burnDmg;
      if (enemy.hp <= 0) {
        enemy.hp = 0; enemy.dead = true; run.kills++;
        fx(battle, { type: 'death', target: enemy });
        log(battle, `${enemy.name} crumbles to ash.`);
        if (hasRelic(run, 'vampireFang')) healHero(run, battle, 2);
        if (battle.enemies.every((e) => e.dead)) battle.over = 'won';
        continue;
      }
    }
    enemy.block = 0;
    const move = enemy.intent;
    fx(battle, { type: 'enemyAct', target: enemy, kind: move.kind });
    if (move.kind === 'attack') {
      const hits = move.hits || 1;
      for (let h = 0; h < hits; h++) {
        let dmg = move.dmg + enemy.str + diff.enemyDmg;
        if (enemy.weaken > 0) dmg = Math.floor(dmg * 0.75);
        if (battle.heroVuln > 0) dmg = Math.floor(dmg * 1.5);
        hurtHero(run, battle, Math.max(0, dmg), enemy.name);
        if (battle.thorns > 0 && !enemy.dead) damageEnemy(run, battle, enemy, battle.thorns, { raw: true });
        if (checkHeroDeath(run, battle)) return;
        if (battle.over) return;
      }
    } else if (move.kind === 'defend') {
      enemy.block += move.block;
      fx(battle, { type: 'block', target: enemy, amount: move.block });
      log(battle, `${enemy.name} braces behind ${move.block} Block.`);
    } else if (move.kind === 'buff') {
      enemy.str += move.str;
      fx(battle, { type: 'status', target: enemy, text: `Str +${move.str}` });
      log(battle, `${enemy.name} grows stronger.`);
    } else if (move.kind === 'mend') {
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + move.heal);
      fx(battle, { type: 'heal', target: enemy, amount: move.heal });
      log(battle, `${enemy.name} knits itself back together.`);
    } else if (move.kind === 'curse') {
      if (move.status === 'burn') battle.heroBurn += move.amt;
      if (move.status === 'weaken') battle.heroWeaken += move.amt;
      if (move.status === 'vuln') battle.heroVuln += move.amt;
      fx(battle, { type: 'status', target: 'hero', text: `${move.status} +${move.amt}` });
      log(battle, `${enemy.name} curses you (${move.amt} ${move.status}).`);
    }
    if (enemy.weaken > 0) enemy.weaken--;
    if (enemy.vuln > 0) enemy.vuln--;
    if (!enemy.dead) chooseIntent(run, enemy);
  }
  if (!battle.over) beginPlayerTurn(run, battle);
}

// ---------- rewards, shop, events ----------
export function rollCardChoices(run, count, rareBoost = 0) {
  const choices = [];
  let guard = 0;
  while (choices.length < count && guard++ < 60) {
    const roll = run.rng.next();
    const rarity = roll < 0.08 + rareBoost ? 'rare' : roll < 0.38 + rareBoost ? 'uncommon' : 'common';
    const pool = REWARD_POOL.filter((c) => c.rarity === rarity && !choices.includes(c.id));
    if (pool.length) choices.push(run.rng.pick(pool).id);
  }
  return choices;
}

export function unownedRelic(run) {
  const pool = RELICS.filter((r) => !run.relics.includes(r.id));
  return pool.length ? run.rng.pick(pool).id : null;
}

export function battleRewards(run, battle) {
  const kind = battle.kind;
  let gold = kind === 'boss' ? 0 : kind === 'gate' ? run.rng.int(45, 60)
    : kind === 'elite' ? run.rng.int(30, 45) : run.rng.int(12, 22);
  if (hasRelic(run, 'gildedScale')) gold = Math.round(gold * 1.25);
  return {
    gold,
    cards: kind === 'boss' ? [] : rollCardChoices(run, 3, kind === 'elite' || kind === 'gate' ? 0.17 : 0),
    potion: kind !== 'boss' && run.potions.length < 3 && run.rng.chance(0.4) ? run.rng.pick(POTIONS).id : null,
    relic: kind === 'elite' || kind === 'gate' ? unownedRelic(run) : null,
  };
}

export function shopStock(run) {
  const discount = hasRelic(run, 'merchantSeal') ? 0.75 : 1;
  const price = (base) => Math.max(1, Math.round(base * discount));
  const cards = rollCardChoices(run, 4, 0.1).map((id) => ({
    id, price: price({ common: 48, uncommon: 78, rare: 145 }[CARD_BY_ID[id].rarity] + run.rng.int(-6, 8)), sold: false,
  }));
  const relicId = unownedRelic(run);
  return {
    cards,
    relic: relicId ? { id: relicId, price: price(165), sold: false } : null,
    potion: { id: run.rng.pick(POTIONS).id, price: price(52), sold: false },
    removePrice: price(run.removeCost),
  };
}

export const EVENTS = [
  {
    id: 'shrine', title: 'Shrine of the First Ember',
    text: 'A bowl of coals that has burned since the Covenant was founded. Pilgrims leave offerings; the fire leaves marks.',
    choices: [
      { label: 'Offer 40 gold', hint: 'Gain a relic', can: (run) => run.gold >= 40,
        apply: (run) => { run.gold -= 40; const r = unownedRelic(run); if (r) run.relics.push(r); return r ? 'The coals flare — a relic rises from the ash.' : 'The coals accept your gold in silence.'; } },
      { label: 'Warm your hands', hint: 'Heal 14 HP', can: () => true,
        apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 14); return 'Warmth seeps into old wounds.'; } },
      { label: 'Take a coal', hint: 'Lose 6 HP, gain a rare card', can: (run) => run.hp > 6,
        apply: (run) => { run.hp -= 6; const id = rollCardChoices(run, 1, 0.92)[0]; run.deck.push(makeCard(id)); return `It burns a new technique into your deck: ${CARD_BY_ID[id].name}.`; } },
    ],
  },
  {
    id: 'gambler', title: 'The Ash Gambler',
    text: 'A figure of cinders shuffles three cups. "Double or ash, Warden. The tower loves a wager."',
    choices: [
      { label: 'Wager 50 gold', hint: '50%: win 110 gold', can: (run) => run.gold >= 50,
        apply: (run) => { run.gold -= 50; if (run.rng.chance(0.5)) { run.gold += 110; return 'The cup lifts on a pile of gold. The gambler bows.'; } return 'Ash. Only ash. The gambler shrugs.'; } },
      { label: 'Wager blood', hint: 'Lose 8 HP, gain a potion and 30 gold', can: (run) => run.hp > 8,
        apply: (run) => { run.hp -= 8; run.gold += 30; if (run.potions.length < 3) run.potions.push(run.rng.pick(POTIONS).id); return 'It drinks deep and pays in kind.'; } },
      { label: 'Walk away', hint: 'Nothing happens', can: () => true,
        apply: () => 'The cups keep shuffling behind you.' },
    ],
  },
  {
    id: 'library', title: 'The Drowned Library',
    text: 'Shelves of sodden tomes. One book is dry, and it is humming your name in a voice like turning pages.',
    choices: [
      { label: 'Read the dry book', hint: 'Upgrade a random card', can: (run) => run.deck.some((c) => !c.up),
        apply: (run) => { const pool = run.deck.filter((c) => !c.up); const c = run.rng.pick(pool); c.up = true; return `${CARD_BY_ID[c.id].name} is rewritten, sharper.`; } },
      { label: 'Tear out a page', hint: 'Remove a random starter card', can: (run) => run.deck.length > 6,
        apply: (run) => { const idx = run.deck.findIndex((c) => CARD_BY_ID[c.id].rarity === 'starter'); const gone = idx >= 0 ? run.deck.splice(idx, 1)[0] : run.deck.splice(run.rng.int(0, run.deck.length - 1), 1)[0]; return `${CARD_BY_ID[gone.id].name} is forgotten. Your deck is leaner.`; } },
      { label: 'Rest among the stacks', hint: 'Heal 10 HP', can: () => true,
        apply: (run) => { run.hp = Math.min(run.maxHp, run.hp + 10); return 'You dream of rain on a roof that no longer exists.'; } },
    ],
  },
  {
    id: 'forge', title: 'The Orphan Forge',
    text: 'A forge with no smith, bellows breathing on their own. Your blade hand itches.',
    choices: [
      { label: 'Feed it a card', hint: 'Remove a card, gain 2 Strength next battle... permanently as a relic', can: (run) => run.deck.length > 6,
        apply: (run) => { const idx = run.rng.int(0, run.deck.length - 1); const gone = run.deck.splice(idx, 1)[0]; if (!run.relics.includes('warDrum')) run.relics.push('warDrum'); return `The forge eats ${CARD_BY_ID[gone.id].name} and beats a war drum from its heart.`; } },
      { label: 'Temper your guard', hint: 'Gain 6 max HP', can: () => true,
        apply: (run) => { run.maxHp += 6; run.hp += 6; return 'You leave harder to kill than you arrived.'; } },
      { label: 'Quench and go', hint: 'Gain a potion', can: () => true,
        apply: (run) => { if (run.potions.length < 3) run.potions.push(run.rng.pick(POTIONS).id); return 'Steam, a vial, and onward.'; } },
    ],
  },
];

export function scoreRun(run, won) {
  return run.floorsCleared * 100 + run.kills * 25 + run.battlesWon * 60
    + run.gold + run.deck.length * 5 + (won ? 1000 + run.hp * 10 : 0);
}
