// =============================================================
//  IA dos bots
// =============================================================
import { FOUNTAINS, DT } from './config.js';
import { ITEM_BY_ID } from './items.js';
import { V } from './champions.js';

const DIFF = [
  { think: 0.45, aim: 0.5, noise: 140, retreat: 0.35, aggro: 0.85, lastHit: 0.75 }, // fácil
  { think: 0.27, aim: 0.85, noise: 70, retreat: 0.3, aggro: 1.0, lastHit: 0.92 },   // normal
  { think: 0.16, aim: 1.0, noise: 25, retreat: 0.26, aggro: 1.12, lastHit: 1.0 },   // difícil
];
const d2 = (a, b) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export class Bot {
  constructor(g, c, diff = 1) {
    this.g = g; this.c = c;
    this.d = DIFF[diff] || DIFF[1];
    this.next = 0.5 + g.rand() * 1.5;
    this.retreating = false;
    this.gankId = 0; this.gankCheckAt = 0;
    this.campIdx = -1;
    this.boughtStart = false;
    this.helpCheckAt = 0;
    this.lastMove = null;
  }

  // ------------------------------------------------------------ helpers
  r() { return this.g.rand(); }
  hpP(u) { return u.hp / u.stats.maxHp; }
  moveTo(x, y) {
    const c = this.c;
    if (c.order && c.order.type === 'move' && Math.hypot(c.order.x - x, c.order.y - y) < 120) return;
    if (!c.order && Math.hypot(c.x - x, c.y - y) < 90) return;
    this.g.orderMove(c, x, y);
  }
  attack(e) { if (this.c.attackId !== e.id) this.g.orderAttack(this.c, e.id); }
  visibleEnemies(r) {
    const g = this.g, c = this.c, rr = r * r;
    return g.champs.filter((e) => e.team !== c.team && !e.dead && g.isVisibleTo(e, c.team) && d2(e, c) < rr);
  }
  enemyTowerAt(p, margin = 0) {
    const c = this.c;
    for (const t of this.g.towers) {
      if (t.team === c.team || t.dead) continue;
      const R = t.stats.range + margin + 34;
      if (d2(t, p) < R * R) return t;
    }
    return null;
  }
  ownTowerAt(p, margin = 0) {
    const c = this.c;
    for (const t of this.g.towers) {
      if (t.team !== c.team || t.dead) continue;
      const R = t.stats.range + margin;
      if (d2(t, p) < R * R) return t;
    }
    return null;
  }
  power(u) {
    const g = this.g;
    return (u.hp + (u.shieldAmt || 0)) * (g.getAD(u) * g.getAS(u) + g.getAP(u) * 0.6 + 40 + u.level * 10);
  }
  ready(slot) {
    const c = this.c;
    if (slot >= 4) return this.g.time >= c.cds[slot];
    const ab = c.def.abilities[slot], rk = c.ranks[slot] - 1;
    return rk >= 0 && this.g.time >= c.cds[slot] && c.mana >= (V(ab.cost, rk) || 0);
  }
  predict(t, lead) {
    const vx = (t.x - t.px) / DT, vy = (t.y - t.py) / DT;
    const k = lead * this.d.aim;
    const n = this.d.noise;
    return { x: t.x + vx * k + (this.r() - 0.5) * n, y: t.y + vy * k + (this.r() - 0.5) * n };
  }
  cast(slot, t) { return this.g.tryCast(this.c, slot, t); }

  // ------------------------------------------------------------ cérebro
  think() {
    const g = this.g, c = this.c, d = this.d;
    this.next = g.time + d.think * (0.8 + this.r() * 0.4);
    if (c.dead) return;
    this.levelUp();
    if (g.canShop(c)) this.shop();
    if (c.dash || c.casting || g.hasBuff(c, 'taunt')) return;
    const hpP = this.hpP(c);
    const inBase = g.inFountain(c, 150);
    if (inBase && (hpP < 0.9 || c.mana < c.stats.maxMana * 0.6)) { if (c.order || c.attackId) g.orderStop(c); return; }

    const enemies = this.visibleEnemies(1600);
    const close = enemies.filter((e) => d2(e, c) < 1050 * 1050);
    const allies = g.champs.filter((a) => a.team === c.team && !a.dead && a !== c && d2(a, c) < 1300 * 1300);

    if (c.recall) {
      if (close.some((e) => d2(e, c) < 900 * 900)) this.retreat(close);
      return;
    }
    if (hpP < 0.55 && !g.hasBuff(c, 'hot')) {
      const idx = c.items.findIndex((i) => i && i.id === 'pocao');
      if (idx >= 0) g.useItem(c, idx);
    }

    const myP = this.power(c) + allies.filter((a) => d2(a, c) < 900 * 900).reduce((s, a) => s + this.power(a), 0);
    let theirP = close.reduce((s, e) => s + this.power(e), 0);
    const eTower = this.enemyTowerAt(c, 80);
    if (eTower) theirP += 900 * (250 + g.time / 60 * 11);
    const danger = theirP / Math.max(1, myP * (this.ownTowerAt(c) ? 1.4 : 1));

    if (hpP < d.retreat || (hpP < 0.5 && danger > 1.4) || (this.retreating && hpP < 0.7)) {
      this.retreating = true;
      this.retreat(close);
      return;
    }
    this.retreating = false;

    if (eTower && eTower.attackId === c.id) {
      // fugir do tiro da torre
      const target = close.find((e) => this.hpP(e) < 0.15 && d2(e, c) < (c.stats.range + 100) ** 2);
      if (!target || hpP < 0.5) { this.stepAway(eTower, eTower.stats.range + 200); return; }
    }

    if (!inBase && close.length === 0 && g.time - c.lastHurtAt > 3 && !c.recall) {
      const p = this.plan();
      const big = p && p.full && c.gold >= p.price + 50 && c.gold >= 1200;
      if (big || c.gold > 2800 || hpP < 0.4 || (c.mana < c.stats.maxMana * 0.12 && hpP < 0.75)) {
        if (this.visibleEnemies(1800).length === 0) { g.orderRecall(c); return; }
      }
    }

    const target = this.pickTarget(close);
    if (target && this.shouldFight(target, danger)) { this.fight(target, close, allies, true); return; }
    if (target && danger < 1.1 && d2(target, c) < (c.stats.range + 250) ** 2 && !this.enemyTowerAt(target, 50)) {
      if (this.poke(target, close, allies)) return;
    }
    if (close.length && danger > 1.35) {
      const nearest = close.reduce((a, b) => (d2(a, c) < d2(b, c) ? a : b));
      if (d2(nearest, c) < 700 * 700) { this.stepAway(nearest, 850); return; }
    }
    if (this.helpAllies(allies)) return;
    if (c.role === 'jg') this.jungle(enemies);
    else this.laning(close);
  }

  stepAway(from, desired) {
    const c = this.c;
    const f = FOUNTAINS[c.team];
    let dx = c.x - from.x, dy = c.y - from.y;
    const l = Math.hypot(dx, dy) || 1;
    dx /= l; dy /= l;
    // misturar com a direção da base
    const fx = f.x - c.x, fy = f.y - c.y, fl = Math.hypot(fx, fy) || 1;
    dx = dx * 0.6 + (fx / fl) * 0.4; dy = dy * 0.6 + (fy / fl) * 0.4;
    const k = Math.max(250, desired - l + 150);
    this.moveTo(c.x + dx * k, c.y + dy * k);
  }

  levelUp() {
    const g = this.g, c = this.c;
    let guard = 0;
    while (c.sp > 0 && guard++ < 20) {
      if (g.canLevel(c, 3)) { g.levelSkill(c, 3); continue; }
      let done = false;
      for (const s of c.def.skillOrder) if (c.ranks[s] === 0 && g.canLevel(c, s)) { g.levelSkill(c, s); done = true; break; }
      if (!done) for (const s of c.def.skillOrder) if (g.canLevel(c, s)) { g.levelSkill(c, s); done = true; break; }
      if (!done) break;
    }
  }

  plan() {
    const g = this.g, c = this.c;
    for (const id of c.def.build) {
      if (c.items.some((i) => i && i.id === id)) continue;
      const def = ITEM_BY_ID[id];
      const { price } = g.itemPrice(c, id);
      if (c.gold >= price) return { id, price, full: true };
      if (def.from) {
        const have = {};
        for (const it of c.items) if (it) have[it.id] = (have[it.id] || 0) + 1;
        for (const comp of def.from) {
          if (have[comp] > 0) { have[comp]--; continue; }
          return { id: comp, price: ITEM_BY_ID[comp].cost, full: false, target: id, targetPrice: price };
        }
      }
      return { id, price, full: true };
    }
    return null;
  }
  shop() {
    const g = this.g, c = this.c;
    if (!this.boughtStart) {
      this.boughtStart = true;
      const p = this.plan();
      if (p && c.gold >= p.price) g.buy(c, p.id);
      const pots = c.role === 'jg' ? 1 : 2;
      for (let i = 0; i < pots; i++) if (c.gold >= 50) g.buy(c, 'pocao');
    }
    for (let i = 0; i < 8; i++) {
      const p = this.plan();
      if (!p || c.gold < p.price) break;
      if (!g.buy(c, p.id)) {
        const pot = c.items.findIndex((it) => it && it.id === 'pocao');
        if (pot >= 0) { g.sell(c, pot); continue; }
        break;
      }
    }
  }

  pickTarget(list) {
    const g = this.g, c = this.c;
    let best = null, bs = Infinity;
    for (const e of list) {
      if (g.hasBuff(e, 'invis')) continue;
      let s = e.hp + (e.shieldAmt || 0);
      const dd = dist(e, c);
      if (dd < c.stats.range + 80) s -= 250;
      s += dd * 0.4;
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }
  shouldFight(t, danger) {
    const c = this.c;
    const tP = this.hpP(t), myP = this.hpP(c);
    const tTower = this.enemyTowerAt(t, 60);
    if (tTower) {
      const towerBusy = tTower.attackId && tTower.attackId !== c.id && this.g.get(tTower.attackId) && this.g.get(tTower.attackId).kind === 'champ';
      if (!((tP < 0.18 && myP > 0.55) || (towerBusy && tP < 0.4 && myP > 0.5))) return false;
    }
    if (tP < 0.4 && myP > 0.3 && danger < 1.8) return true;
    if (tP < myP - 0.3 && danger < 1.3) return true;
    return danger / this.d.aggro < 1.0;
  }

  // ------------------------------------------------------------ combate
  useAbilities(t, enemies, allies, allIn) {
    const g = this.g, c = this.c;
    const dT = dist(c, t);
    const tP = this.hpP(t);
    const order = [3, 0, 2, 1];
    for (const slot of order) {
      if (!this.ready(slot)) continue;
      const ab = c.def.abilities[slot];
      const ai = ab.ai;
      if (slot === 3 && !allIn) continue;
      if (ai.ult) {
        const nearT = enemies.filter((e) => d2(e, t) < (ab.radius || 350) ** 2).length;
        const ok = tP < 0.55 || nearT >= 2 || (ai.use === 'healAll');
        if (!ok) continue;
        if (ai.execute && tP > 0.5) continue;
      }
      switch (ai.use) {
        case 'skillshot':
          if (dT <= ai.range * 0.95) return this.cast(slot, this.predict(t, dT / 1500 + (ab.windup || 0)));
          break;
        case 'ground':
          if (dT <= (ab.range || ai.range) + (ab.radius || 0) * 0.5) return this.cast(slot, this.predict(t, ai.delay || 0.5));
          break;
        case 'target':
          if (dT <= ab.range + 40) return this.cast(slot, { x: t.x, y: t.y, id: t.id });
          break;
        case 'selfaoe':
          if (dT <= ai.radius) return this.cast(slot, { x: c.x, y: c.y });
          break;
        case 'dashEngage':
        case 'dashBoth':
          if (allIn && dT <= ai.range + 120 && dT > 120) {
            if (this.enemyTowerAt(t, 0) && tP > 0.2) break;
            return this.cast(slot, { x: t.x, y: t.y });
          }
          break;
        case 'invis':
          if (allIn && dT > c.stats.range + 120 && dT < 900) return this.cast(slot, { x: c.x, y: c.y });
          break;
        case 'buff':
          if (ai.defensive) { if (this.g.time - c.lastHurtAt < 1 && dT < 700) return this.cast(slot, { x: c.x, y: c.y }); }
          else if (dT <= c.stats.range + (ai.range || 200)) return this.cast(slot, { x: c.x, y: c.y });
          break;
        case 'summon':
          if (dT <= ab.range + 450) {
            const k = Math.min(1, ab.range / Math.max(1, dT));
            return this.cast(slot, { x: c.x + (t.x - c.x) * k * 0.9, y: c.y + (t.y - c.y) * k * 0.9 });
          }
          break;
        case 'mine':
          if (dT <= ab.range) return this.cast(slot, this.predict(t, 0.8));
          break;
        case 'heal': case 'shield': case 'healAll': case 'healArea':
          if (this.supportCast(slot, ab, t)) return true;
          break;
        default: break;
      }
    }
    // feitiço Cura
    if (this.hpP(c) < 0.22 && this.ready(5)) return this.cast(5, { x: c.x, y: c.y });
    return false;
  }
  supportCast(slot, ab, enemyT) {
    const g = this.g, c = this.c;
    const ai = ab.ai;
    const pool = g.champs.filter((a) => a.team === c.team && !a.dead && d2(a, c) < (ab.range || ab.radius || 800) ** 2);
    if (ai.use === 'healAll') {
      const low = pool.filter((a) => this.hpP(a) < 0.45).length;
      const mid = pool.filter((a) => this.hpP(a) < 0.65).length;
      if (low >= 1 || mid >= 2) return this.cast(slot, { x: c.x, y: c.y });
      return false;
    }
    let best = null, bp = ai.use === 'shield' ? 0.85 : 0.68;
    for (const a of pool) {
      const p = this.hpP(a);
      if (ai.use === 'shield' && g.time - a.lastHurtAt > 1.2) continue;
      if (p < bp) { bp = p; best = a; }
    }
    if (best) {
      if (ai.use === 'healArea') return this.cast(slot, { x: best.x, y: best.y });
      return this.cast(slot, { x: best.x, y: best.y, id: best.id });
    }
    if (ai.use === 'healArea' && enemyT && dist(c, enemyT) < ab.range) return this.cast(slot, this.predict(enemyT, 0.3));
    return false;
  }
  fight(t, enemies, allies, allIn) {
    if (this.useAbilities(t, enemies, allies, allIn)) return;
    if (!this.c.casting && !this.c.dash) this.attack(t);
  }
  poke(t, enemies, allies) {
    const c = this.c;
    if (this.useAbilities(t, enemies, allies, false)) return true;
    // atacar campeão só se estiver mesmo ao alcance e não houver muitos minions inimigos a castigar
    if (c.role === 'sup' || this.r() < 0.35) {
      const reach = c.stats.range + c.r + t.r;
      if (d2(t, c) <= reach * reach) { this.attack(t); return true; }
    }
    return false;
  }

  retreat(close) {
    const g = this.g, c = this.c;
    const f = FOUNTAINS[c.team];
    const chasers = close.filter((e) => d2(e, c) < 600 * 600);
    if (chasers.length) {
      const hp = this.hpP(c);
      if (hp < 0.3 && this.ready(5)) { this.cast(5, { x: c.x, y: c.y }); return; }
      const dx = f.x - c.x, dy = f.y - c.y, l = Math.hypot(dx, dy) || 1;
      const esc = { x: c.x + (dx / l) * 600, y: c.y + (dy / l) * 600 };
      for (let s = 0; s < 4; s++) {
        if (!this.ready(s)) continue;
        const ab = c.def.abilities[s], ai = ab.ai;
        if (['dashEscape', 'dashBoth', 'blink', 'invis'].includes(ai.use) || (ai.use === 'dashEngage' && !ai.ult && !ai.cc)) {
          if (this.cast(s, esc)) return;
        }
        if (ai.cc && ai.use === 'skillshot') {
          const ch = chasers[0];
          if (dist(ch, c) < ai.range * 0.9 && this.cast(s, this.predict(ch, dist(ch, c) / 1500))) return;
        }
        if ((ai.use === 'heal' || ai.use === 'shield') && this.cast(s, { x: c.x, y: c.y, id: c.id })) return;
      }
      if (hp < 0.15 && this.ready(4) && chasers.some((e) => d2(e, c) < 400 * 400)) { this.cast(4, esc); return; }
    }
    if (!close.some((e) => d2(e, c) < 1300 * 1300) && g.time - c.lastHurtAt > 2.2) { g.orderRecall(c); return; }
    this.moveTo(f.x, f.y);
  }

  helpAllies(allies) {
    const g = this.g, c = this.c;
    if (g.time < this.helpCheckAt) return this.helping ? this.helpGo() : false;
    this.helpCheckAt = g.time + 1.5;
    this.helping = null;
    if (this.hpP(c) < 0.5) return false;
    const range = c.role === 'jg' ? 3200 : g.time > (g.fast ? 540 : 900) ? 2600 : 1700;
    for (const a of g.champs) {
      if (a.team !== c.team || a.dead || a === c) continue;
      if (d2(a, c) > range * range) continue;
      if (g.time - a.lastHurtAt > 1.5) continue;
      const foes = g.champs.filter((e) => e.team !== c.team && !e.dead && g.isVisibleTo(e, c.team) && d2(e, a) < 900 * 900);
      if (!foes.length) continue;
      if (this.enemyTowerAt(a, 0) && this.hpP(foes[0]) > 0.3) continue;
      this.helping = a;
      return this.helpGo();
    }
    return false;
  }
  helpGo() {
    const a = this.helping;
    if (!a || a.dead) { this.helping = null; return false; }
    this.moveTo(a.x, a.y);
    return true;
  }

  // ------------------------------------------------------------ rotas
  laneOf() {
    const c = this.c, g = this.g;
    if (c.role === 'sup' || c.role === 'bot') return 'bot';
    if (c.role === 'jg') return 'mid';
    const late = g.time > (g.fast ? 600 : 1080);
    if (late) {
      // agrupar no meio enquanto houver torres no meio; depois empurrar a rota com mais progresso
      const midAlive = g.towers.some((t) => t.team !== c.team && !t.dead && t.lane === 'mid');
      if (midAlive && c.role !== 'top') return 'mid';
    }
    return c.role;
  }
  laning(close) {
    const g = this.g, c = this.c, d = this.d;
    const lane = this.laneOf();
    let front = null;
    let enemyMinions = [];
    for (const e of g.entities) {
      if (e.kind !== 'minion' || e.dead || e.removed) continue;
      if (e.team === c.team) { if (e.lane === lane && (!front || e.prog > front.prog)) front = e; }
      else if (d2(e, c) < 1100 * 1100 && g.isVisibleTo(e, c.team)) enemyMinions.push(e);
    }
    const ranged = c.stats.range > 300;
    // posição alvo na rota
    let prog;
    const ownTowers = g.towers.filter((t) => t.team === c.team && !t.dead && t.lane === lane);
    const outer = ownTowers.reduce((m, t) => Math.max(m, t.prog || 0), 400);
    if (front) prog = front.prog - (ranged ? 330 : 160);
    else prog = outer - 250;
    const enemyTower = g.towers
      .filter((t) => t.team !== c.team && !t.dead && t.lane === lane)
      .map((t) => ({ t, p: g.projectProg(c.team, lane, t.x, t.y) }))
      .sort((a, b) => a.p - b.p)[0];
    if (enemyTower) {
      const tw = enemyTower.t;
      const tanked = g.entities.some((m) => m.kind === 'minion' && m.team === c.team && !m.dead && d2(m, tw) < (tw.stats.range + 20) ** 2);
      const limit = enemyTower.p - tw.stats.range - 120;
      if (!tanked) prog = Math.min(prog, limit);
    }
    if (c.role === 'sup') {
      const adc = g.champs.find((a) => a.team === c.team && !a.dead && a.role === 'bot');
      if (adc && d2(adc, c) < 2500 * 2500) {
        const pp = g.projectProg(c.team, 'bot', adc.x, adc.y) - 120;
        prog = Math.min(prog + 80, pp);
      }
    }
    // farmar
    if (c.role !== 'sup' && enemyMinions.length) {
      const ad = g.getAD(c);
      let lh = null;
      for (const m of enemyMinions) {
        if (this.enemyTowerAt(m, -40) && !(enemyTower && g.entities.some((a) => a.kind === 'minion' && a.team === c.team && d2(a, enemyTower.t) < enemyTower.t.stats.range ** 2))) continue;
        const est = ad * (100 / (100 + m.stats.armor)) * d.lastHit;
        if (m.hp <= est * 1.05 && d2(m, c) < (c.stats.range + 450) ** 2) { if (!lh || m.hp < lh.hp) lh = m; }
      }
      if (lh) { this.attack(lh); return; }
      // usar habilidades para limpar a vaga
      if (c.mana > c.stats.maxMana * 0.55 && c.level >= 3 && this.r() < 0.3) {
        if (this.farmAbility(enemyMinions)) return;
      }
      // empurrar: bater no minion com menos vida perto da frente
      const reach = c.stats.range + 150;
      let push = null;
      for (const m of enemyMinions) {
        if (this.enemyTowerAt(m, 0) && !(front && this.enemyTowerAt(front, 0))) continue;
        if (d2(m, c) > reach * reach * 2) continue;
        if (!push || m.hp < push.hp) push = m;
      }
      if (push && (front || this.ownTowerAt(c, 0))) { this.attack(push); return; }
    }
    // cercar torre
    if (enemyTower) {
      const tw = enemyTower.t;
      const alliesUnder = g.entities.filter((m) => m.kind === 'minion' && m.team === c.team && !m.dead && d2(m, tw) < (tw.stats.range + 20) ** 2).length;
      const teamNear = g.champs.filter((a) => a.team === c.team && !a.dead && d2(a, tw) < 1200 * 1200).length;
      const foesNear = g.champs.filter((e) => e.team !== c.team && !e.dead && g.isVisibleTo(e, c.team) && d2(e, tw) < 1300 * 1300).length;
      const lateSiege = teamNear >= 3 && foesNear === 0 && this.hpP(c) > 0.7;
      if (g.isVulnerable(tw) && foesNear <= 1 && (alliesUnder >= 2 || lateSiege) && tw.attackId !== c.id) {
        if (d2(tw, c) < 1500 * 1500) { this.attack(tw); return; }
      }
      if (lateSiege && g.isVulnerable(tw)) { this.attack(tw); return; }
    } else {
      // sem torres na rota: atacar estruturas da base
      const target = g.towers.find((t) => t.team !== c.team && !t.dead && g.isVulnerable(t)) || (g.isVulnerable(g.nexus[1 - c.team]) ? g.nexus[1 - c.team] : null);
      if (target && d2(target, c) < 2500 * 2500 && (front || g.time > (g.fast ? 720 : 1300))) {
        const foesNear = g.champs.filter((e) => e.team !== c.team && !e.dead && g.isVisibleTo(e, c.team) && d2(e, target) < 1300 * 1300).length;
        if (foesNear === 0 || target.attackId !== c.id) { this.attack(target); return; }
      }
    }
    const p = g.lanePoint(c.team, lane, Math.max(200, prog));
    const side = ((c.slot * 37) % 5 - 2) * 30;
    this.moveTo(p.x + side, p.y - side);
  }
  farmAbility(minions) {
    const c = this.c;
    for (let s = 0; s < 3; s++) {
      if (!this.ready(s)) continue;
      const ab = c.def.abilities[s];
      if (!ab.ai.farm) continue;
      // centro do grupo de minions
      let best = null, bn = 0;
      for (const m of minions) {
        const n = minions.filter((o) => d2(o, m) < 250 * 250).length;
        if (n > bn) { bn = n; best = m; }
      }
      if (!best || bn < 3) return false;
      const dd = dist(best, c);
      if (ab.ai.use === 'selfaoe') { if (dd < ab.ai.radius) return this.cast(s, { x: c.x, y: c.y }); continue; }
      if (ab.ai.use === 'target') { if (dd < ab.range) return this.cast(s, { x: best.x, y: best.y, id: best.id }); continue; }
      if (dd < (ab.range || 800)) return this.cast(s, { x: best.x, y: best.y });
    }
    return false;
  }

  // ------------------------------------------------------------ selva
  jungle(enemies) {
    const g = this.g, c = this.c;
    // emboscadas
    if (c.level >= 3 && g.time >= this.gankCheckAt) {
      this.gankCheckAt = g.time + 3;
      this.gankId = 0;
      for (const e of g.champs) {
        if (e.team === c.team || e.dead || !g.isVisibleTo(e, c.team)) continue;
        if (d2(e, c) > 3800 * 3800) continue;
        const allyNear = g.champs.some((a) => a.team === c.team && !a.dead && a !== c && d2(a, e) < 1200 * 1200);
        if (this.enemyTowerAt(e, 100)) continue;
        if (this.hpP(e) < 0.55 || (allyNear && this.r() < 0.4)) { this.gankId = e.id; break; }
      }
    }
    if (this.gankId) {
      const e = g.get(this.gankId);
      if (e && !e.dead && g.isVisibleTo(e, c.team) && !this.enemyTowerAt(e, 100)) { this.moveTo(e.x, e.y); return; }
      this.gankId = 0;
    }
    // escolher acampamento
    let camp = this.campIdx >= 0 ? g.camps[this.campIdx] : null;
    if (!camp || camp.alive.length === 0) {
      camp = null;
      let best = Infinity;
      for (const cp of g.camps) {
        if (cp.alive.length === 0) continue;
        if (cp.isEpic && (c.level < 8 || this.hpP(c) < 0.8)) continue;
        if (cp.isEpic) {
          const foes = g.champs.some((e) => e.team !== c.team && !e.dead && g.isVisibleTo(e, c.team) && d2(e, cp) < 2200 * 2200);
          const friends = g.champs.filter((a) => a.team === c.team && !a.dead && d2(a, cp) < 2500 * 2500).length;
          if (foes || friends < 2) continue;
        }
        let dd = dist(c, cp);
        if (cp.side !== undefined && cp.side !== c.team) { if (c.level < 6) continue; dd += 1500; }
        if (cp.isEpic) dd -= 1200;
        if (dd < best) { best = dd; camp = cp; }
      }
      this.campIdx = camp ? camp.idx : -1;
    }
    if (!camp) {
      const p = g.lanePoint(c.team, 'mid', g.lanes[c.team].mid.len * 0.42);
      this.moveTo(p.x, p.y);
      return;
    }
    if (d2(c, camp) > 650 * 650) { this.moveTo(camp.x, camp.y); return; }
    const mons = camp.alive.map((id) => g.get(id)).filter(Boolean);
    if (!mons.length) return;
    let t = mons.find((m) => m.aggroId === c.id && m.hp < m.maxHp * 0.3) || mons.reduce((a, b) => (a.hp < b.hp ? a : b));
    if (mons.length > 1) { const big = mons.find((m) => m.maxHp > 800); if (big && !mons.some((m) => m.hp < m.maxHp * 0.25)) t = big; }
    if (c.mana > c.stats.maxMana * 0.3) {
      for (let s = 0; s < 3; s++) {
        if (!this.ready(s)) continue;
        const ab = c.def.abilities[s];
        if (!ab.ai.farm && ab.ai.use !== 'buff') continue;
        const dd = dist(t, c);
        if (ab.ai.use === 'selfaoe' && dd < ab.ai.radius) { this.cast(s, { x: c.x, y: c.y }); return; }
        if (ab.ai.use === 'target' && dd < ab.range) { this.cast(s, { x: t.x, y: t.y, id: t.id }); return; }
        if (ab.ai.use === 'buff' && dd < c.stats.range + 150) { this.cast(s, { x: c.x, y: c.y }); return; }
        if ((ab.ai.use === 'skillshot' || ab.ai.use === 'ground') && dd < (ab.range || 800)) { this.cast(s, { x: t.x, y: t.y }); return; }
      }
    }
    this.attack(t);
  }
}
