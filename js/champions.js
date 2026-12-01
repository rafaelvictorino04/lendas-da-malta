// =============================================================
//  Campeões — a malta toda. Cada habilidade usa a API do jogo (G).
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

export const CHAMPIONS = [
  // ---------------------------------------------------------------
  {
    id: 'rafaelv', name: 'RafaelV', title: 'O Espadachim Rúnico', role: 'Mago', color: '#3a86ff', initials: 'RV', emoji: '⚔️',
    lanes: ['mid', 'bot', 'top', 'jg', 'sup'], projStyle: 'runesword', weapon: 'blades',
    stats: stats('mage'),
    lore: 'Empunha duas lâminas rúnicas carregadas de relâmpago. Ninguém sabe onde as arranjou, e ele também não conta.',
    art: { portrait: 'assets/rafaelv/portrait.jpg', splash: 'assets/rafaelv/splash.jpg' },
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
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) {
                G.dmg(c, e, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.5), 'magic');
                G.buff(e, 'slow', 1.5, 0.4, c);
              }
              G.fx('zap', a.x, a.y, { color: '#7fd8ff', r: a.radius });
              G.fx('ring', a.x, a.y, { color: '#5ec8ff', r: a.radius });
              G.sound('zap', a);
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
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) {
                G.dmg(c, e, G.calc(c, V([250, 400, 550], r), 0, 0.9), 'magic');
                G.buff(e, 'stun', 0.8, 0, c);
              }
              G.fx('explosion', a.x, a.y, { color: '#5ec8ff', r: a.radius });
              G.fx('zap', a.x, a.y, { color: '#bdeaff', r: a.radius });
              G.sound('bigboom', a);
              G.shake(a.x, a.y, 14);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'ivan', name: 'Ivan', title: 'O Bárbaro', role: 'Lutador', color: '#f97316', initials: 'IV', emoji: '🪓',
    lanes: ['top', 'jg', 'mid', 'sup', 'bot'], weapon: 'axe',
    stats: stats('fighter'),
    rig: {
      head: 'human', skin: '#d9a07a', hair: '#5a3a22', hairStyle: 'bald', beard: '#7a4a24',
      top: '#d9a07a', chest: 'fur', fur: '#8d6e63', pauldron: 'fur', sleeve: '#d9a07a', forearm: '#6d4c41', glove: '#5d4037',
      skirt: 'kilt', pants: '#4a3426', boots: '#3e2723', belt: '#5a3a22', buckle: '#adb5bd',
      front: 'axe', back: 'none', weaponColor: '#ced4da', glowColor: '#f97316', bulk: 1.22,
    },
    lore: 'Nunca perdeu uma discussão. Também nunca a ganhou: só bate até acabar.',
    passive: { name: 'Sede de Sangue', icon: '🩸', desc: 'Ganha 8% de Roubo de Vida.', stats: { lifesteal: 0.08 } },
    build: ['botas_blindadas', 'martelo', 'sedenta', 'egide', 'veu', 'gume'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Redemoinho', icon: '🔄', cd: [8, 7.5, 7, 6.5, 6], cost: 40, radius: 320, target: 'self', windup: 0,
        desc: 'Gira o machado, causando 60/95/130/165/200 (+90% DA) de dano físico à volta. Cura 30 (+4% Vida em falta) por campeão atingido.',
        ai: { use: 'selfaoe', radius: 300, farm: true },
        cast(G, c, t, r) {
          let champs = 0;
          for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) {
            G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.9), 'phys');
            if (e.kind === 'champ') champs++;
          }
          if (champs) G.healUnit(c, c, champs * (30 + 0.04 * (c.stats.maxHp - c.hp)));
          G.fx('spin', c.x, c.y, { color: '#f97316', r: 320 });
          G.sound('swing', c);
        },
      },
      {
        name: 'Grito de Guerra', icon: '📯', cd: 14, cost: 50, radius: 350, target: 'self', windup: 0,
        desc: 'Ganha 30/40/50/60/70% de Velocidade de Ataque e 15% de Velocidade de Movimento durante 4s. Abranda os inimigos próximos em 30%.',
        ai: { use: 'buff', range: 300 },
        cast(G, c, t, r) {
          G.buff(c, 'as', 4, V([0.3, 0.4, 0.5, 0.6, 0.7], r), c);
          G.buff(c, 'speed', 4, 0.15, c);
          for (const e of G.enemiesIn(c.team, c.x, c.y, 350)) G.buff(e, 'slow', 1.5, 0.3, c);
          G.fx('ring', c.x, c.y, { color: '#ffb703', r: 350 });
          G.sound('shout', c);
        },
      },
      {
        name: 'Investida', icon: '💨', cd: [12, 11, 10, 9, 8], cost: 45, range: 475, target: 'dir', windup: 0, isDash: true,
        desc: 'Avança 475 unidades, causando 50/80/110/140/170 (+60% DA) de dano físico aos inimigos no caminho.',
        ai: { use: 'dashEngage', range: 475 },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, { speed: 1400, max: 475, width: 130, onHit: (e) => G.dmg(c, e, G.calc(c, V([50, 80, 110, 140, 170], r), 0.6), 'phys') });
          G.sound('dash', c);
        },
      },
      {
        name: 'Salto do Martelo', icon: '🔨', cd: [90, 75, 60], cost: 100, range: 700, radius: 320, target: 'ground', windup: 0.1, isDash: true,
        desc: 'ULTIMATE: Salta para uma área. Ao aterrar causa 200/325/450 (+80% DA) de dano físico e projeta os inimigos ao ar durante 0,8s.',
        ai: { use: 'ground', range: 700, delay: 0.5, ult: true, engage: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, {
            speed: 1300, max: 700, leap: true,
            onEnd: () => {
              for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) {
                G.dmg(c, e, G.calc(c, V([200, 325, 450], r), 0.8), 'phys');
                G.buff(e, 'knockup', 0.8, 0, c);
              }
              G.fx('explosion', c.x, c.y, { color: '#f97316', r: 320 });
              G.sound('bigboom', c); G.shake(c.x, c.y, 12);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pedro', name: 'Pedro', title: 'O Pistoleiro', role: 'Atirador', color: '#facc15', initials: 'PE', emoji: '🔫',
    lanes: ['bot', 'mid', 'top', 'jg', 'sup'], projStyle: 'bullet', weapon: 'gun',
    stats: stats('marksman'),
    rig: {
      head: 'human', skin: '#e8b98f', hair: '#3b2a1e', hairStyle: 'short', hat: 'cowboy', hatColor: '#7f5539',
      top: '#6b4f3a', top2: '#facc15', chest: 'scarf', skirt: 'coat', skirtColor: '#6b4f3a', sleeve: '#6b4f3a', forearm: '#6b4f3a', glove: '#3e2723',
      pants: '#2f3e46', boots: '#3e2723', belt: '#3e2723', buckle: '#facc15', pauldron: 'none',
      front: 'pistol', back: 'pistol', weaponColor: '#facc15', glowColor: '#ffd166',
    },
    lore: 'Acerta numa moeda a 500 metros. Em moedas dele, nunca: estão sempre no bolso.',
    passive: {
      name: 'Mira Certa', icon: '🎯', desc: 'Cada 4.º ataque básico causa 60% de dano adicional.',
      attackMod(G, c) { c.atkCount = (c.atkCount || 0) + 1; return c.atkCount % 4 === 0 ? 1.6 : 1; },
    },
    build: ['botas_guerra', 'gume', 'arco', 'sedenta', 'veu', 'egide'],
    skillOrder: [0, 1, 2],
    abilities: [
      {
        name: 'Tiro Perfurante', icon: '🎯', cd: [7, 6.5, 6, 5.5, 5], cost: 40, range: 1150, width: 70, target: 'skillshot', windup: 0.2,
        desc: 'Dispara uma bala que trespassa todos os inimigos numa linha, causando 40/70/100/130/160 (+110% DA) de dano físico.',
        ai: { use: 'skillshot', range: 1100, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 2400, range: 1150, width: 70, pierce: true, style: 'bullet', color: '#ffe066',
            onHit: (tg) => G.dmg(c, tg, G.calc(c, V([40, 70, 100, 130, 160], r), 1.1), 'phys'),
          });
          G.sound('shot', c);
        },
      },
      {
        name: 'Adrenalina', icon: '⚡', cd: 16, cost: 50, target: 'self', windup: 0,
        desc: 'Ganha 40/50/60/70/80% de Velocidade de Ataque e 10% de Velocidade de Movimento durante 5s.',
        ai: { use: 'buff', range: 600 },
        cast(G, c, t, r) { G.buff(c, 'as', 5, V([0.4, 0.5, 0.6, 0.7, 0.8], r), c); G.buff(c, 'speed', 5, 0.1, c); G.fx('ring', c.x, c.y, { color: '#ffe066', r: 120 }); G.sound('buff', c); },
      },
      {
        name: 'Rebolar', icon: '🌀', cd: [14, 13, 12, 11, 10], cost: 30, range: 350, target: 'dir', windup: 0, isDash: true,
        desc: 'Rebola 350 unidades e ganha 20% de Velocidade de Movimento durante 1s.',
        ai: { use: 'dashEscape', range: 350 },
        cast(G, c, t) { G.dash(c, t.x, t.y, { speed: 1600, max: 350 }); G.buff(c, 'speed', 1, 0.2, c); G.sound('dash', c); },
      },
      {
        name: 'Bala de Canhão', icon: '💣', cd: [90, 80, 70], cost: 100, range: 3500, width: 120, target: 'skillshot', windup: 0.5,
        desc: 'ULTIMATE: Dispara uma bala gigante que atravessa o mapa e explode no primeiro campeão: 250/400/550 (+120% DA) de dano físico, metade a quem estiver perto.',
        ai: { use: 'skillshot', range: 2500, ult: true, champsOnly: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 2600, range: 3500, width: 120, minions: false, style: 'cannon', color: '#ff9f1c',
            onHit: (tg) => {
              const d = G.calc(c, V([250, 400, 550], r), 1.2);
              G.dmg(c, tg, d, 'phys');
              for (const e of G.enemiesIn(c.team, tg.x, tg.y, 280)) if (e !== tg) G.dmg(c, e, d * 0.5, 'phys');
              G.fx('explosion', tg.x, tg.y, { color: '#ff9f1c', r: 280 }); G.sound('bigboom', tg); G.shake(tg.x, tg.y, 10);
            },
          });
          G.sound('cannon', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'grifo', name: 'Grifo', title: 'O Predador', role: 'Assassino', color: '#2a9d8f', initials: 'GR', emoji: '🦅',
    lanes: ['jg', 'mid', 'top', 'bot', 'sup'], weapon: 'claws',
    stats: stats('assassin'),
    rig: {
      head: 'eagle', hair: '#d6ebe6', top: '#1f6f66', top2: '#2a9d8f', chest: 'feather', cape: '#2a9d8f', capeEdge: 'feathers', skirt: 'feathers',
      sleeve: '#1f6f66', forearm: '#264653', glove: '#f4c430', pants: '#264653', boots: '#f4c430', pauldron: 'cloth',
      front: 'claw', back: 'claw', weaponColor: '#e9ecef', glowColor: '#2ec4b6',
    },
    lore: 'Meio homem, meio águia, todo ele vontade de roubar o teu abate.',
    passive: {
      name: 'Instinto', icon: '👁️', desc: 'Causa 15% de dano adicional a campeões com menos de 40% de Vida.',
      damageMod(G, c, tg) { return tg.kind === 'champ' && tg.hp < tg.stats.maxHp * 0.4 ? 1.15 : 1; },
    },
    build: ['botas_pressa', 'sombria', 'sedenta', 'gume', 'egide', 'veu'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Garras', icon: '🦅', cd: [9, 8, 7, 6, 5], cost: 40, range: 600, target: 'enemy', windup: 0, isDash: true,
        desc: 'Salta para um inimigo e causa 70/105/140/175/210 (+80% DA) de dano físico. Se o matar, a recarga reinicia.',
        ai: { use: 'target', range: 600, farm: true },
        cast(G, c, t, r) {
          const tg = G.get(t.id); if (!tg) return;
          G.dash(c, tg.x, tg.y, {
            speed: 1800, max: 900, targetId: tg.id,
            onEnd: () => {
              if (tg.dead || G.dist(c, tg) > 250) return;
              G.dmg(c, tg, G.calc(c, V([70, 105, 140, 175, 210], r), 0.8), 'phys');
              G.fx('slash', tg.x, tg.y, { color: '#2a9d8f' });
              if (tg.dead) G.resetCd(c, 0);
            },
          });
          G.sound('swing', c);
        },
      },
      {
        name: 'Penas Sombrias', icon: '🌑', cd: [22, 20, 18, 16, 14], cost: 60, target: 'self', windup: 0,
        desc: 'Fica invisível durante 2,5/2,75/3/3,25/3,5s e ganha 30% de Velocidade de Movimento. Atacar revela-o.',
        ai: { use: 'invis' },
        cast(G, c, t, r) { G.buff(c, 'invis', V([2.5, 2.75, 3, 3.25, 3.5], r), 0, c); G.buff(c, 'speed', V([2.5, 2.75, 3, 3.25, 3.5], r), 0.3, c); G.fx('smoke', c.x, c.y, { color: '#264653' }); G.sound('stealth', c); },
      },
      {
        name: 'Rasgo', icon: '✂️', cd: [10, 9, 8, 7, 6], cost: 40, radius: 300, target: 'self', windup: 0,
        desc: 'Rasga à sua volta, causando 60/95/130/165/200 (+60% DA) de dano físico e abrandando 35% durante 1,5s.',
        ai: { use: 'selfaoe', radius: 280, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 300)) { G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.6), 'phys'); G.buff(e, 'slow', 1.5, 0.35, c); }
          G.fx('spin', c.x, c.y, { color: '#2a9d8f', r: 300 }); G.sound('swing', c);
        },
      },
      {
        name: 'Mergulho Fatal', icon: '💀', cd: [80, 65, 50], cost: 100, range: 750, target: 'enemy', champsOnly: true, windup: 0, isDash: true,
        desc: 'ULTIMATE: Mergulha sobre um campeão inimigo e causa 150/250/350 (+100% DA) mais 25% da Vida em falta do alvo como dano físico.',
        ai: { use: 'target', range: 750, ult: true, champsOnly: true, execute: true },
        cast(G, c, t, r) {
          const tg = G.get(t.id); if (!tg) return;
          G.dash(c, tg.x, tg.y, {
            speed: 2000, max: 1100, targetId: tg.id, leap: true,
            onEnd: () => {
              if (tg.dead || G.dist(c, tg) > 260) return;
              const miss = tg.stats.maxHp - tg.hp;
              G.dmg(c, tg, G.calc(c, V([150, 250, 350], r), 1.0) + miss * 0.25, 'phys');
              G.fx('explosion', tg.x, tg.y, { color: '#2a9d8f', r: 160 }); G.sound('bigboom', tg); G.shake(tg.x, tg.y, 8);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pinho', name: 'Pinho', title: 'O Pinheiro', role: 'Tanque', color: '#2f9e44', initials: 'PI', emoji: '🌲',
    lanes: ['top', 'sup', 'jg', 'mid', 'bot'], weapon: 'branch',
    stats: stats('tank'),
    rig: {
      head: 'tree', top: '#7a5230', chest: 'bark', sleeve: '#6d4c41', forearm: '#7a5230', glove: '#5d4037', armLeaves: true,
      pants: '#6d4c41', boots: '#5d4037', roots: true, pauldron: 'leaf', skirt: 'none',
      front: 'branch', back: 'none', weaponColor: '#6d4c41', glowColor: '#6a994e', bulk: 1.3, scale: 1.08,
    },
    lore: 'Plantado no topo da rota desde 2009. Não se mexe, não recua, não larga a pinha.',
    passive: { name: 'Raízes Fundas', icon: '🌳', desc: 'Ganha 10% de Vida máxima adicional.', hpPct: 0.1 },
    build: ['botas_blindadas', 'egide', 'veu', 'inverno', 'espinhos', 'martelo'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Pinha Certeira', icon: '🌰', cd: [12, 11, 10, 9, 8], cost: 55, range: 950, width: 70, target: 'skillshot', windup: 0.2,
        desc: 'Atira uma pinha que causa 70/110/150/190/230 (+40% PH) (+3% Vida máx.) de dano mágico e enraíza durante 1/1,1/1,2/1,3/1,4s.',
        ai: { use: 'skillshot', range: 900, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1450, range: 950, width: 70, style: 'pine', color: '#8d6e63',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.4, 0, 0.03), 'magic'); G.buff(tg, 'root', V([1, 1.1, 1.2, 1.3, 1.4], r), 0, c); G.fx('roots', tg.x, tg.y, { color: '#6a994e' }); },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Casca Dura', icon: '🛡️', cd: 14, cost: 50, target: 'self', windup: 0,
        desc: 'Ganha um escudo de 80/120/160/200/240 (+8% Vida máx.) e 20 de Armadura e RM durante 3s.',
        ai: { use: 'buff', range: 500, defensive: true },
        cast(G, c, t, r) { G.shield(c, c, V([80, 120, 160, 200, 240], r) + c.stats.maxHp * 0.08, 3); G.buff(c, 'armor', 3, 20, c); G.buff(c, 'mr', 3, 20, c); G.sound('shield', c); },
      },
      {
        name: 'Pisão', icon: '🦶', cd: [9, 8.5, 8, 7.5, 7], cost: 45, radius: 360, target: 'self', windup: 0.1,
        desc: 'Pisa o chão: 50/80/110/140/170 (+30% PH) (+3% Vida máx.) de dano mágico à volta e abranda 40% durante 2s.',
        ai: { use: 'selfaoe', radius: 330, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 360)) { G.dmg(c, e, G.calc(c, V([50, 80, 110, 140, 170], r), 0, 0.3, 0, 0.03), 'magic'); G.buff(e, 'slow', 2, 0.4, c); }
          G.fx('ring', c.x, c.y, { color: '#6a994e', r: 360 }); G.sound('boom', c); G.shake(c.x, c.y, 4);
        },
      },
      {
        name: 'Floresta Viva', icon: '🌲', cd: [110, 95, 80], cost: 100, radius: 520, target: 'self', windup: 0.1,
        desc: 'ULTIMATE: Raízes brotam à sua volta. Após 0,5s enraízam os inimigos durante 1,5/1,75/2s e causam 150/250/350 (+60% PH) de dano mágico.',
        ai: { use: 'selfaoe', radius: 450, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: c.x, y: c.y, radius: 520, delay: 0.5, style: 'telegraph', color: '#2f9e44', follow: c.id,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([150, 250, 350], r), 0, 0.6), 'magic'); G.buff(e, 'root', V([1.5, 1.75, 2], r), 0, c); G.fx('roots', e.x, e.y, { color: '#6a994e' }); }
              G.fx('explosion', a.x, a.y, { color: '#2f9e44', r: a.radius }); G.sound('bigboom', a); G.shake(a.x, a.y, 10);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'pepe', name: 'Pepe', title: 'O Curandeiro', role: 'Suporte', color: '#ff6fb5', initials: 'PP', emoji: '💗',
    lanes: ['sup', 'mid', 'bot', 'top', 'jg'], projStyle: 'holy', weapon: 'staff',
    stats: stats('support'),
    rig: {
      head: 'human', skin: '#f1c6a8', hair: '#6b4226', hairStyle: 'curly', blush: true,
      top: '#f8f9fa', top2: '#ffc2e2', chest: 'heart', emblem: '#ff6fb5', trim: '#ff6fb5', skirt: 'longrobe', skirtColor: '#f1f3f5', skirtTrim: '#ff6fb5',
      sleeve: '#f8f9fa', forearm: '#f8f9fa', glove: '#f1c6a8', pants: '#ced4da', boots: '#8d6e63', belt: '#ff6fb5', buckle: '#ffd166', pauldron: 'puff',
      front: 'staff', staffTop: 'heart', back: 'none', handSpark: '#ff99c8', weaponColor: '#ff6fb5', glowColor: '#ff99c8',
    },
    lore: 'Cura tudo menos ressacas. Essas, diz ele, “fazem parte do processo”.',
    passive: { name: 'Bom Coração', icon: '💞', desc: 'As curas e escudos do Pepe são 10% mais fortes.', stats: { healPower: 0.1 } },
    build: ['botas_pressa', 'aurora', 'fonte', 'veu', 'egide', 'orbe'],
    skillOrder: [1, 0, 2],
    abilities: [
      {
        name: 'Raio de Luz', icon: '🌟', cd: [14, 13, 12, 11, 10], cost: 60, range: 1000, width: 80, target: 'skillshot', windup: 0.2,
        desc: 'Lança um raio que causa 60/100/140/180/220 (+50% PH) de dano mágico e atordoa o primeiro inimigo durante 1/1,1/1,2/1,3/1,4s.',
        ai: { use: 'skillshot', range: 950, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1600, range: 1000, width: 80, style: 'holy', color: '#ffd6ff',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 100, 140, 180, 220], r), 0, 0.5), 'magic'); G.buff(tg, 'stun', V([1, 1.1, 1.2, 1.3, 1.4], r), 0, c); G.fx('burst', tg.x, tg.y, { color: '#ffd6ff' }); },
          });
          G.sound('magic', c);
        },
      },
      {
        name: 'Bênção', icon: '✚', cd: [12, 11.5, 11, 10.5, 10], cost: [60, 65, 70, 75, 80], range: 800, target: 'ally', windup: 0.1,
        desc: 'Cura um aliado (ou a si próprio) em 70/100/130/160/190 (+40% PH). Se curar outro, o Pepe recupera metade.',
        ai: { use: 'heal', range: 800 },
        cast(G, c, t, r) {
          const tg = G.get(t.id) || c;
          const amt = G.calc(c, V([70, 100, 130, 160, 190], r), 0, 0.4);
          G.healUnit(c, tg, amt); if (tg !== c) G.healUnit(c, c, amt * 0.5);
          G.fx('heal', tg.x, tg.y, { color: '#7bf1a8' }); G.sound('heal', tg);
        },
      },
      {
        name: 'Escudo Sagrado', icon: '🛡️', cd: 13, cost: 50, range: 800, target: 'ally', windup: 0,
        desc: 'Dá a um aliado um escudo de 60/90/120/150/180 (+40% PH) durante 2,5s e 20% de Velocidade de Movimento.',
        ai: { use: 'shield', range: 800 },
        cast(G, c, t, r) {
          const tg = G.get(t.id) || c;
          G.shield(c, tg, G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.4), 2.5); G.buff(tg, 'speed', 2, 0.2, c); G.sound('shield', tg);
        },
      },
      {
        name: 'Hino da Esperança', icon: '🎶', cd: [120, 105, 90], cost: 100, radius: 1200, target: 'self', windup: 0.2,
        desc: 'ULTIMATE: Canta para todos os aliados num raio enorme: cura 150/250/350 (+60% PH) e dá 30% de Velocidade de Movimento durante 3s.',
        ai: { use: 'healAll', ult: true },
        cast(G, c, t, r) {
          for (const a of G.alliesIn(c.team, c.x, c.y, 1200)) { G.healUnit(c, a, G.calc(c, V([150, 250, 350], r), 0, 0.6)); G.buff(a, 'speed', 3, 0.3, c); G.fx('heal', a.x, a.y, { color: '#7bf1a8' }); }
          G.fx('ring', c.x, c.y, { color: '#ff6fb5', r: 1200 }); G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'jorge', name: 'Jorge', title: 'O Engenheiro', role: 'Artilheiro', color: '#4cc9f0', initials: 'JO', emoji: '🔧',
    lanes: ['mid', 'bot', 'top', 'sup', 'jg'], projStyle: 'bolt', weapon: 'wrench',
    stats: stats('mage', { range: 550, ad: 55 }),
    rig: {
      head: 'human', skin: '#d9a07a', hair: '#2b2b2b', hairStyle: 'short', hat: 'hardhat', hatColor: '#ffbe0b', goggles: '#4cc9f0',
      top: '#4a6fa5', top2: '#1d4e89', chest: 'straps', skirt: 'none', sleeve: '#4a6fa5', forearm: '#4a6fa5', glove: '#ffbe0b',
      pants: '#1d4e89', boots: '#3e2723', belt: '#3e2723', buckle: '#adb5bd', pauldron: 'none',
      front: 'wrench', back: 'none', weaponColor: '#adb5bd', glowColor: '#4cc9f0', sparks: '#4cc9f0',
    },
    lore: 'Constrói torretas com fita-cola e esperança. Funcionam. Ninguém sabe porquê.',
    passive: {
      name: 'Ferramentas', icon: '🧰', desc: 'Os ataques básicos causam 10 (+15% PH) de dano mágico adicional.',
      onAttackHit(G, c, tg) { G.dmg(c, tg, 10 + 0.15 * G.getAP(c), 'magic', { noFx: true }); },
    },
    build: ['botas_arcanas', 'chama', 'chapeu', 'orbe', 'cetro', 'veu'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Granada', icon: '💥', cd: [6, 5.5, 5, 4.5, 4], cost: [50, 55, 60, 65, 70], range: 850, radius: 230, target: 'ground', windup: 0.15,
        desc: 'Lança uma granada que explode após 0,55s, causando 80/125/170/215/260 (+65% PH) de dano mágico na área.',
        ai: { use: 'ground', range: 850, delay: 0.7, farm: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 230, delay: 0.55, style: 'grenade', color: '#4cc9f0', fromX: c.x, fromY: c.y,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) G.dmg(c, e, G.calc(c, V([80, 125, 170, 215, 260], r), 0, 0.65), 'magic');
              G.fx('explosion', a.x, a.y, { color: '#4cc9f0', r: a.radius }); G.sound('boom', a);
            },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Torreta', icon: '🔧', cd: [18, 17, 16, 15, 14], cost: 70, range: 500, target: 'ground', windup: 0.25,
        desc: 'Monta uma torreta durante 12s que dispara contra inimigos, causando 25/35/45/55/65 (+25% PH) de dano mágico por tiro.',
        ai: { use: 'summon', range: 500 },
        cast(G, c, t, r) {
          G.spawnTurret(c, t.x, t.y, { dur: 12, hp: 300 + 60 * r, dmg: G.calc(c, V([25, 35, 45, 55, 65], r), 0, 0.25), range: 600, as: 1.1 });
          G.sound('build', c);
        },
      },
      {
        name: 'Mina Elétrica', icon: '⚡', cd: [14, 13, 12, 11, 10], cost: 50, range: 750, target: 'ground', windup: 0.1,
        desc: 'Coloca uma mina invisível (40s). Quando um inimigo passa, explode: 60/90/120/150/180 (+50% PH) de dano mágico e enraíza 1s.',
        ai: { use: 'mine', range: 750 },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 220, delay: 0.6, duration: 40, proximity: 130, style: 'mine', color: '#4cc9f0', hidden: true,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.5), 'magic'); G.buff(e, 'root', 1, 0, c); }
              G.fx('zap', a.x, a.y, { color: '#4cc9f0', r: a.radius }); G.sound('zap', a);
            },
          });
        },
      },
      {
        name: 'Míssil Teleguiado', icon: '🚀', cd: [70, 60, 50], cost: 100, range: 2800, radius: 380, target: 'ground', windup: 0.3,
        desc: 'ULTIMATE: Dispara um míssil de longo alcance. Após 1,6s explode: 200/325/450 (+80% PH) de dano mágico e abranda 50% durante 1,5s.',
        ai: { use: 'ground', range: 2500, delay: 1.9, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 380, delay: 1.6, style: 'missile', color: '#ff4d6d', fromX: c.x, fromY: c.y,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([200, 325, 450], r), 0, 0.8), 'magic'); G.buff(e, 'slow', 1.5, 0.5, c); }
              G.fx('explosion', a.x, a.y, { color: '#ff4d6d', r: a.radius }); G.sound('bigboom', a); G.shake(a.x, a.y, 12);
            },
          });
          G.sound('missile', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'rueda', name: 'Rueda', title: 'A Roda Imparável', role: 'Tanque', color: '#a0522d', initials: 'RU', emoji: '🛞',
    lanes: ['top', 'sup', 'jg', 'mid', 'bot'], weapon: 'shield',
    stats: stats('tank', { ms: 345 }),
    rig: {
      head: 'human', skin: '#c68b62', hair: '#3b2a1e', hairStyle: 'short', beard: '#3b2a1e', hat: 'helmet', plume: '#a0522d',
      steel: '#8d99a6', trim: '#c9a227', top: '#5d4037', chest: 'plate', skirt: 'plates', cape: '#a0522d',
      sleeve: '#5d4037', forearm: '#8d99a6', glove: '#3e2723', pants: '#4e342e', boots: '#3e2723', belt: '#3e2723', pauldron: 'steel',
      front: 'shield', back: 'none', weaponColor: '#adb5bd', glowColor: '#d4a373', bulk: 1.25, spin: 0.5,
    },
    lore: 'Começou a rolar em 2015 e ainda ninguém o conseguiu parar.',
    passive: { name: 'Embalo', icon: '🛞', desc: 'Ganha 15 de Velocidade de Movimento adicional.', stats: { ms: 15 } },
    build: ['botas_blindadas', 'egide', 'inverno', 'veu', 'martelo', 'espinhos'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Roda Rolante', icon: '🪨', cd: [10, 9.5, 9, 8.5, 8], cost: 50, range: 1000, width: 110, target: 'skillshot', windup: 0.2,
        desc: 'Rola uma pedra que atravessa minions e para no primeiro campeão: 70/110/150/190/230 (+50% PH) (+2% Vida máx.) de dano mágico, empurra e abranda 30%.',
        ai: { use: 'skillshot', range: 950, cc: true, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1250, range: 1000, width: 110, pierce: 'minions', style: 'boulder', color: '#a0522d',
            onHit: (tg, p) => { G.dmg(c, tg, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.5, 0, 0.02), 'magic'); G.buff(tg, 'slow', 1, 0.3, c); if (tg.kind === 'champ') G.knockback(tg, p.x - p.vx, p.y - p.vy, 220); },
          });
          G.sound('throw', c);
        },
      },
      {
        name: 'Provocação', icon: '😤', cd: [16, 15, 14, 13, 12], cost: 60, radius: 360, target: 'self', windup: 0,
        desc: 'Provoca os inimigos à volta, obrigando-os a atacá-lo durante 1/1,2/1,4/1,6/1,8s. Ganha 25 de Armadura e RM durante 4s.',
        ai: { use: 'selfaoe', radius: 320, cc: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 360)) { if (e.kind === 'champ') G.buff(e, 'taunt', V([1, 1.2, 1.4, 1.6, 1.8], r), 0, c); else G.forceAggro(e, c); }
          G.buff(c, 'armor', 4, 25, c); G.buff(c, 'mr', 4, 25, c);
          G.fx('ring', c.x, c.y, { color: '#e63946', r: 360 }); G.sound('shout', c);
        },
      },
      {
        name: 'Arrancada', icon: '💨', cd: [13, 12, 11, 10, 9], cost: 50, range: 550, target: 'dir', windup: 0, isDash: true,
        desc: 'Arranca em frente: 60/95/130/165/200 (+50% DA) (+3% Vida máx.) de dano físico. Para no primeiro campeão e projeta-o ao ar 0,6s.',
        ai: { use: 'dashEngage', range: 550, cc: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, {
            speed: 1500, max: 550, width: 140,
            onHit: (e, d) => { G.dmg(c, e, G.calc(c, V([60, 95, 130, 165, 200], r), 0.5, 0, 0, 0.03), 'phys'); if (e.kind === 'champ') { G.buff(e, 'knockup', 0.6, 0, c); d.stop = true; } },
          });
          G.sound('dash', c);
        },
      },
      {
        name: 'Avalanche', icon: '🏔️', cd: [110, 95, 80], cost: 100, range: 1250, target: 'dir', windup: 0.25, isDash: true,
        desc: 'ULTIMATE: Rola numa avalanche de 1250 unidades, projetando ao ar todos os inimigos atingidos durante 1s e causando 150/250/350 (+50% DA) (+6% Vida máx.) de dano físico.',
        ai: { use: 'dashEngage', range: 1100, ult: true, cc: true },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, {
            speed: 1500, max: 1250, width: 180, style: 'avalanche',
            onHit: (e) => { G.dmg(c, e, G.calc(c, V([150, 250, 350], r), 0.5, 0, 0, 0.06), 'phys'); G.buff(e, 'knockup', 1, 0, c); G.fx('burst', e.x, e.y, { color: '#d4a373' }); },
            onEnd: () => { G.fx('ring', c.x, c.y, { color: '#d4a373', r: 250 }); G.shake(c.x, c.y, 10); },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'fufa', name: 'Fufa', title: 'A Tempestade', role: 'Assassina', color: '#e9ecef', initials: 'FU', emoji: '🌪️',
    lanes: ['jg', 'mid', 'top', 'bot', 'sup'], projStyle: 'wind', weapon: 'fan',
    stats: stats('assassin', { range: 425, projSpeed: 1600, mana: 380, ad: 58 }),
    rig: {
      head: 'human', skin: '#f3d2b8', hair: '#e9ecef', hairStyle: 'ponytail', eyes: '#4a6fa5',
      top: '#e9ecef', top2: '#adb5bd', chest: 'sash', cape: '#f8f9fa', skirt: 'flow', skirtColor: '#f8f9fa',
      sleeve: '#dee2e6', forearm: '#dee2e6', glove: '#f3d2b8', pants: '#ced4da', boots: '#868e96', pauldron: 'none',
      front: 'fan', back: 'fan', weaponColor: '#7fd8ff', glowColor: '#e9ecef', sparks: '#ffffff', bulk: 0.92,
    },
    lore: 'Onde passa, voam papéis, chapéus e reputações.',
    passive: {
      name: 'Ventania', icon: '🍃', desc: 'Ganha 5% de Velocidade de Movimento. Ao lançar uma habilidade, ganha mais 20% durante 1,5s.', stats: { msPct: 0.05 },
      onCast(G, c) { G.buff(c, 'speed', 1.5, 0.2, c, 'ventania'); },
    },
    build: ['botas_arcanas', 'chama', 'cetro', 'chapeu', 'veu', 'egide'],
    skillOrder: [0, 2, 1],
    abilities: [
      {
        name: 'Tornado', icon: '🌪️', cd: [9, 8.5, 8, 7.5, 7], cost: 50, range: 900, width: 110, target: 'skillshot', windup: 0.2,
        desc: 'Lança um tornado que atravessa inimigos, causando 60/95/130/165/200 (+60% PH) de dano mágico e projetando-os ao ar 0,75s.',
        ai: { use: 'skillshot', range: 850, cc: true, farm: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1200, range: 900, width: 110, pierce: true, style: 'tornado', color: '#dee2e6',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 95, 130, 165, 200], r), 0, 0.6), 'magic'); G.buff(tg, 'knockup', 0.75, 0, c); },
          });
          G.sound('wind', c);
        },
      },
      {
        name: 'Lâminas de Vento', icon: '🍃', cd: 7, cost: 40, radius: 320, target: 'self', windup: 0,
        desc: 'Lâminas de vento rodopiam: 50/85/120/155/190 (+50% PH) de dano mágico à volta e um escudo de 40/60/80/100/120 (+30% PH) durante 2s.',
        ai: { use: 'selfaoe', radius: 300, farm: true },
        cast(G, c, t, r) {
          for (const e of G.enemiesIn(c.team, c.x, c.y, 320)) G.dmg(c, e, G.calc(c, V([50, 85, 120, 155, 190], r), 0, 0.5), 'magic');
          G.shield(c, c, G.calc(c, V([40, 60, 80, 100, 120], r), 0, 0.3), 2);
          G.fx('spin', c.x, c.y, { color: '#e9ecef', r: 320 }); G.sound('wind', c);
        },
      },
      {
        name: 'Rajada', icon: '💨', cd: [10, 9, 8, 7, 6], cost: 40, range: 500, target: 'dir', windup: 0, isDash: true,
        desc: 'Avança como uma rajada de vento, causando 40/65/90/115/140 (+35% PH) de dano mágico aos inimigos que atravessa.',
        ai: { use: 'dashBoth', range: 500 },
        cast(G, c, t, r) {
          G.dash(c, t.x, t.y, { speed: 1700, max: 500, width: 120, onHit: (e) => G.dmg(c, e, G.calc(c, V([40, 65, 90, 115, 140], r), 0, 0.35), 'magic') });
          G.sound('dash', c);
        },
      },
      {
        name: 'Olho do Furacão', icon: '🌀', cd: [90, 75, 60], cost: 100, radius: 360, target: 'self', windup: 0,
        desc: 'ULTIMATE: Torna-se o olho de um furacão durante 3,5s: a cada 0,5s causa 50/80/110 (+25% PH) de dano mágico e abranda à volta. Ganha 30% de Velocidade.',
        ai: { use: 'selfaoe', radius: 330, ult: true },
        cast(G, c, t, r) {
          G.buff(c, 'speed', 3.5, 0.3, c);
          G.area(c, {
            x: c.x, y: c.y, radius: 360, delay: 0, duration: 3.5, tick: 0.5, style: 'storm', color: '#e9ecef', follow: c.id,
            onTick: (a) => { for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([50, 80, 110], r), 0, 0.25), 'magic'); G.buff(e, 'slow', 0.6, 0.25, c); } },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
  // ---------------------------------------------------------------
  {
    id: 'gabi', name: 'Gabi', title: 'A Estrela', role: 'Suporte', color: '#b5179e', initials: 'GA', emoji: '⭐',
    lanes: ['sup', 'mid', 'bot', 'top', 'jg'], projStyle: 'star', weapon: 'wand',
    stats: stats('support', { ad: 52 }),
    rig: {
      head: 'human', skin: '#f1c6a8', hair: '#2b1a12', hairStyle: 'long', hairClip: '#ffe066', blush: true,
      top: '#b5179e', top2: '#f72585', chest: 'star', emblem: '#ffe066', trim: '#f0abfc', skirt: 'dress', skirtColor: '#b5179e', skirtTrim: '#f0abfc',
      sleeve: '#b5179e', forearm: '#f1c6a8', glove: '#f1c6a8', pants: '#f1c6a8', boots: '#7209b7', pauldron: 'puff',
      front: 'wand', back: 'none', handSpark: '#ffe066', weaponColor: '#f72585', glowColor: '#f72585', sparks: '#ffe066', bulk: 0.9,
    },
    lore: 'Brilha tanto que os inimigos ficam atordoados. Literalmente.',
    passive: {
      name: 'Brilho Estelar', icon: '💫', desc: 'Ao lançar uma habilidade, a Gabi recupera 2% da Vida máxima.',
      onCast(G, c) { G.healUnit(c, c, c.stats.maxHp * 0.02, true); },
    },
    build: ['botas_pressa', 'fonte', 'aurora', 'chama', 'veu', 'egide'],
    skillOrder: [0, 1, 2],
    abilities: [
      {
        name: 'Bolha', icon: '🫧', cd: [14, 13, 12, 11, 10], cost: 60, range: 1000, width: 90, target: 'skillshot', windup: 0.2,
        desc: 'Sopra uma bolha que prende o primeiro inimigo: 60/95/130/165/200 (+60% PH) de dano mágico e atordoa durante 1,2/1,3/1,4/1,5/1,6s.',
        ai: { use: 'skillshot', range: 950, cc: true },
        cast(G, c, t, r) {
          G.projectile(c, {
            tx: t.x, ty: t.y, speed: 1150, range: 1000, width: 90, style: 'bubble', color: '#f0a6ca',
            onHit: (tg) => { G.dmg(c, tg, G.calc(c, V([60, 95, 130, 165, 200], r), 0, 0.6), 'magic'); G.buff(tg, 'stun', V([1.2, 1.3, 1.4, 1.5, 1.6], r), 0, c); G.fx('burst', tg.x, tg.y, { color: '#f0a6ca' }); },
          });
          G.sound('bubble', c);
        },
      },
      {
        name: 'Luz Curativa', icon: '💖', cd: 11, cost: [60, 65, 70, 75, 80], range: 750, radius: 260, target: 'ground', windup: 0.15,
        desc: 'Uma luz cai numa área: aliados recuperam 60/90/120/150/180 (+40% PH) de Vida e os inimigos sofrem o mesmo em dano mágico.',
        ai: { use: 'healArea', range: 750 },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 260, delay: 0.25, style: 'telegraph', color: '#ff99c8',
            onTrigger: (a) => {
              const amt = G.calc(c, V([60, 90, 120, 150, 180], r), 0, 0.4);
              for (const al of G.alliesIn(c.team, a.x, a.y, a.radius)) { G.healUnit(c, al, amt); G.fx('heal', al.x, al.y, { color: '#7bf1a8' }); }
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) G.dmg(c, e, amt, 'magic');
              G.fx('ring', a.x, a.y, { color: '#ff99c8', r: a.radius }); G.sound('heal', a);
            },
          });
        },
      },
      {
        name: 'Cometa', icon: '☄️', cd: [8, 7.5, 7, 6.5, 6], cost: 50, range: 800, radius: 210, target: 'ground', windup: 0.15,
        desc: 'Um pequeno cometa cai após 0,45s: 70/110/150/190/230 (+60% PH) de dano mágico e abranda 50% durante 1s.',
        ai: { use: 'ground', range: 800, delay: 0.6, farm: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: t.x, y: t.y, radius: 210, delay: 0.45, style: 'telegraph', color: '#b5179e',
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([70, 110, 150, 190, 230], r), 0, 0.6), 'magic'); G.buff(e, 'slow', 1, 0.5, c); }
              G.fx('explosion', a.x, a.y, { color: '#f72585', r: a.radius }); G.sound('boom', a);
            },
          });
        },
      },
      {
        name: 'Supernova', icon: '🌟', cd: [100, 85, 70], cost: 100, radius: 600, target: 'self', windup: 0.1,
        desc: 'ULTIMATE: Explode em luz após 0,5s: 200/300/400 (+70% PH) de dano mágico aos inimigos e empurra-os; os aliados recuperam 100/150/200 (+40% PH).',
        ai: { use: 'selfaoe', radius: 520, ult: true },
        cast(G, c, t, r) {
          G.area(c, {
            x: c.x, y: c.y, radius: 600, delay: 0.5, style: 'telegraph', color: '#f72585', follow: c.id,
            onTrigger: (a) => {
              for (const e of G.enemiesIn(c.team, a.x, a.y, a.radius)) { G.dmg(c, e, G.calc(c, V([200, 300, 400], r), 0, 0.7), 'magic'); if (e.kind === 'champ') G.knockback(e, a.x, a.y, 300); }
              for (const al of G.alliesIn(c.team, a.x, a.y, a.radius)) G.healUnit(c, al, G.calc(c, V([100, 150, 200], r), 0, 0.4));
              G.fx('explosion', a.x, a.y, { color: '#f72585', r: a.radius }); G.sound('bigboom', a); G.shake(a.x, a.y, 12);
            },
          });
          G.sound('ult', c);
        },
      },
    ],
  },
];

export const CHAMP_BY_ID = Object.fromEntries(CHAMPIONS.map((c) => [c.id, c]));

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
