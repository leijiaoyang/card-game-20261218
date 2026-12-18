// art.js — all artwork is procedural inline SVG drawn by this file:
// card emblems, enemy silhouettes, the Warden, relics and map glyphs.
// No image files, no fonts, nothing fetched.

let uid = 0;
const nextId = () => `g${++uid}`;

// Card emblems in a 100x100 box. {c} = suit colour, {l} = pale highlight.
const ICONS = {
  sword: '<path d="M70 8 L86 24 L44 66 L30 52 Z" fill="{l}"/><path d="M24 58 L42 76 L34 84 L16 66 Z" fill="{c}"/><rect x="12" y="76" width="18" height="8" rx="3" transform="rotate(45 21 80)" fill="{c}"/>',
  shield: '<path d="M50 8 L82 20 V48 C82 70 68 84 50 94 C32 84 18 70 18 48 V20 Z" fill="{c}"/><path d="M50 18 L72 26 V48 C72 63 63 74 50 82 C37 74 28 63 28 48 V26 Z" fill="{l}" opacity=".85"/>',
  spark: '<path d="M52 6 C60 26 78 34 78 56 A26 26 0 1 1 26 56 C26 40 38 34 44 20 C47 30 52 34 56 36 C52 26 50 16 52 6Z" fill="{c}"/><circle cx="52" cy="62" r="10" fill="{l}"/>',
  axe: '<path d="M38 10 A42 42 0 0 1 82 44 L52 52 A30 30 0 0 0 38 10Z" fill="{l}"/><rect x="42" y="34" width="10" height="58" rx="4" transform="rotate(18 47 63)" fill="{c}"/>',
  daggers: '<path d="M28 12 L40 24 L24 58 L14 48 Z" fill="{l}"/><path d="M72 12 L60 24 L76 58 L86 48 Z" fill="{l}"/><rect x="10" y="54" width="16" height="7" rx="3" transform="rotate(-40 18 57)" fill="{c}"/><rect x="74" y="54" width="16" height="7" rx="3" transform="rotate(40 82 57)" fill="{c}"/>',
  brand: '<circle cx="50" cy="42" r="26" fill="none" stroke="{c}" stroke-width="9"/><path d="M50 24 V60 M36 36 L64 36" stroke="{l}" stroke-width="8" stroke-linecap="round"/><rect x="45" y="66" width="10" height="26" rx="4" fill="{c}"/>',
  ram: '<path d="M26 30 A24 24 0 1 0 50 78 A24 24 0 1 0 74 30" fill="none" stroke="{c}" stroke-width="11"/><circle cx="50" cy="52" r="13" fill="{l}"/><path d="M38 14 L50 30 L62 14" fill="none" stroke="{l}" stroke-width="7" stroke-linecap="round"/>',
  banner: '<rect x="24" y="8" width="7" height="84" rx="3" fill="{l}"/><path d="M31 12 H84 L70 30 L84 48 H31 Z" fill="{c}"/><circle cx="52" cy="30" r="8" fill="{l}"/>',
  wall: '<g fill="{c}"><rect x="10" y="26" width="36" height="16" rx="3"/><rect x="54" y="26" width="36" height="16" rx="3"/><rect x="24" y="48" width="36" height="16" rx="3"/><rect x="66" y="48" width="24" height="16" rx="3"/><rect x="10" y="70" width="36" height="16" rx="3"/><rect x="54" y="70" width="36" height="16" rx="3"/></g>',
  shove: '<path d="M18 22 L52 34 V56 C52 72 40 82 18 90 Z" fill="{c}"/><path d="M58 30 H86 M72 16 L88 30 L72 44 M58 58 H86 M72 44 L88 58 L72 72" stroke="{l}" stroke-width="8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  breath: '<path d="M14 36 H58 A14 14 0 1 0 44 22 M10 56 H70 A14 14 0 1 1 56 70 M18 76 H44" stroke="{c}" stroke-width="8" fill="none" stroke-linecap="round"/>',
  thorns: '<path d="M50 92 C46 60 46 34 50 10 C54 34 54 60 50 92Z" fill="{c}"/><path d="M50 64 L22 44 L48 50 M50 44 L78 24 L52 32 M50 78 L26 66 L49 66" fill="{l}"/>',
  sap: '<path d="M50 8 C66 28 78 42 78 60 A28 28 0 1 1 22 60 C22 42 34 28 50 8Z" fill="{c}"/><path d="M38 62 A13 13 0 0 0 52 76" stroke="{l}" stroke-width="7" fill="none" stroke-linecap="round"/>',
  moss: '<path d="M14 78 A26 20 0 0 1 40 52 A24 24 0 0 1 84 60 A20 16 0 0 1 88 80 Z" fill="{c}"/><circle cx="36" cy="58" r="5" fill="{l}"/><circle cx="60" cy="50" r="4" fill="{l}"/><circle cx="72" cy="66" r="5" fill="{l}"/><path d="M50 52 V30 M50 36 L36 26 M50 32 L64 22" stroke="{l}" stroke-width="6" stroke-linecap="round"/>',
  roots: '<path d="M50 44 C40 60 30 66 16 70 M50 44 C50 64 48 78 42 92 M50 44 C60 60 72 66 86 70 M50 44 V14" stroke="{c}" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="50" cy="14" r="9" fill="{l}"/>',
  sun: '<circle cx="50" cy="50" r="19" fill="{l}"/><g stroke="{c}" stroke-width="8" stroke-linecap="round"><path d="M50 8 V20 M50 80 V92 M8 50 H20 M80 50 H92 M20 20 L29 29 M71 71 L80 80 M80 20 L71 29 M29 71 L20 80"/></g>',
  bloom: '<g fill="{c}"><ellipse cx="50" cy="26" rx="13" ry="20"/><ellipse cx="72" cy="44" rx="20" ry="13"/><ellipse cx="64" cy="70" rx="16" ry="16"/><ellipse cx="36" cy="70" rx="16" ry="16"/><ellipse cx="28" cy="44" rx="20" ry="13"/></g><circle cx="50" cy="50" r="12" fill="{l}"/>',
  thicket: '<path d="M16 92 V40 L34 58 V28 L50 50 V22 L66 50 V28 L84 58 V92 Z" fill="{c}"/><circle cx="50" cy="72" r="7" fill="{l}"/>',
  inferno: '<path d="M50 4 C56 24 84 34 84 60 A34 34 0 1 1 16 60 C16 38 34 30 40 14 C44 26 50 30 54 32 C50 22 48 12 50 4Z" fill="{c}"/><path d="M50 40 C56 52 66 56 66 68 A16 16 0 1 1 34 68 C34 56 44 52 50 40Z" fill="{l}"/>',
  headsman: '<path d="M30 8 A44 44 0 0 1 88 40 L54 50 A32 32 0 0 0 30 8Z" fill="{l}"/><rect x="46" y="30" width="10" height="62" rx="4" transform="rotate(14 51 61)" fill="{c}"/><path d="M14 88 H52" stroke="{c}" stroke-width="8" stroke-linecap="round"/>',
  combustion: '<circle cx="50" cy="52" r="17" fill="{l}"/><g stroke="{c}" stroke-width="8" stroke-linecap="round"><path d="M50 10 V28 M50 76 V94 M10 52 H28 M72 52 H90 M22 24 L35 37 M65 67 L78 80 M78 24 L65 37 M35 67 L22 80"/></g>',
  mirror: '<ellipse cx="50" cy="44" rx="30" ry="36" fill="{l}"/><ellipse cx="50" cy="44" rx="21" ry="27" fill="{c}" opacity=".65"/><path d="M38 30 L58 58 M46 24 L64 46" stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".8"/><rect x="45" y="80" width="10" height="14" rx="4" fill="{c}"/>',
  riposte: '<path d="M14 70 A44 44 0 0 1 78 18" stroke="{c}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M62 10 L84 12 L80 34 Z" fill="{l}"/><path d="M20 88 L44 64 L54 74 L30 96 Z" fill="{l}"/>',
  fortify: '<path d="M18 92 V34 H34 V22 H48 V34 H62 V22 H76 V34 H86 V92 Z" fill="{c}"/><rect x="42" y="58" width="16" height="34" rx="7" fill="{l}"/>',
  growth: '<path d="M50 92 V44" stroke="{c}" stroke-width="9" stroke-linecap="round"/><path d="M50 52 C34 52 22 40 20 22 C38 24 50 34 50 52Z" fill="{c}"/><path d="M50 40 C66 40 78 28 80 10 C62 12 50 22 50 40Z" fill="{l}"/>',
  spores: '<g fill="{c}"><circle cx="32" cy="34" r="13"/><circle cx="64" cy="26" r="10"/><circle cx="52" cy="56" r="15"/><circle cx="24" cy="66" r="9"/><circle cx="78" cy="64" r="12"/></g><g fill="{l}"><circle cx="32" cy="34" r="5"/><circle cx="52" cy="56" r="6"/><circle cx="78" cy="64" r="5"/></g>',
  feast: '<path d="M14 40 A38 30 0 0 1 86 40 Z" fill="{c}"/><path d="M14 40 H86" stroke="{l}" stroke-width="7" stroke-linecap="round"/><path d="M30 78 L70 60 M70 78 L30 60" stroke="{l}" stroke-width="8" stroke-linecap="round"/><circle cx="26" cy="82" r="7" fill="{l}"/><circle cx="74" cy="82" r="7" fill="{l}"/>',
  hex: '<path d="M54 6 L26 56 H46 L38 94 L76 40 H54 Z" fill="{c}"/><circle cx="50" cy="50" r="42" fill="none" stroke="{l}" stroke-width="4" stroke-dasharray="7 9"/>',
  eye: '<path d="M6 50 C24 22 76 22 94 50 C76 78 24 78 6 50Z" fill="{l}"/><circle cx="50" cy="50" r="17" fill="{c}"/><circle cx="50" cy="50" r="7" fill="#14082a"/>',
  pact: '<path d="M50 90 C20 66 12 48 12 34 A19 19 0 0 1 50 26 A19 19 0 0 1 88 34 C88 48 80 66 50 90Z" fill="{c}"/><path d="M50 26 V58 M36 40 H64" stroke="{l}" stroke-width="6" stroke-linecap="round"/>',
  phoenix: '<path d="M50 34 C38 14 18 8 6 14 C14 26 18 34 16 46 C26 42 34 44 40 50 L34 78 L50 64 L66 78 L60 50 C66 44 74 42 84 46 C82 34 86 26 94 14 C82 8 62 14 50 34Z" fill="{c}"/><circle cx="50" cy="40" r="9" fill="{l}"/><path d="M44 84 L50 96 L56 84" fill="{l}"/>',
  heart: '<path d="M50 92 C18 66 10 48 10 33 A20 20 0 0 1 50 24 A20 20 0 0 1 90 33 C90 48 82 66 50 92Z" fill="{c}"/><path d="M50 14 C54 26 64 30 64 42 A14 14 0 1 1 36 42 C36 30 46 26 50 14Z" fill="{l}"/>',
  bastion: '<path d="M12 92 V26 H28 V14 H42 V26 H58 V14 H72 V26 H88 V92 Z" fill="{c}"/><path d="M50 38 L64 44 V58 C64 68 58 74 50 78 C42 74 36 68 36 58 V44 Z" fill="{l}"/>',
  prime: '<path d="M50 4 L88 18 V46 C88 72 71 88 50 98 C29 88 12 72 12 46 V18 Z" fill="{c}"/><path d="M50 22 L66 54 H56 V78 H44 V54 H34 Z" fill="{l}"/>',
  tree: '<path d="M50 96 V56 M50 68 L32 52 M50 62 L68 46" stroke="{c}" stroke-width="9" stroke-linecap="round"/><circle cx="50" cy="34" r="26" fill="{c}"/><circle cx="30" cy="46" r="16" fill="{c}"/><circle cx="70" cy="46" r="16" fill="{c}"/><circle cx="42" cy="30" r="5" fill="{l}"/><circle cx="60" cy="42" r="5" fill="{l}"/>',
  overgrowth: '<path d="M12 92 C20 58 34 44 50 44 C66 44 80 58 88 92 Z" fill="{c}"/><path d="M50 44 C44 26 30 18 16 20 C20 36 32 44 50 44Z" fill="{l}"/><path d="M50 44 C56 24 70 14 86 16 C82 34 68 44 50 44Z" fill="{l}"/>',
  annihilate: '<circle cx="50" cy="50" r="16" fill="#14082a"/><circle cx="50" cy="50" r="24" fill="none" stroke="{c}" stroke-width="7"/><g stroke="{l}" stroke-width="6" stroke-linecap="round"><path d="M50 6 V20 M50 80 V94 M6 50 H20 M80 50 H94 M19 19 L29 29 M71 71 L81 81 M81 19 L71 29 M29 71 L19 81"/></g>',
  hourglass: '<path d="M28 8 H72 M28 92 H72" stroke="{l}" stroke-width="8" stroke-linecap="round"/><path d="M34 12 C34 34 66 40 66 50 C66 60 34 66 34 88 L66 88 C66 66 34 60 34 50 C34 40 66 34 66 12 Z" fill="{c}"/>',
  crown: '<path d="M12 78 L18 34 L38 56 L50 24 L62 56 L82 34 L88 78 Z" fill="{c}"/><rect x="12" y="78" width="76" height="10" rx="4" fill="{l}"/><circle cx="50" cy="62" r="7" fill="{l}"/>',
  charm: '<circle cx="50" cy="56" r="30" fill="none" stroke="{c}" stroke-width="9"/><path d="M50 22 C56 34 66 38 66 50 A16 16 0 1 1 34 50 C34 38 44 34 50 22Z" fill="{l}"/>',
  oath: '<path d="M50 8 L82 20 V48 C82 70 68 84 50 94 C32 84 18 70 18 48 V20 Z" fill="none" stroke="{c}" stroke-width="8"/><path d="M34 50 L46 62 L68 36" stroke="{l}" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
  boots: '<path d="M30 10 H52 V52 L78 66 V84 H30 Z" fill="{c}"/><path d="M30 84 H84 V94 H30 Z" fill="{l}"/>',
  scale: '<path d="M50 12 V78 M22 78 H78" stroke="{l}" stroke-width="8" stroke-linecap="round"/><path d="M16 30 L50 16 L84 30" stroke="{c}" stroke-width="7" fill="none"/><path d="M16 30 L4 54 H28 Z M84 30 L72 54 H96 Z" fill="{c}"/>',
  fang: '<path d="M34 10 C44 34 46 62 40 92 C58 66 66 38 62 10 Z" fill="{l}"/><path d="M34 10 H62" stroke="{c}" stroke-width="9" stroke-linecap="round"/>',
  seal: '<circle cx="50" cy="50" r="36" fill="{c}"/><circle cx="50" cy="50" r="26" fill="none" stroke="{l}" stroke-width="5"/><path d="M38 50 L47 59 L64 40" stroke="{l}" stroke-width="8" fill="none" stroke-linecap="round"/>',
  drum: '<ellipse cx="50" cy="30" rx="36" ry="14" fill="{l}"/><path d="M14 30 V68 C14 80 86 80 86 68 V30" fill="{c}"/><path d="M24 14 L44 34 M76 14 L56 34" stroke="{l}" stroke-width="7" stroke-linecap="round"/>',
  wind: '<path d="M10 34 H56 A15 15 0 1 0 41 19 M6 56 H72 A15 15 0 1 1 57 71 M14 78 H42" stroke="{c}" stroke-width="9" fill="none" stroke-linecap="round"/>',
  belt: '<rect x="8" y="40" width="84" height="22" rx="9" fill="{c}"/><rect x="40" y="34" width="20" height="34" rx="5" fill="none" stroke="{l}" stroke-width="7"/>',
  thorncrown: '<path d="M14 76 L20 36 L38 58 L50 28 L62 58 L80 36 L86 76 Z" fill="{c}"/><path d="M26 88 L34 76 L44 88 L54 76 L64 88 L74 76" stroke="{l}" stroke-width="6" fill="none" stroke-linejoin="round"/>',
  flask: '<path d="M42 8 H58 M46 8 V34 L26 74 A12 12 0 0 0 37 92 H63 A12 12 0 0 0 74 74 L54 34 V8" fill="none" stroke="{l}" stroke-width="7" stroke-linejoin="round"/><path d="M34 64 H66 L72 76 A9 9 0 0 1 63 88 H37 A9 9 0 0 1 28 76 Z" fill="{c}"/>',
};

export function cardArt(kind, suit) {
  const id = nextId();
  const body = (ICONS[kind] || ICONS.spark)
    .replaceAll('{c}', suit.color).replaceAll('{l}', '#fff3e0');
  return `<svg viewBox="0 0 100 100" class="card-art-svg" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="50%" cy="38%" r="75%">
      <stop offset="0%" stop-color="${suit.color}" stop-opacity=".55"/>
      <stop offset="70%" stop-color="${suit.deep}" stop-opacity=".9"/>
      <stop offset="100%" stop-color="#0d0a14"/>
    </radialGradient></defs>
    <rect width="100" height="100" fill="url(#${id})"/>
    <circle cx="50" cy="50" r="41" fill="none" stroke="${suit.color}" stroke-opacity=".35" stroke-width="1.6"/>
    <g>${body}</g></svg>`;
}

export function relicArt(kind) {
  const body = (ICONS[kind] || ICONS.charm)
    .replaceAll('{c}', '#ffd94d').replaceAll('{l}', '#fff3e0');
  return `<svg viewBox="0 0 100 100" class="relic-svg" aria-hidden="true"><g>${body}</g></svg>`;
}

export function potionArt(color) {
  const body = ICONS.flask.replaceAll('{c}', color).replaceAll('{l}', '#e8e2d4');
  return `<svg viewBox="0 0 100 100" class="potion-svg" aria-hidden="true"><g>${body}</g></svg>`;
}

// Enemy silhouettes in a 160x160 box: a dark body mass, glowing eyes, and a
// signature feature per kind (horns, hood, crown, wings...).
const FEATURES = {
  ashling: '<path d="M52 44 L38 16 L62 34 M108 44 L122 16 L98 34" fill="{c}"/>',
  hound: '<path d="M44 52 L28 22 L58 38 M116 52 L132 22 L102 38" fill="{c}"/><path d="M62 108 L80 124 L98 108 L92 128 H68 Z" fill="#e8e2d4"/>',
  brute: '<circle cx="46" cy="40" r="17" fill="{c}"/><circle cx="112" cy="34" r="21" fill="{c}"/><circle cx="80" cy="24" r="15" fill="{c}"/>',
  acolyte: '<path d="M80 6 L116 62 L44 62 Z" fill="{c}"/>',
  sentinel: '<rect x="46" y="10" width="68" height="16" rx="6" fill="{c}"/><path d="M80 26 V48" stroke="{c}" stroke-width="10"/>',
  witch: '<path d="M80 2 L104 52 H56 Z" fill="{c}"/><ellipse cx="80" cy="54" rx="52" ry="10" fill="{c}"/>',
  reaver: '<path d="M40 70 C10 52 4 24 12 6 C30 24 44 30 56 32 M120 70 C150 52 156 24 148 6 C130 24 116 30 104 32" fill="{c}"/>',
  knight: '<path d="M80 4 C92 22 92 40 80 54 C68 40 68 22 80 4Z" fill="{c}"/><rect x="52" y="46" width="56" height="10" rx="5" fill="{c}"/>',
  champion: '<path d="M42 40 L22 8 L58 30 M118 40 L138 8 L102 30" fill="{c}"/><circle cx="80" cy="96" r="15" fill="{c}"/>',
  sister: '<path d="M80 8 C104 8 118 30 116 58 L44 58 C42 30 56 8 80 8Z" fill="{c}"/><path d="M62 104 C70 96 90 96 98 104" stroke="{c}" stroke-width="6" fill="none" stroke-linecap="round"/>',
  king: '<path d="M38 44 L46 12 L66 34 L80 6 L94 34 L114 12 L122 44 Z" fill="{c}"/><circle cx="80" cy="30" r="7" fill="#fff3e0"/>',
};

export function enemyArt(kind, hue) {
  const id = nextId();
  const feature = (FEATURES[kind] || FEATURES.ashling).replaceAll('{c}', hue);
  return `<svg viewBox="0 0 160 160" class="enemy-svg" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="${hue}" stop-opacity=".5"/>
      <stop offset="100%" stop-color="#0d0a14" stop-opacity="0"/>
    </radialGradient></defs>
    <ellipse cx="80" cy="82" rx="76" ry="74" fill="url(#${id})"/>
    <ellipse cx="80" cy="146" rx="52" ry="9" fill="#000" opacity=".45"/>
    <path d="M80 34 C112 34 128 62 126 96 C124 128 106 146 80 146 C54 146 36 128 34 96 C32 62 48 34 80 34Z" fill="#1b1626" stroke="${hue}" stroke-width="3"/>
    ${feature}
    <path d="M48 66 L74 74 M112 66 L86 74" stroke="${hue}" stroke-width="6" stroke-linecap="round"/>
    <circle cx="62" cy="82" r="7" fill="${hue}"/><circle cx="98" cy="82" r="7" fill="${hue}"/>
    <circle cx="62" cy="80" r="2.6" fill="#fff8ec"/><circle cx="98" cy="80" r="2.6" fill="#fff8ec"/>
    <path d="M60 112 C70 104 90 104 100 112" stroke="${hue}" stroke-width="5" fill="none" stroke-linecap="round"/>
    <path d="M40 118 L22 138 M120 118 L138 138" stroke="#1b1626" stroke-width="15" stroke-linecap="round"/>
    <path d="M40 118 L22 138 M120 118 L138 138" stroke="${hue}" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

export function heroArt() {
  const id = nextId();
  return `<svg viewBox="0 0 160 160" class="hero-svg" aria-hidden="true">
    <defs><radialGradient id="${id}" cx="50%" cy="42%" r="70%">
      <stop offset="0%" stop-color="#ff7a3c" stop-opacity=".55"/>
      <stop offset="100%" stop-color="#0d0a14" stop-opacity="0"/>
    </radialGradient></defs>
    <ellipse cx="80" cy="82" rx="76" ry="74" fill="url(#${id})"/>
    <ellipse cx="80" cy="148" rx="50" ry="9" fill="#000" opacity=".45"/>
    <path d="M80 30 C106 30 120 54 118 88 L126 146 H34 L42 88 C40 54 54 30 80 30Z" fill="#2a1c33" stroke="#ff7a3c" stroke-width="3"/>
    <path d="M80 30 C94 30 104 42 104 58 C104 74 94 86 80 86 C66 86 56 74 56 58 C56 42 66 30 80 30Z" fill="#171021"/>
    <circle cx="69" cy="58" r="4.5" fill="#ffb04d"/><circle cx="91" cy="58" r="4.5" fill="#ffb04d"/>
    <path d="M80 92 L92 112 L80 132 L68 112 Z" fill="#ff7a3c"/>
    <path d="M116 84 L140 40 L148 46 L128 96 Z" fill="#e8e2d4"/>
    <path d="M44 88 L26 112" stroke="#2a1c33" stroke-width="16" stroke-linecap="round"/>
    <path d="M20 96 L44 106 V126 C44 138 34 144 20 148 Z" fill="#123a63" stroke="#4db2ff" stroke-width="3"/>
  </svg>`;
}

// Map node glyphs.
export const NODE_GLYPHS = {
  battle: '⚔', elite: '☠', rest: '🔥', shop: '⚖', event: '?', treasure: '✦', boss: '♛', gate: '♜',
};
export const NODE_LABELS = {
  battle: 'Battle', elite: 'Elite', rest: 'Rest site', shop: 'Shop',
  event: 'Mystery', treasure: 'Treasure', boss: 'The Hollow King', gate: 'Gatekeeper',
};
