// cards.js — the Covenant's card pool, relics and potions.
// Suits: Ember (fire attacks), Aegis (guard), Verdant (growth), Void (rare tricks).
// A card's rules text is generated from its fx by describeCard(), so the text
// can never disagree with what the engine does. `up` overrides fx/cost when
// the card is upgraded at a rest site.

export const SUITS = {
  ember:   { name: 'Ember',   glyph: '◆', color: '#ff7a3c', deep: '#7a2408' },
  aegis:   { name: 'Aegis',   glyph: '⬟', color: '#4db2ff', deep: '#123a63' },
  verdant: { name: 'Verdant', glyph: '❧', color: '#5fd68a', deep: '#14402a' },
  void:    { name: 'Void',    glyph: '◉', color: '#c792ff', deep: '#3a1a63' },
};

const C = (id, name, cost, type, suit, rarity, target, art, fx, up) =>
  ({ id, name, cost, type, suit, rarity, target, art, fx, up: up || {} });

export const CARDS = [
  // --- starter deck ---
  C('strike', 'Cinder Strike', 1, 'attack', 'ember', 'starter', 'enemy', 'sword', { dmg: 6 }, { dmg: 9 }),
  C('guard', 'Ashen Guard', 1, 'skill', 'aegis', 'starter', 'none', 'shield', { block: 5 }, { block: 8 }),
  C('spark', 'Kindle Spark', 0, 'attack', 'ember', 'starter', 'enemy', 'spark', { dmg: 3, burn: 1 }, { dmg: 4, burn: 2 }),
  // --- ember commons ---
  C('cleave', 'Ember Cleave', 1, 'attack', 'ember', 'common', 'all', 'axe', { dmg: 5 }, { dmg: 8 }),
  C('flurry', 'Twin Coals', 1, 'attack', 'ember', 'common', 'enemy', 'daggers', { dmg: 4, hits: 2 }, { dmg: 5, hits: 2 }),
  C('sear', 'Searing Brand', 1, 'attack', 'ember', 'common', 'enemy', 'brand', { dmg: 5, burn: 3 }, { dmg: 7, burn: 4 }),
  C('headbutt', 'Skull Ram', 1, 'attack', 'ember', 'common', 'enemy', 'ram', { dmg: 8, selfHarm: 2 }, { dmg: 11, selfHarm: 2 }),
  C('rally', 'War Chant', 1, 'skill', 'ember', 'common', 'none', 'banner', { strength: 1, draw: 1 }, { strength: 2, draw: 1 }),
  // --- aegis commons ---
  C('bulwark', 'Bulwark', 2, 'skill', 'aegis', 'common', 'none', 'wall', { block: 13 }, { block: 17 }),
  C('shove', 'Shield Shove', 1, 'attack', 'aegis', 'common', 'enemy', 'shove', { dmg: 5, block: 4 }, { dmg: 7, block: 6 }),
  C('brace', 'Brace and Breathe', 0, 'skill', 'aegis', 'common', 'none', 'breath', { block: 3, draw: 1 }, { block: 5, draw: 1 }),
  C('taunt', 'Oath of Thorns', 1, 'skill', 'aegis', 'common', 'none', 'thorns', { block: 6, thorns: 3 }, { block: 8, thorns: 4 }),
  C('sap', 'Sap the Sinew', 1, 'skill', 'aegis', 'common', 'enemy', 'sap', { weaken: 2, block: 3 }, { weaken: 3, block: 4 }),
  // --- verdant commons ---
  C('mend', 'Moss Mend', 1, 'skill', 'verdant', 'common', 'none', 'moss', { heal: 4, block: 3 }, { heal: 6, block: 4 }),
  C('snare', 'Root Snare', 1, 'attack', 'verdant', 'common', 'enemy', 'roots', { dmg: 6, vuln: 1 }, { dmg: 8, vuln: 2 }),
  C('photosynth', 'Sun Drink', 0, 'skill', 'verdant', 'common', 'none', 'sun', { energy: 1, exhaust: true }, { energy: 1, draw: 1, exhaust: true }),
  C('bloom', 'Slow Bloom', 1, 'skill', 'verdant', 'common', 'none', 'bloom', { regen: 3 }, { regen: 4 }),
  C('thicket', 'Thicket Wall', 1, 'skill', 'verdant', 'common', 'none', 'thicket', { block: 7, thorns: 2 }, { block: 10, thorns: 3 }),
  // --- uncommons ---
  C('immolate', 'Immolate', 2, 'attack', 'ember', 'uncommon', 'all', 'inferno', { dmg: 10, burn: 2 }, { dmg: 13, burn: 3 }),
  C('executioner', 'Headsman', 2, 'attack', 'ember', 'uncommon', 'enemy', 'headsman', { dmg: 12, bonusVsBurning: 8 }, { dmg: 15, bonusVsBurning: 10 }),
  C('combustion', 'Combustion', 1, 'skill', 'ember', 'uncommon', 'none', 'combustion', { energy: 2, selfHarm: 3 }, { energy: 2, selfHarm: 1 }),
  C('mirror', 'Mirror Aegis', 2, 'skill', 'aegis', 'uncommon', 'none', 'mirror', { block: 9, thorns: 5 }, { block: 12, thorns: 7 }),
  C('riposte', 'Riposte', 1, 'attack', 'aegis', 'uncommon', 'enemy', 'riposte', { dmg: 4, dmgPerBlock: 0.5 }, { dmg: 6, dmgPerBlock: 0.5 }),
  C('fortify', 'Fortify', 1, 'power', 'aegis', 'uncommon', 'none', 'fortify', { power: 'stoneSkin' }, { power: 'stoneSkin', block: 6 }),
  C('wildgrowth', 'Wild Growth', 1, 'power', 'verdant', 'uncommon', 'none', 'growth', { power: 'wildGrowth' }, { power: 'wildGrowth', heal: 3 }),
  C('sporecloud', 'Spore Cloud', 1, 'skill', 'verdant', 'uncommon', 'all', 'spores', { weaken: 1, vuln: 1 }, { weaken: 2, vuln: 1 }),
  C('feast', 'Carrion Feast', 1, 'attack', 'verdant', 'uncommon', 'enemy', 'feast', { dmg: 8, healOnKill: 6 }, { dmg: 11, healOnKill: 8 }),
  C('hexbolt', 'Hex Bolt', 1, 'attack', 'void', 'uncommon', 'enemy', 'hex', { dmg: 7, vuln: 1, weaken: 1 }, { dmg: 9, vuln: 2, weaken: 1 }),
  C('glimpse', 'Void Glimpse', 0, 'skill', 'void', 'uncommon', 'none', 'eye', { draw: 2, exhaust: true }, { draw: 3, exhaust: true }),
  C('bloodpact', 'Blood Pact', 0, 'skill', 'void', 'uncommon', 'none', 'pact', { energy: 1, draw: 1, selfHarm: 3, exhaust: true }, { energy: 1, draw: 2, selfHarm: 3, exhaust: true }),
  // --- rares ---
  C('phoenix', 'Phoenix Covenant', 3, 'attack', 'ember', 'rare', 'all', 'phoenix', { dmg: 16, burn: 4, heal: 5, exhaust: true }, { dmg: 20, burn: 5, heal: 7, exhaust: true }),
  C('heartfire', 'Heartfire', 2, 'power', 'ember', 'rare', 'none', 'heart', { power: 'heartfire' }, { power: 'heartfire', strength: 1 }),
  C('bastion', 'Living Bastion', 3, 'skill', 'aegis', 'rare', 'none', 'bastion', { block: 22, thorns: 4 }, { block: 28, thorns: 6 }),
  C('aegisprime', 'Aegis Prime', 2, 'power', 'aegis', 'rare', 'none', 'prime', { power: 'aegisPrime' }, { power: 'aegisPrime', block: 8 }),
  C('worldtree', 'Worldtree Sap', 2, 'skill', 'verdant', 'rare', 'none', 'tree', { heal: 12, regen: 4, exhaust: true }, { heal: 16, regen: 5, exhaust: true }),
  C('overgrowth', 'Overgrowth', 2, 'power', 'verdant', 'rare', 'none', 'overgrowth', { power: 'overgrowth' }, { power: 'overgrowth', draw: 1 }),
  C('annihilate', 'Annihilate', 3, 'attack', 'void', 'rare', 'enemy', 'annihilate', { dmg: 26, exhaust: true }, { dmg: 34, exhaust: true }),
  C('stolenmoment', 'Stolen Moment', 1, 'skill', 'void', 'rare', 'none', 'hourglass', { energy: 2, draw: 2, exhaust: true }, { energy: 2, draw: 3, exhaust: true }),
  C('crownshard', 'Shard of the Crown', 2, 'power', 'void', 'rare', 'none', 'crown', { power: 'crownShard' }, { power: 'crownShard', strength: 1 }),
];

export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));
export const REWARD_POOL = CARDS.filter((c) => c.rarity !== 'starter');

export const POWERS = {
  stoneSkin: 'Stone Skin: gain 4 Block at the start of each turn.',
  wildGrowth: 'Wild Growth: heal 2 HP at the start of each turn.',
  heartfire: 'Heartfire: all enemies gain 2 Burn at the start of each turn.',
  aegisPrime: 'Aegis Prime: your Block is not removed at the start of your turn.',
  overgrowth: 'Overgrowth: draw 1 extra card each turn.',
  crownShard: 'Crown Shard: gain 1 Strength at the start of each turn.',
};

// Relics: passive treasures. Engine checks these ids at the named moments.
export const RELICS = [
  { id: 'emberCharm', name: 'Ember Charm', art: 'charm', text: 'Enemies start each battle with 3 Burn.' },
  { id: 'ironOath', name: 'Iron Oath', art: 'oath', text: 'Start each battle with 8 Block.' },
  { id: 'pilgrimBoots', name: "Pilgrim's Boots", art: 'boots', text: 'Draw 1 extra card on the first turn of each battle.' },
  { id: 'gildedScale', name: 'Gilded Scale', art: 'scale', text: 'Gain 25% more gold from battles.' },
  { id: 'vampireFang', name: 'Hollow Fang', art: 'fang', text: 'Heal 2 HP whenever you slay an enemy.' },
  { id: 'merchantSeal', name: "Merchant's Seal", art: 'seal', text: 'Shop prices are 25% lower.' },
  { id: 'warDrum', name: 'War Drum', art: 'drum', text: 'Start each battle with 1 Strength.' },
  { id: 'secondWind', name: 'Second Wind', art: 'wind', text: 'The first time you would fall in a run, survive at 10 HP.' },
  { id: 'alchemistBelt', name: "Alchemist's Belt", art: 'belt', text: 'Potions are twice as strong.' },
  { id: 'thornCrown', name: 'Thorn Crown', art: 'thorncrown', text: 'Gain 3 Thorns at the start of each battle.' },
];
export const RELIC_BY_ID = Object.fromEntries(RELICS.map((r) => [r.id, r]));

// Potions: one-use draughts, drunk for free during battle.
export const POTIONS = [
  { id: 'fire', name: 'Fire Draught', art: 'flask-fire', color: '#ff7a3c', text: 'Deal 14 damage to a random enemy.' },
  { id: 'iron', name: 'Iron Draught', art: 'flask-iron', color: '#4db2ff', text: 'Gain 14 Block.' },
  { id: 'swift', name: 'Swift Draught', art: 'flask-swift', color: '#ffd94d', text: 'Gain 2 Energy and draw 2 cards.' },
  { id: 'mending', name: 'Mending Draught', art: 'flask-mend', color: '#5fd68a', text: 'Heal 12 HP.' },
  { id: 'fury', name: 'Fury Draught', art: 'flask-fury', color: '#ff4d6d', text: 'Gain 2 Strength.' },
  { id: 'venom', name: 'Ash Venom', art: 'flask-venom', color: '#c792ff', text: 'Apply 3 Weak and 2 Vulnerable to all enemies.' },
];
export const POTION_BY_ID = Object.fromEntries(POTIONS.map((p) => [p.id, p]));

export function cardFx(card, upgraded) {
  return upgraded ? { ...card.fx, ...card.up } : card.fx;
}

export function describeCard(card, upgraded) {
  const fx = cardFx(card, upgraded);
  const parts = [];
  if (fx.dmg) {
    let d = `Deal ${fx.dmg} damage`;
    if (fx.hits) d += ` ${fx.hits} times`;
    if (card.target === 'all') d += ' to ALL enemies';
    if (fx.bonusVsBurning) d += ` (+${fx.bonusVsBurning} vs Burning)`;
    if (fx.dmgPerBlock) d += ' plus half your Block';
    parts.push(d + '.');
  }
  if (fx.block) parts.push(`Gain ${fx.block} Block.`);
  if (fx.thorns) parts.push(`Gain ${fx.thorns} Thorns.`);
  if (fx.burn) parts.push(`Apply ${fx.burn} Burn${card.target === 'all' ? ' to ALL' : ''}.`);
  if (fx.weaken) parts.push(`Apply ${fx.weaken} Weak${card.target === 'all' ? ' to ALL' : ''}.`);
  if (fx.vuln) parts.push(`Apply ${fx.vuln} Vulnerable${card.target === 'all' ? ' to ALL' : ''}.`);
  if (fx.strength) parts.push(`Gain ${fx.strength} Strength.`);
  if (fx.regen) parts.push(`Gain ${fx.regen} Regen.`);
  if (fx.heal) parts.push(`Heal ${fx.heal} HP.`);
  if (fx.healOnKill) parts.push(`If this slays, heal ${fx.healOnKill} HP.`);
  if (fx.energy) parts.push(`Gain ${fx.energy} Energy.`);
  if (fx.draw) parts.push(`Draw ${fx.draw} card${fx.draw > 1 ? 's' : ''}.`);
  if (fx.selfHarm) parts.push(`Lose ${fx.selfHarm} HP.`);
  if (fx.power) parts.push(POWERS[fx.power]);
  if (fx.exhaust) parts.push('Exhaust.');
  return parts.join(' ');
}

export const RARITY_LABEL = { starter: 'Starter', common: 'Common', uncommon: 'Uncommon', rare: 'Rare' };
export const TYPE_LABEL = { attack: 'Attack', skill: 'Skill', power: 'Power' };
