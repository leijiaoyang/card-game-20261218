// enemies.js — the tower's inhabitants. Each foe has a weighted move list;
// the engine telegraphs the next move as an intent above its head, so every
// turn is a readable decision: block the blow, race the buff, or burn it down.
//
// Move kinds: attack {dmg,hits} · defend {block} · buff {str} ·
//             curse {status,amt} (status on the player) · mend {heal}

const E = (id, name, hp, art, hue, acts, moves, extra) =>
  ({ id, name, hp, art, hue, acts, moves, ...(extra || {}) });

export const ENEMIES = [
  E('ashling', 'Ashling', [26, 32], 'ashling', '#ff9a5c', [1, 2], [
    { kind: 'attack', dmg: 6, w: 3 },
    { kind: 'attack', dmg: 3, hits: 2, w: 2 },
    { kind: 'curse', status: 'burn', amt: 2, w: 1 },
  ]),
  E('cinderHound', 'Cinder Hound', [30, 38], 'hound', '#ffb04d', [1, 2], [
    { kind: 'attack', dmg: 8, w: 3 },
    { kind: 'attack', dmg: 5, hits: 2, w: 2 },
    { kind: 'buff', str: 1, w: 1 },
  ]),
  E('mossBrute', 'Moss Brute', [44, 54], 'brute', '#6fce8f', [1, 2, 3], [
    { kind: 'attack', dmg: 10, w: 3 },
    { kind: 'defend', block: 9, w: 2 },
    { kind: 'attack', dmg: 14, w: 1, windup: true },
  ]),
  E('hexAcolyte', 'Hex Acolyte', [28, 36], 'acolyte', '#c792ff', [1, 2, 3], [
    { kind: 'curse', status: 'weaken', amt: 2, w: 2 },
    { kind: 'attack', dmg: 7, w: 3 },
    { kind: 'curse', status: 'vuln', amt: 2, w: 1 },
  ]),
  E('ironSentinel', 'Iron Sentinel', [48, 58], 'sentinel', '#8fb8dd', [2, 3], [
    { kind: 'defend', block: 12, w: 2 },
    { kind: 'attack', dmg: 11, w: 3 },
    { kind: 'buff', str: 2, w: 1 },
  ]),
  E('thornWitch', 'Thorn Witch', [36, 44], 'witch', '#5fd68a', [2, 3], [
    { kind: 'attack', dmg: 4, hits: 3, w: 2 },
    { kind: 'curse', status: 'weaken', amt: 1, w: 2 },
    { kind: 'mend', heal: 8, w: 1 },
  ]),
  E('voidReaver', 'Void Reaver', [42, 52], 'reaver', '#b07dff', [2, 3], [
    { kind: 'attack', dmg: 13, w: 3 },
    { kind: 'attack', dmg: 6, hits: 2, w: 2 },
    { kind: 'curse', status: 'vuln', amt: 1, w: 2 },
  ]),
  E('emberKnight', 'Ember Knight', [54, 64], 'knight', '#ff7a3c', [3], [
    { kind: 'attack', dmg: 12, w: 3 },
    { kind: 'defend', block: 10, w: 2 },
    { kind: 'attack', dmg: 7, hits: 2, w: 2 },
    { kind: 'buff', str: 1, w: 1 },
  ]),
  // --- elites ---
  E('ashenChampion', 'Ashen Champion', [86, 96], 'champion', '#ffd94d', [1, 2, 3], [
    { kind: 'attack', dmg: 12, w: 3 },
    { kind: 'attack', dmg: 6, hits: 3, w: 2 },
    { kind: 'buff', str: 2, w: 1 },
    { kind: 'defend', block: 14, w: 1 },
  ], { elite: true }),
  E('graveSister', 'Grave Sister', [78, 88], 'sister', '#9fe8ff', [2, 3], [
    { kind: 'curse', status: 'weaken', amt: 2, w: 2 },
    { kind: 'attack', dmg: 15, w: 3 },
    { kind: 'mend', heal: 12, w: 1 },
    { kind: 'curse', status: 'burn', amt: 3, w: 2 },
  ], { elite: true }),
  // --- the boss ---
  E('hollowKing', 'The Hollow King', [172, 172], 'king', '#ff4d6d', [3], [
    { kind: 'attack', dmg: 14, w: 3 },
    { kind: 'attack', dmg: 7, hits: 3, w: 2 },
    { kind: 'curse', status: 'vuln', amt: 2, w: 2 },
    { kind: 'buff', str: 2, w: 1 },
    { kind: 'attack', dmg: 22, w: 1, windup: true },
  ], { boss: true }),
];

export const ENEMY_BY_ID = Object.fromEntries(ENEMIES.map((e) => [e.id, e]));

export const ACT_NAMES = ['Act I — The Ashen Stair', 'Act II — The Verdant Deep', 'Act III — The Hollow Throne'];
export const ACT_FLAVOR = [
  'Ash falls upward here. The Covenant\'s old stair remembers your boots.',
  'Roots have eaten the tower\'s heart and grown a garden of teeth.',
  'The throne room. The King is hollow; something else wears his crown.',
];

// Encounter tables per act: lists of enemy-id groups for normal battles.
export const ENCOUNTERS = {
  1: [['ashling'], ['cinderHound'], ['ashling', 'ashling'], ['mossBrute'], ['hexAcolyte'], ['ashling', 'cinderHound']],
  2: [['ironSentinel'], ['thornWitch'], ['voidReaver'], ['hexAcolyte', 'cinderHound'], ['mossBrute', 'ashling'], ['thornWitch', 'ashling']],
  3: [['emberKnight'], ['voidReaver', 'hexAcolyte'], ['ironSentinel', 'thornWitch'], ['emberKnight', 'ashling'], ['voidReaver', 'voidReaver']],
};
export const ELITES = { 1: ['ashenChampion'], 2: ['ashenChampion', 'graveSister'], 3: ['graveSister', 'ashenChampion'] };
export const GATEKEEPERS = { 1: 'ashenChampion', 2: 'graveSister' }; // end of acts I & II

export function intentLabel(move, strength) {
  if (!move) return '';
  switch (move.kind) {
    case 'attack': {
      const per = move.dmg + (strength || 0);
      return move.hits ? `⚔ ${per}×${move.hits}` : `⚔ ${per}`;
    }
    case 'defend': return `🛡 ${move.block}`;
    case 'buff': return `⬆ +${move.str} Str`;
    case 'mend': return `✚ heal ${move.heal}`;
    case 'curse': return move.status === 'burn' ? `🔥 Burn ${move.amt}`
      : move.status === 'weaken' ? `↓ Weak ${move.amt}` : `◎ Vuln ${move.amt}`;
    default: return '?';
  }
}

export function intentText(move, name) {
  if (!move) return '';
  switch (move.kind) {
    case 'attack': return `${name} intends to attack for ${move.dmg}${move.hits ? ` ${move.hits} times` : ''}.`;
    case 'defend': return `${name} intends to gain ${move.block} Block.`;
    case 'buff': return `${name} intends to gain ${move.str} Strength.`;
    case 'mend': return `${name} intends to heal ${move.heal} HP.`;
    case 'curse': return `${name} intends to curse you: ${move.amt} ${move.status === 'burn' ? 'Burn' : move.status === 'weaken' ? 'Weak' : 'Vulnerable'}.`;
    default: return '';
  }
}
