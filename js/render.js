// =============================================================
//  Renderização em Canvas 2D: mapa, unidades, efeitos, nevoeiro
// =============================================================
import {
  MAP_SIZE, TEAMS, WALLS, LANES, LANE_WIDTH, RIVER, RIVER_WIDTH, FOUNTAINS, FOUNTAIN_RADIUS, NEXUS_POS,
  BASE_RADIUS, EPICS, MONSTERS, VISION,
} from './config.js';
import { CHAMP_BY_ID } from './champions.js';
import { FX } from './sim.js';
import { drawHeroModel, heroScale, drawBall } from './heroes.js';

const TAU = Math.PI * 2;
const EMOJI_FONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';

function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  if (f >= 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export class Renderer {
  constructor(canvas, minimap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.mini = minimap;
    this.mctx = minimap.getContext('2d');
    this.cam = { x: 1000, y: 5000, zoom: 0.9 };
    this.particles = [];
    this.texts = [];
    this.trails = new Map();
    this.ghosts = new Map();
    this.shakeMag = 0;
    this.shakeX = 0; this.shakeY = 0;
    this.time = 0;
    this.hoverId = 0;
    this.quality = localStorage.getItem('ldm_quality') || 'auto';
    this.dpr = this.targetScale();
    this.perf = { frames: 0, t: 0, good: 0 };
    this.fog = document.createElement('canvas');
    this.fctx = this.fog.getContext('2d');
    this.quality = 1;
    this.anims = new Map();
    this.lastDt = 1 / 60;
    this.faces = {};
    for (const id in CHAMP_BY_ID) {
      const d = CHAMP_BY_ID[id];
      if (d.rig && d.rig.face) { const img = new Image(); img.src = d.rig.face; this.faces[id] = img; }
    }
    this.buildAssets();
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  maxScale() { return Math.min(window.devicePixelRatio || 1, 1.5); }
  targetScale() {
    const dpr = window.devicePixelRatio || 1;
    if (this.quality === 'alta') return Math.min(dpr, 2);
    if (this.quality === 'media') return Math.min(dpr, 1);
    if (this.quality === 'baixa') return 0.7;
    return this.maxScale();
  }
  setQuality(q) {
    this.quality = q;
    localStorage.setItem('ldm_quality', q);
    this.dpr = this.targetScale();
    this.resize();
  }
  // resolução adaptativa: baixa a resolução interna se o PC não aguentar ~60 FPS
  adapt(dt) {
    const P = this.perf;
    P.frames++; P.t += dt;
    if (P.t < 2) return;
    const fps = P.frames / P.t;
    P.frames = 0; P.t = 0;
    if (this.quality !== 'auto' || document.hidden) return;
    if (fps < 45 && this.dpr > 0.6) { this.dpr = Math.max(0.6, +(this.dpr - 0.2).toFixed(2)); P.good = 0; this.resize(); }
    else if (fps > 57) { if (++P.good >= 4 && this.dpr < this.maxScale()) { this.dpr = Math.min(this.maxScale(), +(this.dpr + 0.1).toFixed(2)); P.good = 0; this.resize(); } }
    else P.good = 0;
  }
  resize() {
    this.w = window.innerWidth; this.h = window.innerHeight;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.canvas.style.width = this.w + 'px';
    this.canvas.style.height = this.h + 'px';
    this.fog.width = Math.ceil(this.w / 3); this.fog.height = Math.ceil(this.h / 3);
  }
  worldToScreen(x, y) { const z = this.cam.zoom; return { x: (x - this.cam.x) * z + this.w / 2 + this.shakeX, y: (y - this.cam.y) * z + this.h / 2 + this.shakeY }; }
  screenToWorld(sx, sy) { const z = this.cam.zoom; return { x: (sx - this.w / 2) / z + this.cam.x, y: (sy - this.h / 2) / z + this.cam.y }; }

  // ------------------------------------------------------------ recursos pré-gerados
  buildAssets() {
    // textura de relva
    const n = document.createElement('canvas');
    n.width = n.height = 256;
    const nc = n.getContext('2d');
    const rnd = seeded(7);
    for (let i = 0; i < 2600; i++) {
      const x = rnd() * 256, y = rnd() * 256, s = 1 + rnd() * 2.5;
      nc.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.045)';
      nc.fillRect(x, y, s, s);
    }
    for (let i = 0; i < 160; i++) {
      const x = rnd() * 256, y = rnd() * 256;
      nc.strokeStyle = 'rgba(120,180,90,0.10)';
      nc.beginPath(); nc.moveTo(x, y); nc.lineTo(x + (rnd() - 0.5) * 6, y - 5 - rnd() * 5); nc.stroke();
    }
    this.grassPattern = this.ctx.createPattern(n, 'repeat');
    const t = document.createElement('canvas');
    t.width = t.height = 128;
    const tc = t.getContext('2d');
    tc.strokeStyle = 'rgba(0,0,0,0.18)'; tc.lineWidth = 2;
    for (let i = 0; i <= 128; i += 64) { tc.beginPath(); tc.moveTo(i, 0); tc.lineTo(i, 128); tc.stroke(); tc.beginPath(); tc.moveTo(0, i); tc.lineTo(128, i); tc.stroke(); }
    tc.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let i = 2; i <= 128; i += 64) { tc.beginPath(); tc.moveTo(i, 0); tc.lineTo(i, 128); tc.stroke(); }
    this.tilePattern = this.ctx.createPattern(t, 'repeat');

    // sprites dos campeões
    this.sprites = {};
    for (const id in CHAMP_BY_ID) {
      const def = CHAMP_BY_ID[id];
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(50, 44, 8, 64, 64, 60);
      grad.addColorStop(0, shade(def.color, 0.45));
      grad.addColorStop(0.7, def.color);
      grad.addColorStop(1, shade(def.color, -0.45));
      g.fillStyle = grad;
      g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill();
      g.lineWidth = 5; g.strokeStyle = 'rgba(255,255,255,0.65)'; g.stroke();
      g.font = `60px ${EMOJI_FONT}`;
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(def.emoji, 64, 68);
      this.sprites[id] = c;
    }

    // decoração da selva
    const r2 = seeded(42);
    this.decor = [];
    const onLane = (x, y) => {
      for (const pts of Object.values(LANES)) for (let i = 1; i < pts.length; i++) if (segDist(x, y, pts[i - 1], pts[i]) < LANE_WIDTH / 2 + 40) return true;
      return segDist(x, y, RIVER[0], RIVER[1]) < RIVER_WIDTH / 2 + 30;
    };
    for (let i = 0; i < 1400; i++) {
      const x = 100 + r2() * (MAP_SIZE - 200), y = 100 + r2() * (MAP_SIZE - 200);
      if (onLane(x, y)) continue;
      if (Math.hypot(x - NEXUS_POS[0].x, y - NEXUS_POS[0].y) < BASE_RADIUS || Math.hypot(x - NEXUS_POS[1].x, y - NEXUS_POS[1].y) < BASE_RADIUS) continue;
      if (WALLS.some((w) => Math.hypot(x - w.x, y - w.y) < w.r + 10)) continue;
      const k = r2();
      this.decor.push({ x, y, k: k < 0.55 ? 'grass' : k < 0.75 ? 'flower' : k < 0.9 ? 'stone' : 'bush', s: 0.7 + r2() * 0.8, c: r2() });
    }
    // copas das árvores (paredes)
    const r3 = seeded(99);
    this.canopies = WALLS.map((w) => {
      const parts = [{ dx: 0, dy: 0, r: w.r * 0.8 }];
      const cnt = 4 + Math.floor(w.r / 40);
      for (let i = 0; i < cnt; i++) {
        const a = (i / cnt) * TAU + r3() * 0.5;
        const d = w.r * (0.45 + r3() * 0.25);
        parts.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d, r: w.r * (0.35 + r3() * 0.22) });
      }
      return { w, parts, hue: r3() };
    });
    this.buildMinimapBg();
  }

  buildMinimapBg() {
    const S = 240;
    const c = document.createElement('canvas');
    c.width = c.height = S;
    const g = c.getContext('2d');
    const k = S / MAP_SIZE;
    g.fillStyle = '#1f3a22'; g.fillRect(0, 0, S, S);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#2b6f97'; g.lineWidth = RIVER_WIDTH * k;
    g.beginPath(); g.moveTo(RIVER[0].x * k, RIVER[0].y * k); g.lineTo(RIVER[1].x * k, RIVER[1].y * k); g.stroke();
    g.strokeStyle = '#8a7350'; g.lineWidth = LANE_WIDTH * k * 0.8;
    for (const pts of Object.values(LANES)) { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x * k, p.y * k) : g.moveTo(p.x * k, p.y * k))); g.stroke(); }
    g.fillStyle = '#16301a';
    for (const w of WALLS) { g.beginPath(); g.arc(w.x * k, w.y * k, w.r * k, 0, TAU); g.fill(); }
    this.miniBg = c;
  }

  // ------------------------------------------------------------ eventos -> efeitos
  handleEvents(events, world) {
    const meId = world.me ? world.me.id : -1;
    for (const ev of events) {
      switch (ev.t) {
        case 'fx': this.spawnFx(ev); break;
        case 'shake': {
          const d = Math.hypot(ev.x - this.cam.x, ev.y - this.cam.y);
          if (d < 1600) this.shakeMag = Math.max(this.shakeMag, ev.m * (1 - d / 1600));
          break;
        }
        case 'dmg': {
          const mine = ev.s === meId, onMe = ev.d === meId;
          if (!mine && !onMe) break;
          let color = '#ffffff', size = 15, txt = String(ev.a);
          if (ev.k === 'h') { color = '#7bf1a8'; txt = '+' + ev.a; if (!onMe) break; }
          else if (onMe && !mine) { color = '#ff5a5a'; size = 14; }
          else if (ev.k === 'm') color = '#c792ff';
          else if (ev.k === 't') color = '#ffffff';
          else if (ev.k === 'c') { color = '#ffd166'; size = 22; txt = ev.a + '!'; }
          else color = '#ffb36b';
          if (ev.a < 1) break;
          this.texts.push({ x: ev.x + (Math.random() - 0.5) * 40, y: ev.y - 50, txt, color, size, life: 0.9, max: 0.9, vy: -70 });
          break;
        }
        case 'gold':
          if (ev.id === meId) this.texts.push({ x: ev.x, y: ev.y - 80, txt: `+${ev.a} 🪙`, color: '#ffd166', size: 15, life: 1.2, max: 1.2, vy: -45 });
          break;
        case 'cast': this.animOf(ev.id).castT = this.time; break;
        case 'lvl':
          this.spawnFx({ n: 'levelup', x: ev.x, y: ev.y, c: '#ffd166' });
          if (ev.id === meId) this.texts.push({ x: ev.x, y: ev.y - 110, txt: 'SUBISTE DE NÍVEL!', color: '#ffd166', size: 18, life: 1.6, max: 1.6, vy: -30 });
          break;
        default: break;
      }
    }
  }
  addP(p) { if (this.particles.length < 1800) this.particles.push(p); }
  rel(c) { return c === TEAMS[0].color ? this.T(0).color : c === TEAMS[1].color ? this.T(1).color : c; }
  spawnFx(ev) {
    const c = this.rel(ev.c || '#ffffff');
    const R = ev.r || 100;
    const burst = (n, speed, life, size, color = c, add = true) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.9);
        this.addP({ x: ev.x, y: ev.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: life * (0.6 + Math.random() * 0.6), max: life, size: size * (0.6 + Math.random() * 0.8), color, add, drag: 2.5 });
      }
    };
    switch (ev.n) {
      case 'burst': burst(16, 260, 0.45, 7); break;
      case 'hit': burst(5, 180, 0.22, 4); break;
      case 'ring': this.addP({ type: 'ring', x: ev.x, y: ev.y, r0: R * 0.3, r1: R, life: 0.45, max: 0.45, color: c, width: 10 }); burst(10, R * 1.2, 0.4, 6); break;
      case 'explosion':
        this.addP({ type: 'flash', x: ev.x, y: ev.y, r: R * 1.2, life: 0.25, max: 0.25, color: c });
        this.addP({ type: 'ring', x: ev.x, y: ev.y, r0: R * 0.2, r1: R * 1.05, life: 0.55, max: 0.55, color: c, width: 18 });
        burst(36, R * 2.2, 0.7, 10);
        burst(14, R * 0.8, 1.1, 18, 'rgba(60,60,60,0.55)', false);
        break;
      case 'spin':
        this.addP({ type: 'spin', x: ev.x, y: ev.y, r: R, life: 0.35, max: 0.35, color: c });
        burst(14, R * 1.5, 0.35, 6);
        break;
      case 'heal':
        for (let i = 0; i < 8; i++) this.addP({ type: 'plus', x: ev.x + (Math.random() - 0.5) * 70, y: ev.y + (Math.random() - 0.5) * 50, vx: 0, vy: -60 - Math.random() * 40, life: 0.9, max: 0.9, size: 14, color: c });
        break;
      case 'shield': this.addP({ type: 'ring', x: ev.x, y: ev.y, r0: 30, r1: 70, life: 0.4, max: 0.4, color: c, width: 6 }); break;
      case 'blink':
        burst(14, 200, 0.4, 6);
        this.addP({ type: 'line', x: ev.x, y: ev.y, x2: ev.x2, y2: ev.y2, life: 0.3, max: 0.3, color: c, width: 10 });
        for (let i = 0; i < 14; i++) { const a = Math.random() * TAU; this.addP({ x: ev.x2, y: ev.y2, vx: Math.cos(a) * 200, vy: Math.sin(a) * 200, life: 0.4, max: 0.4, size: 6, color: c, add: true, drag: 3 }); }
        break;
      case 'dust': for (let i = 0; i < 3; i++) this.addP({ x: ev.x + (Math.random() - 0.5) * 60, y: ev.y + (Math.random() - 0.5) * 60, vx: (Math.random() - 0.5) * 50, vy: -20, life: 0.6, max: 0.6, size: 14, color: 'rgba(212,163,115,0.5)', add: false, drag: 1 }); break;
      case 'slash': this.addP({ type: 'slash', x: ev.x, y: ev.y, life: 0.3, max: 0.3, color: c, rot: Math.random() * TAU }); burst(8, 200, 0.3, 5); break;
      case 'smoke': burst(22, 160, 0.9, 22, 'rgba(30,40,50,0.6)', false); break;
      case 'roots': this.addP({ type: 'roots', x: ev.x, y: ev.y, life: 1.0, max: 1.0, color: c }); break;
      case 'zap':
        for (let i = 0; i < 7; i++) this.addP({ type: 'bolt', x: ev.x, y: ev.y, a: (i / 7) * TAU + Math.random(), r: R, life: 0.25, max: 0.25, color: c });
        this.addP({ type: 'flash', x: ev.x, y: ev.y, r: R, life: 0.2, max: 0.2, color: c });
        break;
      case 'death':
        burst(26, 240, 0.7, 8);
        this.addP({ type: 'ring', x: ev.x, y: ev.y, r0: 10, r1: R * 2 + 40, life: 0.5, max: 0.5, color: c, width: 6 });
        break;
      case 'levelup':
        this.addP({ type: 'ring', x: ev.x, y: ev.y, r0: 20, r1: 110, life: 0.7, max: 0.7, color: c, width: 8 });
        for (let i = 0; i < 16; i++) this.addP({ x: ev.x + (Math.random() - 0.5) * 80, y: ev.y + (Math.random() - 0.5) * 40, vx: 0, vy: -90 - Math.random() * 90, life: 0.9, max: 0.9, size: 6, color: c, add: true, drag: 0.5 });
        break;
      case 'recall': this.addP({ type: 'column', x: ev.x, y: ev.y, life: 0.6, max: 0.6, color: c }); burst(20, 150, 0.6, 6); break;
      case 'laser': this.addP({ type: 'line', x: ev.x, y: ev.y, x2: ev.x2, y2: ev.y2, life: 0.2, max: 0.2, color: c, width: 16 }); break;
      default: burst(8, 150, 0.4, 6); break;
    }
  }

  // ------------------------------------------------------------ ciclo de desenho
  animOf(id) {
    let a = this.anims.get(id);
    if (!a) { a = { px: null, py: null, phase: 0, speed: 0, atkT: -9, castT: -9, lastW: false, slashed: true }; this.anims.set(id, a); }
    return a;
  }
  render(world, dt, ui) {
    this.time += dt;
    this.lastDt = dt;
    this.adapt(dt);
    const ctx = this.ctx, dpr = this.dpr, z = this.cam.zoom;
    // tremor
    if (this.shakeMag > 0.3) {
      this.shakeX = (Math.random() - 0.5) * this.shakeMag * 2; this.shakeY = (Math.random() - 0.5) * this.shakeMag * 2;
      this.shakeMag *= Math.pow(0.02, dt);
    } else { this.shakeX = this.shakeY = 0; this.shakeMag = 0; }
    const W = this.w, H = this.h;
    const ox = W / 2 - this.cam.x * z + this.shakeX, oy = H / 2 - this.cam.y * z + this.shakeY;
    const view = {
      x0: this.cam.x - W / 2 / z - 200, y0: this.cam.y - H / 2 / z - 200,
      x1: this.cam.x + W / 2 / z + 200, y1: this.cam.y + H / 2 / z + 200,
    };
    const inView = (x, y, r = 0) => x + r > view.x0 && x - r < view.x1 && y + r > view.y0 && y - r < view.y1;
    this.inView = inView;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#0b1410';
    ctx.fillRect(0, 0, W, H);
    ctx.setTransform(z * dpr, 0, 0, z * dpr, ox * dpr, oy * dpr);
    this.drawMap(ctx, view, inView);

    const ents = world.visibleEntities();
    const myTeam = world.myTeam;
    const me = world.me;

    // áreas (por baixo das unidades)
    for (const e of ents) if (e.kind === 'area' && inView(e.x, e.y, e.radius)) this.drawArea(ctx, e, world, myTeam);
    // alcance de torres inimigas
    if (me && !me.dead) {
      for (const e of ents) {
        if (e.kind !== 'tower' || e.dead || e.team === myTeam) continue;
        const d = Math.hypot(e.x - me.rx, e.y - me.ry);
        if (d < 775 + 450) {
          ctx.save();
          ctx.strokeStyle = `rgba(255,70,70,${Math.max(0.15, 0.6 - (d - 775) / 900)})`;
          ctx.lineWidth = 6; ctx.setLineDash([30, 20]);
          ctx.beginPath(); ctx.arc(e.x, e.y, 775, 0, TAU); ctx.stroke();
          ctx.restore();
        }
      }
    }
    // indicadores (por baixo das unidades)
    if (ui && me && !me.dead) this.drawIndicators(ctx, ui, me, world);

    // unidades ordenadas por y
    const units = [];
    for (const e of ents) {
      if (e.kind === 'area' || e.kind === 'proj') continue;
      if (e.kind === 'champ' && e.dead) continue;
      if (!inView(e.rx, e.ry, 150)) continue;
      units.push(e);
    }
    units.sort((a, b) => a.ry - b.ry);
    for (const e of units) {
      switch (e.kind) {
        case 'champ': this.drawChamp(ctx, e, world); break;
        case 'minion': this.drawMinion(ctx, e); break;
        case 'monster': this.drawMonster(ctx, e); break;
        case 'tower': this.drawTower(ctx, e); break;
        case 'nexus': this.drawNexus(ctx, e); break;
        case 'turret': this.drawTurret(ctx, e); break;
        default: break;
      }
    }
    // projéteis
    const alive = new Set();
    for (const e of ents) if (e.kind === 'proj') { alive.add(e.id); if (inView(e.rx, e.ry, 100)) this.drawProj(ctx, e); }
    for (const id of this.trails.keys()) if (!alive.has(id)) this.trails.delete(id);
    // partículas
    this.drawParticles(ctx, dt);
    // nevoeiro de guerra
    this.drawFog(world, ents);
    // texto do mundo (barras, nomes)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.drawBars(ctx, units, world);
    this.drawTexts(ctx, dt);
    if (ui && ui.amove) {
      ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(ui.mouse.x, ui.mouse.y, 14, 0, TAU); ctx.stroke();
    }
    this.drawMinimap(world, ents);
  }

  drawMap(ctx, view, inView) {
    const t = this.time;
    // relva
    const gx0 = Math.max(0, view.x0), gy0 = Math.max(0, view.y0), gx1 = Math.min(MAP_SIZE, view.x1), gy1 = Math.min(MAP_SIZE, view.y1);
    ctx.fillStyle = '#2c4a2a';
    ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
    ctx.fillStyle = this.grassPattern;
    ctx.fillRect(gx0, gy0, gx1 - gx0, gy1 - gy0);
    // borda do mapa
    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 40;
    ctx.strokeRect(-20, -20, MAP_SIZE + 40, MAP_SIZE + 40);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // fossos épicos
    for (const e of EPICS) {
      if (!inView(e.x, e.y, 500)) continue;
      const g = ctx.createRadialGradient(e.x, e.y, 50, e.x, e.y, 430);
      g.addColorStop(0, 'rgba(30,55,40,0.9)'); g.addColorStop(1, 'rgba(30,55,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(e.x, e.y, 430, 0, TAU); ctx.fill();
    }
    // rio
    ctx.strokeStyle = '#21452f'; ctx.lineWidth = RIVER_WIDTH + 70;
    ctx.beginPath(); ctx.moveTo(RIVER[0].x, RIVER[0].y); ctx.lineTo(RIVER[1].x, RIVER[1].y); ctx.stroke();
    ctx.strokeStyle = '#255f7e'; ctx.lineWidth = RIVER_WIDTH;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(80,170,210,0.35)'; ctx.lineWidth = RIVER_WIDTH * 0.45;
    ctx.stroke();
    ctx.save();
    ctx.strokeStyle = 'rgba(200,240,255,0.18)'; ctx.lineWidth = 6;
    ctx.setLineDash([60, 140]); ctx.lineDashOffset = -t * 60;
    for (const off of [-90, 0, 90]) {
      ctx.beginPath(); ctx.moveTo(RIVER[0].x + off, RIVER[0].y - off); ctx.lineTo(RIVER[1].x + off, RIVER[1].y - off); ctx.stroke();
    }
    ctx.restore();
    for (const e of EPICS) {
      if (!inView(e.x, e.y, 400)) continue;
      ctx.fillStyle = 'rgba(60,45,30,0.55)';
      ctx.beginPath(); ctx.arc(e.x, e.y, 300, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 10; ctx.stroke();
    }
    // rotas
    for (const pts of Object.values(LANES)) {
      const path = () => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); };
      path(); ctx.strokeStyle = '#4b3d2a'; ctx.lineWidth = LANE_WIDTH + 40; ctx.stroke();
      ctx.strokeStyle = '#7d6847'; ctx.lineWidth = LANE_WIDTH; ctx.stroke();
      ctx.strokeStyle = 'rgba(170,145,100,0.35)'; ctx.lineWidth = LANE_WIDTH * 0.5; ctx.stroke();
    }
    // bases
    for (const team of [0, 1]) {
      const n = NEXUS_POS[team];
      if (!inView(n.x, n.y, BASE_RADIUS + 300)) continue;
      ctx.fillStyle = '#3b3f48';
      ctx.beginPath(); ctx.arc(n.x, n.y, BASE_RADIUS * 0.82, 0, TAU); ctx.fill();
      ctx.fillStyle = this.tilePattern; ctx.fill();
      ctx.strokeStyle = rgba(this.T(team).color, 0.35); ctx.lineWidth = 14; ctx.stroke();
      const f = FOUNTAINS[team];
      const g = ctx.createRadialGradient(f.x, f.y, 30, f.x, f.y, FOUNTAIN_RADIUS);
      g.addColorStop(0, rgba(this.T(team).color, 0.45)); g.addColorStop(1, rgba(this.T(team).color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(f.x, f.y, FOUNTAIN_RADIUS, 0, TAU); ctx.fill();
      ctx.save();
      ctx.translate(f.x, f.y); ctx.rotate(t * 0.3 * (team ? -1 : 1));
      ctx.strokeStyle = rgba(this.T(team).light, 0.6); ctx.lineWidth = 6; ctx.setLineDash([40, 25]);
      ctx.beginPath(); ctx.arc(0, 0, 230, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#5c6370'; ctx.beginPath(); ctx.arc(0, 0, 120, 0, TAU); ctx.fill();
      ctx.fillStyle = rgba(this.T(team).color, 0.8); ctx.beginPath(); ctx.arc(0, 0, 70 + Math.sin(t * 3) * 6, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.font = `90px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🏪', f.x + (team ? -300 : 300), f.y + (team ? 120 : -120));
    }
    // decoração
    for (const d of this.decor) {
      if (!inView(d.x, d.y, 40)) continue;
      if (d.k === 'grass') {
        ctx.strokeStyle = d.c < 0.5 ? '#3f6b35' : '#4c7d3d'; ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = -1; i <= 1; i++) { ctx.moveTo(d.x + i * 6 * d.s, d.y); ctx.lineTo(d.x + i * 10 * d.s, d.y - 18 * d.s); }
        ctx.stroke();
      } else if (d.k === 'flower') {
        ctx.fillStyle = d.c < 0.33 ? '#f4d35e' : d.c < 0.66 ? '#ee6c4d' : '#e0aaff';
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(d.x + i * 9 - 9, d.y + ((i * 7) % 5), 4 * d.s, 0, TAU); ctx.fill(); }
      } else if (d.k === 'stone') {
        ctx.fillStyle = '#5d6461'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 16 * d.s, 11 * d.s, 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(d.x - 4, d.y - 4, 7 * d.s, 4 * d.s, 0.3, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = '#24432a'; ctx.beginPath(); ctx.arc(d.x, d.y, 26 * d.s, 0, TAU); ctx.fill();
        ctx.fillStyle = '#2f5a35'; ctx.beginPath(); ctx.arc(d.x - 6, d.y - 8, 16 * d.s, 0, TAU); ctx.fill();
      }
    }
    // árvores (paredes)
    for (const cp of this.canopies) {
      const w = cp.w;
      if (!inView(w.x, w.y, w.r + 60)) continue;
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath(); ctx.arc(w.x + 25, w.y + 30, w.r * 1.02, 0, TAU); ctx.fill();
      for (const p of cp.parts) {
        ctx.fillStyle = cp.hue < 0.5 ? '#173b20' : '#1b4226';
        ctx.beginPath(); ctx.arc(w.x + p.dx, w.y + p.dy, p.r, 0, TAU); ctx.fill();
      }
      for (const p of cp.parts) {
        ctx.fillStyle = cp.hue < 0.5 ? '#23552d' : '#2a5e33';
        ctx.beginPath(); ctx.arc(w.x + p.dx - p.r * 0.18, w.y + p.dy - p.r * 0.2, p.r * 0.7, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(140,200,110,0.12)';
        ctx.beginPath(); ctx.arc(w.x + p.dx - p.r * 0.32, w.y + p.dy - p.r * 0.36, p.r * 0.35, 0, TAU); ctx.fill();
      }
    }
  }

  // ------------------------------------------------------------ unidades
  ringColor(e, world) {
    if (world.me && e.id === world.me.id) return '#ffd166';
    return e.team === world.myTeam ? TEAMS[0].color : TEAMS[1].color;
  }
  teamColor(e, world) {
    if (e.team > 1) return '#d9c5b2';
    return e.team === world.myTeam ? '#4aa3ff' : '#ff5a5a';
  }
  drawChamp(ctx, e, world) {
    const x = e.rx, y = e.ry, r = 34, t = this.time;
    const fx = e.fx || 0;
    const lift = fx & FX.KNOCKUP ? 26 + Math.sin(t * 20) * 4 : 0;
    const invis = fx & FX.INVIS;
    ctx.save();
    if (invis) ctx.globalAlpha = 0.4;
    // auras de buff
    if (fx & (FX.COLOSSO | FX.SERPENTE | FX.POWER)) {
      const col = fx & FX.COLOSSO ? '#ff9f1c' : fx & FX.SERPENTE ? '#2ec4b6' : '#ffb703';
      const g = ctx.createRadialGradient(x, y, 20, x, y, 70);
      g.addColorStop(0, rgba(col, 0)); g.addColorStop(0.7, rgba(col, 0.25)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 70, 0, TAU); ctx.fill();
    }
    // fantasmas do dash
    let gh = this.ghosts.get(e.id);
    if (fx & FX.DASH) {
      if (!gh) { gh = []; this.ghosts.set(e.id, gh); }
      if (!gh.length || gh[gh.length - 1].life < 0.2) gh.push({ x, y, life: 0.25 });
    }
    if (gh) {
      for (const g of gh) {
        g.life -= 1 / 60;
        if (g.life <= 0) continue;
        ctx.globalAlpha = (invis ? 0.4 : 1) * g.life * 1.6;
        if (CHAMP_BY_ID[e.champId].rig) this.drawHero(ctx, e, CHAMP_BY_ID[e.champId], g.x, g.y + 20, true);
        else ctx.drawImage(this.sprites[e.champId], g.x - r, g.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = invis ? 0.4 : 1;
      const left = gh.filter((g) => g.life > 0);
      if (left.length) this.ghosts.set(e.id, left); else this.ghosts.delete(e.id);
    }
    // sombra
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + 22, r * (lift ? 0.75 : 1), r * 0.42, 0, 0, TAU); ctx.fill();
    // anel de equipa
    const ring = this.ringColor(e, world);
    if (e.id === this.hoverId) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x, y + 18, r + 14, (r + 14) * 0.5, 0, 0, TAU); ctx.stroke();
    }
    ctx.strokeStyle = ring; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(x, y + 18, r + 8, (r + 8) * 0.5, 0, 0, TAU); ctx.stroke();
    if (fx & FX.SLOW) { ctx.strokeStyle = 'rgba(120,190,255,0.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y + 18, r + 16, (r + 16) * 0.5, 0, 0, TAU); ctx.stroke(); }
    if (fx & FX.ROOT) this.drawVines(ctx, x, y + 14, r + 10);
    if (fx & FX.RECALL) {
      const g = ctx.createLinearGradient(x, y - 220, x, y + 20);
      g.addColorStop(0, 'rgba(142,202,230,0)'); g.addColorStop(1, 'rgba(142,202,230,0.45)');
      ctx.fillStyle = g; ctx.fillRect(x - 40, y - 220, 80, 240);
      ctx.strokeStyle = 'rgba(142,202,230,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y + 18, 60 + Math.sin(t * 6) * 6, 28, 0, 0, TAU); ctx.stroke();
    }
    // corpo
    const yy = y - lift;
    let scale = 1;
    if (e.windup) scale = 1.06;
    const s = r * scale;
    // arma / direção
    const fa = e.facing || 0;
    const def = CHAMP_BY_ID[e.champId];
    let top = yy - r;
    if (def.rig) {
      this.drawHero(ctx, e, def, x, yy + 20, false);
      top = yy + 20 - 128 * heroScale(def);
      if (fx & FX.SHIELD) {
        ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.strokeStyle = 'rgba(255,245,200,0.7)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.ellipse(x, yy - 45, 55, 84, 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
    } else {
      ctx.save();
      ctx.translate(x, yy); ctx.rotate(fa);
      this.drawWeapon(ctx, def.weapon, def.color, s, e.windup ? Math.sin(t * 30) * 0.3 : 0);
      ctx.restore();
      ctx.drawImage(this.sprites[e.champId], x - s, yy - s, s * 2, s * 2);
      if (fx & FX.SHIELD) {
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.strokeStyle = 'rgba(255,245,200,0.75)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, yy, r + 12, 0, TAU); ctx.fill(); ctx.stroke();
      }
    }
    if (fx & (FX.STUN | FX.KNOCKUP)) {
      ctx.font = `18px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 3; i++) {
        const a = t * 5 + (i / 3) * TAU;
        ctx.fillText('⭐', x + Math.cos(a) * 30, top - 16 + Math.sin(a) * 8);
      }
    }
    if (fx & FX.TAUNT) { ctx.fillStyle = '#ff4d4d'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('!', x, top - 14); }
    if (fx & FX.SPEED && Math.random() < 0.3) this.addP({ x: x - Math.cos(fa) * 30, y: y + 10 - Math.sin(fa) * 30, vx: -Math.cos(fa) * 60, vy: -Math.sin(fa) * 60, life: 0.3, max: 0.3, size: 5, color: 'rgba(255,255,255,0.6)', add: false, drag: 1 });
    if (fx & FX.HEAL && Math.random() < 0.15) this.addP({ type: 'plus', x: x + (Math.random() - 0.5) * 50, y: y - 10, vx: 0, vy: -50, life: 0.7, max: 0.7, size: 12, color: '#7bf1a8' });
    ctx.restore();
  }
  // Lâmina espectral (usada nas mãos do herói, nos projéteis e na chuva de lâminas)
  drawBlade(ctx, hx, hy, ang, len, w, glow, col = '#5ec8ff', grip = true) {
    const dx = Math.sin(ang), dy = Math.cos(ang);
    const px = dy, py = -dx;
    const b0x = hx + dx * 7, b0y = hy + dy * 7;
    const tx = hx + dx * len, ty = hy + dy * len;
    const n1x = hx + dx * len * 0.86, n1y = hy + dy * len * 0.86;
    ctx.save();
    ctx.shadowColor = rgba(col, Math.min(1, 0.55 + 0.3 * glow));
    ctx.shadowBlur = 8 + 7 * Math.min(2, glow);
    const g = ctx.createLinearGradient(b0x, b0y, tx, ty);
    g.addColorStop(0, 'rgba(170,230,255,0.95)'); g.addColorStop(1, rgba(col, 0.8));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(b0x + px * w / 2, b0y + py * w / 2);
    ctx.lineTo(n1x + px * w * 0.42, n1y + py * w * 0.42);
    ctx.lineTo(tx, ty);
    ctx.lineTo(n1x - px * w * 0.42, n1y - py * w * 0.42);
    ctx.lineTo(b0x - px * w / 2, b0y - py * w / 2);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = 'rgba(30,80,140,0.8)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(b0x, b0y); ctx.lineTo(n1x, n1y); ctx.stroke();
    ctx.strokeStyle = 'rgba(220,250,255,0.9)'; ctx.lineWidth = 1.4;
    for (const f of [0.3, 0.5, 0.7]) {
      const cx = hx + dx * len * f, cy = hy + dy * len * f;
      ctx.beginPath(); ctx.moveTo(cx + px * w * 0.25, cy + py * w * 0.25); ctx.lineTo(cx - px * w * 0.1 + dx * 3, cy - py * w * 0.1 + dy * 3); ctx.stroke();
    }
    if (grip) {
      ctx.strokeStyle = '#3b2618'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(hx - dx * 9, hy - dy * 9); ctx.lineTo(hx + dx * 4, hy + dy * 4); ctx.stroke();
      ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hx + dx * 5 + px * 10, hy + dy * 5 + py * 10); ctx.lineTo(hx + dx * 5 - px * 10, hy + dy * 5 - py * 10); ctx.stroke();
      ctx.fillStyle = '#4cc9f0';
      ctx.beginPath(); ctx.arc(hx + dx * 5, hy + dy * 5, 2.6, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(hx - dx * 10, hy - dy * 10, 2.4, 0, TAU); ctx.fill();
    }
  }
  drawHero(ctx, e, def, x, fy, ghost) { drawHeroModel(this, ctx, e, def, x, fy, ghost); }
  // Retratos gerados a partir do boneco (para campeões sem arte própria)
  makePortraits() {
    let i = 0;
    for (const id in CHAMP_BY_ID) {
      const def = CHAMP_BY_ID[id];
      i++;
      if (!def.rig || (def.art && def.art.portrait)) continue;
      const c = document.createElement('canvas');
      c.width = c.height = 160;
      const g = c.getContext('2d');
      const bg = g.createRadialGradient(70, 55, 10, 80, 80, 110);
      bg.addColorStop(0, shade(def.color, 0.35)); bg.addColorStop(1, shade(def.color, -0.55));
      g.fillStyle = bg; g.fillRect(0, 0, 160, 160);
      const k = 1.75, hs = heroScale(def);
      const headY = 99 * hs + (def.rig.head === 'tree' ? 16 : def.rig.hat ? 7 : 0);
      g.save();
      g.scale(k, k);
      drawHeroModel(this, g, { id: -1000 - i, fx: 0, facing: 0, windup: false }, def, 80 / k - 3 * hs, 72 / k + headY, 'portrait');
      g.restore();
      def.art = { ...(def.art || {}), portrait: c.toDataURL('image/png') };
    }
  }
  drawWeapon(ctx, kind, color, s, swing) {
    ctx.save();
    ctx.rotate(swing);
    ctx.lineCap = 'round';
    switch (kind) {
      case 'staff':
        ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(s * 0.5, s * 0.55); ctx.lineTo(s * 1.45, s * 0.55); ctx.stroke();
        ctx.fillStyle = shade(color, 0.4); ctx.beginPath(); ctx.arc(s * 1.5, s * 0.55, 9, 0, TAU); ctx.fill();
        break;
      case 'axe':
        ctx.strokeStyle = '#6d4c41'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 1.5, 0); ctx.stroke();
        ctx.fillStyle = '#ced4da'; ctx.beginPath(); ctx.moveTo(s * 1.3, -4); ctx.quadraticCurveTo(s * 1.75, -26, s * 1.6, -30); ctx.lineTo(s * 1.25, -4); ctx.fill();
        ctx.beginPath(); ctx.moveTo(s * 1.3, 4); ctx.quadraticCurveTo(s * 1.75, 26, s * 1.6, 30); ctx.lineTo(s * 1.25, 4); ctx.fill();
        break;
      case 'gun':
        ctx.fillStyle = '#343a40'; ctx.fillRect(s * 0.7, -6, s * 0.9, 12); ctx.fillStyle = '#adb5bd'; ctx.fillRect(s * 1.4, -4, s * 0.3, 8);
        break;
      case 'claws':
        ctx.strokeStyle = '#e9ecef'; ctx.lineWidth = 4;
        for (const o of [-12, 0, 12]) { ctx.beginPath(); ctx.moveTo(s * 0.8, o); ctx.lineTo(s * 1.4, o * 1.4); ctx.stroke(); }
        break;
      case 'branch':
        ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 1.55, 0); ctx.stroke();
        ctx.fillStyle = '#2f9e44'; ctx.beginPath(); ctx.arc(s * 1.55, 0, 12, 0, TAU); ctx.fill();
        break;
      case 'wrench':
        ctx.strokeStyle = '#adb5bd'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(s * 0.5, 0); ctx.lineTo(s * 1.4, 0); ctx.stroke();
        ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(s * 1.5, 0, 9, 0.6, TAU - 0.6); ctx.stroke();
        break;
      case 'shield':
        ctx.fillStyle = '#6c757d'; ctx.strokeStyle = '#ced4da'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(s * 1.05, 0, 20, -1.4, 1.4); ctx.closePath(); ctx.fill(); ctx.stroke();
        break;
      case 'fan':
        ctx.fillStyle = 'rgba(233,236,239,0.85)'; ctx.beginPath(); ctx.moveTo(s * 0.7, 0); ctx.arc(s * 0.7, 0, s * 0.85, -0.5, 0.5); ctx.closePath(); ctx.fill();
        break;
      case 'wand':
        ctx.strokeStyle = '#f8f9fa'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s * 0.6, s * 0.4); ctx.lineTo(s * 1.35, s * 0.4); ctx.stroke();
        ctx.font = `16px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⭐', s * 1.45, s * 0.4);
        break;
      default: break;
    }
    ctx.restore();
  }
  drawVines(ctx, x, y, r) {
    ctx.strokeStyle = '#55a630'; ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU + this.time;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5);
      ctx.quadraticCurveTo(x + Math.cos(a + 0.3) * r * 0.6, y - 20, x + Math.cos(a + 0.6) * r * 0.3, y - 30);
      ctx.stroke();
    }
  }
  drawMinion(ctx, e) {
    const x = e.rx, y = e.ry, r = e.r || 24;
    const TT = this.T(e.team); const col = TT.color, dark = TT.dark;
    const lift = (e.fx & FX.KNOCKUP) ? 18 : 0;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.6, r, r * 0.45, 0, 0, TAU); ctx.fill();
    const yy = y - lift;
    if (e.sub === 'siege') {
      ctx.save(); ctx.translate(x, yy); ctx.rotate(e.facing || 0);
      ctx.fillStyle = '#495057'; ctx.fillRect(r * 0.3, -8, r * 1.1, 16);
      ctx.fillStyle = dark; ctx.strokeStyle = col; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.rect(-r, -r * 0.8, r * 1.6, r * 1.6); ctx.fill(); ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x - r * 0.15, yy - r * 0.2, r * 0.72, 0, TAU); ctx.fill();
      const fa = e.facing || 0;
      if (e.sub === 'melee') {
        ctx.strokeStyle = '#dee2e6'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(x + Math.cos(fa) * r * 0.6, yy + Math.sin(fa) * r * 0.6); ctx.lineTo(x + Math.cos(fa) * r * 1.5, yy + Math.sin(fa) * r * 1.5); ctx.stroke();
      } else {
        ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(x + Math.cos(fa) * r * 1.1, yy + Math.sin(fa) * r * 1.1, 6, 0, TAU); ctx.fill();
      }
    }
    if (e.fx & FX.STUN) { ctx.font = `14px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.fillText('💫', x, yy - r - 10); }
    if (e.fx & FX.ROOT) this.drawVines(ctx, x, y + 6, r + 4);
  }
  drawMonster(ctx, e) {
    const T = MONSTERS[e.sub] || { color: '#999', r: 30 };
    const x = e.rx, y = e.ry, r = e.r || T.r;
    const t = this.time;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, y + r * 0.55, r * 1.05, r * 0.45, 0, 0, TAU); ctx.fill();
    const bob = Math.sin(t * 2 + e.id) * 2;
    const yy = y + bob;
    if (e.epic) {
      const g = ctx.createRadialGradient(x, yy, r * 0.5, x, yy, r * 1.8);
      g.addColorStop(0, rgba(T.color, 0.35)); g.addColorStop(1, rgba(T.color, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, yy, r * 1.8, 0, TAU); ctx.fill();
    }
    const grad = ctx.createRadialGradient(x - r * 0.3, yy - r * 0.35, r * 0.1, x, yy, r);
    grad.addColorStop(0, shade(T.color, 0.35)); grad.addColorStop(1, shade(T.color, -0.35));
    ctx.fillStyle = grad;
    if (e.sub === 'colosso' || e.sub === 'golem') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; const rr = r * (i % 2 ? 0.92 : 1.05); ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, yy + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - r * 0.4, yy - r * 0.1); ctx.lineTo(x - r * 0.1, yy + r * 0.3); ctx.lineTo(x + r * 0.3, yy + r * 0.15); ctx.stroke();
    } else if (e.sub === 'serpente') {
      for (let i = 4; i >= 0; i--) {
        const a = (e.facing || 0) + Math.PI + Math.sin(t * 3 + i) * 0.4;
        const sx = x + Math.cos(a) * i * r * 0.35, sy = yy + Math.sin(a) * i * r * 0.35;
        ctx.fillStyle = i % 2 ? shade(T.color, -0.2) : T.color;
        ctx.beginPath(); ctx.arc(sx, sy, r * (1 - i * 0.12), 0, TAU); ctx.fill();
      }
    } else {
      ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill();
      if (e.sub === 'lobo' || e.sub === 'lobinho') {
        ctx.fillStyle = shade(T.color, -0.3);
        const fa = e.facing || 0;
        for (const s of [-0.6, 0.6]) { ctx.beginPath(); ctx.moveTo(x + Math.cos(fa + s) * r * 0.8, yy + Math.sin(fa + s) * r * 0.8); ctx.lineTo(x + Math.cos(fa + s * 0.7) * r * 1.35, yy + Math.sin(fa + s * 0.7) * r * 1.35); ctx.lineTo(x + Math.cos(fa + s * 1.3) * r * 0.9, yy + Math.sin(fa + s * 1.3) * r * 0.9); ctx.fill(); }
      } else if (e.sub === 'corvo' || e.sub === 'corvinho') {
        ctx.fillStyle = shade(T.color, -0.3);
        const flap = Math.sin(t * 10 + e.id) * 0.4;
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + s * r * 0.9, yy, r * 0.7, r * 0.3, s * (0.4 + flap), 0, TAU); ctx.fill(); }
      } else if (e.sub === 'aranha') {
        ctx.strokeStyle = shade(T.color, -0.4); ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + Math.sin(t * 8 + i) * 0.15; ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + Math.cos(a) * r * 1.5, yy + Math.sin(a) * r * 1.5); ctx.stroke(); }
      } else if (e.sub === 'javali') {
        ctx.fillStyle = '#f8f9fa';
        const fa = e.facing || 0;
        for (const s of [-0.35, 0.35]) { ctx.beginPath(); ctx.arc(x + Math.cos(fa + s) * r * 1.0, yy + Math.sin(fa + s) * r * 1.0, 6, 0, TAU); ctx.fill(); }
      } else if (e.sub === 'sapo') {
        ctx.fillStyle = shade(T.color, 0.2);
        ctx.beginPath(); ctx.ellipse(x, yy + r * 0.25, r * 0.8, r * 0.45, 0, 0, TAU); ctx.fill();
      }
    }
    // olhos
    const fa = e.facing || Math.PI / 2;
    const ex = x + Math.cos(fa) * r * 0.45, ey = yy + Math.sin(fa) * r * 0.45;
    const px = -Math.sin(fa) * r * 0.25, py = Math.cos(fa) * r * 0.25;
    const angry = e.aggroId || e.attackId;
    for (const s of [-1, 1]) {
      ctx.fillStyle = angry ? '#ff6b6b' : '#fff';
      ctx.beginPath(); ctx.arc(ex + px * s, ey + py * s, Math.max(3, r * 0.14), 0, TAU); ctx.fill();
      ctx.fillStyle = '#111';
      ctx.beginPath(); ctx.arc(ex + px * s + Math.cos(fa) * 2, ey + py * s + Math.sin(fa) * 2, Math.max(1.5, r * 0.07), 0, TAU); ctx.fill();
    }
    if (e.sub === 'colosso') { ctx.font = `${r * 0.7}px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('👑', x, yy - r * 0.95); }
    if (e.fx & FX.STUN) { ctx.font = `16px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.fillText('💫', x, yy - r - 10); }
  }
  drawTower(ctx, e) {
    const x = e.x, y = e.y, r = 68, t = this.time;
    const col = this.T(e.team).color;
    if (e.dead) {
      ctx.fillStyle = '#3a3a3a'; ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, TAU); ctx.fill();
      ctx.fillStyle = '#555';
      for (let i = 0; i < 6; i++) { const a = i * 1.1; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r * 0.4, 14 + (i % 3) * 5, 0, TAU); ctx.fill(); }
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(x + 10, y + 30, r * 1.05, r * 0.55, 0, 0, TAU); ctx.fill();
    const g = ctx.createLinearGradient(x - r, y, x + r, y);
    g.addColorStop(0, '#495057'); g.addColorStop(0.5, '#868e96'); g.addColorStop(1, '#343a40');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#212529'; ctx.lineWidth = 5; ctx.stroke();
    ctx.fillStyle = '#5c636a';
    ctx.beginPath(); ctx.moveTo(x - r * 0.6, y + 10); ctx.lineTo(x - r * 0.4, y - 90); ctx.lineTo(x + r * 0.4, y - 90); ctx.lineTo(x + r * 0.6, y + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2b3035'; ctx.lineWidth = 3; ctx.stroke();
    const cy = y - 125 + Math.sin(t * 2 + x) * 6;
    const glow = ctx.createRadialGradient(x, cy, 4, x, cy, 70);
    glow.addColorStop(0, rgba(col, 0.8)); glow.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, cy, 70, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(col, 0.3);
    ctx.beginPath(); ctx.moveTo(x, cy - 36); ctx.lineTo(x + 20, cy); ctx.lineTo(x, cy + 36); ctx.lineTo(x - 20, cy); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.beginPath(); ctx.moveTo(x, cy - 30); ctx.lineTo(x + 7, cy - 4); ctx.lineTo(x - 4, cy - 4); ctx.closePath(); ctx.fill();
    e.ry = y; e.rx = x;
  }
  drawNexus(ctx, e) {
    const x = e.x, y = e.y, t = this.time;
    const col = this.T(e.team).color;
    ctx.fillStyle = '#2b2f36';
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.PI / 6; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 170, y + Math.sin(a) * 110); } ctx.closePath(); ctx.fill();
    ctx.strokeStyle = rgba(col, 0.6); ctx.lineWidth = 8; ctx.stroke();
    if (e.dead) { ctx.fillStyle = '#444'; ctx.beginPath(); ctx.arc(x, y, 80, 0, TAU); ctx.fill(); return; }
    const pulse = 1 + Math.sin(t * 2.5) * 0.06;
    const glow = ctx.createRadialGradient(x, y - 60, 10, x, y - 60, 220 * pulse);
    glow.addColorStop(0, rgba(col, 0.7)); glow.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - 60, 220 * pulse, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(x, y - 70 + Math.sin(t * 1.5) * 8); ctx.rotate(Math.sin(t * 0.7) * 0.08);
    ctx.fillStyle = shade(col, 0.15);
    ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(55, -20); ctx.lineTo(30, 70); ctx.lineTo(-30, 70); ctx.lineTo(-55, -20); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(col, 0.5);
    ctx.beginPath(); ctx.moveTo(0, -110); ctx.lineTo(55, -20); ctx.lineTo(0, -5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = shade(col, -0.25);
    ctx.beginPath(); ctx.moveTo(0, -5); ctx.lineTo(30, 70); ctx.lineTo(-30, 70); ctx.lineTo(-55, -20); ctx.closePath(); ctx.fill();
    ctx.restore();
    e.rx = x; e.ry = y;
  }
  drawTurret(ctx, e) {
    const x = e.rx, y = e.ry, t = this.time;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(x, y + 14, 30, 12, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = this.teamColorFor(e); ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(x, y + 12, 30, 12, 0, 0, TAU); ctx.stroke();
    const g = ctx.createLinearGradient(x - 18, y - 70, x + 18, y + 10);
    g.addColorStop(0, '#b6bcc3'); g.addColorStop(1, '#5b6066');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - 18, y + 10); ctx.lineTo(x - 14, y - 62); ctx.lineTo(x + 14, y - 62); ctx.lineTo(x + 18, y + 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x - 9, y - 40); ctx.lineTo(x - 3, y - 36); ctx.moveTo(x + 9, y - 40); ctx.lineTo(x + 3, y - 36); ctx.moveTo(x - 7, y - 22); ctx.lineTo(x + 7, y - 22); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(x, y - 62, 15, 4, 0, 0, TAU); ctx.fill();
    const cy = y - 80 + Math.sin(t * 3) * 4;
    const cg = ctx.createRadialGradient(x, cy, 2, x, cy, 26);
    cg.addColorStop(0, 'rgba(186,230,253,0.9)'); cg.addColorStop(1, 'rgba(125,211,252,0)');
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, cy, 26, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(x, cy - 14); ctx.lineTo(x + 7, cy); ctx.lineTo(x, cy + 12); ctx.lineTo(x - 7, cy); ctx.closePath(); ctx.fill();
    e.r = 26;
  }
  teamColorFor(e) { return e.team === this.myTeam ? '#4aa3ff' : '#ff5a5a'; }
  // cores relativas: a tua equipa é sempre azul, a outra vermelha
  T(team) { return TEAMS[team === (this.myTeam ?? 0) ? 0 : 1]; }

  drawArea(ctx, e, world, myTeam) {
    const t = world.time;
    const start = e.startAt, trig = e.triggerAt;
    const prog = trig > start ? Math.min(1, Math.max(0, (t - start) / (trig - start))) : 1;
    const enemy = e.team !== myTeam;
    const col = e.color || '#ffffff';
    const R = e.radius;
    if (e.style === 'mine') {
      ctx.fillStyle = '#f1f5f9'; ctx.beginPath(); ctx.ellipse(e.x, e.y, 24, 12, 0, Math.PI, TAU); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.fillRect(e.x - 24, e.y - 1, 48, 4);
      ctx.fillStyle = Math.sin(this.time * 6) > 0 ? '#7dd3fc' : '#e0f2fe';
      ctx.beginPath(); ctx.moveTo(e.x, e.y - 20); ctx.lineTo(e.x + 4, e.y - 10); ctx.lineTo(e.x - 4, e.y - 10); ctx.fill();
      ctx.strokeStyle = 'rgba(186,230,253,0.3)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(e.x, e.y, 130, 0, TAU); ctx.stroke();
      return;
    }
    if (e.style === 'firestorm') {
      ctx.save(); ctx.translate(e.x, e.y);
      for (let i = 0; i < 2; i++) {
        ctx.rotate(this.time * 4 + i);
        ctx.strokeStyle = `rgba(255,140,26,${0.35 - i * 0.12})`; ctx.lineWidth = 14 - i * 4;
        ctx.beginPath(); ctx.arc(0, 0, R * (0.65 + i * 0.2), 0, Math.PI * 1.2); ctx.stroke();
      }
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const a = this.time * 5 + (i / 3) * TAU;
        drawBall(ctx, e.x + Math.cos(a) * R * 0.75, e.y + Math.sin(a) * R * 0.75 * 0.8, 12, this.time * 3, true);
      }
      return;
    }
    if (e.style === 'storm') {
      ctx.save(); ctx.translate(e.x, e.y);
      for (let i = 0; i < 3; i++) {
        ctx.rotate(this.time * 4 + i);
        ctx.strokeStyle = `rgba(240,240,255,${0.35 - i * 0.08})`; ctx.lineWidth = 14 - i * 3;
        ctx.beginPath(); ctx.arc(0, 0, R * (0.6 + i * 0.18), 0, Math.PI * 1.2); ctx.stroke();
      }
      ctx.restore();
      if (Math.random() < 0.5) { const a = Math.random() * TAU; this.addP({ x: e.x + Math.cos(a) * R, y: e.y + Math.sin(a) * R, vx: -Math.sin(a) * 300, vy: Math.cos(a) * 300, life: 0.4, max: 0.4, size: 5, color: '#ffffff', add: true, drag: 1 }); }
      return;
    }
    if (e.triggered && e.style !== 'storm') return;
    ctx.fillStyle = rgba(enemy ? '#ff3b3b' : col, 0.10 + prog * 0.08);
    ctx.beginPath(); ctx.arc(e.x, e.y, R, 0, TAU); ctx.fill();
    ctx.strokeStyle = rgba(enemy ? '#ff5050' : col, 0.75); ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = rgba(enemy ? '#ff5050' : col, 0.25);
    ctx.beginPath(); ctx.arc(e.x, e.y, R * prog, 0, TAU); ctx.fill();
    if (e.style === 'swordrain') {
      for (let i = 0; i < 7; i++) {
        const a = i * 2.4 + e.id, rr = R * (i === 0 ? 0 : 0.35 + ((i * 37) % 10) / 16);
        const delay = (i % 4) * 0.08;
        const k = Math.max(0, Math.min(1, (prog - delay) / (1 - delay)));
        const sx = e.x + Math.cos(a) * rr, sy = e.y + Math.sin(a) * rr * 0.8;
        const h = (1 - k) * 700;
        ctx.globalAlpha = 0.35 + 0.65 * k;
        this.drawBlade(ctx, sx, sy - h - 90, 0, 90, 16, 1.5, col, true);
        ctx.globalAlpha = 1;
        ctx.fillStyle = rgba(col, 0.25 * k); ctx.beginPath(); ctx.ellipse(sx, sy, 22, 9, 0, 0, TAU); ctx.fill();
      }
    } else if (e.style === 'meteor') {
      const h = (1 - prog) * 900;
      for (let i = 0; i < 3; i++) {
        const ox = (i - 1) * R * 0.45, oy = ((i * 37) % 3 - 1) * R * 0.3;
        const mx = e.x + ox + h * 0.4, my = e.y + oy - h;
        const g = ctx.createRadialGradient(mx, my, 4, mx, my, 50);
        g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(0.4, 'rgba(255,120,0,0.9)'); g.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx, my, 50, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,140,0,0.35)'; ctx.lineWidth = 20; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + 120, my - 300); ctx.stroke();
      }
    } else if ((e.style === 'rock' || e.style === 'mountain') && e.fromX !== undefined) {
      const fx = e.fromX, fy = e.fromY;
      const big = e.style === 'mountain';
      const px = fx + (e.x - fx) * prog, py = fy + (e.y - fy) * prog;
      const arc = Math.sin(prog * Math.PI) * (big ? 900 : 260);
      const rr = big ? 60 : 17;
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(px, py, rr * (0.6 + prog * 0.6), rr * 0.4 * (0.6 + prog * 0.6), 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(px, py - arc); ctx.rotate(this.time * (big ? 2 : 8));
      const g = ctx.createLinearGradient(-rr, -rr, rr, rr);
      g.addColorStop(0, '#b6bcc3'); g.addColorStop(1, '#5b6066');
      ctx.fillStyle = g;
      ctx.beginPath();
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, k = 0.8 + ((i * 37) % 5) / 12; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * rr * k, Math.sin(a) * rr * k); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); ctx.ellipse(-rr * 0.1, -rr * 0.55, rr * 0.55, rr * 0.22, 0, 0, TAU); ctx.fill();
      ctx.restore();
      if (big && Math.random() < 0.5) this.addP({ x: px + (Math.random() - 0.5) * 80, y: py - arc + 40, vx: 0, vy: 40, life: 0.6, max: 0.6, size: 4, color: '#ffffff', add: false, drag: 0.5 });
    } else if ((e.style === 'grenade' || e.style === 'missile') && e.fromX !== undefined) {
      const fx = e.fromX, fy = e.fromY;
      const px = fx + (e.x - fx) * prog, py = fy + (e.y - fy) * prog;
      const arc = Math.sin(prog * Math.PI) * (e.style === 'missile' ? 700 : 220);
      ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(px, py, 16, 8, 0, 0, TAU); ctx.fill();
      if (e.style === 'grenade') {
        ctx.fillStyle = '#2b2d42'; ctx.beginPath(); ctx.arc(px, py - arc, 14, 0, TAU); ctx.fill();
        ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(px + 4, py - arc - 4, 4, 0, TAU); ctx.fill();
      } else {
        ctx.font = `48px ${EMOJI_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('🚀', px, py - arc);
        this.addP({ x: px, y: py - arc + 20, vx: (Math.random() - 0.5) * 40, vy: 30, life: 0.5, max: 0.5, size: 14, color: 'rgba(200,200,200,0.5)', add: false, drag: 1 });
      }
    }
  }

  drawProj(ctx, p) {
    const x = p.rx, y = p.ry, t = this.time;
    const ang = Math.atan2(p.vy || 0, p.vx || 1);
    const col = (p.style === 'tower' || p.style === 'minion') && p.team <= 1 ? this.T(p.team).color : this.rel(p.color || '#fff');
    let tr = this.trails.get(p.id);
    if (!tr) { tr = []; this.trails.set(p.id, tr); }
    tr.push({ x, y });
    if (tr.length > 10) tr.shift();
    const trail = (w, c) => {
      if (tr.length < 2) return;
      ctx.lineCap = 'round';
      for (let i = 1; i < tr.length; i++) {
        ctx.strokeStyle = c; ctx.globalAlpha = i / tr.length * 0.6; ctx.lineWidth = w * (i / tr.length);
        ctx.beginPath(); ctx.moveTo(tr[i - 1].x, tr[i - 1].y); ctx.lineTo(tr[i].x, tr[i].y); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    };
    const glowBall = (r, c, core = '#fff') => {
      const g = ctx.createRadialGradient(x, y, 1, x, y, r * 2);
      g.addColorStop(0, core); g.addColorStop(0.35, c); g.addColorStop(1, rgba(c.startsWith('#') ? c : '#ffffff', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 2, 0, TAU); ctx.fill();
    };
    switch (p.style) {
      case 'arcane': trail(22, col); glowBall(16, col); break;
      case 'sugar':
        trail(9, '#ffd6f2');
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 9);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(-6, -6, 12, 12); ctx.strokeStyle = '#f9a8d4'; ctx.lineWidth = 1.5; ctx.strokeRect(-6, -6, 12, 12);
        ctx.restore();
        break;
      case 'sugarbeam':
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(255,170,220,0.45)'; ctx.lineWidth = 30;
        ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 110, y - Math.sin(ang) * 110); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 9; ctx.stroke();
        if (Math.random() < 0.7) this.addP({ x: x - Math.cos(ang) * Math.random() * 100, y: y - Math.sin(ang) * Math.random() * 100, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, life: 0.35, max: 0.35, size: 4, color: '#ffffff', add: true, drag: 2 });
        break;
      case 'candy': {
        trail(46, '#ff4d8d');
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 7);
        ctx.fillStyle = '#ff85b3';
        for (const sgn of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sgn * 26, 0); ctx.lineTo(sgn * 46, -18); ctx.lineTo(sgn * 46, 18); ctx.closePath(); ctx.fill(); }
        ctx.fillStyle = '#ff4d8d'; ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6;
        ctx.beginPath(); for (let a2 = 0; a2 < 12; a2 += 0.3) ctx.lineTo(Math.cos(a2) * a2 * 2.3, Math.sin(a2) * a2 * 2.3); ctx.stroke();
        ctx.restore();
        break;
      }
      case 'vinyl': {
        trail(16, '#ff2bd6');
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 14);
        ctx.fillStyle = '#111114'; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
        for (const rr of [9, 13, 17]) { ctx.beginPath(); ctx.arc(0, 0, rr, 0, TAU); ctx.stroke(); }
        ctx.fillStyle = '#ff2bd6'; ctx.beginPath(); ctx.arc(0, 0, 6, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 1.5, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(4, -2, 12, 2);
        ctx.restore();
        break;
      }
      case 'chi': trail(14, '#ffd166'); glowBall(9, '#ffb703', '#fff8dc'); break;
      case 'chiwave': {
        trail(34, '#ffd166'); glowBall(20, '#ffb703', '#fffbe6');
        ctx.strokeStyle = 'rgba(255,230,150,0.8)'; ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 26, ang - 1, ang + 1); ctx.stroke();
        break;
      }
      case 'football':
        trail(30, '#4ade80');
        drawBall(ctx, x, y, (p.r || 55) * 0.42, t * 2, false);
        break;
      case 'fireball': {
        const big = (p.r || 8) > 15;
        trail(big ? 40 : 14, '#ff8c1a');
        drawBall(ctx, x, y, big ? 22 : 9, t * 2, true);
        if (Math.random() < 0.7) this.addP({ x, y, vx: (Math.random() - 0.5) * 70, vy: (Math.random() - 0.5) * 70, life: 0.4, max: 0.4, size: big ? 12 : 6, color: 'rgba(255,120,20,0.7)', add: true, drag: 1 });
        break;
      }
      case 'skull': {
        trail(30, '#34d399');
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang + Math.sin(t * 10) * 0.1);
        const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 34);
        g.addColorStop(0, 'rgba(52,211,153,0.6)'); g.addColorStop(1, 'rgba(52,211,153,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8e0c8'; ctx.beginPath(); ctx.arc(0, -2, 16, 0, TAU); ctx.fill(); ctx.fillRect(-8, 8, 16, 9);
        ctx.fillStyle = '#1b1525'; ctx.beginPath(); ctx.arc(-6, -2, 4.5, 0, TAU); ctx.arc(6, -2, 4.5, 0, TAU); ctx.fill();
        ctx.fillStyle = '#34d399'; ctx.beginPath(); ctx.arc(-6, -2, 1.8, 0, TAU); ctx.arc(6, -2, 1.8, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      case 'soul': trail(14, '#34d399'); glowBall(8, '#34d399', '#d1fae5'); break;
      case 'rock':
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 10);
        ctx.fillStyle = '#9ca3af'; ctx.beginPath(); ctx.moveTo(-9, -5); ctx.lineTo(-2, -10); ctx.lineTo(8, -6); ctx.lineTo(10, 4); ctx.lineTo(1, 10); ctx.lineTo(-8, 6); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.ellipse(-1, -7, 5, 2, 0, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      case 'ice':
        trail(10, '#bae6fd');
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.fillStyle = '#e0f2fe'; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(0, -5); ctx.lineTo(-10, 0); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.restore();
        break;
      case 'runesword': {
        const big = (p.r || 8) > 15;
        trail(big ? 26 : 12, col);
        const len = big ? 74 : 40;
        this.drawBlade(ctx, x - Math.cos(ang) * len * 0.6, y - Math.sin(ang) * len * 0.6, Math.PI / 2 - ang, len, big ? 13 : 8, 1.4, col, big);
        break;
      }
      case 'holy': trail(26, col); glowBall(18, col); break;
      case 'star': trail(12, col); glowBall(9, col); break;
      case 'bullet':
        ctx.strokeStyle = col; ctx.lineWidth = 8; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - Math.cos(ang) * 60, y - Math.sin(ang) * 60); ctx.lineTo(x, y); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
        break;
      case 'cannon':
        trail(50, '#ff7b00'); glowBall(30, '#ff9f1c', '#fff3b0');
        if (Math.random() < 0.6) this.addP({ x, y, vx: (Math.random() - 0.5) * 80, vy: (Math.random() - 0.5) * 80, life: 0.5, max: 0.5, size: 16, color: 'rgba(255,120,0,0.6)', add: true, drag: 1 });
        break;
      case 'pine':
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 12);
        ctx.fillStyle = '#7f5539'; ctx.beginPath(); ctx.ellipse(0, 0, 22, 14, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#4a2c17'; ctx.lineWidth = 2;
        for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * 7, -12); ctx.lineTo(i * 7 + 4, 12); ctx.stroke(); }
        ctx.restore();
        break;
      case 'tornado':
        ctx.save(); ctx.translate(x, y);
        for (let i = 0; i < 4; i++) {
          ctx.rotate(t * 10);
          ctx.strokeStyle = `rgba(240,240,255,${0.7 - i * 0.12})`; ctx.lineWidth = 6;
          ctx.beginPath(); ctx.arc(0, 0, (p.r || 50) * (0.4 + i * 0.18), 0, Math.PI * 1.3); ctx.stroke();
        }
        ctx.restore();
        break;
      case 'boulder':
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * 8);
        ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(6, 20, p.r || 50, (p.r || 50) * 0.4, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.arc(0, 0, (p.r || 50) * 0.9, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-20, -10); ctx.lineTo(10, 5); ctx.lineTo(25, -15); ctx.stroke();
        ctx.restore();
        break;
      case 'bubble': {
        const r = (p.r || 45) * 0.8;
        ctx.fillStyle = 'rgba(240,166,202,0.25)'; ctx.strokeStyle = 'rgba(255,200,230,0.9)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.arc(x - r * 0.35, y - r * 0.35, r * 0.2, 0, TAU); ctx.fill();
        break;
      }
      case 'wind':
        trail(14, '#ffffff'); glowBall(8, '#e9ecef');
        break;
      case 'bolt': trail(10, '#4cc9f0'); glowBall(7, '#4cc9f0'); break;
      case 'tower': trail(20, col); glowBall(13, col); break;
      case 'minion': ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fill(); break;
      case 'monster': ctx.fillStyle = '#c9b79c'; ctx.beginPath(); ctx.arc(x, y, 8, 0, TAU); ctx.fill(); break;
      default: trail(10, col); glowBall(7, col); break;
    }
  }

  drawParticles(ctx, dt) {
    const ps = this.particles;
    let w = 0;
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      p.life -= dt;
      if (p.life <= 0) continue;
      ps[w++] = p;
      const k = p.life / p.max;
      if (p.vx !== undefined) {
        const drag = p.drag ? Math.exp(-p.drag * dt) : 1;
        p.vx *= drag; p.vy *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      if (!this.inView(p.x, p.y, 400)) continue;
      switch (p.type) {
        case 'ring':
          ctx.strokeStyle = p.color; ctx.globalAlpha = k * 0.9; ctx.lineWidth = p.width * k + 1;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r1 + (p.r0 - p.r1) * k, 0, TAU); ctx.stroke();
          break;
        case 'flash': {
          ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.r);
          g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(0.4, rgba(p.color, k * 0.7)); g.addColorStop(1, rgba(p.color, 0));
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
          break;
        }
        case 'spin':
          ctx.strokeStyle = p.color; ctx.globalAlpha = k; ctx.lineWidth = 22 * k;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1.1 - k * 0.3), (1 - k) * 8, (1 - k) * 8 + Math.PI * 1.4); ctx.stroke();
          break;
        case 'plus':
          ctx.fillStyle = p.color; ctx.globalAlpha = k;
          ctx.fillRect(p.x - p.size / 2, p.y - p.size / 6, p.size, p.size / 3);
          ctx.fillRect(p.x - p.size / 6, p.y - p.size / 2, p.size / 3, p.size);
          break;
        case 'line':
          ctx.strokeStyle = p.color; ctx.globalAlpha = k; ctx.lineWidth = p.width * k;
          ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x2, p.y2); ctx.stroke();
          break;
        case 'slash':
          ctx.strokeStyle = p.color; ctx.globalAlpha = k; ctx.lineWidth = 8;
          for (let i = -1; i <= 1; i++) {
            const a = p.rot + i * 0.25;
            ctx.beginPath(); ctx.moveTo(p.x - Math.cos(a) * 60, p.y - Math.sin(a) * 60 + i * 14); ctx.lineTo(p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60 + i * 14); ctx.stroke();
          }
          break;
        case 'roots':
          ctx.globalAlpha = k; this.drawVines(ctx, p.x, p.y + 10, 50);
          break;
        case 'bolt': {
          ctx.strokeStyle = p.color; ctx.globalAlpha = k; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(p.x, p.y);
          let cx = p.x, cy = p.y;
          for (let s = 1; s <= 4; s++) { const d = (p.r / 4) * s; cx = p.x + Math.cos(p.a) * d + (Math.random() - 0.5) * 30; cy = p.y + Math.sin(p.a) * d + (Math.random() - 0.5) * 30; ctx.lineTo(cx, cy); }
          ctx.stroke();
          break;
        }
        case 'column': {
          const g = ctx.createLinearGradient(p.x, p.y - 400, p.x, p.y);
          g.addColorStop(0, rgba(p.color, 0)); g.addColorStop(1, rgba(p.color, 0.8 * k));
          ctx.fillStyle = g; ctx.fillRect(p.x - 50 * k, p.y - 400, 100 * k, 400);
          break;
        }
        default:
          if (p.add) ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = p.color; ctx.globalAlpha = Math.min(1, k * 1.3);
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, TAU); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
      }
      ctx.globalAlpha = 1;
    }
    ps.length = w;
  }

  drawFog(world, ents) {
    if (world.spectator) return;
    const f = this.fctx, W = this.fog.width, H = this.fog.height;
    const z = this.cam.zoom / 3;
    f.globalCompositeOperation = 'source-over';
    f.clearRect(0, 0, W, H);
    f.fillStyle = 'rgba(4,8,18,0.62)';
    f.fillRect(0, 0, W, H);
    f.globalCompositeOperation = 'destination-out';
    const cx = this.cam.x, cy = this.cam.y;
    const cut = (x, y, r) => {
      const sx = (x - cx) * z + W / 2 + this.shakeX / 3, sy = (y - cy) * z + H / 2 + this.shakeY / 3, sr = r * z;
      if (sx + sr < 0 || sy + sr < 0 || sx - sr > W || sy - sr > H) return;
      const g = f.createRadialGradient(sx, sy, sr * 0.75, sx, sy, sr);
      g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      f.fillStyle = g; f.beginPath(); f.arc(sx, sy, sr, 0, TAU); f.fill();
    };
    const team = world.myTeam;
    for (const e of ents) {
      if (e.team !== team || e.dead) continue;
      const vr = VISION[e.kind];
      if (vr) cut(e.rx ?? e.x, e.ry ?? e.y, vr);
    }
    cut(FOUNTAINS[team].x, FOUNTAINS[team].y, VISION.fountain);
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.fog, 0, 0, this.w + 3, this.h + 3);
    const z2 = this.cam.zoom;
    ctx.setTransform(z2 * this.dpr, 0, 0, z2 * this.dpr, (this.w / 2 - cx * z2 + this.shakeX) * this.dpr, (this.h / 2 - cy * z2 + this.shakeY) * this.dpr);
  }

  drawBars(ctx, units, world) {
    const me = world.me;
    for (const e of units) {
      if (e.kind === 'tower' && e.dead) continue;
      if (e.kind === 'nexus' && e.dead) continue;
      const hp = e.hp, max = e.maxHp || 1;
      const s = this.worldToScreen(e.rx ?? e.x, e.ry ?? e.y);
      const z = this.cam.zoom;
      if (e.kind === 'champ') {
        const isMe = me && e.id === me.id;
        const ally = e.team === world.myTeam;
        const bw = 104, bh = 11;
        const cdef = CHAMP_BY_ID[e.champId];
        const tall = cdef && cdef.rig;
        const bx = s.x - bw / 2, by = s.y - (tall ? 115 * heroScale(cdef) + (cdef.rig.head === 'tree' ? 22 : cdef.rig.hat ? 10 : 0) : 72) * z - 26 - ((e.fx & FX.KNOCKUP) ? 26 * z : 0);
        ctx.fillStyle = 'rgba(10,12,18,0.85)';
        ctx.fillRect(bx - 22, by - 2, bw + 24, bh + 9);
        // nível
        ctx.fillStyle = '#1a1d24'; ctx.fillRect(bx - 22, by - 2, 20, bh + 9);
        ctx.fillStyle = '#ffd166'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText(e.level, bx - 12, by + bh / 2 + 2);
        const sh = e.shieldAmt || 0;
        const tot = Math.max(max, hp + sh);
        ctx.fillStyle = isMe ? '#56d364' : ally ? '#4aa3ff' : '#ff5a5a';
        ctx.fillRect(bx, by, (bw * hp) / tot, bh);
        if (sh > 0) { ctx.fillStyle = '#f1f3f5'; ctx.fillRect(bx + (bw * hp) / tot, by, (bw * sh) / tot, bh); }
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        const step = tot > 3000 ? 1000 : 100;
        for (let v = step; v < tot; v += step) { const xx = bx + (bw * v) / tot; ctx.fillRect(xx, by, v % 1000 === 0 ? 2 : 1, v % 1000 === 0 ? bh : bh * 0.55); }
        if (e.maxMana) { ctx.fillStyle = '#3b82f6'; ctx.fillRect(bx, by + bh + 1, (bw * (e.mana || 0)) / e.maxMana, 4); }
        ctx.font = '600 12px system-ui, sans-serif';
        ctx.fillStyle = isMe ? '#ffd166' : ally ? '#cfe6ff' : '#ffc9c9';
        ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
        const label = e.name || '';
        ctx.strokeText(label, s.x, by - 10); ctx.fillText(label, s.x, by - 10);
      } else {
        if (e.kind === 'minion' && hp >= max) continue;
        if (e.kind === 'monster' && hp >= max && !e.epic) continue;
        let bw = 44, bh = 5, off = (e.r || 24) * z + 14;
        if (e.kind === 'tower') { bw = 120; bh = 9; off = 175 * z + 10; }
        if (e.kind === 'nexus') { bw = 180; bh = 11; off = 210 * z; }
        if (e.kind === 'monster' && e.epic) { bw = 150; bh = 10; }
        if (e.kind === 'turret') { bw = 40; }
        const bx = s.x - bw / 2, by = s.y - off;
        ctx.fillStyle = 'rgba(10,12,18,0.85)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
        ctx.fillStyle = e.team > 1 ? '#f4a261' : e.team === world.myTeam ? '#4aa3ff' : '#ff5a5a';
        ctx.fillRect(bx, by, (bw * hp) / max, bh);
        if (e.kind === 'monster' && e.epic) {
          ctx.font = '700 12px system-ui, sans-serif'; ctx.fillStyle = '#ffe8cc'; ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineWidth = 3;
          const nm = MONSTERS[e.sub]?.name || '';
          ctx.strokeText(nm, s.x, by - 8); ctx.fillText(nm, s.x, by - 8);
        }
      }
    }
  }
  drawTexts(ctx, dt) {
    const ts = this.texts;
    let w = 0;
    for (const t of ts) {
      t.life -= dt;
      if (t.life <= 0) continue;
      ts[w++] = t;
      t.y += t.vy * dt;
      const s = this.worldToScreen(t.x, t.y);
      const k = t.life / t.max;
      const pop = k > 0.8 ? 1 + (k - 0.8) * 2 : 1;
      ctx.globalAlpha = Math.min(1, k * 2);
      ctx.font = `800 ${Math.round(t.size * pop)}px system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(t.txt, s.x, s.y); ctx.fillStyle = t.color; ctx.fillText(t.txt, s.x, s.y);
    }
    ctx.globalAlpha = 1;
    ts.length = w;
  }

  drawIndicators(ctx, ui, me, world) {
    const aim = ui.aiming;
    const det = world.meDetail;
    const mx = ui.mouseWorld.x, my = ui.mouseWorld.y;
    if (ui.showRange) {
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(me.rx, me.ry, (det?.st?.range || 150) + 34, 0, TAU); ctx.stroke();
    }
    if (aim === null || aim === undefined) return;
    const def = CHAMP_BY_ID[me.champId];
    if (aim >= 4) {
      if (aim === 4) { ctx.strokeStyle = 'rgba(255,224,102,0.5)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(me.rx, me.ry, 420, 0, TAU); ctx.stroke(); }
      return;
    }
    const ab = def.abilities[aim];
    const ang = Math.atan2(my - me.ry, mx - me.rx);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 4;
    if (ab.range) { ctx.beginPath(); ctx.arc(me.rx, me.ry, ab.range, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgba(120,200,255,0.22)'; ctx.strokeStyle = 'rgba(160,220,255,0.8)';
    if (ab.target === 'skillshot' || ab.target === 'dir') {
      const len = ab.range, wd = ab.width || 90;
      ctx.translate(me.rx, me.ry); ctx.rotate(ang);
      ctx.beginPath(); ctx.rect(0, -wd / 2, len, wd); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(len, -wd); ctx.lineTo(len + wd * 0.9, 0); ctx.lineTo(len, wd); ctx.closePath(); ctx.fill();
    } else if (ab.target === 'ground') {
      let tx = mx, ty = my;
      const d = Math.hypot(tx - me.rx, ty - me.ry);
      if (d > ab.range) { tx = me.rx + ((tx - me.rx) / d) * ab.range; ty = me.ry + ((ty - me.ry) / d) * ab.range; }
      ctx.beginPath(); ctx.arc(tx, ty, ab.radius || 120, 0, TAU); ctx.fill(); ctx.stroke();
    } else if (ab.target === 'self' && ab.radius) {
      ctx.beginPath(); ctx.arc(me.rx, me.ry, ab.radius, 0, TAU); ctx.fill(); ctx.stroke();
    }
    ctx.restore();
  }

  drawMinimap(world, ents) {
    const g = this.mctx, S = this.mini.width;
    const k = S / MAP_SIZE;
    g.drawImage(this.miniBg, 0, 0, S, S);
    const team = world.myTeam;
    for (const t of [0, 1]) {
      g.fillStyle = rgba(this.T(t).color, 0.25);
      g.beginPath(); g.arc(NEXUS_POS[t].x * k, NEXUS_POS[t].y * k, BASE_RADIUS * k * 0.8, 0, TAU); g.fill();
    }
    for (const e of ents) {
      if (e.kind === 'proj' || e.kind === 'area') continue;
      const x = (e.rx ?? e.x) * k, y = (e.ry ?? e.y) * k;
      if (e.kind === 'tower' || e.kind === 'nexus') {
        if (e.dead) continue;
        g.fillStyle = e.team === team ? '#4aa3ff' : '#ff5a5a';
        g.strokeStyle = '#000'; g.lineWidth = 1;
        const s = e.kind === 'nexus' ? 9 : 6;
        g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeRect(x - s / 2, y - s / 2, s, s);
      } else if (e.kind === 'minion') {
        g.fillStyle = e.team === team ? '#7cc0ff' : '#ff8a8a';
        g.fillRect(x - 1.5, y - 1.5, 3, 3);
      } else if (e.kind === 'monster') {
        g.fillStyle = e.epic ? '#ffb703' : '#d4a373';
        g.beginPath(); g.arc(x, y, e.epic ? 5 : 2.5, 0, TAU); g.fill();
      }
    }
    for (const e of ents) {
      if (e.kind !== 'champ' || e.dead) continue;
      const x = e.rx * k, y = e.ry * k;
      const isMe = world.me && e.id === world.me.id;
      g.fillStyle = CHAMP_BY_ID[e.champId].color;
      g.strokeStyle = isMe ? '#ffd166' : e.team === team ? '#4aa3ff' : '#ff5a5a';
      g.lineWidth = isMe ? 3 : 2;
      g.beginPath(); g.arc(x, y, isMe ? 7 : 6, 0, TAU); g.fill(); g.stroke();
    }
    // nevoeiro no minimapa (aproximado)
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1.5;
    const vw = (this.w / this.cam.zoom) * k, vh = (this.h / this.cam.zoom) * k;
    g.strokeRect(this.cam.x * k - vw / 2, this.cam.y * k - vh / 2, vw, vh);
    if (world.pings) {
      for (const p of world.pings) {
        const a = Math.max(0, 1 - (performance.now() - p.at) / 2500);
        if (a <= 0) continue;
        g.strokeStyle = `rgba(255,209,102,${a})`; g.lineWidth = 2;
        g.beginPath(); g.arc(p.x * k, p.y * k, 6 + (1 - a) * 14, 0, TAU); g.stroke();
      }
    }
  }

  pick(world, sx, sy, myTeam) {
    const w = this.screenToWorld(sx, sy);
    let best = null, bd = Infinity;
    for (const e of world.visibleEntities()) {
      if (!(e.kind === 'champ' || e.kind === 'minion' || e.kind === 'monster' || e.kind === 'tower' || e.kind === 'nexus' || e.kind === 'turret')) continue;
      if (e.dead) continue;
      const tall = e.kind === 'champ' && CHAMP_BY_ID[e.champId] && CHAMP_BY_ID[e.champId].rig;
      const ex = e.rx ?? e.x, ey = (e.ry ?? e.y) - (e.kind === 'tower' ? 60 : e.kind === 'nexus' ? 50 : tall ? 45 : 0);
      const r = (e.kind === 'tower' ? 90 : e.kind === 'nexus' ? 140 : tall ? 66 : (e.r || 30)) + 22;
      const d = Math.hypot(w.x - ex, w.y - ey);
      if (d > r) continue;
      const score = d - (e.kind === 'champ' ? 40 : 0) - (e.team !== myTeam ? 10 : 0);
      if (score < bd) { bd = score; best = e; }
    }
    return best;
  }
}

function segDist(x, y, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = ((x - a.x) * dx + (y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (a.x + dx * t), y - (a.y + dy * t));
}
