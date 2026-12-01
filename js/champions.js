// =============================================================
//  Campeões — a malta toda. Cada habilidade usa a API do jogo (G).
//  O visual (rig) segue a imagem de cada um em champions/.
// =============================================================

export const V = (arr, r) => (Array.isArray(arr) ? arr[Math.max(0, Math.min(r, arr.length - 1))] : arr);

const BASE = {
  tank:     { hp: 660, hpL: 108, mana: 320, manaL: 42, ad: 60, adL: 3.4, as: 0.64, asL: 0.018, armor: 36, armorL: 4.6, mr: 32, mrL: 2.0, ms: 340, range: 150, hpRegen: 1.8, hpRegenL: 0.16, manaRegen: 1.6, manaRegenL: 0.09 },
  fighter:  { hp: 630, hpL: 102, mana: 300, manaL: 40, ad: 66, adL: 4.0, as: 0.68, asL: 0.022, armor: 34, armorL: 4.2, mr: 32, mrL: 2.0, ms: 345, range: 160, hpRegen: 1.7, hpRegenL: 0.15, manaRegen: 1.6, manaRegenL: 0.09 },
  assassin: { hp: 590, hpL: 96,  mana: 320, manaL: 40, ad: 66, adL: 3.6, as: 0.67, asL: 0.024, armor: 30, armorL: 4.2, mr: 32, mrL: 1.8, ms: 350, range: 140, hpRegen: 1.6, hpRegenL: 0.14, manaRegen: 1.6, manaRegenL: 0.09 },
  mage:     { hp: 550, hpL: 90,  mana: 420, manaL: 52, ad: 52, adL: 3.0, as: 0.64, asL: 0.015, armor: 22, armorL: 4.2, mr: 30, mrL: 1.3, ms: 335, range: 525, projSpeed: 1600, hpRegen: 1.2, hpRegenL: 0.12, manaRegen: 2.2, manaRegenL: 0.14 },
  marksman: { hp: 570, hpL: 92,  mana: 320, manaL: 38, ad: 62, adL: 3.3, as: 0.66, asL: 0.03,  armor: 26, armorL: 4.2, mr: 30, mrL: 1.3, ms: 330, range: 575, projSpeed: 2000, hpRegen: 1.2, hpRegenL: 0.12, manaRegen: 1.6, manaRegenL: 0.1 },
  support:  { hp: 570, hpL: 92,  mana: 400, manaL: 48, ad: 50, adL: 3.0, as: 0.63, asL: 0.015, armor: 26, armorL: 4.0, mr: 30, mrL: 1.3, ms: 335, range: 525, projSpeed: 1500, hpRegen: 1.4, hpRegenL: 0.13, manaRegen: 2.2, manaRegenL: 0.14 },
};
const stats = (base, over = {}) => ({ ...BASE[base], ...over });
const art = (id) => ({ portrait: `assets/${id}/portrait.jpg`, splash: `assets/${id}/splash.jpg` });

export const CHAMPIONS = [
  // ---------------------------------------------------------------
  {
    id: 'rafaelv', name: 'RafaelV', title: 'O Espadachim Rúnico', role: 'Mago', color: '#3a86ff', initials: 'RV', emoji: '⚔️',
    lanes: ['mid', 'bot', 'top', 'jg', 'sup'], projStyle: 'runesword',
    stats: stats('mage'),
    lore: 'Empunha duas lâminas rúnicas carregadas de relâmpago. Ninguém sabe onde as arranjou, e ele também não conta.',
    art: art('rafaelv'),
    rig: {
      head: 'face', face: 'assets/rafaelv/face.png', hood: '#1c2433', skin: '#e0b48f',
      top: '#26324a', skirt: 'robe', skirtColor: '#26324a', sleeve: '#26324a', forearm: '#9aa7b3', glove: '#4a3426',
      pants: '#1a2230', boots: '#3a2a1f', belt: '#4a3222', steel: '#9aa7b3', trim: '#c9a227', pauldron: 'steel', rune: '#5ec8ff',
      chest: 'gem', emblem: '#7bf15a', front: 'blade', back: 'blade', weaponColor: '#5ec8ff', glowColor: '#5ec8ff', sparks: '#5ec8ff',
    },
    passive: {
      name: 'Sobrecarga', icon: '🔋', desc: 'Lançar W, E ou R reduz a recarga da Lâmina Rúnica (Q) em 1,5s.',
      onCast(G, c, slot) { if (slot >= 1 && slot <= 3) G.reduceCd(c, 0, 1.5); },
    },
    build: ['botas_arcanas', 'orbe', 'chapeu', 'cetro', 'veu', 'chama'],
    skillOrder: [0, 1, 2],
    abilities: [
      {
        name: 'Lâmina Rúnica', icon: '🗡️', cd: [5, 4.5, 4, 3.5, 3], cost: [45, 50, 55, 60, 65], range: 1050, target: 'skillshot', width: 60, windup: 0.18,
        desc: 'Arremessa uma lâmina espectral que causa 80/125/170/215/260 (+60% PH) de dano mágico ao primeiro inimigo atingido.',
        ai: { use: 'skillshot', range: 1000, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1600, range: 1050, width: 60, style: 'runesword', color: '#5ec8ff',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([80, 125, 170, 215, 260], r), 0, 0.6), 'magic'); G.fx('zap', tg.x, tg.y, { color: '#7fd8ff', r: 90 }); },
          });
          G.sound('magic', c);
        },
      },
      {
        name: 'Fenda Relâmpago', icon: '⚡', cd: [12, 11, 10, 9, 8], cost: [70, 75, 80, 85, 90], range: 850, radius: 260, target: 'ground', windup: 0.15,
        desc: 'Crava as lâminas no chão e abre uma fenda elétrica que, após 0,6s, causa 70/110/150/190/230 (+50% PH) de dano mágico e abranda os inimigos em 40% durante 1,5s.',
        ai: { use: 'ground', range: 850, delay: 0.75, farm: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 260, delay: 0.6, style: 'telegraph', color: '#3a86ff',
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.5), 'magic'); G.buff(e, 'slow', 1.5, 0.4, c); }
              G.fx('zap', a.x, a.y, { color: '#7fd8ff', r: a.radius }); G.fx('ring', a.x, a.y, { color: '#5ec8ff', r: a.radius }); G.sound('zap', a);
            },
          });
        },
      },
      {
        name: 'Passo Astral', icon: '✨', cd: [18, 16.5, 15, 13.5, 12], cost: 60, range: 450, target: 'ground', windup: 0, isDash: true,
        desc: 'Teleporta-se até 450 unidades e ganha 25% de Velocidade de Movimento durante 1,5s.',
        ai: { use: 'blink', range: 450 },
        cast(G, c, t) { G.blink(c, t.x, t.y, 450); G.buff(c, 'speed', 1.5, 0.25, c); },
      },
      {
        name: 'Chuva de Lâminas', icon: '⚔️', cd: [100, 85, 70], cost: 100, range: 950, radius: 420, target: 'ground', windup: 0.25,
        desc: 'ULTIMATE: Faz chover lâminas espectrais sobre uma área. Após 1s cravam-se no chão, causando 250/400/550 (+90% PH) de dano mágico e atordoando durante 0,8s.',
        ai: { use: 'ground', range: 950, delay: 1.25, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 420, delay: 1.0, style: 'swordrain', color: '#5ec8ff',
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([250, 400, 550], r), 0, 0.9), 'magic'); G.buff(e, 'stun', 0.8, 0, c); }
              G.fx('explosion', a.x, a.y, { color: '#5ec8ff', r: a.radius }); G.fx('zap', a.x, a.y, { color: '#bdeaff', r: a.radius });
              G.sound('bigboom', a); G.shake(a.x, a.y, 14);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'ivan', name: 'Ivan', title: 'O Hacker', role: 'Lutador', color: '#8b5cf6', initials: 'IV', emoji: '⌨️',
    lanes: ['top', 'jg', 'mid', 'sup', 'bot'],
    stats: stats('fighter'),
    lore: 'Escreve código mais depressa do que tu lês. Quando o programa não compila, o teclado RGB passa a ser uma arma.',
    art: art('ivan'),
    rig: {
      head: 'face', skin: '#e8b48f', top: '#23202e', sleeve: '#2a2638', forearm: '#3b3550', glove: '#1f1d29', fingerless: true,
      screen: '#22d3ee', bracerRunes: '#22d3ee', chest: 'circuit', pauldron: 'rgbfan', cables: true,
      pants: '#2b2a35', boots: '#15141b', belt: '#3a3446', buckle: '#9ca3af', skirt: 'none',
      front: 'keyboard', back: 'none', glowColor: '#a855f7', sparks: '#c084fc', bulk: 0.95,
    },
    passive: { name: 'Download Ilegal', icon: '💾', desc: 'Rouba 8% do dano que causa e transforma-o em Vida (Roubo de Vida).', stats: { lifesteal: 0.08 } },
    build: ['botas_blindadas', 'martelo', 'sedenta', 'egide', 'veu', 'gume'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Teclado Giratório', icon: '⌨️', cd: [8, 7.5, 7, 6.5, 6], cost: 40, radius: 320, target: 'self', windup: 0,
        desc: 'Gira o teclado RGB à sua volta, causando 60/95/130/165/200 (+90% DA) de dano físico. Cura 30 (+4% Vida em falta) por campeão atingido.',
        ai: { use: 'selfaoe', radius: 300, farm: true },
        cast(G, c, t, r) {
          let champs = 0;
          for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) { G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.9), 'phys'); if (e.kind === 'champ') champs++; }
          if (champs) G.healUnit(c, c, champs * (30 + 0.04 * (c.stats.maxHp - c.hp)));
          G.fx('spin', c.x, c.y, { color: '#c084fc', r: 320 }); G.fx('ring', c.x, c.y, { color: '#22d3ee', r: 300 }); G.sound('swing', c);
        },
      },
      {
        name: 'Overclock', icon: '🖥️', cd: 14, cost: 50, radius: 350, target: 'self', windup: 0,
        desc: 'Faz overclock: ganha 30/40/50/60/70% de Velocidade de Ataque e 15% de Velocidade de Movimento durante 4s. Os inimigos próximos ficam com lag (30% mais lentos).',
        ai: { use: 'buff', range: 300 },
        cast(G, c, t, r) {
          G.buff(c, 'as', 4, V([0.3, 0.4, 0.5, 0.6, 0.7], r), c); G.buff(c, 'speed', 4, 0.15, c);
          for (const e of G.enemiesIn(c.team, c.x, c.y, 350)) G.buff(e, 'slow', 1.5, 0.3, c);
          G.fx('zap', c.x, c.y, { color: '#22d3ee', r: 350 }); G.sound('zap', c);
        },
      },
      {
        name: 'Ctrl+Avançar', icon: '⏩', cd: [12, 11, 10, 9, 8], cost: 45, range: 475, target: 'dir', windup: 0, isDash: true,
        desc: 'Atalho de teclado: avança 475 unidades, causando 50/80/110/140/170 (+60% DA) de dano físico aos inimigos no caminho.',
        ai: { use: 'dashEngage', range: 475 },
        cast(G, c, t, r) { G.dash(c, t.x, t.y, { speed: 1400, max: 475, width: 130, onHit: (e) => G.dmg(c, e, G.calc(c, V([50, 80, 110, 140, 170], r), 0.6), 'phys') }); G.sound('dash', c); },
      },
      {
        name: 'Ctrl+Alt+Delete', icon: '💥', cd: [90, 75, 60], cost: 100, range: 700, radius: 320, target: 'ground', windup: 0.1, isDash: true,
        desc: 'ULTIMATE: Salta para uma área e esmaga o teclado no chão: 200/325/450 (+80% DA) de dano físico e os inimigos são projetados ao ar durante 0,8s.',
        ai: { use: 'ground', range: 700, delay: 0.5, ult: true, engage: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, {
            speed: 1300, max: 700, leap: true,
            onEnd: () => {
              for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) { G.dmg(c, e, G.calc(c, V([200, 325, 450], r), 0.8), 'phys'); G.buff(e, 'knockup', 0.8, 0, c); }
              G.fx('explosion', c.x, c.y, { color: '#a855f7', r: 320 }); G.fx('zap', c.x, c.y, { color: '#22d3ee', r: 320 }); G.sound('bigboom', c); G.shake(c.x, c.y, 12);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pedro', name: 'Pedro', title: 'O Alquimista Doce', role: 'Atirador', color: '#f472b6', initials: 'PE', emoji: '🍬',
    lanes: ['bot', 'mid', 'top', 'jg', 'sup'], projStyle: 'sugar',
    stats: stats('marksman'),
    lore: 'Transforma açúcar em magia. Traz sempre frascos ao ombro, bolsos cheios de doces e um sorriso que derrete qualquer um.',
    art: art('pedro'),
    rig: {
      head: 'face', skin: '#e9b48e', top: '#c9a24a', sleeve: '#6b1d3a', forearm: '#c9a24a', glove: '#e9b48e', cuff: '#d4a017',
      steel: '#a8b0b8', trim: '#d4a017', pauldron: 'vials', pauldronBack: 'steel', chest: 'alchemist',
      skirt: 'coat', skirtColor: '#6b1d3a', skirtTrim: '#d4a017', pants: '#2b2730', knee: '#c9a24a', boots: '#4a3222',
      belt: '#5a3a22', buckle: '#d4a017', pouches: true, pump: true,
      front: 'sugar', back: 'sugar', glowColor: '#ff8fd1', sparks: '#ffe3f4', sparkUp: true, bulk: 1.05,
    },
    passive: {
      name: 'Dose Dupla', icon: '🍭', desc: 'Cada 4.º ataque básico causa 60% de dano adicional.',
      attackMod(G, c) { c.atkCount = (c.atkCount || 0) + 1; return c.atkCount % 4 === 0 ? 1.6 : 1; },
    },
    build: ['botas_guerra', 'gume', 'arco', 'sedenta', 'veu', 'egide'],
    skillOrder: [0, 1, 2],
    abilities: [
      {
        name: 'Rajada de Açúcar', icon: '🧊', cd: [7, 6.5, 6, 5.5, 5], cost: 40, range: 1150, width: 70, target: 'skillshot', windup: 0.2,
        desc: 'Dispara um jato de açúcar cristalizado que trespassa todos os inimigos numa linha, causando 40/70/100/130/160 (+110% DA) de dano físico.',
        ai: { use: 'skillshot', range: 1100, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, { tx: t.x, ty: t.y, speed: 2400, range: 1150, width: 70, pierce: true, style: 'sugarbeam', color: '#ffd6f2', onHit: (tg) => G.dmg(c, tg, G.calc(c, V([40, 70, 100, 130, 160], r), 1.1), 'phys') });
          G.sound('magic', c);
        },
      },
      {
        name: 'Energia Doce', icon: '🍭', cd: 16, cost: 50, target: 'self', windup: 0,
        desc: 'Trinca um doce mágico: ganha 40/50/60/70/80% de Velocidade de Ataque e 10% de Velocidade de Movimento durante 5s.',
        ai: { use: 'buff', range: 600 },
        cast(G, c, t, r) { G.buff(c, 'as', 5, V([0.4, 0.5, 0.6, 0.7, 0.8], r), c); G.buff(c, 'speed', 5, 0.1, c); G.fx('ring', c.x, c.y, { color: '#ff8fd1', r: 120 }); G.fx('burst', c.x, c.y, { color: '#ffffff' }); G.sound('buff', c); },
      },
      {
        name: 'Passo Açucarado', icon: '✨', cd: [14, 13, 12, 11, 10], cost: 30, range: 350, target: 'dir', windup: 0, isDash: true,
        desc: 'Desliza 350 unidades numa nuvem de açúcar e ganha 20% de Velocidade de Movimento durante 1s.',
        ai: { use: 'dashEscape', range: 350 },
        cast(G, c, t) { G.dash(c, t.x, t.y, { speed: 1600, max: 350 }); G.buff(c, 'speed', 1, 0.2, c); G.fx('burst', c.x, c.y, { color: '#ffd6f2' }); G.sound('dash', c); },
      },
      {
        name: 'Bomba de Rebuçado', icon: '🍬', cd: [90, 80, 70], cost: 100, range: 3500, width: 120, target: 'skillshot', windup: 0.5,
        desc: 'ULTIMATE: Arremessa um rebuçado gigante que atravessa o mapa e explode no primeiro campeão: 250/400/550 (+120% DA) de dano físico, metade a quem estiver perto.',
        ai: { use: 'skillshot', range: 2500, ult: true, champsOnly: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 2600, range: 3500, width: 120, minions: false, style: 'candy', color: '#ff4d8d',
            onHit: (tg) => {
              const d = G.calc(c, V([250, 400, 550], r), 1.2);
              G.dmg(c, tg, d, 'phys');
              for (const e of G.enemiesIn(c.team, tg.x, tg.y, 280)) if (e !== tg) G.dmg(c, e, d * 0.5, 'phys');
              G.fx('explosion', tg.x, tg.y, { color: '#ff4d8d', r: 280 }); G.fx('burst', tg.x, tg.y, { color: '#ffffff' }); G.sound('bigboom', tg); G.shake(tg.x, tg.y, 10);
            },
          });
          G.sound('cannon', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'grifo', name: 'Grifo', title: 'O Caixa Implacável', role: 'Assassino', color: '#d62839', initials: 'GR', emoji: '🧾',
    lanes: ['jg', 'mid', 'top', 'bot', 'sup'],
    stats: stats('assassin'),
    lore: 'Guerreiro do supermercado: nunca se engana no troco e ninguém sai da loja sem pagar.',
    art: art('grifo'),
    rig: {
      head: 'face', skin: '#c98e6b', top: '#c5ccd3', top2: '#b91c1c', sleeve: '#b91c1c', forearm: '#c5ccd3', glove: '#4a3426',
      steel: '#c5ccd3', pauldronColor: '#c1121f', trim: '#e9ecef', pauldron: 'steel', chest: 'apron', skirt: 'apron',
      pants: '#3b2a22', knee: '#c5ccd3', boots: '#7a1d1d', belt: '#5a3a22', buckle: '#c5ccd3',
      front: 'register', back: 'none', glowColor: '#ffb703', sparks: '#ffd166', bulk: 1.15, scale: 1.02,
    },
    passive: {
      name: 'Últimas Unidades', icon: '🏷️', desc: 'Causa 15% de dano adicional a campeões com menos de 40% de Vida.',
      damageMod(G, c, tg) { return tg.kind === 'champ' && tg.hp < tg.stats.maxHp * 0.4 ? 1.15 : 1; },
    },
    build: ['botas_pressa', 'sombria', 'sedenta', 'gume', 'egide', 'veu'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Leitura Ótica', icon: '📟', cd: [9, 8, 7, 6, 5], cost: 40, range: 600, target: 'enemy', windup: 0, isDash: true,
        desc: 'Salta para um inimigo e passa-o no leitor: 70/105/140/175/210 (+80% DA) de dano físico. Se o matar, a recarga reinicia.',
        ai: { use: 'target', range: 600, farm: true },
        cast(G, c, t, r) {
          const tg = G.get(t.id); if (!tg) return;
          G.dash(c, tg.x, tg.y, {
            speed: 1800, max: 900, targetId: tg.id,
            onEnd: () => {
              if (tg.dead || G.dist(c, tg) > 250) return;
              G.dmg(c, tg, G.calc(c, V([70, 105, 140, 175, 210], r), 0.8), 'phys');
              G.fx('laser', tg.x - 80, tg.y - 20, { color: '#22c55e', x2: tg.x + 80, y2: tg.y + 10 }); G.fx('slash', tg.x, tg.y, { color: '#ef4444' });
              if (tg.dead) G.resetCd(c, 0);
            },
          });
          G.sound('swing', c);
        },
      },
      {
        name: 'Caixa Fechada', icon: '🚫', cd: [22, 20, 18, 16, 14], cost: 60, target: 'self', windup: 0,
        desc: 'Põe a placa de "caixa fechada" e desaparece: fica invisível durante 2,5/2,75/3/3,25/3,5s e ganha 30% de Velocidade de Movimento. Atacar revela-o.',
        ai: { use: 'invis' },
        cast(G, c, t, r) { G.buff(c, 'invis', V([2.5, 2.75, 3, 3.25, 3.5], r), 0, c); G.buff(c, 'speed', V([2.5, 2.75, 3, 3.25, 3.5], r), 0.3, c); G.fx('smoke', c.x, c.y, { color: '#adb5bd' }); G.sound('stealth', c); },
      },
      {
        name: 'Talão Cortante', icon: '🧾', cd: [10, 9, 8, 7, 6], cost: 40, radius: 300, target: 'self', windup: 0,
        desc: 'Gira com uma fita de talões afiada: 60/95/130/165/200 (+60% DA) de dano físico à volta e abranda 35% durante 1,5s.',
        ai: { use: 'selfaoe', radius: 280, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 300)) { G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.6), 'phys'); G.buff(e, 'slow', 1.5, 0.35, c); }
          G.fx('spin', c.x, c.y, { color: '#f8f9fa', r: 300 }); G.fx('burst', c.x, c.y, { color: '#ffd166' }); G.sound('swing', c);
        },
      },
      {
        name: 'Fecho de Caixa', icon: '💶', cd: [80, 65, 50], cost: 100, range: 750, target: 'enemy', champsOnly: true, windup: 0, isDash: true,
        desc: 'ULTIMATE: Salta sobre um campeão inimigo e fecha-lhe a conta: 150/250/350 (+100% DA) mais 25% da Vida em falta do alvo como dano físico.',
        ai: { use: 'target', range: 750, ult: true, champsOnly: true, execute: true },
        cast(G, c, t, r) {
          const tg = G.get(t.id); if (!tg) return;
          G.dash(c, tg.x, tg.y, {
            speed: 2000, max: 1100, targetId: tg.id, leap: true,
            onEnd: () => {
              if (tg.dead || G.dist(c, tg) > 260) return;
              const miss = tg.stats.maxHp - tg.hp;
              G.dmg(c, tg, G.calc(c, V([150, 250, 350], r), 1.0) + miss * 0.25, 'phys');
              G.fx('explosion', tg.x, tg.y, { color: '#ffd166', r: 160 }); G.fx('burst', tg.x, tg.y, { color: '#ffb703' }); G.sound('bigboom', tg); G.shake(tg.x, tg.y, 8);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pinho', name: 'Pinho', title: 'O DJ', role: 'Tanque', color: '#c026d3', initials: 'PI', emoji: '🎧',
    lanes: ['top', 'sup', 'jg', 'mid', 'bot'],
    stats: stats('tank'),
    lore: 'Quando ele mete o som, ninguém sai da pista. Literalmente: o baixo prende-te ao chão.',
    art: art('pinho'),
    rig: {
      head: 'face', skin: '#e2ae8b', top: '#9aa3ad', sleeve: '#3b3446', forearm: '#9aa3ad', glove: '#6d28d9', fingerless: true,
      bracerRunes: '#ff2bd6', chest: 'neon', pauldron: 'neon', neck: 'headphones', backpack: true,
      pants: '#2a2633', knee: '#9aa3ad', boots: '#1b1a22', belt: '#2a2633', buckle: '#ff2bd6', skirt: 'none',
      front: 'turntable', back: 'none', glowColor: '#ff2bd6', sparks: '#c084fc', bulk: 1.0, scale: 1.02,
    },
    passive: { name: 'Plateia Fiel', icon: '🎧', desc: 'Os fãs dão-lhe força: ganha 10% de Vida máxima adicional.', hpPct: 0.1 },
    build: ['botas_blindadas', 'egide', 'veu', 'inverno', 'espinhos', 'martelo'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Disco Voador', icon: '💿', cd: [12, 11, 10, 9, 8], cost: 55, range: 950, width: 70, target: 'skillshot', windup: 0.2,
        desc: 'Atira um disco de vinil que causa 70/110/150/190/230 (+40% PH) (+3% Vida máx.) de dano mágico e prende o inimigo à batida (enraíza) durante 1/1,1/1,2/1,3/1,4s.',
        ai: { use: 'skillshot', range: 900, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1450, range: 950, width: 70, style: 'vinyl', color: '#ff2bd6',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.4, 0, 0.03), 'magic'); G.buff(tg, 'root', V([1, 1.1, 1.2, 1.3, 1.4], r), 0, c); G.fx('ring', tg.x, tg.y, { color: '#ff2bd6', r: 80 }); },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Isolamento Acústico', icon: '🔊', cd: 14, cost: 50, target: 'self', windup: 0,
        desc: 'Ergue uma barreira de som: escudo de 80/120/160/200/240 (+8% Vida máx.) e 20 de Armadura e RM durante 3s.',
        ai: { use: 'buff', range: 500, defensive: true },
        cast(G, c, t, r) { G.shield(c, c, V([80, 120, 160, 200, 240], r) + c.stats.maxHp * 0.08, 3); G.buff(c, 'armor', 3, 20, c); G.buff(c, 'mr', 3, 20, c); G.fx('ring', c.x, c.y, { color: '#4cc9f0', r: 110 }); G.sound('shield', c); },
      },
      {
        name: 'Drop do Baixo', icon: '🎚️', cd: [9, 8.5, 8, 7.5, 7], cost: 45, radius: 360, target: 'self', windup: 0.1,
        desc: 'Larga o baixo: 50/80/110/140/170 (+30% PH) (+3% Vida máx.) de dano mágico à volta e abranda 40% durante 2s.',
        ai: { use: 'selfaoe', radius: 330, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 360)) { G.dmg(c, e, G.calc(c, V([50, 80, 110, 140, 170], r), 0, 0.3, 0, 0.03), 'magic'); G.buff(e, 'slow', 2, 0.4, c); }
          G.fx('ring', c.x, c.y, { color: '#ff2bd6', r: 360 }); G.fx('ring', c.x, c.y, { color: '#4cc9f0', r: 240 }); G.sound('boom', c); G.shake(c.x, c.y, 4);
        },
      },
      {
        name: 'Pista de Dança', icon: '🪩', cd: [110, 95, 80], cost: 100, radius: 520, target: 'self', windup: 0.1,
        desc: 'ULTIMATE: Transforma o chão numa pista de dança. Após 0,5s os inimigos à volta ficam presos a dançar (enraizados) durante 1,5/1,75/2s e sofrem 150/250/350 (+60% PH) de dano mágico.',
        ai: { use: 'selfaoe', radius: 450, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: c.x, y: c.y, radius: 520, delay: 0.5, style: 'telegraph', color: '#c026d3', follow: c.id,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([150, 250, 350], r), 0, 0.6), 'magic'); G.buff(e, 'root', V([1.5, 1.75, 2], r), 0, c); G.fx('burst', e.x, e.y, { color: '#ff2bd6' }); }
              G.fx('explosion', a.x, a.y, { color: '#c026d3', r: a.radius }); G.fx('ring', a.x, a.y, { color: '#4cc9f0', r: a.radius * 0.7 }); G.sound('bigboom', a); G.shake(a.x, a.y, 10);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pepe', name: 'Pepe', title: 'O Mestre do Chi', role: 'Suporte', color: '#f4d35e', initials: 'PP', emoji: '🥋',
    lanes: ['sup', 'mid', 'bot', 'top', 'jg'], projStyle: 'chi',
    stats: stats('support'),
    lore: 'Cinturão negro em artes marciais e em fazer amigos. Luta descalço e sempre com um sorriso.',
    art: art('pepe'),
    rig: {
      head: 'face', skin: '#d9a27c', top: '#f1f3f5', sleeve: '#f1f3f5', forearm: '#f1f3f5', cuff: '#d4a017', glove: '#d9a27c', noTrimMark: true,
      pauldron: 'goldswirl', chest: 'gi', skirt: 'gi', belt: '#151515', beltRunes: '#ffd166',
      pants: '#f1f3f5', shin: '#e9ecef', boots: '#d9a27c', barefoot: true,
      front: 'fists', back: 'fists', glowColor: '#ffd166', sparks: '#ffe8a3', sparkUp: true, bulk: 1.12, scale: 0.68, legScale: 0.5, headScale: 1.4,
    },
    passive: { name: 'Chi Interior', icon: '☯️', desc: 'As curas e escudos do Pepe são 10% mais fortes.', stats: { healPower: 0.1 } },
    build: ['botas_pressa', 'aurora', 'fonte', 'veu', 'egide', 'orbe'],
    skillOrder: [1, 0, 2],
    abilities: [
      {
        name: 'Palma de Chi', icon: '🖐️', cd: [14, 13, 12, 11, 10], cost: 60, range: 1000, width: 80, target: 'skillshot', windup: 0.2,
        desc: 'Lança uma onda de chi dourado que causa 60/100/140/180/220 (+50% PH) de dano mágico e atordoa o primeiro inimigo durante 1/1,1/1,2/1,3/1,4s.',
        ai: { use: 'skillshot', range: 950, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1600, range: 1000, width: 80, style: 'chiwave', color: '#ffd166',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 100, 140, 180, 220], r), 0, 0.5), 'magic'); G.buff(tg, 'stun', V([1, 1.1, 1.2, 1.3, 1.4], r), 0, c); G.fx('burst', tg.x, tg.y, { color: '#ffd166' }); },
          });
          G.sound('magic', c);
        },
      },
      {
        name: 'Chi Curativo', icon: '✨', cd: [12, 11.5, 11, 10.5, 10], cost: [60, 65, 70, 75, 80], range: 800, target: 'ally', windup: 0.1,
        desc: 'Canaliza chi para um aliado (ou para si): cura 70/100/130/160/190 (+40% PH). Se curar outro, o Pepe recupera metade.',
        ai: { use: 'heal', range: 800 },
        cast(G, c, t, r) {
          const tg = G.get(t.id) || c;
          const amt = G.calc(c, V([70, 100, 130, 160, 190], r), 0, 0.4);
          G.healUnit(c, tg, amt); if (tg !== c) G.healUnit(c, c, amt * 0.5);
          G.fx('heal', tg.x, tg.y, { color: '#ffe8a3' }); G.sound('heal', tg);
        },
      },
      {
        name: 'Guarda Dourada', icon: '🛡️', cd: 13, cost: 50, range: 800, target: 'ally', windup: 0,
        desc: 'Protege um aliado com uma guarda de chi: escudo de 60/90/120/150/180 (+40% PH) durante 2,5s e 20% de Velocidade de Movimento.',
        ai: { use: 'shield', range: 800 },
        cast(G, c, t, r) {
          const tg = G.get(t.id) || c;
          G.shield(c, tg, G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.4), 2.5); G.buff(tg, 'speed', 2, 0.2, c); G.fx('ring', tg.x, tg.y, { color: '#ffd166', r: 90 }); G.sound('shield', tg);
        },
      },
      {
        name: 'Kata da Harmonia', icon: '☯️', cd: [120, 105, 90], cost: 100, radius: 1200, target: 'self', windup: 0.2,
        desc: 'ULTIMATE: Executa um kata sagrado. Todos os aliados num raio enorme recuperam 150/250/350 (+60% PH) e ganham 30% de Velocidade de Movimento durante 3s.',
        ai: { use: 'healAll', ult: true },
        cast(G, c, t, r) {
          for (const a of G.alliesIn(c.team, c.x, c.y, 1200)) { G.healUnit(c, a, G.calc(c, V([150, 250, 350], r), 0, 0.6)); G.buff(a, 'speed', 3, 0.3, c); G.fx('heal', a.x, a.y, { color: '#ffe8a3' }); }
          G.fx('ring', c.x, c.y, { color: '#ffd166', r: 1200 }); G.fx('spin', c.x, c.y, { color: '#ffd166', r: 260 }); G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'jorge', name: 'Jorge', title: 'O Gigante da Montanha', role: 'Artilheiro', color: '#94a3b8', initials: 'JO', emoji: '🏔️',
    lanes: ['mid', 'bot', 'top', 'sup', 'jg'], projStyle: 'rock',
    stats: stats('mage', { range: 550, ad: 55 }),
    lore: 'Desceu das montanhas geladas para jogar connosco. Ainda não percebeu bem que é um gigante.',
    art: art('jorge'),
    rig: {
      head: 'face', skin: '#c98e6b', headScale: 0.78, top: '#c98e6b', sleeve: '#c98e6b', forearm: '#8a8f94', bracerBulk: 3, ropeWrap: true, wristSpike: true,
      glove: '#c98e6b', chest: 'chains', pauldron: 'stonespike', pants: '#c98e6b', knee: '#8a8f94', shin: '#c98e6b', boots: '#5b4a3a', fur: '#8a7a68',
      belt: '#7d633d', rope: true, skirt: 'loincloth', cape: '#4b5563', capeEdge: 'torn',
      front: 'bighand', back: 'stoneclub', glowColor: '#cbd5e1', sparks: '#ffffff', bulk: 1.5, scale: 1.6,
    },
    passive: {
      name: 'Punhos de Pedra', icon: '🪨', desc: 'Os ataques básicos causam 10 (+15% PH) de dano mágico adicional.',
      onAttackHit(G, c, tg) { G.dmg(c, tg, 10 + 0.15 * G.getAP(c), 'magic', { noFx: true }); },
    },
    build: ['botas_arcanas', 'chama', 'chapeu', 'orbe', 'cetro', 'veu'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Pedregulho', icon: '🪨', cd: [6, 5.5, 5, 4.5, 4], cost: [50, 55, 60, 65, 70], range: 850, radius: 230, target: 'ground', windup: 0.15,
        desc: 'Arremessa um pedregulho que cai após 0,55s, causando 80/125/170/215/260 (+65% PH) de dano mágico na área.',
        ai: { use: 'ground', range: 850, delay: 0.7, farm: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 230, delay: 0.55, style: 'rock', color: '#94a3b8', fromX: c.x, fromY: c.y,
            onTrigger: (a) => { for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) G.dmg(c, e, G.calc(c, V([80, 125, 170, 215, 260], r), 0, 0.65), 'magic'); G.fx('explosion', a.x, a.y, { color: '#cbd5e1', r: a.radius }); G.sound('boom', a); G.shake(a.x, a.y, 5); },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Totem de Gelo', icon: '🗿', cd: [18, 17, 16, 15, 14], cost: 70, range: 500, target: 'ground', windup: 0.25,
        desc: 'Crava no chão um totem de pedra gelada durante 12s que dispara estilhaços de gelo: 25/35/45/55/65 (+25% PH) de dano mágico por tiro.',
        ai: { use: 'summon', range: 500 },
        cast(G, c, t, r) { G.spawnTurret(c, t.x, t.y, { dur: 12, hp: 300 + 60 * r, dmg: G.calc(c, V([25, 35, 45, 55, 65], r), 0, 0.25), range: 600, as: 1.1 }); G.shake(t.x, t.y, 4); G.sound('build', c); },
      },
      {
        name: 'Armadilha de Neve', icon: '❄️', cd: [14, 13, 12, 11, 10], cost: 50, range: 750, target: 'ground', windup: 0.1,
        desc: 'Esconde uma armadilha de neve (40s). Quando um inimigo passa, rebenta: 60/90/120/150/180 (+50% PH) de dano mágico e congela-o (enraíza) 1s.',
        ai: { use: 'mine', range: 750 },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 220, delay: 0.6, duration: 40, proximity: 130, style: 'mine', color: '#bae6fd', hidden: true,
            onTrigger: (a) => { for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.5), 'magic'); G.buff(e, 'root', 1, 0, c); } G.fx('explosion', a.x, a.y, { color: '#e0f2fe', r: a.radius }); G.sound('zap', a); },
          });
        },
      },
      {
        name: 'Queda da Montanha', icon: '🏔️', cd: [70, 60, 50], cost: 100, range: 2800, radius: 380, target: 'ground', windup: 0.3,
        desc: 'ULTIMATE: Arranca um pedaço de montanha e atira-o a longa distância. Após 1,6s esmaga a área: 200/325/450 (+80% PH) de dano mágico e abranda 50% durante 1,5s.',
        ai: { use: 'ground', range: 2500, delay: 1.9, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 380, delay: 1.6, style: 'mountain', color: '#94a3b8', fromX: c.x, fromY: c.y,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([200, 325, 450], r), 0, 0.8), 'magic'); G.buff(e, 'slow', 1.5, 0.5, c); }
              G.fx('explosion', a.x, a.y, { color: '#e2e8f0', r: a.radius }); G.sound('bigboom', a); G.shake(a.x, a.y, 16);
            },
          });
          G.sound('missile', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'rueda', name: 'Rueda', title: 'O Guarda-Redes', role: 'Tanque', color: '#22c55e', initials: 'RU', emoji: '🧤',
    lanes: ['top', 'sup', 'jg', 'mid', 'bot'],
    stats: stats('tank', { ms: 345 }),
    lore: 'Não há bola que passe nem adversário que o ultrapasse. Defende tudo, de luvas gigantes e sorriso de lado.',
    art: art('rueda'),
    rig: {
      head: 'face', skin: '#e2a988', top: '#16a34a', trim: '#4ade80', sleeve: '#16a34a', forearm: '#6b7280', bracerRunes: '#4ade80',
      pauldron: 'greenarmor', chest: 'jersey', belly: true, skirt: 'none', pants: '#111827', shin: '#16a34a', shinRunes: '#4ade80',
      knee: '#9ca3af', boots: '#1f2937', wideStance: true,
      front: 'bigglove', back: 'bigglove', glowColor: '#4ade80', sparks: '#86efac', bulk: 1.9, scale: 1.08, headScale: 1.08,
    },
    passive: { name: 'Saída Rápida', icon: '🧤', desc: 'Ganha 15 de Velocidade de Movimento adicional.', stats: { ms: 15 } },
    build: ['botas_blindadas', 'egide', 'inverno', 'veu', 'martelo', 'espinhos'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Pontapé de Baliza', icon: '⚽', cd: [10, 9.5, 9, 8.5, 8], cost: 50, range: 1000, width: 110, target: 'skillshot', windup: 0.2,
        desc: 'Chuta uma bola que atravessa minions e para no primeiro campeão: 70/110/150/190/230 (+50% PH) (+2% Vida máx.) de dano mágico, empurra e abranda 30%.',
        ai: { use: 'skillshot', range: 950, cc: true, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1250, range: 1000, width: 110, pierce: 'minions', style: 'football', color: '#4ade80',
            onHit: (tg, p) => { G.dmg(c, tg, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.5, 0, 0.02), 'magic'); G.buff(tg, 'slow', 1, 0.3, c); if (tg.kind === 'champ') G.knockback(tg, p.x - p.vx, p.y - p.vy, 220); },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Grito do Guarda-Redes', icon: '📣', cd: [16, 15, 14, 13, 12], cost: 60, radius: 360, target: 'self', windup: 0,
        desc: 'Grita "É MINHA!": os inimigos à volta são obrigados a atacá-lo durante 1/1,2/1,4/1,6/1,8s. Ganha 25 de Armadura e RM durante 4s.',
        ai: { use: 'selfaoe', radius: 320, cc: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 360)) { if (e.kind === 'champ') G.buff(e, 'taunt', V([1, 1.2, 1.4, 1.6, 1.8], r), 0, c); else G.forceAggro(e, c); }
          G.buff(c, 'armor', 4, 25, c); G.buff(c, 'mr', 4, 25, c);
          G.fx('ring', c.x, c.y, { color: '#4ade80', r: 360 }); G.sound('shout', c);
        },
      },
      {
        name: 'Mergulho', icon: '🧤', cd: [13, 12, 11, 10, 9], cost: 50, range: 550, target: 'dir', windup: 0, isDash: true,
        desc: 'Atira-se em voo como numa defesa: 60/95/130/165/200 (+50% DA) (+3% Vida máx.) de dano físico. Para no primeiro campeão e projeta-o ao ar 0,6s.',
        ai: { use: 'dashEngage', range: 550, cc: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, { speed: 1500, max: 550, width: 140, onHit: (e, d) => { G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.5, 0, 0, 0.03), 'phys'); if (e.kind === 'champ') { G.buff(e, 'knockup', 0.6, 0, c); d.stop = true; } } });
          G.sound('dash', c);
        },
      },
      {
        name: 'Defesa Impossível', icon: '🥅', cd: [110, 95, 80], cost: 100, range: 1250, target: 'dir', windup: 0.25, isDash: true,
        desc: 'ULTIMATE: Sai da baliza a toda a velocidade durante 1250 unidades, projetando ao ar todos os inimigos atingidos durante 1s e causando 150/250/350 (+50% DA) (+6% Vida máx.) de dano físico.',
        ai: { use: 'dashEngage', range: 1100, ult: true, cc: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, {
            speed: 1500, max: 1250, width: 180, style: 'avalanche',
            onHit: (e) => { G.dmg(c, e, G.calc(c, V([150, 250, 350], r), 0.5, 0, 0, 0.06), 'phys'); G.buff(e, 'knockup', 1, 0, c); G.fx('burst', e.x, e.y, { color: '#4ade80' }); },
            onEnd: () => { G.fx('ring', c.x, c.y, { color: '#4ade80', r: 250 }); G.shake(c.x, c.y, 10); },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'fufa', name: 'Fufa', title: 'O Craque', role: 'Assassino', color: '#f59e0b', initials: 'FU', emoji: '⚽',
    lanes: ['jg', 'mid', 'top', 'bot', 'sup'], projStyle: 'fireball',
    stats: stats('assassin', { range: 425, projSpeed: 1600, mana: 380, ad: 58 }),
    lore: 'Joga com os pés, remata com fogo e festeja antes de a bola entrar.',
    art: art('fufa'),
    rig: {
      head: 'face', skin: '#e0a985', top: '#d4a017', sleeve: '#1e293b', forearm: '#d4a017', bracerRunes: '#5ef2f2', glove: '#1f1d29', fingerless: true,
      pauldron: 'gold', chest: 'goldplate', skirt: 'none', pants: '#1e293b', shin: '#d4a017', shinRunes: '#5ef2f2', knee: '#d4a017',
      boots: '#c9971a', studs: true, ball: true, attack: 'kick',
      front: 'none', back: 'none', glowColor: '#ff8c1a', sparks: '#ffb347', bulk: 0.95,
    },
    passive: {
      name: 'Drible', icon: '👟', desc: 'Ganha 5% de Velocidade de Movimento. Ao lançar uma habilidade, ganha mais 20% durante 1,5s.', stats: { msPct: 0.05 },
      onCast(G, c) { G.buff(c, 'speed', 1.5, 0.2, c, 'drible'); },
    },
    build: ['botas_arcanas', 'chama', 'cetro', 'chapeu', 'veu', 'egide'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Remate de Fogo', icon: '🔥', cd: [9, 8.5, 8, 7.5, 7], cost: 50, range: 900, width: 110, target: 'skillshot', windup: 0.2,
        desc: 'Chuta uma bola de fogo que atravessa inimigos, causando 60/95/130/165/200 (+60% PH) de dano mágico e projetando-os ao ar 0,75s.',
        ai: { use: 'skillshot', range: 850, cc: true, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, { tx: t.x, ty: t.y, speed: 1300, range: 900, width: 110, pierce: true, style: 'fireball', color: '#ff8c1a', onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 95, 130, 165, 200], r), 0, 0.6), 'magic'); G.buff(tg, 'knockup', 0.75, 0, c); } });
          G.sound('cannon', c);
        },
      },
      {
        name: 'Finta', icon: '💫', cd: 7, cost: 40, radius: 320, target: 'self', windup: 0,
        desc: 'Faz uma finta em chamas: 50/85/120/155/190 (+50% PH) de dano mágico à volta e um escudo de 40/60/80/100/120 (+30% PH) durante 2s.',
        ai: { use: 'selfaoe', radius: 300, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) G.dmg(c, e, G.calc(c, V([50, 85, 120, 155, 190], r), 0, 0.5), 'magic');
          G.shield(c, c, G.calc(c, V([40, 60, 80, 100, 120], r), 0, 0.3), 2);
          G.fx('spin', c.x, c.y, { color: '#ff8c1a', r: 320 }); G.sound('wind', c);
        },
      },
      {
        name: 'Arranque', icon: '💨', cd: [10, 9, 8, 7, 6], cost: 40, range: 500, target: 'dir', windup: 0, isDash: true,
        desc: 'Arranca em sprint como num contra-ataque, causando 40/65/90/115/140 (+35% PH) de dano mágico aos inimigos que atravessa.',
        ai: { use: 'dashBoth', range: 500 },
        cast(G, c, t, r) { G.dash(c, t.x, t.y, { speed: 1700, max: 500, width: 120, onHit: (e) => G.dmg(c, e, G.calc(c, V([40, 65, 90, 115, 140], r), 0, 0.35), 'magic') }); G.sound('dash', c); },
      },
      {
        name: 'Hat-Trick Infernal', icon: '🏆', cd: [90, 75, 60], cost: 100, radius: 360, target: 'self', windup: 0,
        desc: 'ULTIMATE: Durante 3,5s fica rodeado de bolas de fogo: a cada 0,5s causa 50/80/110 (+25% PH) de dano mágico e abranda à volta. Ganha 30% de Velocidade.',
        ai: { use: 'selfaoe', radius: 330, ult: true },
        cast(G, c, t, r) {
          G.buff(c, 'speed', 3.5, 0.3, c);
          G.area(c, {
            x: c.x, y: c.y, radius: 360, delay: 0, duration: 3.5, tick: 0.5, style: 'firestorm', color: '#ff8c1a', follow: c.id,
            onTick: (a) => { for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([50, 80, 110], r), 0, 0.25), 'magic'); G.buff(e, 'slow', 0.6, 0.25, c); } },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'gabi', name: 'Gabi', title: 'O Necromante', role: 'Suporte', color: '#10b981', initials: 'GA', emoji: '💀',
    lanes: ['sup', 'mid', 'bot', 'top', 'jg'], projStyle: 'soul',
    stats: stats('support', { ad: 52 }),
    lore: 'De boné para trás e ossos às costas. Fala pouco, mas os mortos fazem o que ele manda.',
    art: art('gabi'),
    rig: {
      head: 'face', skin: '#d3a07e', top: '#2d2440', sleeve: '#3b2f4a', forearm: '#cbbf9f', bracerRunes: '#34d399', glove: '#1f1b29', fingerless: true,
      pauldron: 'skull', pauldronBack: 'spikes', chest: 'ribs', skirt: 'tatters', skirtColor: '#3b2f4a',
      pants: '#1f2937', knee: '#cbbf9f', boots: '#15131c',
      front: 'bonesickle', back: 'boneclub', glowColor: '#34d399', sparks: '#6ee7b7', sparkUp: true, bulk: 0.92, hunch: 0.55,
    },
    passive: {
      name: 'Pacto Sombrio', icon: '💀', desc: 'Ao lançar uma habilidade, o Gabi recupera 2% da Vida máxima.',
      onCast(G, c) { G.healUnit(c, c, c.stats.maxHp * 0.02, true); },
    },
    build: ['botas_pressa', 'fonte', 'aurora', 'chama', 'veu', 'egide'],
    skillOrder: [0, 1, 2],
    abilities: [
      {
        name: 'Crânio Amaldiçoado', icon: '💀', cd: [14, 13, 12, 11, 10], cost: 60, range: 1000, width: 90, target: 'skillshot', windup: 0.2,
        desc: 'Lança um crânio espectral que prende o primeiro inimigo: 60/95/130/165/200 (+60% PH) de dano mágico e atordoa durante 1,2/1,3/1,4/1,5/1,6s.',
        ai: { use: 'skillshot', range: 950, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1150, range: 1000, width: 90, style: 'skull', color: '#34d399',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 95, 130, 165, 200], r), 0, 0.6), 'magic'); G.buff(tg, 'stun', V([1.2, 1.3, 1.4, 1.5, 1.6], r), 0, c); G.fx('burst', tg.x, tg.y, { color: '#34d399' }); },
          });
          G.sound('magic', c);
        },
      },
      {
        name: 'Fogo-Fátuo', icon: '👻', cd: 11, cost: [60, 65, 70, 75, 80], range: 750, radius: 260, target: 'ground', windup: 0.15,
        desc: 'Chamas espectrais caem numa área: os aliados recuperam 60/90/120/150/180 (+40% PH) de Vida e os inimigos sofrem o mesmo em dano mágico.',
        ai: { use: 'healArea', range: 750 },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 260, delay: 0.25, style: 'telegraph', color: '#34d399',
            onTrigger: (a) => {
              const amt = G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.4);
              for (const al of G.alliesIn(c.team, a.x, a.y, a.radius)) { G.healUnit(c, al, amt); G.fx('heal', al.x, al.y, { color: '#6ee7b7' }); }
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) G.dmg(c, e, amt, 'magic');
              G.fx('ring', a.x, a.y, { color: '#34d399', r: a.radius }); G.sound('heal', a);
            },
          });
        },
      },
      {
        name: 'Mão da Cova', icon: '🦴', cd: [8, 7.5, 7, 6.5, 6], cost: 50, range: 800, radius: 210, target: 'ground', windup: 0.15,
        desc: 'Ossos rebentam do chão após 0,45s: 70/110/150/190/230 (+60% PH) de dano mágico e abrandam 50% durante 1s.',
        ai: { use: 'ground', range: 800, delay: 0.6, farm: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 210, delay: 0.45, style: 'telegraph', color: '#8b5cf6',
            onTrigger: (a) => { for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.6), 'magic'); G.buff(e, 'slow', 1, 0.5, c); } G.fx('explosion', a.x, a.y, { color: '#a78bfa', r: a.radius }); G.fx('slash', a.x, a.y, { color: '#cbbf9f' }); G.sound('boom', a); },
          });
        },
      },
      {
        name: 'Despertar dos Mortos', icon: '⚰️', cd: [100, 85, 70], cost: 100, radius: 600, target: 'self', windup: 0.1,
        desc: 'ULTIMATE: Uma explosão necrótica rebenta após 0,5s: 200/300/400 (+70% PH) de dano mágico aos inimigos, que são empurrados; os aliados recuperam 100/150/200 (+40% PH).',
        ai: { use: 'selfaoe', radius: 520, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: c.x, y: c.y, radius: 600, delay: 0.5, style: 'telegraph', color: '#10b981', follow: c.id,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([200, 300, 400], r), 0, 0.7), 'magic'); if (e.kind === 'champ') G.knockback(e, a.x, a.y, 300); }
              for (const al of G.alliesIn(c.team, a.x, a.y, a.radius)) G.healUnit(c, al, G.calc(c, V([100, 150, 200], r), 0, 0.4));
              G.fx('explosion', a.x, a.y, { color: '#10b981', r: a.radius }); G.fx('smoke', a.x, a.y, { color: '#3b2f4a' }); G.sound('bigboom', a); G.shake(a.x, a.y, 12);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
];

export const CHAMP_BY_ID = Object.fromEntries(CHAMPIONS.map((c) => [c.id, c]));
for (const c of CHAMPIONS) if (c.rig && c.rig.head === 'face' && !c.rig.face) c.rig.face = `assets/${c.id}/face.png`;

// Avatar para a interface: usa a arte do campeão se existir, senão o emoji
export function avatarStyle(def) {
  return `--c:${def.color};` + (def.art ? `background-image:url('${def.art.portrait}');background-size:cover;background-position:center;` : '');
}
export const avatarText = (def) => (def.art ? '' : def.emoji);

// Feitiços de invocador (iguais para todos)
export const SPELLS = [
  { key: 'D', name: 'Salto', icon: '⚡', cd: 150, desc: 'Teleporta-se instantaneamente até 420 unidades na direção do cursor.' },
  { key: 'F', name: 'Cura', icon: '💚', cd: 160, desc: 'Recupera 90 (+15 por nível) de Vida a ti e ao aliado mais ferido por perto, e dá 30% de Velocidade durante 1s.' },
];
