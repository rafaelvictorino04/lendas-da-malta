// =============================================================
//  Lendas da Malta — configuração do mapa e constantes globais
// =============================================================

export const GAME_TITLE = 'Lendas da Malta';
export const MAP_SIZE = 6000;
export const TICK_RATE = 30;
export const DT = 1 / TICK_RATE;

export const TEAMS = [
  { name: 'Azul', color: '#4aa3ff', dark: '#1b4b8f', light: '#a8d4ff', glow: 'rgba(74,163,255,0.55)' },
  { name: 'Vermelha', color: '#ff5a5a', dark: '#8f2424', light: '#ffb3b3', glow: 'rgba(255,90,90,0.55)' },
];
export const NEUTRAL = 2;

// Simetria do mapa: reflexão pelo centro (equipas) e pela linha do meio (selvas)
export const mirror = (p) => ({ ...p, x: MAP_SIZE - p.x, y: MAP_SIZE - p.y });
const reflectMid = (p) => ({ ...p, x: MAP_SIZE - p.y, y: MAP_SIZE - p.x });

export const FOUNTAINS = [{ x: 330, y: 5670 }, mirror({ x: 330, y: 5670 })];
export const FOUNTAIN_RADIUS = 560;
export const NEXUS_POS = [{ x: 820, y: 5180 }, mirror({ x: 820, y: 5180 })];
export const BASE_RADIUS = 1050;

// Rotas (sentido Azul -> Vermelha). A rota de baixo é o espelho da de cima.
const TOP = [
  { x: 820, y: 4950 }, { x: 520, y: 4300 }, { x: 500, y: 1250 }, { x: 780, y: 780 },
  { x: 1250, y: 500 }, { x: 4300, y: 520 }, { x: 4950, y: 820 },
];
export const LANES = {
  top: TOP,
  mid: [{ x: 1000, y: 5000 }, { x: 5000, y: 1000 }],
  bot: TOP.slice().reverse().map(mirror),
};
export const LANE_NAMES = { top: 'Cima', mid: 'Meio', bot: 'Baixo' };
export const LANE_WIDTH = 340;

export function lanePath(team, lane) {
  return team === 0 ? LANES[lane] : LANES[lane].slice().reverse();
}

export const RIVER = [{ x: 620, y: 620 }, { x: 5380, y: 5380 }];
export const RIVER_WIDTH = 380;

// Torres da equipa Azul; as da Vermelha são o espelho (cima <-> baixo)
const BLUE_TOWERS = [
  { lane: 'top', tier: 1, x: 500, y: 2050 },
  { lane: 'top', tier: 2, x: 515, y: 3450 },
  { lane: 'mid', tier: 1, x: 2380, y: 3620 },
  { lane: 'mid', tier: 2, x: 1800, y: 4200 },
  { lane: 'bot', tier: 1, x: 3950, y: 5490 },
  { lane: 'bot', tier: 2, x: 2550, y: 5485 },
  { lane: 'base', tier: 3, x: 980, y: 4760 },
  { lane: 'base', tier: 3, x: 1240, y: 5020 },
];
const swapLane = (l) => (l === 'top' ? 'bot' : l === 'bot' ? 'top' : l);
export const TOWERS = [
  ...BLUE_TOWERS.map((t) => ({ ...t, team: 0 })),
  ...BLUE_TOWERS.map((t) => ({ ...mirror(t), lane: swapLane(t.lane), team: 1 })),
];

// Paredes da selva (círculos). Definidas para um quadrante e refletidas.
const WALLS_Q = [
  { x: 950, y: 1900, r: 170 },
  { x: 1000, y: 3150, r: 200 },
  { x: 1050, y: 4000, r: 190 },
  { x: 1550, y: 2250, r: 180 },
  { x: 1500, y: 3300, r: 160 },
  { x: 1450, y: 3950, r: 150 },
  { x: 2050, y: 2950, r: 200 },
  { x: 1900, y: 3550, r: 130 },
  { x: 1250, y: 1500, r: 110 },
];
const wallsHalf = [...WALLS_Q, ...WALLS_Q.map(reflectMid)];
export const WALLS = [...wallsHalf, ...wallsHalf.map(mirror)];
// Rochas à volta dos fossos épicos
const PIT_ROCKS = [
  { x: 1500, y: 2050, r: 90 }, { x: 2050, y: 1500, r: 90 },
];
WALLS.push(...PIT_ROCKS, ...PIT_ROCKS.map(mirror));

// Monstros neutros
export const MONSTERS = {
  lobo:    { name: 'Lobo Alfa',     hp: 1100, ad: 38, as: 0.75, armor: 12, mr: 0, range: 120, r: 34, gold: 55, xp: 95,  ms: 430, color: '#8d99ae' },
  lobinho: { name: 'Lobinho',       hp: 420,  ad: 16, as: 0.8,  armor: 5,  mr: 0, range: 110, r: 24, gold: 15, xp: 30,  ms: 430, color: '#adb5bd' },
  corvo:   { name: 'Corvo Gigante', hp: 950,  ad: 34, as: 0.7,  armor: 8,  mr: 10, range: 380, r: 32, gold: 50, xp: 85, ms: 430, color: '#3d3550', proj: 900 },
  corvinho:{ name: 'Corvinho',      hp: 320,  ad: 14, as: 0.75, armor: 0,  mr: 0, range: 340, r: 20, gold: 12, xp: 25,  ms: 430, color: '#5c5470', proj: 900 },
  sapo:    { name: 'Sapo Rei',      hp: 1600, ad: 50, as: 0.6,  armor: 18, mr: 18, range: 150, r: 44, gold: 90, xp: 150, ms: 380, color: '#6a994e' },
  golem:   { name: 'Golem',         hp: 1350, ad: 46, as: 0.6,  armor: 25, mr: 10, range: 130, r: 40, gold: 70, xp: 120, ms: 380, color: '#7f7f7f' },
  javali:  { name: 'Javali Bravo',  hp: 1400, ad: 52, as: 0.65, armor: 15, mr: 10, range: 130, r: 40, gold: 80, xp: 130, ms: 420, color: '#9c6644' },
  aranha:  { name: 'Aranha',        hp: 600,  ad: 22, as: 0.8,  armor: 6,  mr: 6, range: 120, r: 26, gold: 22, xp: 40,  ms: 430, color: '#4a4e69' },
  colosso: { name: 'Colosso de Pedra', hp: 5500, ad: 140, as: 0.5, armor: 45, mr: 45, range: 220, r: 78, gold: 250, xp: 400, ms: 300, color: '#8a5a44', epic: true },
  serpente:{ name: 'Serpente do Rio',  hp: 4800, ad: 120, as: 0.55, armor: 35, mr: 55, range: 450, r: 70, gold: 250, xp: 400, ms: 300, color: '#2a9d8f', epic: true, proj: 1100 },
};

const CAMPS_Q = [
  { name: 'Lobos', x: 1350, y: 2750, spawn: [['lobo', 0, 0], ['lobinho', -60, 70], ['lobinho', 70, 60]] },
  { name: 'Corvos', x: 1760, y: 3150, spawn: [['corvo', 0, 0], ['corvinho', -70, 40], ['corvinho', 50, -70], ['corvinho', 70, 50]] },
  { name: 'Sapo Rei', x: 880, y: 4400, spawn: [['sapo', 0, 0]] },
];
const CAMPS_Q2 = [
  { name: 'Golems', spawn: [['golem', 0, 0], ['aranha', 70, 50]] },
  { name: 'Aranhas', spawn: [['aranha', 0, 0], ['aranha', -60, 60], ['aranha', 60, 60]] },
  { name: 'Javali', spawn: [['javali', 0, 0]] },
];
const blueCamps = [
  ...CAMPS_Q.map((c) => ({ ...c, side: 0 })),
  ...CAMPS_Q.map((c, i) => ({ ...reflectMid(c), name: CAMPS_Q2[i].name, spawn: CAMPS_Q2[i].spawn, side: 0 })),
];
export const CAMPS = [
  ...blueCamps,
  ...blueCamps.map((c) => ({ ...mirror(c), side: 1 })),
];
export const EPICS = [
  { name: 'Colosso de Pedra', x: 1750, y: 1750, spawn: [['colosso', 0, 0]], epic: 'colosso' },
  { name: 'Serpente do Rio', x: 4250, y: 4250, spawn: [['serpente', 0, 0]], epic: 'serpente' },
];

export const VISION = {
  champ: 1150, minion: 800, tower: 1150, nexus: 1250, fountain: 1300, turret: 750, ward: 900,
};

export const MINION_TYPES = {
  melee:  { hp: 480, ad: 13, as: 1.2,  range: 100, r: 24, armor: 0,  mr: 0,  gold: 21, xp: 60, ms: 325 },
  ranged: { hp: 300, ad: 23, as: 0.67, range: 500, r: 22, armor: 0,  mr: 0,  gold: 14, xp: 30, ms: 325, proj: 1100 },
  siege:  { hp: 950, ad: 42, as: 0.5,  range: 300, r: 32, armor: 30, mr: 0,  gold: 60, xp: 95, ms: 325, proj: 1200 },
};

export const ROLE_NAMES = { top: 'Cima', jg: 'Selva', mid: 'Meio', bot: 'Atirador', sup: 'Suporte' };
export const ROLE_ORDER = { 1: ['mid'], 2: ['mid', 'top'], 3: ['top', 'mid', 'bot'], 4: ['top', 'jg', 'mid', 'bot'], 5: ['top', 'jg', 'mid', 'bot', 'sup'] };
