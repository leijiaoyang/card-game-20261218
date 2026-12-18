// ui.js — every screen of Emberfall Covenant: title, tower map, battle
// table, rewards, rest, shop, events, victory/defeat, plus help, pause and
// deck overlays. Rendering is string templates + one delegated click handler;
// battle effect events from engine.js become floating numbers, shakes, lunges
// and sounds after each render.

import {
  newRun, startBattle, playCard, endTurn, drinkPotion, reachableNodes, generateMap,
  battleRewards, shopStock, healHero, makeCard, scoreRun, EVENTS, DIFFICULTIES,
} from './engine.js';
import { CARD_BY_ID, SUITS, RELIC_BY_ID, POTION_BY_ID, describeCard, RARITY_LABEL, TYPE_LABEL } from './cards.js';
import { intentLabel, intentText, ACT_NAMES, ACT_FLAVOR } from './enemies.js';
import { cardArt, enemyArt, heroArt, relicArt, potionArt, NODE_GLYPHS, NODE_LABELS } from './art.js';
import { sfx, isMuted, setMuted, startAmbience } from './audio.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function loadRecords() {
  try { return JSON.parse(localStorage.getItem('emberfall-records')) || {}; } catch (e) { return {}; }
}
function saveRecords(r) {
  try { localStorage.setItem('emberfall-records', JSON.stringify(r)); } catch (e) { /* ignore */ }
}

export function createApp(root) {
  const app = {
    screen: 'title', run: null, battle: null, reward: null, shop: null,
    event: null, eventResult: null, overlay: null, targeting: null,
    pickMode: null, difficulty: 'warden', seedInput: '', toast: null,
    records: loadRecords(), recorded: false, treasure: null,
  };

  // ---------- shared fragments ----------
  function cardHtml(inst, opts = {}) {
    const card = CARD_BY_ID[inst.id];
    const suit = SUITS[card.suit];
    const playable = opts.playable !== false;
    const afford = opts.energy === undefined || card.cost <= opts.energy;
    const cls = ['card', `suit-${card.suit}`, `rarity-${card.rarity}`,
      playable ? 'playable' : '', afford ? '' : 'unaffordable',
      opts.selected ? 'selected' : '', opts.justDrew ? 'just-drew' : ''].join(' ');
    const style = opts.style ? ` style="${opts.style}"` : '';
    const data = opts.data ? ` ${opts.data}` : '';
    return `<button class="${cls}"${style}${data} aria-label="${esc(card.name)}">
      <span class="card-cost" title="Energy cost">${card.cost}</span>
      <span class="card-name">${esc(card.name)}${inst.up ? '+' : ''}</span>
      <span class="card-art">${cardArt(card.art, suit)}</span>
      <span class="card-meta"><span class="suit-glyph" style="color:${suit.color}">${suit.glyph}</span>
        ${suit.name} ${TYPE_LABEL[card.type]} · ${RARITY_LABEL[card.rarity]}</span>
      <span class="card-text">${esc(describeCard(card, inst.up))}</span>
      ${opts.price !== undefined ? `<span class="card-price">◉ ${opts.price} gold</span>` : ''}
      ${opts.keyHint ? `<span class="card-key">${opts.keyHint}</span>` : ''}
    </button>`;
  }

  function statusChips(battle, who) {
    const chips = [];
    const add = (icon, label, n, cls) => { if (n > 0) chips.push(`<span class="chip ${cls}" title="${label}">${icon} ${n}</span>`); };
    if (who === 'hero') {
      add('🛡', 'Block', battle.heroBlock, 'chip-block');
      add('⬆', 'Strength', battle.heroStr, 'chip-str');
      add('🔥', 'Burn', battle.heroBurn, 'chip-burn');
      add('↓', 'Weak', battle.heroWeaken, 'chip-weak');
      add('◎', 'Vulnerable', battle.heroVuln, 'chip-vuln');
      add('✚', 'Regen', battle.heroRegen, 'chip-regen');
      add('🌵', 'Thorns', battle.thorns, 'chip-thorns');
    } else {
      add('🛡', 'Block', who.block, 'chip-block');
      add('⬆', 'Strength', who.str, 'chip-str');
      add('🔥', 'Burn', who.burn, 'chip-burn');
      add('↓', 'Weak', who.weaken, 'chip-weak');
      add('◎', 'Vulnerable', who.vuln, 'chip-vuln');
    }
    return chips.length ? `<div class="chips">${chips.join('')}</div>` : '';
  }

  function hpBar(hp, maxHp, cls = '') {
    const pct = Math.max(0, Math.min(100, (hp / maxHp) * 100));
    return `<div class="hpbar ${cls}"><div class="hpfill" style="width:${pct}%"></div>
      <span class="hptext">♥ ${hp} / ${maxHp}</span></div>`;
  }

  function topBar() {
    const run = app.run;
    if (!run) return '';
    const relics = run.relics.map((id) =>
      `<span class="relic-icon" title="${esc(RELIC_BY_ID[id].name)} — ${esc(RELIC_BY_ID[id].text)}">${relicArt(RELIC_BY_ID[id].art)}</span>`).join('');
    const potions = run.potions.map((id, i) => {
      const p = POTION_BY_ID[id];
      const usable = app.screen === 'battle' && app.battle && !app.battle.over;
      return `<button class="potion-icon" data-action="potion" data-i="${i}" ${usable ? '' : 'disabled'}
        title="${esc(p.name)} — ${esc(p.text)}${usable ? ' (click to drink)' : ''}">${potionArt(p.color)}</button>`;
    }).join('');
    return `<header id="topbar">
      <span class="brand">◆ EMBERFALL</span>
      <span class="stat" title="Health">♥ ${run.hp}/${run.maxHp}</span>
      <span class="stat gold" title="Gold">◉ ${run.gold}</span>
      <span class="stat" title="Where you are">${ACT_NAMES[run.act - 1].split('—')[0]}· Floor ${run.floorsCleared + 1}</span>
      <span class="relics">${relics}</span>
      <span class="potions">${potions}</span>
      <span class="spacer"></span>
      <button class="bar-btn" data-action="deck" title="View deck (D)">🂠 Deck ${run.deck.length}</button>
      <button class="bar-btn" data-action="help" title="Help (H)">? Help</button>
      <button class="bar-btn" data-action="mute" title="Mute (M)">${isMuted() ? '🔇' : '🔊'}</button>
      <button class="bar-btn" data-action="pause" title="Pause (Esc)">❚❚</button>
    </header>`;
  }

  // ---------- screens ----------
  function titleScreen() {
    const r = app.records;
    const diffs = Object.entries(DIFFICULTIES).map(([key, d]) =>
      `<button class="diff-card ${app.difficulty === key ? 'chosen' : ''}" data-action="difficulty" data-i="${key}">
        <strong>${d.name}</strong><span>${d.blurb}</span></button>`).join('');
    const recordLine = r.runs
      ? `<p class="records">Runs ${r.runs} · Crowns claimed ${r.wins || 0} · Best score ${r.bestScore || 0} · Deepest floor ${r.deepest || 0}</p>`
      : '<p class="records">No climbs recorded yet. The tower is patient.</p>';
    return `<section class="screen title-screen">
      <div class="embers" aria-hidden="true">${'<i></i>'.repeat(26)}</div>
      <div class="title-hero">${heroArt()}</div>
      <h1 class="game-title">EMBERFALL<br><span>COVENANT</span></h1>
      <p class="tagline">A deck-building card battler. Climb three acts of the ashen tower,
        draft your deck card by card, and burn the Hollow King off his throne.</p>
      <div class="diff-row">${diffs}</div>
      <div class="title-actions">
        <input id="seed-input" type="text" maxlength="24" placeholder="Seed (optional)"
          value="${esc(app.seedInput)}" aria-label="Run seed">
        <button class="btn primary big" data-action="start">▶ Begin the climb</button>
        <button class="btn big" data-action="help">How to play</button>
      </div>
      ${recordLine}
      <p class="controls-hint">Mouse or keys 1–9 play cards · E ends turn · H help · M mute · Esc pause</p>
    </section>`;
  }

  function mapScreen() {
    const run = app.run;
    const reachable = new Set(reachableNodes(run).map((n) => `${n.row},${n.col}`));
    const W = 640, rowH = 78, colX = [150, 320, 490];
    const y = (row) => 512 - row * rowH;
    let edges = '';
    for (const row of run.map.rows) for (const node of row) {
      if (!node) continue;
      for (const c of node.edges) {
        const live = run.pos && run.pos.row === node.row && run.pos.col === node.col;
        edges += `<line x1="${colX[node.col]}" y1="${y(node.row)}" x2="${colX[c]}" y2="${y(node.row + 1)}"
          class="map-edge ${live ? 'live' : ''}"/>`;
      }
    }
    let nodes = '';
    for (const row of run.map.rows) for (const node of row) {
      if (!node) continue;
      const key = `${node.row},${node.col}`;
      const isHere = run.pos && run.pos.row === node.row && run.pos.col === node.col;
      const can = reachable.has(key);
      nodes += `<button class="map-node node-${node.type} ${can ? 'reachable' : ''} ${run.visited.has(key) ? 'visited' : ''} ${isHere ? 'here' : ''}"
        style="left:${colX[node.col] - 31}px;top:${y(node.row) - 31}px"
        data-action="node" data-r="${node.row}" data-c="${node.col}" ${can ? '' : 'disabled'}
        title="${NODE_LABELS[node.type]}">
        <span class="node-glyph">${NODE_GLYPHS[node.type]}</span>
        <span class="node-label">${NODE_LABELS[node.type]}</span></button>`;
    }
    return `<section class="screen map-screen">
      <h2 class="screen-title">${ACT_NAMES[run.act - 1]}</h2>
      <p class="flavor">${ACT_FLAVOR[run.act - 1]}</p>
      <div class="map-board" style="width:${W}px;height:560px">
        <svg class="map-edges" width="${W}" height="560">${edges}</svg>${nodes}
      </div>
      <p class="hint">Choose a glowing node. ⚔ battle · ☠ elite (relic!) · 🔥 rest · ⚖ shop · ? mystery · ✦ treasure</p>
    </section>`;
  }

  function battleScreen() {
    const run = app.run, b = app.battle;
    const enemies = b.enemies.map((e, i) => {
      if (e.dead) return `<div class="enemy dead" data-fx="e${i}"><div class="enemy-art">${enemyArt(e.art, e.hue)}</div>
        <div class="enemy-name">${esc(e.name)}</div><div class="slain">UNMADE</div></div>`;
      const targetable = app.targeting !== null;
      return `<button class="enemy ${targetable ? 'targetable' : ''}" data-action="enemy" data-i="${i}" data-fx="e${i}"
          title="${esc(intentText(e.intent, e.name))}">
        <span class="intent intent-${e.intent.kind}">${intentLabel(e.intent, e.str)}</span>
        <span class="enemy-art">${enemyArt(e.art, e.hue)}</span>
        <span class="enemy-name">${esc(e.name)}</span>
        ${hpBar(e.hp, e.maxHp)}
        ${statusChips(b, e)}
      </button>`;
    }).join('');
    const n = b.hand.length;
    const hand = b.hand.map((inst, i) => {
      const rot = (i - (n - 1) / 2) * 3.2;
      const lift = Math.abs(i - (n - 1) / 2) * 7;
      return cardHtml(inst, {
        energy: b.energy, selected: app.targeting === i,
        justDrew: b.justDrew.has(inst.uid),
        style: `--rot:${rot}deg;--lift:${lift}px;animation-delay:${i * 70}ms;z-index:${i + 1}`,
        data: `data-action="card" data-i="${i}"`,
        keyHint: i < 9 ? String(i + 1) : '',
      });
    }).join('');
    const logLines = b.log.slice(-6).map((l) => `<div>${esc(l)}</div>`).join('');
    return `<section class="screen battle-screen ${app.targeting !== null ? 'targeting' : ''}">
      <div class="battle-stage">
        <div class="hero-side" data-fx="hero">
          <div class="hero-art">${heroArt()}</div>
          <div class="enemy-name">The Warden</div>
          ${hpBar(run.hp, run.maxHp, 'hero-hp')}
          ${statusChips(b, 'hero')}
          ${b.powers.length ? `<div class="powers">${b.powers.map((p) => `<span class="chip chip-power" title="Power">${p}</span>`).join('')}</div>` : ''}
        </div>
        <div class="enemies">${enemies}</div>
        <div class="battle-log">${logLines}</div>
      </div>
      <div class="battle-controls">
        <div class="pile" title="Draw pile">🂠<strong>${b.draw.length}</strong><span>draw</span></div>
        <div class="energy-orb" title="Energy"><strong>${b.energy}</strong><span>/ ${b.maxEnergy}</span></div>
        <div class="turn-label">Turn ${b.turn}${app.targeting !== null ? ' — choose a target (Esc cancels)' : ''}</div>
        <button class="btn primary end-turn" data-action="end-turn" ${b.over ? 'disabled' : ''}>End Turn ⏎</button>
        <div class="pile" title="Discard pile">♻<strong>${b.discard.length}</strong><span>discard</span></div>
        <div class="pile" title="Exhausted cards">✦<strong>${b.exhaust.length}</strong><span>exhaust</span></div>
      </div>
      <div class="hand">${hand || '<p class="empty-hand">No cards in hand.</p>'}</div>
    </section>`;
  }

  function rewardScreen() {
    const r = app.reward;
    const spoils = [];
    if (r.gold) spoils.push(`<span class="spoil">◉ ${r.gold} gold</span>`);
    if (r.potion) spoils.push(`<span class="spoil">${potionArt(POTION_BY_ID[r.potion].color)} ${POTION_BY_ID[r.potion].name}</span>`);
    if (r.relic) spoils.push(`<span class="spoil relic-spoil">${relicArt(RELIC_BY_ID[r.relic].art)}
      <span><strong>${RELIC_BY_ID[r.relic].name}</strong><small>${RELIC_BY_ID[r.relic].text}</small></span></span>`);
    const choices = r.cards.map((id, i) =>
      cardHtml({ uid: -1 - i, id, up: false }, { data: `data-action="reward-card" data-i="${i}"` })).join('');
    return `<section class="screen reward-screen">
      <h2 class="screen-title">Victory</h2>
      <p class="flavor">The ash settles. Spoils of the climb:</p>
      <div class="spoils">${spoils.join('') || '<span class="spoil">Only glory.</span>'}</div>
      ${r.cards.length ? `<h3 class="sub-title">Choose a card for your deck</h3>
        <div class="choice-row">${choices}</div>
        <button class="btn" data-action="reward-skip">Skip — keep the deck lean</button>` : `
        <button class="btn primary big" data-action="reward-skip">Continue the climb</button>`}
    </section>`;
  }

  function restScreen() {
    const run = app.run;
    const heal = Math.round(run.maxHp * 0.3);
    return `<section class="screen rest-screen">
      <h2 class="screen-title">🔥 Rest Site</h2>
      <p class="flavor">A fire that asks nothing. Mend, or sharpen.</p>
      <div class="choice-cards">
        <button class="big-choice" data-action="rest-heal"><strong>Rest</strong>
          <span>Heal ${heal} HP (30% of max)</span><small>♥ ${run.hp}/${run.maxHp}</small></button>
        <button class="big-choice" data-action="rest-upgrade"><strong>Sharpen</strong>
          <span>Upgrade a card in your deck</span><small>Upgraded cards hit harder</small></button>
      </div>
    </section>`;
  }

  function shopScreen() {
    const run = app.run, shop = app.shop;
    const cards = shop.cards.map((item, i) => item.sold
      ? '<div class="sold-slot">SOLD</div>'
      : cardHtml({ uid: -50 - i, id: item.id, up: false },
          { price: item.price, data: `data-action="buy-card" data-i="${i}"`,
            playable: run.gold >= item.price })).join('');
    const relic = shop.relic && !shop.relic.sold
      ? `<button class="shop-item" data-action="buy-relic" ${run.gold >= shop.relic.price ? '' : 'disabled'}>
          ${relicArt(RELIC_BY_ID[shop.relic.id].art)}<strong>${RELIC_BY_ID[shop.relic.id].name}</strong>
          <span>${RELIC_BY_ID[shop.relic.id].text}</span><em>◉ ${shop.relic.price}</em></button>`
      : '<div class="sold-slot">SOLD</div>';
    const potion = !shop.potion.sold
      ? `<button class="shop-item" data-action="buy-potion" ${run.gold >= shop.potion.price ? '' : 'disabled'}>
          ${potionArt(POTION_BY_ID[shop.potion.id].color)}<strong>${POTION_BY_ID[shop.potion.id].name}</strong>
          <span>${POTION_BY_ID[shop.potion.id].text}</span><em>◉ ${shop.potion.price}</em></button>`
      : '<div class="sold-slot">SOLD</div>';
    return `<section class="screen shop-screen">
      <h2 class="screen-title">⚖ The Ash Merchant</h2>
      <p class="flavor">"Gold is just ash that learned to shine. Spend it before the King does."</p>
      <div class="choice-row shop-cards">${cards}</div>
      <div class="shop-row">${relic}${potion}
        <button class="shop-item" data-action="buy-remove" ${run.gold >= shop.removePrice && run.deck.length > 5 ? '' : 'disabled'}>
          <span class="shop-glyph">✂</span><strong>Forget a card</strong>
          <span>Remove one card from your deck</span><em>◉ ${shop.removePrice}</em></button>
      </div>
      <button class="btn primary big" data-action="leave-shop">Leave the shop</button>
    </section>`;
  }

  function eventScreen() {
    const ev = app.event, run = app.run;
    if (app.eventResult) {
      return `<section class="screen event-screen">
        <h2 class="screen-title">${esc(ev.title)}</h2>
        <p class="flavor">${esc(app.eventResult)}</p>
        <button class="btn primary big" data-action="event-done">Climb on</button></section>`;
    }
    const choices = ev.choices.map((ch, i) =>
      `<button class="big-choice" data-action="event-choice" data-i="${i}" ${ch.can(run) ? '' : 'disabled'}>
        <strong>${esc(ch.label)}</strong><span>${esc(ch.hint)}</span></button>`).join('');
    return `<section class="screen event-screen">
      <h2 class="screen-title">${esc(ev.title)}</h2>
      <p class="flavor">${esc(ev.text)}</p>
      <div class="choice-cards">${choices}</div>
    </section>`;
  }

  function treasureScreen() {
    const t = app.treasure;
    return `<section class="screen reward-screen">
      <h2 class="screen-title">✦ A Forgotten Cache</h2>
      <p class="flavor">Someone climbed this far and left in a hurry.</p>
      <div class="spoils">
        <span class="spoil">◉ ${t.gold} gold</span>
        ${t.relic ? `<span class="spoil relic-spoil">${relicArt(RELIC_BY_ID[t.relic].art)}
          <span><strong>${RELIC_BY_ID[t.relic].name}</strong><small>${RELIC_BY_ID[t.relic].text}</small></span></span>` : ''}
        ${t.potion ? `<span class="spoil">${potionArt(POTION_BY_ID[t.potion].color)} ${POTION_BY_ID[t.potion].name}</span>` : ''}
      </div>
      <button class="btn primary big" data-action="treasure-done">Take it and climb</button>
    </section>`;
  }

  function endScreen(won) {
    const run = app.run;
    const score = scoreRun(run, won);
    return `<section class="screen end-screen ${won ? 'victory' : 'defeat'}">
      <div class="embers" aria-hidden="true">${'<i></i>'.repeat(20)}</div>
      <h2 class="end-title">${won ? '♛ THE CROWN IS ASH' : '☠ THE TOWER KEEPS YOU'}</h2>
      <p class="flavor">${won
        ? 'The Hollow King folds like a burnt letter. Dawn, for the first time in a century, falls downward.'
        : 'Your ember joins the others drifting up the stair. Another Warden will come.'}</p>
      <div class="stats-grid">
        <div><strong>${score}</strong><span>Score</span></div>
        <div><strong>${run.floorsCleared}</strong><span>Floors cleared</span></div>
        <div><strong>${run.kills}</strong><span>Foes unmade</span></div>
        <div><strong>${run.battlesWon}</strong><span>Battles won</span></div>
        <div><strong>${run.cardsPlayed}</strong><span>Cards played</span></div>
        <div><strong>${run.deck.length}</strong><span>Deck size</span></div>
        <div><strong>${run.relics.length}</strong><span>Relics</span></div>
        <div><strong>${esc(run.seedText)}</strong><span>Seed</span></div>
      </div>
      <div class="title-actions">
        <button class="btn primary big" data-action="again">▶ Climb again</button>
        <button class="btn big" data-action="to-title">Title screen</button>
      </div>
    </section>`;
  }

  // ---------- overlays ----------
  function helpOverlay() {
    return `<div class="overlay"><div class="panel help-panel">
      <h2>How to play</h2>
      <p>You are the Warden. Climb <strong>3 acts</strong> of the ashen tower on the branching map,
      build your deck after every battle, and defeat <strong>The Hollow King</strong>.</p>
      <ul>
        <li><strong>Energy</strong> ◆ — cards cost energy; you refill to 3 each turn and draw 5 cards.</li>
        <li><strong>Block</strong> 🛡 — absorbs damage, then fades at the start of your turn.</li>
        <li><strong>Intents</strong> — the bubble over each enemy shows its next move. Block the big hits!</li>
        <li><strong>Burn</strong> 🔥 ticks at the start of the victim's turn. <strong>Weak</strong> ↓ deals 25% less.
          <strong>Vulnerable</strong> ◎ takes 50% more. <strong>Strength</strong> ⬆ adds damage to every hit.
          <strong>Regen</strong> ✚ heals each turn. <strong>Thorns</strong> 🌵 bites attackers back.</li>
        <li><strong>Suits</strong> — ◆ Ember burns, ⬟ Aegis guards, ❧ Verdant grows, ◉ Void tricks.</li>
        <li>Elites ☠ drop <strong>relics</strong>. Rest 🔥 to heal or upgrade. Shops ⚖ sell cards, relics,
          potions and forgetting. Potions are free to drink in battle — click one in the top bar.</li>
        <li>Keys: <strong>1–9</strong> play a card, <strong>E</strong> end turn, <strong>D</strong> deck,
          <strong>H</strong> help, <strong>M</strong> mute, <strong>Esc</strong> pause/cancel.</li>
      </ul>
      <button class="btn primary" data-action="close-overlay">Back to the climb</button>
    </div></div>`;
  }

  function pauseOverlay() {
    return `<div class="overlay"><div class="panel">
      <h2>Paused</h2>
      <p class="flavor">The ash holds its breath.</p>
      <div class="menu-col">
        <button class="btn primary" data-action="close-overlay">Resume</button>
        <button class="btn" data-action="help">How to play</button>
        <button class="btn" data-action="mute">${isMuted() ? '🔇 Unmute' : '🔊 Mute'}</button>
        <button class="btn" data-action="restart">Restart this seed</button>
        <button class="btn danger" data-action="to-title">Abandon run</button>
      </div>
    </div></div>`;
  }

  function deckOverlay() {
    const run = app.run;
    const mode = app.pickMode;
    const title = mode === 'upgrade' ? 'Choose a card to upgrade'
      : mode === 'remove' ? 'Choose a card to forget' : `Your deck (${run.deck.length})`;
    const sorted = run.deck.map((inst, i) => ({ inst, i }))
      .sort((a, b) => CARD_BY_ID[a.inst.id].cost - CARD_BY_ID[b.inst.id].cost
        || CARD_BY_ID[a.inst.id].name.localeCompare(CARD_BY_ID[b.inst.id].name));
    const cards = sorted.map(({ inst, i }) => cardHtml(inst, {
      data: mode ? `data-action="pick-card" data-i="${i}"` : '',
      playable: !!mode && (mode !== 'upgrade' || !inst.up),
    })).join('');
    return `<div class="overlay"><div class="panel deck-panel">
      <h2>${title}</h2>
      <div class="deck-grid">${cards}</div>
      <button class="btn" data-action="close-overlay">${mode ? 'Cancel' : 'Close'}</button>
    </div></div>`;
  }

  // ---------- rendering + effects ----------
  function render() {
    const screens = {
      title: titleScreen, map: mapScreen, battle: battleScreen, reward: rewardScreen,
      rest: restScreen, shop: shopScreen, event: eventScreen, treasure: treasureScreen,
      victory: () => endScreen(true), defeat: () => endScreen(false),
    };
    let html = (app.screen === 'title' ? '' : topBar()) + screens[app.screen]();
    if (app.overlay === 'help') html += helpOverlay();
    if (app.overlay === 'pause') html += pauseOverlay();
    if (app.overlay === 'deck') html += deckOverlay();
    if (app.toast) html += `<div class="toast">${esc(app.toast)}</div>`;
    root.innerHTML = html;
    const status = document.getElementById('status');
    if (status && app.battle) status.textContent = app.battle.log[app.battle.log.length - 1] || '';
    processFx();
  }

  function floater(targetEl, text, cls) {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = `floater ${cls}`;
    el.textContent = text;
    el.style.left = `${rect.left + rect.width / 2 + (Math.random() * 36 - 18)}px`;
    el.style.top = `${rect.top + rect.height * 0.32}px`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1150);
  }

  function burst(targetEl, color) {
    if (!targetEl) return;
    const rect = targetEl.getBoundingClientRect();
    for (let i = 0; i < 14; i++) {
      const p = document.createElement('div');
      p.className = 'particle';
      p.style.background = color;
      p.style.left = `${rect.left + rect.width / 2}px`;
      p.style.top = `${rect.top + rect.height / 2}px`;
      p.style.setProperty('--dx', `${Math.random() * 190 - 95}px`);
      p.style.setProperty('--dy', `${Math.random() * -150 - 10}px`);
      document.body.appendChild(p);
      setTimeout(() => p.remove(), 800);
    }
  }

  function processFx() {
    const b = app.battle;
    if (!b || !b.fx.length) return;
    const events = b.fx.splice(0, b.fx.length);
    const elFor = (target) => target === 'hero'
      ? root.querySelector('[data-fx="hero"]')
      : root.querySelector(`[data-fx="e${b.enemies.indexOf(target)}"]`);
    let delay = 0;
    for (const ev of events) {
      const at = delay;
      delay += ev.type === 'enemyAct' ? 130 : 60;
      setTimeout(() => {
        const el = ev.target ? elFor(ev.target) : null;
        switch (ev.type) {
          case 'play': sfx.playCard(); break;
          case 'hit':
            floater(el, `-${ev.amount}`, ev.big ? 'floater-big' : 'floater-dmg');
            if (el) { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
            burst(el, '#ff7a3c'); sfx.hit(ev.big); break;
          case 'hurt':
            floater(el, `-${ev.amount}`, 'floater-hurt');
            document.body.classList.remove('hurt-flash'); void document.body.offsetWidth;
            document.body.classList.add('hurt-flash'); sfx.hurt(); break;
          case 'blocked': floater(el, `🛡 ${ev.amount}`, 'floater-block'); sfx.block(); break;
          case 'block': floater(el, `+${ev.amount} 🛡`, 'floater-block'); sfx.block(); break;
          case 'heal': floater(el, `+${ev.amount} ♥`, 'floater-heal'); sfx.heal(); break;
          case 'burn': floater(el, `🔥 ${ev.amount}`, 'floater-burn'); sfx.burn(); break;
          case 'status': floater(el, ev.text, 'floater-status'); break;
          case 'death': burst(el, '#ffd94d'); sfx.death(); break;
          case 'enemyAct': if (el) { el.classList.remove('lunge'); void el.offsetWidth; el.classList.add('lunge'); } break;
          case 'potion': sfx.potion(); break;
          case 'turn': sfx.turn(); sfx.draw(); break;
        }
      }, at);
    }
  }

  function toast(message) {
    app.toast = message;
    render();
    setTimeout(() => { if (app.toast === message) { app.toast = null; render(); } }, 2200);
  }

  // ---------- run flow ----------
  function startRun(seedText) {
    const seed = seedText || `ember-${Math.floor(Math.random() * 99999)}`;
    app.run = newRun(seed, app.difficulty);
    app.battle = null; app.reward = null; app.overlay = null;
    app.targeting = null; app.recorded = false;
    app.screen = 'map';
    sfx.reward();
    render();
  }

  function finishNode() {
    const run = app.run;
    run.floorsCleared++;
    app.battle = null; app.reward = null; app.shop = null; app.event = null;
    app.eventResult = null; app.treasure = null; app.targeting = null;
    const node = run.map.rows[run.pos.row][run.pos.col];
    if (node.type === 'boss') return endRun(true);
    if (node.type === 'gate') {
      run.act++;
      run.map = generateMap(run.rng, run.act);
      healHero(run, null, Math.round(run.maxHp * 0.25));
      run.pos = null; run.visited = new Set();
      app.screen = 'map';
      toast(ACT_NAMES[run.act - 1]);
      render();
      return;
    }
    app.screen = 'map';
    render();
  }

  function endRun(won) {
    const run = app.run;
    run.over = won ? 'won' : 'lost';
    app.screen = won ? 'victory' : 'defeat';
    if (!app.recorded) {
      app.recorded = true;
      const r = app.records;
      r.runs = (r.runs || 0) + 1;
      if (won) r.wins = (r.wins || 0) + 1;
      r.bestScore = Math.max(r.bestScore || 0, scoreRun(run, won));
      r.deepest = Math.max(r.deepest || 0, run.floorsCleared);
      saveRecords(r);
    }
    if (won) sfx.victory(); else sfx.defeat();
    render();
  }

  function afterBattle() {
    const run = app.run, b = app.battle;
    if (b.over === 'lost') return endRun(false);
    run.battlesWon++;
    if (b.kind === 'boss') { run.floorsCleared++; return endRun(true); }
    app.reward = battleRewards(run, b);
    if (app.reward.gold) { run.gold += app.reward.gold; sfx.coin(); }
    if (app.reward.potion) run.potions.push(app.reward.potion);
    if (app.reward.relic) run.relics.push(app.reward.relic);
    app.screen = 'reward';
    sfx.reward();
    render();
  }

  function enterNode(node) {
    const run = app.run;
    run.pos = { row: node.row, col: node.col };
    run.visited.add(`${node.row},${node.col}`);
    sfx.click();
    if (node.type === 'battle' || node.type === 'elite' || node.type === 'gate' || node.type === 'boss') {
      app.battle = startBattle(run, node.type);
      app.screen = 'battle';
    } else if (node.type === 'rest') {
      app.screen = 'rest';
    } else if (node.type === 'shop') {
      app.shop = shopStock(run);
      app.screen = 'shop';
    } else if (node.type === 'event') {
      app.event = run.rng.pick(EVENTS);
      app.eventResult = null;
      app.screen = 'event';
    } else if (node.type === 'treasure') {
      const relic = run.relics.length < 10 && run.rng.chance(0.65)
        ? (() => { const pool = Object.keys(RELIC_BY_ID).filter((id) => !run.relics.includes(id));
            return pool.length ? run.rng.pick(pool) : null; })() : null;
      app.treasure = {
        gold: run.rng.int(35, 65), relic,
        potion: !relic && run.potions.length < 3 ? run.rng.pick(Object.keys(POTION_BY_ID)) : null,
      };
      run.gold += app.treasure.gold;
      if (relic) run.relics.push(relic);
      if (app.treasure.potion) run.potions.push(app.treasure.potion);
      app.screen = 'treasure';
      sfx.coin();
    }
    render();
  }

  function tryPlayCard(handIndex) {
    const b = app.battle;
    if (!b || b.over) return;
    const inst = b.hand[handIndex];
    if (!inst) return;
    const card = CARD_BY_ID[inst.id];
    if (card.cost > b.energy) { toast('Not enough Energy'); return; }
    const alive = b.enemies.filter((e) => !e.dead);
    if (card.target === 'enemy' && alive.length > 1 && app.targeting !== handIndex) {
      app.targeting = handIndex;
      sfx.click();
      render();
      return;
    }
    doPlay(handIndex, b.enemies.indexOf(alive[0]));
  }

  function doPlay(handIndex, targetIndex) {
    const result = playCard(app.run, app.battle, handIndex, targetIndex);
    app.targeting = null;
    if (!result.ok) { toast(result.reason); return; }
    render();
    if (app.battle.over) setTimeout(afterBattle, 900);
  }

  // ---------- input ----------
  const actions = {
    'difficulty': (el) => { app.difficulty = el.dataset.i; sfx.click(); render(); },
    'start': () => {
      startAmbience();
      const input = document.getElementById('seed-input');
      app.seedInput = input ? input.value.trim() : '';
      startRun(app.seedInput || null);
    },
    'again': () => startRun(null),
    'restart': () => { const seed = app.run.seedText; app.overlay = null; startRun(seed); },
    'to-title': () => { app.screen = 'title'; app.overlay = null; app.run = null; app.battle = null; render(); },
    'help': () => { app.overlay = 'help'; render(); },
    'pause': () => { if (app.screen !== 'title') { app.overlay = 'pause'; render(); } },
    'deck': () => { if (app.run) { app.pickMode = null; app.overlay = 'deck'; render(); } },
    'close-overlay': () => { app.overlay = null; app.pickMode = null; render(); },
    'mute': () => { setMuted(!isMuted()); render(); },
    'node': (el) => {
      const node = app.run.map.rows[Number(el.dataset.r)][Number(el.dataset.c)];
      if (node) enterNode(node);
    },
    'card': (el) => tryPlayCard(Number(el.dataset.i)),
    'enemy': (el) => {
      if (app.targeting !== null) doPlay(app.targeting, Number(el.dataset.i));
    },
    'end-turn': () => {
      const b = app.battle;
      if (!b || b.over) return;
      app.targeting = null;
      b.justDrew.clear();
      endTurn(app.run, b);
      render();
      if (b.over) setTimeout(afterBattle, 1000);
    },
    'potion': (el) => {
      if (app.screen !== 'battle' || !app.battle || app.battle.over) return;
      drinkPotion(app.run, app.battle, Number(el.dataset.i));
      render();
      if (app.battle.over) setTimeout(afterBattle, 900);
    },
    'reward-card': (el) => {
      const id = app.reward.cards[Number(el.dataset.i)];
      app.run.deck.push(makeCard(id));
      sfx.reward();
      finishNode();
    },
    'reward-skip': () => finishNode(),
    'rest-heal': () => { healHero(app.run, null, Math.round(app.run.maxHp * 0.3)); sfx.heal(); finishNode(); },
    'rest-upgrade': () => { app.pickMode = 'upgrade'; app.overlay = 'deck'; render(); },
    'buy-card': (el) => {
      const item = app.shop.cards[Number(el.dataset.i)];
      if (app.run.gold < item.price) return toast('Not enough gold');
      app.run.gold -= item.price; item.sold = true;
      app.run.deck.push(makeCard(item.id));
      sfx.coin(); render();
    },
    'buy-relic': () => {
      const item = app.shop.relic;
      if (app.run.gold < item.price) return toast('Not enough gold');
      app.run.gold -= item.price; item.sold = true;
      app.run.relics.push(item.id);
      sfx.reward(); render();
    },
    'buy-potion': () => {
      const item = app.shop.potion;
      if (app.run.gold < item.price) return toast('Not enough gold');
      if (app.run.potions.length >= 3) return toast('Potion belt is full (3)');
      app.run.gold -= item.price; item.sold = true;
      app.run.potions.push(item.id);
      sfx.coin(); render();
    },
    'buy-remove': () => { app.pickMode = 'remove'; app.overlay = 'deck'; render(); },
    'leave-shop': () => finishNode(),
    'event-choice': (el) => {
      const choice = app.event.choices[Number(el.dataset.i)];
      app.eventResult = choice.apply(app.run);
      sfx.reward();
      render();
    },
    'event-done': () => finishNode(),
    'treasure-done': () => finishNode(),
    'pick-card': (el) => {
      const inst = app.run.deck[Number(el.dataset.i)];
      if (!inst) return;
      if (app.pickMode === 'upgrade') {
        if (inst.up) return toast('Already upgraded');
        inst.up = true;
        app.overlay = null; app.pickMode = null;
        sfx.reward();
        finishNode();
      } else if (app.pickMode === 'remove') {
        app.run.gold -= app.shop.removePrice;
        app.run.removeCost += 25;
        app.run.deck.splice(Number(el.dataset.i), 1);
        app.shop.removePrice = Math.round(app.run.removeCost
          * (app.run.relics.includes('merchantSeal') ? 0.75 : 1));
        app.overlay = null; app.pickMode = null;
        sfx.coin();
        render();
      }
    },
  };

  root.addEventListener('click', (event) => {
    startAmbience();
    const el = event.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const action = actions[el.dataset.action];
    if (action) action(el, event);
  });

  document.addEventListener('keydown', (event) => {
    if (event.target && event.target.id === 'seed-input') {
      if (event.key === 'Enter') actions.start();
      return;
    }
    const key = event.key.toLowerCase();
    if (key === 'escape') {
      if (app.overlay) { app.overlay = null; app.pickMode = null; render(); }
      else if (app.targeting !== null) { app.targeting = null; render(); }
      else if (app.screen !== 'title') { app.overlay = 'pause'; render(); }
    } else if (key === 'm') { setMuted(!isMuted()); render(); }
    else if (key === 'h') { app.overlay = app.overlay === 'help' ? null : 'help'; render(); }
    else if (key === 'd' && app.run) { app.pickMode = null; app.overlay = app.overlay === 'deck' ? null : 'deck'; render(); }
    else if (app.screen === 'battle' && !app.overlay) {
      if (key === 'e' || key === ' ') { event.preventDefault(); actions['end-turn'](); }
      else if (/^[1-9]$/.test(key)) tryPlayCard(Number(key) - 1);
    } else if (app.screen === 'title' && key === 'enter') {
      actions.start();
    }
  });

  // ---------- screenshot staging (?shot=...) ----------
  // Real gameplay states, staged deterministically so screenshots show the
  // game at its most complete: a mid-battle table, the title, a card reward
  // and the victory screen.
  function setupShot(name) {
    if (name === 'title') { app.screen = 'title'; render(); return; }
    app.difficulty = 'warden';
    app.run = newRun('emberfall-7', 'warden');
    const run = app.run;
    run.act = 2; run.hp = 54; run.gold = 187; run.floorsCleared = 8;
    run.kills = 11; run.battlesWon = 7; run.cardsPlayed = 63;
    run.relics = ['emberCharm', 'warDrum', 'pilgrimBoots'];
    run.potions = ['fire', 'swift'];
    run.deck.push(makeCard('immolate'), makeCard('snare', true), makeCard('bulwark'),
      makeCard('hexbolt'), makeCard('wildgrowth'), makeCard('flurry'));
    if (name === 'battle') {
      run.pos = { row: 2, col: 1 };
      app.battle = startBattle(run, 'elite');
      const b = app.battle;
      // A second foe joins the elite for a fuller table.
      b.enemies.push({
        defId: 'hexAcolyte', name: 'Hex Acolyte', art: 'acolyte', hue: '#c792ff',
        hp: 24, maxHp: 34, block: 0, str: 0, burn: 2, weaken: 0, vuln: 1,
        intent: { kind: 'curse', status: 'weaken', amt: 2 }, recentKinds: [], dead: false,
      });
      b.enemies[0].hp = Math.round(b.enemies[0].maxHp * 0.62);
      b.enemies[0].burn = 4; b.enemies[0].vuln = 1;
      b.turn = 3; b.energy = 3; b.heroBlock = 9; b.heroStr = 1; b.thorns = 3;
      b.hand = [makeCard('immolate'), makeCard('snare', true), makeCard('bulwark'),
        makeCard('hexbolt'), makeCard('spark')];
      b.justDrew = new Set();
      b.log = ['Grave Sister and Hex Acolyte bar the way.', 'You play War Chant.', 'Hex Acolyte takes 9 damage.'];
      app.screen = 'battle';
    } else if (name === 'reward') {
      app.reward = { gold: 38, cards: ['phoenix', 'mirror', 'stolenmoment'], potion: 'fury', relic: 'thornCrown' };
      app.screen = 'reward';
    } else if (name === 'victory') {
      run.act = 3; run.floorsCleared = 20; run.kills = 26; run.battlesWon = 17;
      run.cardsPlayed = 148; run.hp = 31; run.gold = 96;
      run.relics = ['emberCharm', 'warDrum', 'pilgrimBoots', 'thornCrown', 'vampireFang'];
      app.screen = 'victory';
    } else if (name === 'map') {
      run.pos = { row: 1, col: 1 };
      run.visited = new Set(['0,1', '1,1']);
      app.screen = 'map';
    }
    render();
  }

  app.render = render;
  app.startRun = startRun;
  app.setupShot = setupShot;
  render();
  return app;
}
