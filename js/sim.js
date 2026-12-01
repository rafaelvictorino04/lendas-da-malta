// =============================================================
//  Simulação do jogo (autoritativa). Não toca no DOM: corre no
//  browser do anfitrião e também em Node para testes.
// =============================================================
import {
  MAP_SIZE, DT, TEAMS, FOUNTAINS, FOUNTAIN_RADIUS, NEXUS_POS, TOWERS, WALLS, CAMPS, EPICS, MONSTERS,
  VISION, MINION_TYPES, ROLE_ORDER, lanePath,
} from './config.js';
import { CHAMP_BY_ID, V } from './champions.js';
import { ITEM_BY_ID } from './items.js';
import { NavGrid } from './nav.js';
import { Bot } from './ai.js';

export const FX = {
  STUN: 1, SLOW: 2, ROOT: 4, SHIELD: 8, INVIS: 16, RECALL: 32, POWER: 64, KNOCKUP: 128,
  SPEED: 256, HEAL: 512, TAUNT: 1024, COLOSSO: 2048, SERPENTE: 4096, DASH: 8192,
};
const CC_TYPES = new Set(['stun', 'root', 'knockup', 'taunt', 'slow']);
export const xpNeed = (lvl) => 180 + 100 * lvl;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dist2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(cfg) {
    this.cfg = cfg;
    this.fast = !!cfg.fast;
    this.M = this.fast
      ? { xp: 1.6, gold: 1.4, passive: 3.2, respawn: 0.6, wave: 25, firstWave: 10, recall: 5.5, startGold: 900, campFirst: 25, campRespawn: 75, epicFirst: 120, epicRespawn: 180, towerHp: 0.65, spellCd: 0.7 }
      : { xp: 1, gold: 1, passive: 2.1, respawn: 1, wave: 30, firstWave: 20, recall: 7, startGold: 500, campFirst: 50, campRespawn: 110, epicFirst: 240, epicRespawn: 300, towerHp: 1, spellCd: 1 };
    this.rand = mulberry32(cfg.seed || (Math.random() * 1e9) | 0);
    this.nav = new NavGrid(MAP_SIZE, 50, WALLS, 32);
    this.entities = [];
    this.byId = new Map();
    this.nextId = 1;
    this.events = [];
    this.time = 0;
    this.tick = 0;
    this.winner = -1;
    this.teamKills = [0, 0];
    this.firstBlood = false;
    this.inputs = [];
    this.champs = [];
    this.towers = [];
    this.nexus = [];
    this.spawnQueue = [];
    this.wave = 0;
    this.nextWaveAt = this.M.firstWave;
    this.visionSrc = [[], []];

    // Rotas
    this.lanes = [{}, {}];
    for (const team of [0, 1]) {
      for (const lane of ['top', 'mid', 'bot']) {
        const pts = lanePath(team, lane);
        const cum = [0];
        for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
        this.lanes[team][lane] = { pts, cum, len: cum[cum.length - 1] };
      }
    }

    // Estruturas
    for (const t of TOWERS) {
      const hp = (t.tier === 1 ? 3300 : t.tier === 2 ? 3600 : 3200) * this.M.towerHp;
      const tw = this.add({
        kind: 'tower', team: t.team, lane: t.lane, tier: t.tier, sub: t.tier, x: t.x, y: t.y, r: 68, hp, maxHp: hp,
        stats: { ad: 0, as: 0.83, armor: 40, mr: 40, range: 775, projSpeed: 1500, ms: 0 }, buffs: [],
        attackId: 0, nextAttackAt: 0, windup: null, heat: 0, retargetAt: 0, solid: true, projStyle: 'tower',
      });
      if (t.lane !== 'base') tw.prog = this.projectProg(t.team, t.lane, t.x, t.y);
      this.towers.push(tw);
    }
    for (const team of [0, 1]) {
      const hp = 5500 * this.M.towerHp;
      this.nexus[team] = this.add({
        kind: 'nexus', team, x: NEXUS_POS[team].x, y: NEXUS_POS[team].y, r: 110, hp, maxHp: hp,
        stats: { ad: 0, as: 0, armor: 0, mr: 0, range: 0, ms: 0 }, buffs: [], solid: true,
      });
    }

    // Acampamentos
    this.camps = [...CAMPS, ...EPICS].map((c, i) => ({
      ...c, idx: i, alive: [], isEpic: !!c.epic,
      respawnAt: c.epic ? this.M.epicFirst : this.M.campFirst,
    }));

    // Campeões
    for (const p of cfg.players) this.spawnChamp(p);
    this.assignRoles();
    for (const c of this.champs) if (c.bot) c.brain = new Bot(this, c, c.difficulty);
    this.computeVision();
  }

  // ---------------------------------------------------------------- util
  add(e) {
    e.id = this.nextId++;
    e.px = e.x; e.py = e.y;
    if (!e.buffs) e.buffs = [];
    e.fx = 0; e.vis = [e.team === 0, e.team === 1];
    this.entities.push(e);
    this.byId.set(e.id, e);
    return e;
  }
  get(id) { const e = this.byId.get(id); return e && !e.removed ? e : null; }
  dist(a, b) { return dist(a, b); }
  champBySlot(slot) { return this.champs.find((c) => c.slot === slot); }
  ev(e) { this.events.push(e); }
  fx(n, x, y, o = {}) { this.ev({ t: 'fx', n, x: x | 0, y: y | 0, c: o.color, r: o.r ? o.r | 0 : undefined, x2: o.x2, y2: o.y2 }); }
  sound(n, at) { this.ev({ t: 'snd', n, x: at.x | 0, y: at.y | 0 }); }
  shake(x, y, m) { this.ev({ t: 'shake', x: x | 0, y: y | 0, m }); }
  announce(s, team = -1, big = false) { this.ev({ t: 'ann', s, c: team, big }); }

  projectProg(team, lane, x, y) {
    const L = this.lanes[team][lane];
    let best = Infinity, prog = 0;
    for (let i = 1; i < L.pts.length; i++) {
      const a = L.pts[i - 1], b = L.pts[i];
      const dx = b.x - a.x, dy = b.y - a.y, len2 = dx * dx + dy * dy;
      let t = ((x - a.x) * dx + (y - a.y) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const px = a.x + dx * t, py = a.y + dy * t;
      const d = (px - x) ** 2 + (py - y) ** 2;
      if (d < best) { best = d; prog = L.cum[i - 1] + t * Math.sqrt(len2); }
    }
    return prog;
  }
  lanePoint(team, lane, prog) {
    const L = this.lanes[team][lane];
    prog = Math.max(0, Math.min(L.len, prog));
    for (let i = 1; i < L.pts.length; i++) {
      if (prog <= L.cum[i]) {
        const a = L.pts[i - 1], b = L.pts[i];
        const t = (prog - L.cum[i - 1]) / (L.cum[i] - L.cum[i - 1]);
        return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
      }
    }
    const p = L.pts[L.pts.length - 1];
    return { x: p.x, y: p.y };
  }

  // ---------------------------------------------------------------- campeões
  spawnChamp(p) {
    const def = CHAMP_BY_ID[p.champId];
    const f = FOUNTAINS[p.team];
    const n = this.champs.filter((c) => c.team === p.team).length;
    const ang = (n / 5) * Math.PI * 0.5 + (p.team === 0 ? -Math.PI / 2 : Math.PI / 2);
    const c = this.add({
      kind: 'champ', team: p.team, slot: p.slot, name: p.name || def.name, champId: def.id, def,
      bot: !!p.bot, difficulty: p.difficulty ?? 1,
      x: f.x + Math.cos(ang) * 160 + (p.team === 0 ? 80 : -80), y: f.y + Math.sin(ang) * 160,
      r: 34, facing: p.team === 0 ? -Math.PI / 4 : (3 * Math.PI) / 4,
      level: 1, xp: 0, gold: this.M.startGold, items: [null, null, null, null, null, null],
      ranks: [0, 0, 0, 0], sp: 1, cds: [0, 0, 0, 0, 0, 0], cdMax: [1, 1, 1, 1, 1, 1],
      dead: false, respawnAt: 0, order: null, path: null, attackId: 0, nextAttackAt: 0, windup: null,
      casting: null, pendingCast: null, dash: null, recall: null,
      kills: 0, deaths: 0, assists: 0, cs: 0, dmgToChamps: 0, spree: 0, deathStreak: 0, multi: 0, lastKillAt: -99,
      dmgFrom: new Map(), lastChampHitAt: -99, lastHurtAt: -99, repathAt: 0, atkCount: 0, stats: {},
      projStyle: def.projStyle || 'basic', role: 'mid',
    });
    this.recalc(c);
    c.hp = c.stats.maxHp; c.mana = c.stats.maxMana;
    this.champs.push(c);
    return c;
  }

  assignRoles() {
    for (const team of [0, 1]) {
      const list = this.champs.filter((c) => c.team === team);
      const roles = (ROLE_ORDER[list.length] || ROLE_ORDER[5]).slice();
      while (roles.length < list.length) roles.push('mid');
      // atribuição ótima: testa todas as permutações (no máximo 5! = 120); humanos pesam mais
      const cost = (c, r) => { const i = c.def.lanes.indexOf(r); return (i < 0 ? 9 : i * i) * (c.bot ? 1 : 3); };
      let best = null, bestCost = Infinity;
      const perm = (arr, k) => {
        if (k === arr.length) {
          let s = 0;
          for (let i = 0; i < list.length; i++) s += cost(list[i], arr[i]);
          if (s < bestCost) { bestCost = s; best = arr.slice(); }
          return;
        }
        for (let i = k; i < arr.length; i++) {
          [arr[k], arr[i]] = [arr[i], arr[k]];
          perm(arr, k + 1);
          [arr[k], arr[i]] = [arr[i], arr[k]];
        }
      };
      perm(roles.slice(0, list.length), 0);
      list.forEach((c, i) => { c.role = best[i]; });
    }
  }

  recalc(c) {
    const s = c.def.stats, L = c.level - 1;
    const st = {
      maxHp: s.hp + s.hpL * L, maxMana: s.mana + s.manaL * L, ad: s.ad + s.adL * L, ap: 0,
      armor: s.armor + s.armorL * L, mr: s.mr + s.mrL * L, as: s.as, asBonus: s.asL * L,
      ms: s.ms, msPct: 0, range: s.range, projSpeed: s.projSpeed || 0,
      hpRegen: s.hpRegen + s.hpRegenL * L, manaRegen: s.manaRegen + s.manaRegenL * L,
      haste: 0, crit: 0, critDmg: 1.75, lifesteal: 0, lethality: 0, magicPen: 0, healPower: 0,
    };
    st.baseAd = st.ad;
    const addStats = (obj) => {
      for (const k in obj) {
        const v = obj[k];
        if (k === 'hp') st.maxHp += v; else if (k === 'mana') st.maxMana += v;
        else if (k === 'asPct') st.asBonus += v; else if (k === 'critDmg') st.critDmg += v;
        else st[k] = (st[k] || 0) + v;
      }
    };
    for (const it of c.items) if (it) addStats(ITEM_BY_ID[it.id].stats);
    if (c.def.passive.stats) addStats(c.def.passive.stats);
    if (c.def.passive.hpPct) st.maxHp *= 1 + c.def.passive.hpPct;
    st.crit = Math.min(1, st.crit);
    const oldMax = c.stats.maxHp, oldMana = c.stats.maxMana;
    c.stats = st;
    c.maxHp = st.maxHp; c.maxMana = st.maxMana;
    if (c.hp !== undefined && oldMax) {
      if (st.maxHp > oldMax) c.hp += st.maxHp - oldMax;
      if (st.maxMana > oldMana) c.mana += st.maxMana - oldMana;
      c.hp = Math.min(c.hp, st.maxHp); c.mana = Math.min(c.mana, st.maxMana);
    }
  }

  giveXp(c, amt) {
    if (c.level >= 18 || c.dead && amt <= 0) return;
    c.xp += amt * this.M.xp;
    while (c.level < 18 && c.xp >= xpNeed(c.level)) {
      c.xp -= xpNeed(c.level);
      c.level++; c.sp++;
      this.recalc(c);
      c.hp += c.def.stats.hpL; c.mana += c.def.stats.manaL;
      c.hp = Math.min(c.hp, c.stats.maxHp); c.mana = Math.min(c.mana, c.stats.maxMana);
      this.ev({ t: 'lvl', id: c.id, x: c.x | 0, y: c.y | 0 });
    }
    if (c.level >= 18) c.xp = 0;
  }
  giveGold(c, amt) { c.gold += amt * this.M.gold; }

  canLevel(c, slot) {
    if (c.sp <= 0) return false;
    const rk = c.ranks[slot];
    if (slot === 3) return rk < 3 && c.level >= [6, 11, 16][rk];
    return rk < 5 && rk < Math.ceil(c.level / 2);
  }
  levelSkill(c, slot) {
    if (!this.canLevel(c, slot)) return false;
    c.ranks[slot]++; c.sp--;
    return true;
  }

  // ---------------------------------------------------------------- stats dinâmicos
  sumBuff(u, type) { let s = 0; for (const b of u.buffs) if (b.type === type) s += b.val; return s; }
  maxBuff(u, type) { let s = 0; for (const b of u.buffs) if (b.type === type && b.val > s) s = b.val; return s; }
  hasBuff(u, type) { for (const b of u.buffs) if (b.type === type) return true; return false; }
  getBuff(u, type) { for (const b of u.buffs) if (b.type === type) return b; return null; }
  getAD(u) { return (u.stats.ad + this.sumBuff(u, 'ad')) * (1 + (this.hasBuff(u, 'colosso') ? 0.1 : 0)); }
  getAP(u) { return ((u.stats.ap || 0) + this.sumBuff(u, 'ap')) * (1 + (this.hasBuff(u, 'colosso') ? 0.1 : 0)); }
  bonusAD(u) { return this.getAD(u) - (u.stats.baseAd || u.stats.ad); }
  getArmor(u) { return u.stats.armor + this.sumBuff(u, 'armor'); }
  getMR(u) { return u.stats.mr + this.sumBuff(u, 'mr'); }
  getAS(u) { return Math.min(2.5, u.stats.as * (1 + (u.stats.asBonus || 0) + this.sumBuff(u, 'as'))); }
  getMS(u) {
    let ms = (u.stats.ms) * (1 + (u.stats.msPct || 0) + this.sumBuff(u, 'speed'));
    if (u.kind === 'champ' && this.hasBuff(u, 'serpente')) ms *= 1.08;
    const slow = this.maxBuff(u, 'slow');
    ms *= 1 - Math.min(0.9, slow);
    return Math.max(ms, 90);
  }
  canMove(u) { for (const b of u.buffs) if (b.type === 'stun' || b.type === 'root' || b.type === 'knockup') return false; return true; }
  canAct(u) { for (const b of u.buffs) if (b.type === 'stun' || b.type === 'knockup') return false; return true; }
  haste(c) { return 100 / (100 + (c.stats.haste || 0)); }
  calc(c, base, adR = 0, apR = 0, bonusAdR = 0, hpR = 0) {
    return base + adR * this.getAD(c) + apR * this.getAP(c) + bonusAdR * this.bonusAD(c) + hpR * c.stats.maxHp;
  }

  // ---------------------------------------------------------------- visão
  computeVision() {
    const src = [[], []];
    for (const e of this.entities) {
      if (e.removed || e.dead || e.team > 1) continue;
      const vr = VISION[e.kind];
      if (vr) src[e.team].push(e.x, e.y, vr * vr);
    }
    for (const t of [0, 1]) src[t].push(FOUNTAINS[t].x, FOUNTAINS[t].y, VISION.fountain ** 2);
    this.visionSrc = src;
    const champs = this.champs;
    for (const e of this.entities) {
      if (e.removed) continue;
      for (const t of [0, 1]) {
        if (e.team === t) { e.vis[t] = true; continue; }
        if (e.kind === 'tower' || e.kind === 'nexus') { e.vis[t] = true; continue; }
        if (e.hidden) { e.vis[t] = false; continue; }
        let v = this.posVisible(t, e.x, e.y);
        if (v && e.buffs.length && this.hasBuff(e, 'invis')) {
          v = false;
          for (const c of champs) if (c.team === t && !c.dead && dist2(c, e) < 330 * 330) { v = true; break; }
        }
        e.vis[t] = v;
      }
    }
  }
  posVisible(team, x, y) {
    const s = this.visionSrc[team];
    for (let i = 0; i < s.length; i += 3) {
      const dx = s[i] - x, dy = s[i + 1] - y;
      if (dx * dx + dy * dy <= s[i + 2]) return true;
    }
    return false;
  }
  isVisibleTo(e, team) { return e.team === team || !!e.vis[team]; }

  // ---------------------------------------------------------------- consultas
  isEnemy(team, e) { return e.team !== team; }
  targetable(e) { return e && !e.dead && !e.removed && (e.kind === 'champ' || e.kind === 'minion' || e.kind === 'monster' || e.kind === 'turret' || e.kind === 'tower' || e.kind === 'nexus'); }
  enemiesIn(team, x, y, r, champsOnly = false) {
    const out = [];
    for (const e of this.entities) {
      if (e.removed || e.dead || e.team === team) continue;
      if (champsOnly ? e.kind !== 'champ' : !(e.kind === 'champ' || e.kind === 'minion' || e.kind === 'monster' || e.kind === 'turret')) continue;
      const rr = r + e.r * 0.5;
      if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) out.push(e);
    }
    return out;
  }
  alliesIn(team, x, y, r) {
    return this.champs.filter((c) => c.team === team && !c.dead && (c.x - x) ** 2 + (c.y - y) ** 2 <= r * r);
  }
  isVulnerable(s) {
    if (s.kind === 'tower') {
      if (s.tier === 1) return true;
      if (s.tier === 2) return this.towers.some((o) => o.team === s.team && o.lane === s.lane && o.tier === 1 && o.dead);
      return this.towers.some((o) => o.team === s.team && o.tier === 2 && o.dead);
    }
    if (s.kind === 'nexus') return this.towers.every((o) => o.team !== s.team || o.tier !== 3 || o.dead);
    return true;
  }
  inFountain(c, extra = 0) { return dist(c, FOUNTAINS[c.team]) <= FOUNTAIN_RADIUS + extra; }
  canShop(c) { return c.dead || this.inFountain(c, 250); }

  // ---------------------------------------------------------------- buffs / dano / cura
  buff(tgt, type, dur, val = 0, src = null, key = null) {
    if (!tgt || tgt.dead || tgt.removed) return;
    if (tgt.kind === 'tower' || tgt.kind === 'nexus') return;
    if (CC_TYPES.has(type) && tgt.kind === 'monster' && tgt.epic) return;
    const until = this.time + dur;
    if (key) {
      const ex = tgt.buffs.find((b) => b.key === key);
      if (ex) { ex.until = Math.max(ex.until, until); ex.val = val; return; }
    }
    tgt.buffs.push({ type, until, val, src: src ? src.id : 0, key });
    if (type === 'stun' || type === 'knockup' || type === 'taunt') {
      tgt.windup = null;
      if (tgt.kind === 'champ') {
        tgt.casting = null;
        if (tgt.recall) this.cancelRecall(tgt);
        if (tgt.dash && !tgt.dash.forced && type !== 'taunt') this.endDash(tgt, false);
      }
    }
    if (type === 'root' && tgt.recall) this.cancelRecall(tgt);
  }
  dmg(src, tgt, amount, type = 'phys', opts = {}) {
    if (!tgt || tgt.dead || tgt.removed || !(amount > 0)) return 0;
    if ((tgt.kind === 'tower' || tgt.kind === 'nexus') && !this.isVulnerable(tgt)) return 0;
    const owner = src && src.ownerId ? this.get(src.ownerId) || src : src;
    let a = amount;
    if (owner && owner.kind === 'champ') {
      const pm = owner.def.passive.damageMod;
      if (pm) a *= pm(this, owner, tgt);
      if (tgt.kind === 'monster') a *= 1.45; // lâmina de caçador para todos
    }
    if (owner && owner.kind === 'monster' && tgt.kind === 'champ') a *= 0.7;
    if (type === 'phys') {
      let ar = this.getArmor(tgt);
      if (owner && owner.stats && owner.stats.lethality) ar = Math.max(0, ar - owner.stats.lethality);
      a *= ar >= 0 ? 100 / (100 + ar) : 2 - 100 / (100 - ar);
    } else if (type === 'magic') {
      let mr = this.getMR(tgt);
      if (owner && owner.stats && owner.stats.magicPen && mr > 0) mr *= 1 - owner.stats.magicPen;
      a *= mr >= 0 ? 100 / (100 + mr) : 2 - 100 / (100 - mr);
    }
    if (tgt.buffs.length) {
      for (const b of tgt.buffs) {
        if (b.type === 'shield' && b.val > 0) { const ab = Math.min(b.val, a); b.val -= ab; a -= ab; if (a <= 0) break; }
      }
    }
    if (a <= 0) return 0;
    tgt.hp -= a;
    tgt.lastHurtAt = this.time;
    if (tgt.kind === 'champ') {
      if (tgt.recall) this.cancelRecall(tgt);
      if (owner && owner.kind === 'champ' && owner.team !== tgt.team) {
        tgt.dmgFrom.set(owner.id, this.time);
        owner.lastChampHitAt = this.time;
        owner.dmgToChamps += a;
      }
    }
    if (tgt.kind === 'monster' && owner) this.monsterAggro(tgt, owner);
    if (opts.attack && owner && owner.kind === 'champ' && owner.stats.lifesteal) this.healUnit(owner, owner, a * owner.stats.lifesteal, true);
    if ((owner && owner.kind === 'champ') || tgt.kind === 'champ') {
      this.ev({ t: 'dmg', x: tgt.x | 0, y: tgt.y | 0, a: Math.round(a), k: opts.crit ? 'c' : type === 'magic' ? 'm' : type === 'true' ? 't' : 'p', s: owner ? owner.id : 0, d: tgt.id });
    }
    if (tgt.hp <= 0) { tgt.hp = 0; this.kill(tgt, owner); }
    return a;
  }
  healUnit(src, tgt, amt, silent = false) {
    if (!tgt || tgt.dead || amt <= 0) return;
    if (src && src.kind === 'champ' && src !== tgt) amt *= 1 + (src.stats.healPower || 0);
    else if (src && src.kind === 'champ' && !silent) amt *= 1 + (src.stats.healPower || 0);
    const before = tgt.hp;
    tgt.hp = Math.min(tgt.stats.maxHp, tgt.hp + amt);
    const real = tgt.hp - before;
    if (!silent && real >= 5) this.ev({ t: 'dmg', x: tgt.x | 0, y: tgt.y | 0, a: Math.round(real), k: 'h', s: src ? src.id : 0, d: tgt.id });
  }
  shield(src, tgt, amt, dur) {
    if (!tgt || tgt.dead) return;
    if (src && src.kind === 'champ') amt *= 1 + (src.stats.healPower || 0);
    this.buff(tgt, 'shield', dur, amt, src);
    this.fx('shield', tgt.x, tgt.y, { color: '#ffe5a0' });
  }
  reduceCd(c, slot, sec) { c.cds[slot] = Math.max(this.time, c.cds[slot] - sec); }
  resetCd(c, slot) { c.cds[slot] = this.time; }
  forceAggro(e, c) {
    if (e.kind === 'minion' || e.kind === 'monster') { e.attackId = c.id; e.aggroId = c.id; e.forcedUntil = this.time + 2.5; }
  }
  monsterAggro(m, owner) {
    if (owner.kind !== 'champ' && owner.kind !== 'turret' && owner.kind !== 'minion') return;
    const camp = this.camps[m.camp];
    if (!m.aggroId) m.aggroId = owner.id;
    m.lastAggroAt = this.time;
    if (camp) for (const id of camp.alive) { const o = this.get(id); if (o && !o.aggroId) { o.aggroId = owner.id; o.lastAggroAt = this.time; } }
  }

  // ---------------------------------------------------------------- mortes
  kill(t, owner) {
    if (t.dead) return;
    t.dead = true;
    if (t.kind === 'champ') { this.onChampDeath(t, owner); return; }
    this.fx('death', t.x, t.y, { color: t.kind === 'monster' ? '#d9c5b2' : TEAMS[t.team] ? TEAMS[t.team].color : '#fff', r: t.r });
    if (t.kind === 'minion') {
      t.removed = true;
      if (owner && owner.kind === 'champ' && owner.team !== t.team) {
        this.giveGold(owner, t.gold); owner.cs++;
        this.ev({ t: 'gold', id: owner.id, x: t.x | 0, y: t.y | 0, a: Math.round(t.gold * this.M.gold) });
      }
      this.shareXp(t, 1 - t.team, t.xp, 1400);
    } else if (t.kind === 'monster') {
      t.removed = true;
      const camp = this.camps[t.camp];
      if (camp) {
        camp.alive = camp.alive.filter((id) => id !== t.id);
        if (camp.alive.length === 0) camp.respawnAt = this.time + (camp.isEpic ? this.M.epicRespawn : this.M.campRespawn);
      }
      if (owner && owner.kind === 'turret') owner = this.get(owner.ownerId);
      if (owner && owner.kind === 'champ') {
        this.giveGold(owner, t.gold); owner.cs += t.epic ? 4 : 1;
        this.ev({ t: 'gold', id: owner.id, x: t.x | 0, y: t.y | 0, a: Math.round(t.gold * this.M.gold) });
        this.giveXp(owner, t.xp);
        for (const a of this.alliesIn(owner.team, t.x, t.y, 1200)) if (a !== owner) this.giveXp(a, t.xp * 0.5);
        if (t.epic) {
          const team = owner.team;
          const buffType = t.sub;
          for (const c of this.champs) {
            if (c.team !== team) continue;
            this.giveGold(c, 120);
            if (!c.dead) { this.buff(c, buffType, this.fast ? 120 : 150, 0, null, buffType); this.fx('levelup', c.x, c.y, { color: '#ffd166' }); }
          }
          const txt = buffType === 'colosso'
            ? `A equipa ${TEAMS[team].name} derrotou o Colosso de Pedra! (+10% dano)`
            : `A equipa ${TEAMS[team].name} derrotou a Serpente do Rio! (regeneração e velocidade)`;
          this.announce(txt, team, true);
          this.sound('epic', t);
        }
      }
    } else if (t.kind === 'tower') {
      t.solid = false; t.attackId = 0;
      this.shake(t.x, t.y, 14);
      this.sound('towerfall', t);
      this.fx('explosion', t.x, t.y, { color: '#ffb703', r: 220 });
      if (owner && owner.kind === 'turret') owner = this.get(owner.ownerId);
      if (owner && owner.kind === 'champ') this.giveGold(owner, 200);
      for (const c of this.champs) if (c.team !== t.team) { this.giveGold(c, 90); this.giveXp(c, 60); }
      this.announce(`Torre da equipa ${TEAMS[t.team].name} destruída!`, 1 - t.team);
      this.ev({ t: 'tower', id: t.id });
    } else if (t.kind === 'nexus') {
      this.winner = 1 - t.team;
      this.shake(t.x, t.y, 30);
      this.fx('explosion', t.x, t.y, { color: '#ffffff', r: 500 });
      this.sound('towerfall', t);
      this.ev({ t: 'win', w: this.winner });
    } else if (t.kind === 'turret') {
      t.removed = true;
    }
  }
  shareXp(src, team, amount, radius) {
    const near = this.champs.filter((c) => c.team === team && !c.dead && dist2(c, src) <= radius * radius);
    if (!near.length) return;
    const per = near.length === 1 ? amount : (amount * 1.24) / near.length;
    for (const c of near) this.giveXp(c, per);
  }
  respawnTime(c) { return (6 + 2.2 * c.level + Math.max(0, this.time / 60 - 15) * 0.6) * this.M.respawn; }
  onChampDeath(v, owner) {
    v.deaths++;
    v.dead = true;
    v.respawnAt = this.time + this.respawnTime(v);
    v.dash = null; v.casting = null; v.recall = null; v.path = null; v.attackId = 0; v.order = null; v.pendingCast = null; v.windup = null;
    v.buffs = [];
    this.fx('death', v.x, v.y, { color: TEAMS[v.team].color, r: 60 });
    this.sound('death', v);
    if (owner && owner.kind === 'turret') owner = this.get(owner.ownerId) || owner;
    let killer = owner && owner.kind === 'champ' && owner.team !== v.team ? owner : null;
    const recent = [...v.dmgFrom.entries()]
      .filter(([, tm]) => this.time - tm < 10)
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => this.get(id))
      .filter((c) => c && c.team !== v.team);
    if (!killer && recent.length) killer = recent[0];
    const assists = recent.filter((c) => c !== killer);
    const shutdown = v.spree >= 2 ? Math.min(700, 100 * (v.spree - 1)) : 0;
    let bounty = Math.max(120, 300 - 45 * Math.min(4, v.deathStreak)) + shutdown;
    let extraAnn = null;
    if (killer) {
      if (!this.firstBlood) { this.firstBlood = true; bounty += 100; extraAnn = 'PRIMEIRO SANGUE!'; }
      killer.kills++; killer.spree++; killer.deathStreak = 0;
      this.teamKills[killer.team]++;
      this.giveGold(killer, bounty);
      this.ev({ t: 'gold', id: killer.id, x: v.x | 0, y: v.y | 0, a: Math.round(bounty * this.M.gold) });
      killer.multi = this.time - killer.lastKillAt < 10 ? killer.multi + 1 : 1;
      killer.lastKillAt = this.time;
      for (const a of assists) { a.assists++; this.giveGold(a, (bounty * 0.5) / assists.length); }
    }
    const near = this.champs.filter((c) => c.team !== v.team && !c.dead && (dist2(c, v) < 1600 * 1600 || c === killer));
    if (near.length) {
      const base = 90 + 38 * v.level;
      const per = near.length === 1 ? base : (base * 1.4) / near.length;
      for (const c of near) this.giveXp(c, per);
    }
    this.ev({
      t: 'kill', k: killer ? killer.id : 0, v: v.id, a: assists.map((a) => a.id), an: assists.length, kt: owner ? owner.kind : '',
      kn: killer ? killer.name : '', kc: killer ? killer.champId : '', kteam: killer ? killer.team : -1, vn: v.name, vc: v.champId, vteam: v.team,
    });
    // anúncios
    if (extraAnn) this.announce(extraAnn, killer.team, true);
    if (killer) {
      const mk = { 2: 'DUPLA ELIMINAÇÃO!', 3: 'TRIPLA ELIMINAÇÃO!', 4: 'QUÁDRUPLA ELIMINAÇÃO!', 5: 'PENTA ELIMINAÇÃO!!!' }[killer.multi];
      if (mk) this.announce(`${killer.name}: ${mk}`, killer.team, true);
      else if (v.spree >= 3) this.announce(`${killer.name} acabou com a festa de ${v.name}!`, killer.team);
      else if (killer.spree === 3) this.announce(`${killer.name} está numa matança!`, killer.team);
      else if (killer.spree === 5) this.announce(`${killer.name} está imparável!`, killer.team);
      else if (killer.spree === 7) this.announce(`${killer.name} é LENDÁRIO!`, killer.team, true);
      else if (!extraAnn) this.announce(`${killer.name} eliminou ${v.name}`, killer.team);
    } else {
      this.announce(`${v.name} foi executado!`, -1);
    }
    v.spree = 0; v.deathStreak++;
    v.dmgFrom.clear();
    if (this.champs.filter((c) => c.team === v.team).every((c) => c.dead) && this.champs.some((c) => c.team === v.team)) {
      this.announce(`Equipa ${TEAMS[v.team].name} eliminada!`, 1 - v.team, true);
    }
  }

  // ---------------------------------------------------------------- criação de entidades das habilidades
  projectile(c, o) {
    let dx = o.tx - c.x, dy = o.ty - c.y;
    const d = Math.hypot(dx, dy) || 1;
    dx /= d; dy /= d;
    c.facing = Math.atan2(dy, dx);
    return this.add({
      kind: 'proj', team: c.team, src: c, ownerId: c.kind === 'turret' ? c.ownerId : 0,
      x: c.x + dx * 30, y: c.y + dy * 30, vx: dx * o.speed, vy: dy * o.speed, speed: o.speed,
      range: o.range, traveled: 0, width: o.width || 60, r: (o.width || 60) / 2, pierce: o.pierce || false,
      minions: o.minions !== false, hit: new Set(), onHit: o.onHit, onEnd: o.onEnd, style: o.style || 'basic', color: o.color || '#fff', skill: true,
    });
  }
  area(c, o) {
    return this.add({
      kind: 'area', team: c.team, src: c, x: o.x, y: o.y, radius: o.radius, r: o.radius,
      startAt: this.time, triggerAt: this.time + (o.delay || 0), endAt: this.time + Math.max(o.delay || 0, o.duration || 0),
      tick: o.tick || 0, nextTick: this.time + (o.delay || 0), triggered: false, follow: o.follow || 0,
      proximity: o.proximity || 0, onTrigger: o.onTrigger, onTick: o.onTick, style: o.style || 'telegraph', color: o.color || '#fff',
      hidden: !!o.hidden, fromX: o.fromX, fromY: o.fromY,
    });
  }
  spawnTurret(c, x, y, o) {
    const p = this.nav.nearestFree(x, y);
    const t = this.add({
      kind: 'turret', team: c.team, ownerId: c.id, x: p.x, y: p.y, r: 26, hp: o.hp, maxHp: o.hp, until: this.time + o.dur,
      dmgFlat: o.dmg, stats: { ad: o.dmg, as: o.as, armor: 25, mr: 25, range: o.range, projSpeed: 1400, ms: 0 },
      attackId: 0, nextAttackAt: 0, windup: null, retargetAt: 0, projStyle: 'bolt',
    });
    this.fx('ring', t.x, t.y, { color: '#4cc9f0', r: 90 });
    return t;
  }
  dash(c, tx, ty, o) {
    let dx = tx - c.x, dy = ty - c.y;
    let d = Math.hypot(dx, dy);
    if (d < 1) { dx = Math.cos(c.facing); dy = Math.sin(c.facing); d = 1; }
    const max = o.max || d;
    const len = o.targetId ? d : (o.isDirFixed ? max : Math.min(max, Math.max(d, o.minDist || 0)));
    const ux = dx / d, uy = dy / d;
    const dirMode = !o.targetId && !o.leap;
    const L = dirMode ? max : Math.min(max, d);
    c.facing = Math.atan2(uy, ux);
    c.dash = {
      tx: c.x + ux * (o.targetId ? d : L), ty: c.y + uy * (o.targetId ? d : L), speed: o.speed, targetId: o.targetId || 0,
      width: o.width || 0, onHit: o.onHit, onEnd: o.onEnd, hit: new Set(), leap: !!o.leap, stop: false,
      until: this.time + (len / o.speed) + 1.5, style: o.style,
    };
    c.path = null; c.windup = null;
    if (c.recall) this.cancelRecall(c);
  }
  knockback(t, fx, fy, d) {
    if (!t || t.dead || t.kind === 'tower' || t.kind === 'nexus' || (t.kind === 'monster' && t.epic)) return;
    let dx = t.x - fx, dy = t.y - fy;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    t.dash = { tx: t.x + dx * d, ty: t.y + dy * d, speed: 1400, targetId: 0, width: 0, hit: new Set(), forced: true, until: this.time + d / 1400 + 0.3 };
    t.casting = null; t.windup = null;
    if (t.recall) this.cancelRecall(t);
  }
  blink(c, tx, ty, max) {
    let dx = tx - c.x, dy = ty - c.y;
    const d = Math.hypot(dx, dy);
    if (d > max) { dx = (dx / d) * max; dy = (dy / d) * max; }
    const from = { x: c.x, y: c.y };
    const p = this.nav.nearestFree(c.x + dx, c.y + dy);
    c.x = p.x; c.y = p.y; c.px = c.x; c.py = c.y;
    c.path = null; c.windup = null;
    if (c.order && c.order.type === 'move') c.order = null;
    this.fx('blink', from.x, from.y, { color: '#ffe066', x2: c.x | 0, y2: c.y | 0 });
    this.sound('blink', c);
  }
  endDash(u, ok = true) {
    const d = u.dash;
    u.dash = null;
    if (this.nav.blockedAt(u.x, u.y)) { const p = this.nav.nearestFree(u.x, u.y); u.x = p.x; u.y = p.y; }
    if (ok && d && d.onEnd) d.onEnd();
  }
  stepDash(u, dt) {
    const d = u.dash;
    if (d.targetId) {
      const t = this.get(d.targetId);
      if (t && !t.dead) { d.tx = t.x; d.ty = t.y; }
    }
    const dx = d.tx - u.x, dy = d.ty - u.y, l = Math.hypot(dx, dy);
    const step = d.speed * dt;
    const arrive = d.targetId ? l <= step + 70 : l <= step;
    const ox = u.x, oy = u.y;
    if (arrive) {
      if (d.targetId) { if (l > 70) { u.x += (dx / l) * (l - 70); u.y += (dy / l) * (l - 70); } }
      else { u.x = d.tx; u.y = d.ty; }
    } else { u.x += (dx / l) * step; u.y += (dy / l) * step; }
    if (l > 1) u.facing = Math.atan2(dy, dx);
    u.x = Math.max(60, Math.min(MAP_SIZE - 60, u.x)); u.y = Math.max(60, Math.min(MAP_SIZE - 60, u.y));
    if (d.width && d.onHit) {
      for (const e of this.enemiesIn(u.team, u.x, u.y, d.width / 2 + 30)) {
        if (d.hit.has(e.id)) continue;
        d.hit.add(e.id);
        d.onHit(e, d);
        if (d.stop) break;
      }
    }
    if (d.style && this.tick % 2 === 0) this.fx('dust', ox, oy, { color: '#d4a373' });
    if (arrive || d.stop || this.time > d.until) this.endDash(u, true);
  }

  // ---------------------------------------------------------------- ordens
  input(slot, a) { this.inputs.push({ slot, a }); }
  processInputs() {
    const list = this.inputs; this.inputs = [];
    for (const { slot, a } of list) {
      const c = this.champBySlot(slot);
      if (!c || !a) continue;
      switch (a.type) {
        case 'move': if (!c.dead) this.orderMove(c, +a.x, +a.y); break;
        case 'attack': { const e = this.get(a.id); if (!c.dead && e && e.team !== c.team && this.isVisibleTo(e, c.team) && this.targetable(e)) this.orderAttack(c, e.id); break; }
        case 'amove': if (!c.dead) this.orderAttackMove(c, +a.x, +a.y); break;
        case 'cast': this.tryCast(c, a.s | 0, { x: +a.x, y: +a.y, id: a.id | 0 }); break;
        case 'stop': this.orderStop(c); break;
        case 'recall': this.orderRecall(c); break;
        case 'buy': this.buy(c, a.item); break;
        case 'sell': this.sell(c, a.idx | 0); break;
        case 'lvl': this.levelSkill(c, a.s | 0); break;
        case 'use': this.useItem(c, a.idx | 0); break;
        default: break;
      }
    }
  }
  orderMove(c, x, y) {
    if (c.dash) return;
    x = Math.max(70, Math.min(MAP_SIZE - 70, x)); y = Math.max(70, Math.min(MAP_SIZE - 70, y));
    c.order = { type: 'move', x, y };
    c.attackId = 0; c.pendingCast = null; c.windup = null;
    if (c.recall) this.cancelRecall(c);
    c.path = this.nav.findPath(c.x, c.y, x, y);
  }
  orderAttack(c, id) {
    if (c.recall) this.cancelRecall(c);
    if (c.attackId !== id) c.windup = null;
    c.order = { type: 'attack', id };
    c.attackId = id; c.pendingCast = null; c.path = null; c.repathAt = 0;
  }
  orderAttackMove(c, x, y) {
    let best = null, bd = Infinity;
    for (const e of this.entities) {
      if (!this.targetable(e) || e.team === c.team || e.kind === 'monster' || !this.isVisibleTo(e, c.team)) continue;
      const d = Math.min(dist2(e, { x, y }), dist2(e, c));
      const w = e.kind === 'champ' ? d * 0.5 : d;
      if (d < 650 * 650 && w < bd) { bd = w; best = e; }
    }
    if (best) this.orderAttack(c, best.id); else this.orderMove(c, x, y);
  }
  orderStop(c) { c.order = null; c.path = null; c.attackId = 0; c.pendingCast = null; c.windup = null; }
  orderRecall(c) {
    if (c.dead || c.recall || c.dash || this.inFountain(c)) return;
    this.orderStop(c);
    const dur = this.M.recall;
    c.recall = { endAt: this.time + dur, dur };
    this.sound('recall', c);
  }
  cancelRecall(c) { c.recall = null; }

  tryCast(c, slot, t) {
    if (c.dead || c.dash || !this.canAct(c) || this.hasBuff(c, 'taunt')) return false;
    if (slot >= 4) return this.castSpell(c, slot, t);
    const ab = c.def.abilities[slot];
    const r = c.ranks[slot] - 1;
    if (!ab || r < 0 || this.time < c.cds[slot] || c.casting) return false;
    const cost = V(ab.cost, r) || 0;
    if (c.mana < cost) return false;
    if (ab.isDash && !this.canMove(c)) return false;
    const target = { x: t.x, y: t.y, id: t.id || 0 };
    if (!isFinite(target.x) || !isFinite(target.y)) { target.x = c.x + Math.cos(c.facing) * 100; target.y = c.y + Math.sin(c.facing) * 100; }
    if (ab.target === 'enemy') {
      let e = this.get(target.id);
      if (!e || e.team === c.team || !this.targetable(e) || !this.isVisibleTo(e, c.team) || (ab.champsOnly && e.kind !== 'champ') || e.kind === 'tower' || e.kind === 'nexus') {
        e = null;
        let bd = 260 * 260;
        for (const o of this.entities) {
          if (!this.targetable(o) || o.team === c.team || o.kind === 'tower' || o.kind === 'nexus' || !this.isVisibleTo(o, c.team)) continue;
          if (ab.champsOnly && o.kind !== 'champ') continue;
          const d = dist2(o, target) * (o.kind === 'champ' ? 0.6 : 1);
          if (d < bd) { bd = d; e = o; }
        }
      }
      if (!e) return false;
      target.id = e.id; target.x = e.x; target.y = e.y;
      if (dist(c, e) > ab.range + e.r) {
        c.pendingCast = { slot, id: e.id };
        c.order = null; c.attackId = 0; c.repathAt = 0;
        if (c.recall) this.cancelRecall(c);
        return true;
      }
    } else if (ab.target === 'ally') {
      let best = null, bd = 280 * 280;
      for (const a of this.champs) {
        if (a.team !== c.team || a.dead || a === c) continue;
        const d = dist2(a, target);
        if (d < bd) { bd = d; best = a; }
      }
      if (target.id) { const e = this.get(target.id); if (e && e.kind === 'champ' && e.team === c.team && !e.dead) best = e; }
      if (best && dist(c, best) > ab.range + 100) {
        c.pendingCast = { slot, id: best.id, ally: true };
        c.order = null; c.attackId = 0; c.repathAt = 0;
        return true;
      }
      const tg = best || c;
      target.id = tg.id; target.x = tg.x; target.y = tg.y;
    } else if (ab.target === 'ground') {
      const d = dist(c, target);
      if (d > ab.range) { target.x = c.x + ((target.x - c.x) / d) * ab.range; target.y = c.y + ((target.y - c.y) / d) * ab.range; }
    } else if (ab.target === 'self') {
      target.x = c.x; target.y = c.y;
    }
    // pagar e lançar
    c.mana -= cost;
    const cd = V(ab.cd, r) * this.haste(c);
    c.cds[slot] = this.time + cd; c.cdMax[slot] = cd;
    c.pendingCast = null;
    if (c.recall) this.cancelRecall(c);
    if (ab.target !== 'self') c.facing = Math.atan2(target.y - c.y, target.x - c.x);
    if (slot !== 1 || c.champId !== 'grifo') this.breakInvis(c);
    if (ab.windup > 0) {
      c.casting = { slot, t: target, at: this.time + ab.windup, r };
      c.windup = null; c.path = null;
    } else this.executeCast(c, slot, target, r);
    return true;
  }
  executeCast(c, slot, t, r) {
    const ab = c.def.abilities[slot];
    ab.cast(this, c, t, r);
    if (c.def.passive.onCast) c.def.passive.onCast(this, c, slot);
    this.ev({ t: 'cast', id: c.id, s: slot, x: c.x | 0, y: c.y | 0 });
    if (c.order && c.order.type === 'move' && !c.dash) c.path = this.nav.findPath(c.x, c.y, c.order.x, c.order.y);
  }
  castSpell(c, slot, t) {
    if (this.time < c.cds[slot]) return false;
    if (slot === 4) {
      if (!this.canMove(c)) return false;
      this.blink(c, t.x, t.y, 420);
      const cd = 150 * this.M.spellCd;
      c.cds[4] = this.time + cd; c.cdMax[4] = cd;
    } else if (slot === 5) {
      const amt = 90 + 15 * c.level;
      this.healUnit(null, c, amt);
      this.buff(c, 'speed', 1, 0.3, c);
      let best = null, bp = 1;
      for (const a of this.alliesIn(c.team, c.x, c.y, 850)) {
        if (a === c) continue;
        const p = a.hp / a.stats.maxHp;
        if (p < bp) { bp = p; best = a; }
      }
      if (best) { this.healUnit(null, best, amt); this.buff(best, 'speed', 1, 0.3, c); this.fx('heal', best.x, best.y, { color: '#7bf1a8' }); }
      this.fx('heal', c.x, c.y, { color: '#7bf1a8' });
      this.sound('heal', c);
      const cd = 160 * this.M.spellCd;
      c.cds[5] = this.time + cd; c.cdMax[5] = cd;
    }
    if (c.recall) this.cancelRecall(c);
    return true;
  }
  breakInvis(c) { if (c.buffs.length) c.buffs = c.buffs.filter((b) => b.type !== 'invis'); }

  // ---------------------------------------------------------------- loja
  itemPrice(c, id) {
    const def = ITEM_BY_ID[id];
    if (!def) return { price: Infinity, use: [] };
    let price = def.cost;
    const use = [];
    if (def.from) {
      const taken = new Set();
      for (const comp of def.from) {
        const idx = c.items.findIndex((it, i) => it && it.id === comp && !taken.has(i));
        if (idx >= 0) { taken.add(idx); use.push(idx); price -= ITEM_BY_ID[comp].cost; }
      }
    }
    return { price: Math.max(0, price), use };
  }
  buy(c, id) {
    const def = ITEM_BY_ID[id];
    if (!def || !this.canShop(c)) return false;
    const { price, use } = this.itemPrice(c, id);
    if (c.gold < price) return false;
    if (def.boots) {
      const hasBoots = c.items.some((it, i) => it && ITEM_BY_ID[it.id].boots && !use.includes(i));
      if (hasBoots) return false;
    }
    if (def.stack) {
      const ex = c.items.find((it) => it && it.id === id && it.count < def.stack);
      if (ex) { ex.count++; c.gold -= price; this.ev({ t: 'buy', id: c.id }); return true; }
    }
    const items = c.items.slice();
    for (const i of use) items[i] = null;
    const free = items.findIndex((it) => !it);
    if (free < 0) return false;
    items[free] = { id, count: 1 };
    c.items = items;
    c.gold -= price;
    this.recalc(c);
    this.ev({ t: 'buy', id: c.id });
    return true;
  }
  sell(c, idx) {
    const it = c.items[idx];
    if (!it || !this.canShop(c)) return false;
    const def = ITEM_BY_ID[it.id];
    c.gold += Math.floor(def.cost * 0.7) * (it.count || 1);
    c.items[idx] = null;
    this.recalc(c);
    return true;
  }
  useItem(c, idx) {
    const it = c.items[idx];
    if (!it || c.dead) return false;
    if (it.id === 'pocao') {
      if (c.hp >= c.stats.maxHp) return false;
      this.buff(c, 'hot', 10, 15, c, 'pocao');
      it.count--;
      if (it.count <= 0) c.items[idx] = null;
      this.sound('potion', c);
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------- ciclo principal
  step() {
    if (this.winner >= 0) return;
    const dt = DT;
    for (const e of this.entities) { e.px = e.x; e.py = e.y; }
    this.time += dt;
    this.tick++;
    this.processInputs();
    this.spawning();
    for (const c of this.champs) {
      if (!c.dead && this.time > 15) c.gold += this.M.passive * dt;
      if (c.brain && !c.dead && this.time >= c.brain.next) c.brain.think();
    }
    for (const e of this.entities) {
      if (e.removed) continue;
      if (e.buffs.length) this.updateBuffs(e, dt);
      switch (e.kind) {
        case 'champ': this.updateChamp(e, dt); break;
        case 'minion': if (!e.dead) this.updateMinion(e, dt); break;
        case 'monster': if (!e.dead) this.updateMonster(e, dt); break;
        case 'tower': this.updateTower(e, dt); break;
        case 'turret': this.updateTurret(e, dt); break;
        case 'proj': this.updateProj(e, dt); break;
        case 'area': this.updateArea(e, dt); break;
        default: break;
      }
    }
    this.separate();
    this.fountains(dt);
    // limpeza
    if (this.tick % 15 === 0 || this.entities.some((e) => e.removed)) {
      const keep = [];
      for (const e of this.entities) { if (e.removed) this.byId.delete(e.id); else keep.push(e); }
      this.entities = keep;
    }
    if (this.tick % 3 === 0) this.computeVision();
    for (const e of this.entities) if (e.buffs && (e.kind === 'champ' || e.kind === 'minion' || e.kind === 'monster')) this.computeFx(e);
  }

  updateBuffs(u, dt) {
    let expired = false;
    for (const b of u.buffs) {
      if (b.until <= this.time || (b.type === 'shield' && b.val <= 0)) { expired = true; continue; }
      if (b.type === 'hot') this.healUnit(null, u, b.val * dt, true);
    }
    if (u.kind === 'champ' && !u.dead && this.hasBuff(u, 'serpente')) this.healUnit(null, u, u.stats.maxHp * 0.006 * dt, true);
    if (expired) u.buffs = u.buffs.filter((b) => b.until > this.time && !(b.type === 'shield' && b.val <= 0));
  }
  computeFx(u) {
    let f = 0, sh = 0;
    for (const b of u.buffs) {
      switch (b.type) {
        case 'stun': f |= FX.STUN; break;
        case 'root': f |= FX.ROOT; break;
        case 'knockup': f |= FX.KNOCKUP; break;
        case 'slow': f |= FX.SLOW; break;
        case 'shield': f |= FX.SHIELD; sh += b.val; break;
        case 'invis': f |= FX.INVIS; break;
        case 'taunt': f |= FX.TAUNT; break;
        case 'speed': f |= FX.SPEED; break;
        case 'as': case 'ad': case 'armor': case 'mr': f |= FX.POWER; break;
        case 'hot': f |= FX.HEAL; break;
        case 'colosso': f |= FX.COLOSSO; break;
        case 'serpente': f |= FX.SERPENTE; break;
        default: break;
      }
    }
    if (u.recall) f |= FX.RECALL;
    if (u.dash) f |= FX.DASH;
    u.fx = f; u.shieldAmt = sh;
  }

  spawning() {
    const M = this.M;
    if (this.time >= this.nextWaveAt) {
      this.nextWaveAt += M.wave;
      this.wave++;
      const types = ['melee', 'melee', 'melee'];
      if (this.wave % 3 === 0) types.push('siege');
      types.push('ranged', 'ranged', 'ranged');
      types.forEach((type, i) => {
        for (const team of [0, 1]) for (const lane of ['top', 'mid', 'bot']) this.spawnQueue.push({ at: this.time + i * 0.75, team, lane, type });
      });
      if (this.wave === 1) this.announce('Os minions estão a caminho!', -1);
    }
    if (this.spawnQueue.length) {
      const rest = [];
      for (const s of this.spawnQueue) { if (this.time >= s.at) this.spawnMinion(s.team, s.lane, s.type); else rest.push(s); }
      this.spawnQueue = rest;
    }
    for (const camp of this.camps) {
      if (camp.alive.length === 0 && this.time >= camp.respawnAt) {
        this.spawnCamp(camp);
      }
    }
  }
  spawnMinion(team, lane, type) {
    const T = MINION_TYPES[type];
    const L = this.lanes[team][lane];
    const mins = this.time / 60;
    const hp = T.hp + 22 * Math.floor(mins / 1.5) * (type === 'siege' ? 2 : 1);
    const ad = T.ad + 1.2 * Math.floor(mins / 1.5);
    const p = L.pts[0];
    return this.add({
      kind: 'minion', sub: type, team, lane, x: p.x + (this.rand() - 0.5) * 40, y: p.y + (this.rand() - 0.5) * 40, r: T.r,
      hp, maxHp: hp, stats: { ad, as: T.as, armor: T.armor, mr: T.mr, ms: T.ms, range: T.range, projSpeed: T.proj || 0 },
      attackId: 0, nextAttackAt: 0, windup: null, retargetAt: 0, wp: 1, prog: 0, gold: T.gold, xp: T.xp,
      facing: 0, projStyle: 'minion',
    });
  }
  spawnCamp(camp) {
    const mins = this.time / 60;
    for (const [type, dx, dy] of camp.spawn) {
      const T = MONSTERS[type];
      const scale = 1 + mins * (T.epic ? 0.05 : 0.035);
      const hp = Math.round(T.hp * scale);
      const m = this.add({
        kind: 'monster', sub: type, name: T.name, team: 2, camp: camp.idx, homeX: camp.x + dx, homeY: camp.y + dy,
        x: camp.x + dx, y: camp.y + dy, r: T.r, hp, maxHp: hp, epic: !!T.epic,
        stats: { ad: T.ad * (1 + mins * 0.025), as: T.as, armor: T.armor, mr: T.mr, ms: T.ms, range: T.range, projSpeed: T.proj || 0 },
        attackId: 0, aggroId: 0, nextAttackAt: 0, windup: null, gold: T.gold * (1 + mins * 0.01), xp: T.xp * (1 + mins * 0.02),
        leash: T.epic ? 950 : 750, facing: Math.PI / 2, projStyle: 'monster', lastAggroAt: 0,
      });
      camp.alive.push(m.id);
    }
    if (camp.isEpic) this.announce(`${camp.name} apareceu no rio!`, -1, true);
  }

  // ---------------------------------------------------------------- movimento
  stepToward(u, tx, ty, dt, stop = 0) {
    if (!this.canMove(u)) return false;
    const ms = this.getMS(u);
    const dx = tx - u.x, dy = ty - u.y, d = Math.hypot(dx, dy);
    if (d <= stop + 0.5) return true;
    u.facing = Math.atan2(dy, dx);
    const step = ms * dt;
    if (step >= d - stop) { const k = (d - stop) / d; u.x += dx * k; u.y += dy * k; return true; }
    u.x += (dx / d) * step; u.y += (dy / d) * step;
    return false;
  }
  followPath(c, dt) {
    if (!c.path || !c.path.length) return true;
    const p = c.path[0];
    if (this.stepToward(c, p.x, p.y, dt)) c.path.shift();
    return c.path.length === 0;
  }
  chase(c, tx, ty, dt) {
    if (this.time >= c.repathAt || !c.path) { c.repathAt = this.time + 0.3; c.path = this.nav.findPath(c.x, c.y, tx, ty); }
    if (c.path && c.path.length) {
      if (c.path.length === 1) { c.path[0].x = tx; c.path[0].y = ty; }
      this.followPath(c, dt);
    } else this.stepToward(c, tx, ty, dt);
  }
  pushOut(u) {
    const rr0 = u.r * 0.5;
    for (const w of WALLS) {
      const dx = u.x - w.x, dy = u.y - w.y, rr = w.r + rr0, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1; u.x = w.x + (dx / d) * rr; u.y = w.y + (dy / d) * rr; }
    }
    for (const s of this.towers) {
      if (!s.solid) continue;
      const dx = u.x - s.x, dy = u.y - s.y, rr = s.r + u.r * 0.6, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1; u.x = s.x + (dx / d) * rr; u.y = s.y + (dy / d) * rr; }
    }
    for (const s of this.nexus) {
      if (s.dead) continue;
      const dx = u.x - s.x, dy = u.y - s.y, rr = s.r + u.r * 0.6, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) { const d = Math.sqrt(d2) || 1; u.x = s.x + (dx / d) * rr; u.y = s.y + (dy / d) * rr; }
    }
    u.x = Math.max(50, Math.min(MAP_SIZE - 50, u.x));
    u.y = Math.max(50, Math.min(MAP_SIZE - 50, u.y));
  }
  separate() {
    const ms = [];
    for (const e of this.entities) if (!e.removed && !e.dead && (e.kind === 'minion' || e.kind === 'monster')) ms.push(e);
    for (let i = 0; i < ms.length; i++) {
      const a = ms[i];
      for (let j = i + 1; j < ms.length; j++) {
        const b = ms[j];
        const rr = (a.r + b.r) * 0.85;
        const dx = b.x - a.x, dy = b.y - a.y;
        if (Math.abs(dx) > rr || Math.abs(dy) > rr) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 < rr * rr && d2 > 0.01) {
          const d = Math.sqrt(d2), push = (rr - d) * 0.5;
          const nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        }
      }
    }
    for (const e of ms) this.pushOut(e);
    for (const c of this.champs) if (!c.dead && !(c.dash && c.dash.leap)) this.pushOut(c);
  }
  fountains(dt) {
    for (const c of this.champs) {
      if (c.dead) continue;
      if (this.inFountain(c)) {
        c.hp = Math.min(c.stats.maxHp, c.hp + c.stats.maxHp * 0.15 * dt);
        c.mana = Math.min(c.stats.maxMana, c.mana + c.stats.maxMana * 0.15 * dt);
      }
      const ef = FOUNTAINS[1 - c.team];
      if (dist(c, ef) < FOUNTAIN_RADIUS + 60) {
        this.dmg(null, c, 900 * dt, 'true');
        if (this.tick % 6 === 0) this.fx('laser', ef.x, ef.y, { color: TEAMS[1 - c.team].color, x2: c.x | 0, y2: c.y | 0 });
      }
    }
  }

  // ---------------------------------------------------------------- combate básico
  validTarget(u, e) { return e && !e.dead && !e.removed && e.team !== u.team && this.isVisibleTo(e, u.team === 2 ? e.team : u.team); }
  attackLogic(u, e, dt) {
    const range = u.stats.range + u.r + e.r;
    const d2v = dist2(u, e);
    if (u.windup) {
      if (this.time >= u.windup.at) { u.windup = null; this.fireAttack(u, e); }
      return;
    }
    if (d2v > range * range) {
      if (u.kind === 'tower' || u.kind === 'turret') return;
      if (u.kind === 'champ') this.chase(u, e.x, e.y, dt);
      else this.stepToward(u, e.x, e.y, dt, range - 10);
      return;
    }
    if (u.kind === 'champ') u.path = null;
    u.facing = Math.atan2(e.y - u.y, e.x - u.x);
    if (this.time >= u.nextAttackAt) {
      const as = this.getAS(u);
      u.nextAttackAt = this.time + 1 / as;
      u.windup = { at: this.time + Math.max(0.08, Math.min(0.35, 0.22 / as)), id: e.id };
      if (u.kind === 'champ' || u.kind === 'tower') this.ev({ t: 'atk', id: u.id });
    }
  }
  fireAttack(u, e) {
    let dmg = this.getAD(u), type = 'phys', crit = false;
    if (u.kind === 'champ') {
      this.breakInvis(u);
      if (u.stats.crit > 0 && this.rand() < u.stats.crit) { dmg *= u.stats.critDmg; crit = true; }
      if (u.def.passive.attackMod) dmg *= u.def.passive.attackMod(this, u);
    } else if (u.kind === 'tower') {
      if (e.kind === 'champ') { dmg = (200 + 11 * (this.time / 60)) * (1 + 0.35 * Math.min(u.heat, 3)); u.heat++; }
      else if (e.kind === 'minion') { dmg = e.maxHp * (e.sub === 'siege' ? 0.14 : e.sub === 'melee' ? 0.45 : 0.7); type = 'true'; }
      else { dmg = e.maxHp * 0.5; type = 'true'; }
    } else if (u.kind === 'turret') { dmg = u.dmgFlat; type = 'magic'; }
    else if (u.kind === 'minion' && e.kind === 'champ') dmg *= 0.6;
    else if (u.kind === 'minion' && (e.kind === 'tower' || e.kind === 'nexus')) dmg *= 1.6;
    if (u.stats.projSpeed > 0) {
      this.add({
        kind: 'proj', team: u.team, src: u, ownerId: u.kind === 'turret' ? u.ownerId : 0, homing: true, targetId: e.id,
        x: u.x + Math.cos(u.facing) * u.r, y: u.y + Math.sin(u.facing) * u.r, vx: 0, vy: 0,
        speed: u.stats.projSpeed, dmg, dtype: type, crit, attack: true, style: u.projStyle || 'basic',
        r: u.kind === 'tower' ? 14 : 7, color: u.team <= 1 ? TEAMS[u.team].color : '#d9c5b2',
      });
    } else this.applyAttack(u, e, dmg, type, crit);
    if (u.kind === 'champ' || u.kind === 'tower') this.sound(u.kind === 'tower' ? 'tower' : u.stats.projSpeed ? 'shootsmall' : 'hit', u);
  }
  applyAttack(u, e, dmg, type, crit) {
    if (!e || e.dead || e.removed) return;
    this.dmg(u, e, dmg, type, { attack: true, crit });
    if (u.kind === 'champ' && u.def.passive.onAttackHit && !e.dead) u.def.passive.onAttackHit(this, u, e);
    if (u.kind === 'champ' && !u.stats.projSpeed) this.fx('hit', e.x, e.y, { color: crit ? '#ffd166' : '#ffffff' });
  }

  updateChamp(c, dt) {
    if (c.dead) {
      if (this.time >= c.respawnAt) {
        c.dead = false;
        const f = FOUNTAINS[c.team];
        c.x = f.x + (this.rand() - 0.5) * 120; c.y = f.y + (this.rand() - 0.5) * 120; c.px = c.x; c.py = c.y;
        c.hp = c.stats.maxHp; c.mana = c.stats.maxMana; c.buffs = [];
        this.fx('levelup', c.x, c.y, { color: TEAMS[c.team].color });
      }
      return;
    }
    c.hp = Math.min(c.stats.maxHp, c.hp + c.stats.hpRegen * dt);
    c.mana = Math.min(c.stats.maxMana, c.mana + c.stats.manaRegen * dt);
    if (c.dash) { this.stepDash(c, dt); return; }
    if (c.recall) {
      if (this.time >= c.recall.endAt) {
        const f = FOUNTAINS[c.team];
        this.fx('recall', c.x, c.y, { color: '#8ecae6' });
        c.x = f.x + 60; c.y = f.y - 60; c.px = c.x; c.py = c.y; c.recall = null;
        this.fx('levelup', c.x, c.y, { color: '#8ecae6' });
        this.sound('recalldone', c);
      }
      return;
    }
    if (!this.canAct(c)) return;
    if (c.casting) {
      if (this.time >= c.casting.at) { const cs = c.casting; c.casting = null; this.executeCast(c, cs.slot, cs.t, cs.r); }
      return;
    }
    const taunt = this.getBuff(c, 'taunt');
    if (taunt) {
      const src = this.get(taunt.src);
      if (src && !src.dead) { c.attackId = src.id; c.order = { type: 'attack', id: src.id }; c.pendingCast = null; }
    }
    if (c.pendingCast) {
      const pc = c.pendingCast;
      const e = this.get(pc.id);
      const ab = c.def.abilities[pc.slot];
      if (!e || e.dead || (!pc.ally && !this.isVisibleTo(e, c.team))) c.pendingCast = null;
      else if (dist(c, e) <= ab.range + e.r) { c.pendingCast = null; this.tryCast(c, pc.slot, { x: e.x, y: e.y, id: e.id }); }
      else { this.chase(c, e.x, e.y, dt); }
      return;
    }
    if (c.attackId) {
      const e = this.get(c.attackId);
      if (!this.validTarget(c, e)) { c.attackId = 0; c.windup = null; if (c.order && c.order.type === 'attack') c.order = null; }
      else { this.attackLogic(c, e, dt); return; }
    }
    if (c.order && c.order.type === 'move') {
      if (!c.path) c.path = this.nav.findPath(c.x, c.y, c.order.x, c.order.y);
      if (this.followPath(c, dt)) { c.order = null; c.path = null; }
      return;
    }
    // parado: atacar automaticamente o que estiver ao alcance
    if (!c.order && this.tick % 5 === c.slot % 5) {
      const reach = c.stats.range + c.r + 40;
      let best = null, bd = Infinity;
      for (const e of this.entities) {
        if (e.team === c.team || e.dead || e.removed) continue;
        if (!(e.kind === 'champ' || e.kind === 'minion' || e.kind === 'turret' || (e.kind === 'monster' && e.aggroId === c.id) || ((e.kind === 'tower' || e.kind === 'nexus') && this.isVulnerable(e)))) continue;
        if (!this.isVisibleTo(e, c.team)) continue;
        const rr = reach + e.r;
        const d = dist2(c, e);
        if (d > rr * rr) continue;
        const w = e.kind === 'champ' ? d * 0.7 : d;
        if (w < bd) { bd = w; best = e; }
      }
      if (best) c.attackId = best.id;
    }
  }

  acquire(u, radius, allowChamps = true) {
    let best = null, bp = 9, bd = Infinity;
    for (const e of this.entities) {
      if (e.team === u.team || e.team === 2 || e.dead || e.removed) continue;
      let pri;
      if (e.kind === 'minion' || e.kind === 'turret') pri = 1;
      else if (e.kind === 'champ') { if (!allowChamps) continue; pri = 2; }
      else if (e.kind === 'tower' || e.kind === 'nexus') { if (!this.isVulnerable(e)) continue; pri = 3; }
      else continue;
      const rr = radius + e.r;
      const d = dist2(u, e);
      if (d > rr * rr) continue;
      if (!this.isVisibleTo(e, u.team)) continue;
      if (pri < bp || (pri === bp && d < bd)) { bp = pri; bd = d; best = e; }
    }
    return best;
  }
  updateMinion(m, dt) {
    if (m.dash) { this.stepDash(m, dt); return; }
    if (!this.canAct(m)) { m.windup = null; return; }
    const L = this.lanes[m.team][m.lane];
    if (this.time >= m.retargetAt && !(m.forcedUntil > this.time)) {
      m.retargetAt = this.time + 0.3 + this.rand() * 0.2;
      const cur = this.get(m.attackId);
      // chamada de ajuda: campeão inimigo a atacar um campeão aliado
      let help = null;
      for (const c of this.champs) {
        if (c.team === m.team || c.dead || c.lastChampHitAt < this.time - 1.5 || !this.isVisibleTo(c, m.team)) continue;
        if (dist2(c, m) > 600 * 600) continue;
        if (this.champs.some((v) => v.team === m.team && !v.dead && v.dmgFrom.get(c.id) > this.time - 1.5 && dist2(v, m) < 900 * 900)) { help = c; break; }
      }
      if (help) { if (!cur || cur.kind !== 'champ') m.windup = null; m.attackId = help.id; }
      else if (!cur || cur.dead || cur.removed || dist2(cur, m) > 850 * 850 || !this.isVisibleTo(cur, m.team) || (cur.kind === 'champ' && this.time - m.lastSwitch > 3)) {
        const t = this.acquire(m, 650);
        if ((t ? t.id : 0) !== m.attackId) { m.windup = null; m.lastSwitch = this.time; }
        m.attackId = t ? t.id : 0;
      }
    }
    const t = this.get(m.attackId);
    if (t && !t.dead && t.team !== m.team) { this.attackLogic(m, t, dt); }
    else {
      m.attackId = 0; m.windup = null;
      if (m.wp < L.pts.length) {
        const p = L.pts[m.wp];
        if (this.stepToward(m, p.x, p.y, dt, 0) || (m.x - p.x) ** 2 + (m.y - p.y) ** 2 < 60 * 60) m.wp++;
      }
    }
    const a = L.pts[Math.max(0, m.wp - 1)];
    m.prog = L.cum[Math.max(0, m.wp - 1)] + Math.hypot(m.x - a.x, m.y - a.y);
  }
  updateMonster(m, dt) {
    if (m.dash) { this.stepDash(m, dt); return; }
    if (!this.canAct(m)) { m.windup = null; return; }
    const home = { x: m.homeX, y: m.homeY };
    if (m.aggroId) {
      const t = this.get(m.aggroId);
      const far = dist2(m, home) > m.leash * m.leash;
      const bored = this.time - m.lastAggroAt > 7;
      if (!t || t.dead || far || bored || dist2(t, home) > (m.leash + 250) ** 2 || (t.buffs.length && this.hasBuff(t, 'invis'))) {
        m.aggroId = 0; m.attackId = 0; m.windup = null; m.returning = true;
        const camp = this.camps[m.camp];
        if (camp) for (const id of camp.alive) { const o = this.get(id); if (o) { o.aggroId = 0; o.attackId = 0; o.returning = true; } }
      } else {
        m.attackId = t.id;
        m.returning = false;
        this.attackLogic(m, t, dt);
        return;
      }
    }
    if (m.returning || dist2(m, home) > 20 * 20) {
      m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.25 * dt);
      const ms = m.stats.ms; m.stats.ms = ms * 1.6;
      const arrived = this.stepToward(m, home.x, home.y, dt);
      m.stats.ms = ms;
      if (arrived) { m.returning = false; m.facing = Math.PI / 2; }
    } else if (m.hp < m.maxHp) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * 0.05 * dt);
  }
  updateTower(t, dt) {
    if (t.dead) return;
    const R = t.stats.range;
    const inR = (e) => e && !e.dead && !e.removed && e.team !== t.team && e.team !== 2 && dist2(t, e) <= (R + e.r) ** 2 && this.isVisibleTo(e, t.team);
    let tg = this.get(t.attackId);
    if (this.time >= t.retargetAt) {
      t.retargetAt = this.time + 0.2;
      let ag = null;
      for (const c of this.champs) {
        if (!inR(c) || c.lastChampHitAt < this.time - 1.2) continue;
        if (this.champs.some((v) => v.team === t.team && !v.dead && dist2(v, t) < (R + 250) ** 2 && v.dmgFrom.get(c.id) > this.time - 1.2)) { ag = c; break; }
      }
      if (ag && tg !== ag) { t.attackId = ag.id; t.heat = 0; t.windup = null; tg = ag; }
      if (!inR(tg)) {
        tg = null; t.attackId = 0; t.heat = 0; t.windup = null;
        let best = null, bp = 9, bd = Infinity;
        for (const e of this.entities) {
          if (!inR(e)) continue;
          const pri = e.kind === 'minion' || e.kind === 'turret' ? 0 : e.kind === 'champ' ? 1 : 9;
          if (pri === 9) continue;
          const d = dist2(t, e);
          if (pri < bp || (pri === bp && d < bd)) { bp = pri; bd = d; best = e; }
        }
        if (best) { t.attackId = best.id; tg = best; }
      }
    }
    if (tg && inR(tg)) this.attackLogic(t, tg, dt);
  }
  updateTurret(u, dt) {
    if (this.time >= u.until) { u.removed = true; this.fx('death', u.x, u.y, { color: '#4cc9f0', r: 30 }); return; }
    const inR = (e) => e && !e.dead && !e.removed && e.team !== u.team && dist2(u, e) <= (u.stats.range + e.r) ** 2 && this.isVisibleTo(e, u.team);
    let tg = this.get(u.attackId);
    if (!inR(tg) || this.time >= u.retargetAt) {
      u.retargetAt = this.time + 0.5;
      let best = null, bd = Infinity;
      for (const e of this.entities) {
        if (!inR(e) || !(e.kind === 'champ' || e.kind === 'minion' || (e.kind === 'monster' && e.aggroId))) continue;
        const d = dist2(u, e) * (e.kind === 'champ' ? 0.5 : 1);
        if (d < bd) { bd = d; best = e; }
      }
      u.attackId = best ? best.id : 0; tg = best;
    }
    if (tg) this.attackLogic(u, tg, dt);
  }
  updateProj(p, dt) {
    if (p.homing) {
      const t = this.get(p.targetId);
      if (!t || t.dead) { p.removed = true; return; }
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy);
      const step = p.speed * dt;
      p.vx = (dx / d) * p.speed; p.vy = (dy / d) * p.speed;
      if (d <= step + t.r * 0.5) {
        p.removed = true;
        if (p.attack) this.applyAttack(p.src, t, p.dmg, p.dtype, p.crit);
        if (p.style === 'tower') this.fx('hit', t.x, t.y, { color: '#ffd166' });
        return;
      }
      p.x += (dx / d) * step; p.y += (dy / d) * step;
      return;
    }
    const ox = p.x, oy = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.traveled += p.speed * dt;
    // colisão contra o segmento percorrido
    const sx = p.x - ox, sy = p.y - oy, sl2 = sx * sx + sy * sy || 1;
    for (const e of this.entities) {
      if (e.team === p.team || e.dead || e.removed || p.hit.has(e.id)) continue;
      if (!(e.kind === 'champ' || ((e.kind === 'minion' || e.kind === 'monster' || e.kind === 'turret') && p.minions))) continue;
      let t = ((e.x - ox) * sx + (e.y - oy) * sy) / sl2;
      t = Math.max(0, Math.min(1, t));
      const cx = ox + sx * t, cy = oy + sy * t;
      const rr = p.width / 2 + e.r;
      if ((e.x - cx) ** 2 + (e.y - cy) ** 2 > rr * rr) continue;
      p.hit.add(e.id);
      p.onHit && p.onHit(e, p);
      if (!p.pierce || (p.pierce === 'minions' && e.kind === 'champ')) { p.removed = true; return; }
    }
    if (p.traveled >= p.range || p.x < 0 || p.y < 0 || p.x > MAP_SIZE || p.y > MAP_SIZE) {
      p.removed = true;
      if (p.onEnd) p.onEnd(p.x, p.y);
    }
  }
  updateArea(a, dt) {
    if (a.follow) {
      const f = this.get(a.follow);
      if (!f || f.dead) { a.removed = true; return; }
      a.x = f.x; a.y = f.y;
    }
    if (a.proximity) {
      if (this.time < a.triggerAt) return;
      for (const e of this.entities) {
        if (e.team === a.team || e.dead || e.removed || !(e.kind === 'champ' || e.kind === 'minion' || e.kind === 'monster')) continue;
        const rr = a.proximity + e.r;
        if (dist2(e, a) <= rr * rr) { a.removed = true; a.onTrigger && a.onTrigger(a); return; }
      }
      if (this.time >= a.endAt) a.removed = true;
      return;
    }
    if (!a.triggered && this.time >= a.triggerAt) {
      a.triggered = true;
      a.onTrigger && a.onTrigger(a);
    }
    if (a.onTick && a.triggered && this.time >= a.nextTick) { a.nextTick += a.tick; a.onTick(a); }
    if (a.triggered && this.time >= a.endAt) a.removed = true;
  }

  // ---------------------------------------------------------------- dados para HUD/rede
  champDetail(c) {
    const t = this.time;
    return {
      id: c.id, slot: c.slot, gold: Math.floor(c.gold), xp: Math.floor(c.xp), xpNext: xpNeed(c.level), level: c.level, sp: c.sp,
      ranks: c.ranks.slice(), cd: c.cds.map((x) => Math.max(0, +(x - t).toFixed(2))), cdMax: c.cdMax.map((x) => +x.toFixed(2)),
      items: c.items.map((i) => (i ? [i.id, i.count || 1] : null)),
      st: {
        ad: Math.round(this.getAD(c)), ap: Math.round(this.getAP(c)), armor: Math.round(this.getArmor(c)), mr: Math.round(this.getMR(c)),
        as: +this.getAS(c).toFixed(2), ms: Math.round(this.getMS(c)), haste: Math.round(c.stats.haste || 0), crit: Math.round((c.stats.crit || 0) * 100),
        ls: Math.round((c.stats.lifesteal || 0) * 100), range: c.stats.range,
      },
      recall: c.recall ? 1 - (c.recall.endAt - t) / c.recall.dur : 0, respawn: c.dead ? Math.max(0, c.respawnAt - t) : 0,
      canShop: this.canShop(c), canLevel: [0, 1, 2, 3].map((s) => this.canLevel(c, s)), role: c.role,
      hp: c.hp, maxHp: c.stats.maxHp, mana: c.mana, maxMana: c.stats.maxMana, casting: c.casting ? c.casting.slot : -1,
    };
  }
  scoreboard() {
    return {
      kills: this.teamKills.slice(),
      towers: [0, 1].map((tm) => this.towers.filter((t) => t.team !== tm && t.dead).length),
      players: this.champs.map((c) => ({
        slot: c.slot, id: c.id, name: c.name, champ: c.champId, team: c.team, lvl: c.level, k: c.kills, d: c.deaths, a: c.assists, cs: c.cs,
        items: c.items.map((i) => (i ? i.id : null)), dead: c.dead, resp: c.dead ? Math.ceil(c.respawnAt - this.time) : 0, bot: c.bot,
        dmg: Math.round(c.dmgToChamps), role: c.role,
      })),
    };
  }
  makeBot(slot, difficulty = 1) {
    const c = this.champBySlot(slot);
    if (!c || c.brain) return;
    c.bot = true; c.brain = new Bot(this, c, difficulty);
  }
}
