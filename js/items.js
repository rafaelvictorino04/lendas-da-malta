// Itens da loja (nomes e efeitos originais)

export const STAT_LABELS = {
  hp: 'Vida', mana: 'Mana', ad: 'Dano de Ataque', ap: 'Poder de Habilidade', armor: 'Armadura', mr: 'Resistência Mágica',
  asPct: 'Velocidade de Ataque', ms: 'Velocidade de Movimento', msPct: 'Velocidade de Movimento', haste: 'Aceleração de Habilidade',
  crit: 'Probabilidade de Crítico', critDmg: 'Dano Crítico', lifesteal: 'Roubo de Vida', lethality: 'Letalidade',
  magicPen: 'Penetração Mágica', healPower: 'Poder de Cura e Escudo', hpRegen: 'Regeneração de Vida', manaRegen: 'Regeneração de Mana',
};
const PCT = new Set(['asPct', 'msPct', 'crit', 'critDmg', 'lifesteal', 'magicPen', 'healPower']);
export function fmtStat(k, v) {
  if (PCT.has(k)) return `+${Math.round(v * 100)}% ${STAT_LABELS[k]}`;
  return `+${v} ${STAT_LABELS[k]}`;
}

export const ITEMS = [
  // Consumíveis
  { id: 'pocao', name: 'Poção de Vida', icon: '🧪', cost: 50, cat: 'Consumíveis', consumable: true, stack: 5, stats: {}, desc: 'Clica no espaço (1-6) para beber: recupera 150 de Vida ao longo de 10s.' },
  // Básicos
  { id: 'espada', name: 'Espada Longa', icon: '🗡️', cost: 350, cat: 'Básicos', stats: { ad: 10 } },
  { id: 'tomo', name: 'Tomo Antigo', icon: '📘', cost: 435, cat: 'Básicos', stats: { ap: 20 } },
  { id: 'cristal', name: 'Cristal Rubro', icon: '❤️', cost: 400, cat: 'Básicos', stats: { hp: 150 } },
  { id: 'cota', name: 'Cota de Malha', icon: '🦺', cost: 300, cat: 'Básicos', stats: { armor: 15 } },
  { id: 'manto', name: 'Manto Místico', icon: '🧣', cost: 400, cat: 'Básicos', stats: { mr: 20 } },
  { id: 'adaga', name: 'Adaga Ligeira', icon: '🔪', cost: 300, cat: 'Básicos', stats: { asPct: 0.12 } },
  { id: 'safira', name: 'Safira Azul', icon: '💎', cost: 350, cat: 'Básicos', stats: { mana: 250 } },
  { id: 'capa', name: 'Capa Ágil', icon: '🧥', cost: 600, cat: 'Básicos', stats: { crit: 0.15 } },
  { id: 'botas', name: 'Botas Simples', icon: '👟', cost: 300, cat: 'Botas', boots: true, stats: { ms: 25 } },
  // Botas avançadas
  { id: 'botas_guerra', name: 'Botas de Guerra', icon: '🥾', cost: 1000, cat: 'Botas', boots: true, from: ['botas', 'adaga'], stats: { ms: 45, asPct: 0.3 } },
  { id: 'botas_arcanas', name: 'Botas Arcanas', icon: '🪄', cost: 1100, cat: 'Botas', boots: true, from: ['botas'], stats: { ms: 45, magicPen: 0.12 } },
  { id: 'botas_blindadas', name: 'Botas Blindadas', icon: '🛡️', cost: 1000, cat: 'Botas', boots: true, from: ['botas', 'cota'], stats: { ms: 45, armor: 20, mr: 15 } },
  { id: 'botas_pressa', name: 'Botas da Pressa', icon: '⏱️', cost: 950, cat: 'Botas', boots: true, from: ['botas'], stats: { ms: 45, haste: 20 } },
  // Lendários — Ataque
  { id: 'sedenta', name: 'Lâmina Sedenta', icon: '🩸', cost: 3000, cat: 'Ataque', from: ['espada', 'espada', 'adaga'], stats: { ad: 55, lifesteal: 0.15 } },
  { id: 'gume', name: 'Gume do Infinito', icon: '⚔️', cost: 3400, cat: 'Ataque', from: ['espada', 'espada', 'capa'], stats: { ad: 70, crit: 0.25, critDmg: 0.35 } },
  { id: 'arco', name: 'Arco da Tempestade', icon: '🏹', cost: 2900, cat: 'Ataque', from: ['adaga', 'adaga', 'capa'], stats: { asPct: 0.4, crit: 0.25, msPct: 0.07 } },
  { id: 'sombria', name: 'Lâmina Sombria', icon: '🌘', cost: 3000, cat: 'Ataque', from: ['espada', 'espada'], stats: { ad: 55, lethality: 18, haste: 15 } },
  { id: 'martelo', name: 'Martelo do Titã', icon: '🔨', cost: 3200, cat: 'Ataque', from: ['espada', 'cristal', 'cristal'], stats: { ad: 40, hp: 400, haste: 20 } },
  // Lendários — Magia
  { id: 'chapeu', name: 'Chapéu do Arquimago', icon: '🎩', cost: 3600, cat: 'Magia', from: ['tomo', 'tomo', 'tomo'], stats: { ap: 130 } },
  { id: 'cetro', name: 'Cetro do Abismo', icon: '🔱', cost: 3000, cat: 'Magia', from: ['tomo', 'tomo', 'manto'], stats: { ap: 90, magicPen: 0.3, mr: 20 } },
  { id: 'orbe', name: 'Orbe do Tempo', icon: '⏳', cost: 2900, cat: 'Magia', from: ['tomo', 'safira'], stats: { ap: 80, haste: 25, mana: 300 } },
  { id: 'chama', name: 'Bastão da Chama', icon: '🔥', cost: 3100, cat: 'Magia', from: ['tomo', 'tomo', 'cristal'], stats: { ap: 85, hp: 300, haste: 10 } },
  // Lendários — Defesa
  { id: 'egide', name: 'Égide de Pedra', icon: '🪨', cost: 2900, cat: 'Defesa', from: ['cristal', 'cota', 'cota'], stats: { hp: 450, armor: 45 } },
  { id: 'veu', name: 'Véu Espiritual', icon: '🌫️', cost: 2800, cat: 'Defesa', from: ['cristal', 'manto'], stats: { hp: 350, mr: 55, hpRegen: 3 } },
  { id: 'inverno', name: 'Coração de Inverno', icon: '❄️', cost: 2700, cat: 'Defesa', from: ['cota', 'cota', 'safira'], stats: { armor: 65, haste: 20, mana: 300 } },
  { id: 'espinhos', name: 'Couraça de Espinhos', icon: '🌵', cost: 2800, cat: 'Defesa', from: ['cota', 'cristal'], stats: { armor: 55, hp: 350 } },
  // Lendários — Suporte
  { id: 'aurora', name: 'Amuleto da Aurora', icon: '🌅', cost: 2300, cat: 'Suporte', from: ['cristal', 'safira'], stats: { hp: 250, haste: 25, healPower: 0.15, manaRegen: 2 } },
  { id: 'fonte', name: 'Cajado da Fonte', icon: '⛲', cost: 2500, cat: 'Suporte', from: ['tomo', 'safira'], stats: { ap: 50, healPower: 0.2, msPct: 0.06, manaRegen: 2 } },
];

export const ITEM_BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
export const SHOP_CATS = ['Consumíveis', 'Básicos', 'Botas', 'Ataque', 'Magia', 'Defesa', 'Suporte'];
