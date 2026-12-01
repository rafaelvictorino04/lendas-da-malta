// =============================================================
//  Rede P2P (WebRTC via PeerJS). O anfitrião corre a simulação,
//  os outros jogadores enviam comandos e recebem "fotografias".
// =============================================================
import { MONSTERS, MINION_TYPES, MAP_SIZE, WALLS } from './config.js';
import { NavGrid } from './nav.js';
import { FX } from './sim.js';

const PREFIX = 'lendas-da-malta-v1-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ICE = {
  debug: 1,
  config: {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun.cloudflare.com:3478' },
    ],
  },
};
export const peerAvailable = () => typeof window !== 'undefined' && typeof window.Peer === 'function';
const makeCode = () => Array.from({ length: 5 }, () => ALPHA[(Math.random() * ALPHA.length) | 0]).join('');

const ERR_PT = {
  'peer-unavailable': 'Sala não encontrada. Confirma o código (e se o anfitrião ainda tem a sala aberta).',
  network: 'Sem ligação ao servidor de encontros. Verifica a internet.',
  'server-error': 'O servidor de encontros falhou. Tenta outra vez daqui a pouco.',
  'browser-incompatible': 'Este browser não suporta WebRTC. Usa Chrome, Edge ou Firefox.',
  'socket-error': 'Ligação perdida ao servidor de encontros.',
  timeout: 'A ligação demorou demasiado. Pode ser uma firewall/NAT restritiva.',
};
export const netError = (e) => ERR_PT[e && (e.type || e.message)] || `Erro de rede: ${(e && (e.type || e.message)) || e}`;

export class HostNet {
  constructor(h) { this.h = h; this.conns = new Map(); this.peer = null; this.code = null; }
  start() {
    return new Promise((resolve, reject) => {
      const open = (attempt) => {
        const code = makeCode();
        const peer = new Peer(PREFIX + code, ICE);
        let opened = false;
        peer.on('open', () => { opened = true; this.peer = peer; this.code = code; resolve(code); });
        peer.on('error', (err) => {
          if (!opened && err.type === 'unavailable-id' && attempt < 5) { peer.destroy(); open(attempt + 1); return; }
          if (!opened) { reject(err); return; }
          this.h.onError && this.h.onError(err);
        });
        peer.on('connection', (conn) => this.accept(conn));
        peer.on('disconnected', () => { try { if (!peer.destroyed) peer.reconnect(); } catch { /* */ } });
      };
      open(0);
    });
  }
  accept(conn) {
    conn.on('open', () => { this.conns.set(conn.peer, conn); });
    conn.on('data', (d) => this.h.onData(conn.peer, d));
    conn.on('close', () => { this.conns.delete(conn.peer); this.h.onLeave(conn.peer); });
    conn.on('error', () => { /* ignorado */ });
  }
  send(pid, msg) { const c = this.conns.get(pid); if (c && c.open) try { c.send(msg); } catch { /* */ } }
  buffered(pid) { const c = this.conns.get(pid); const dc = c && c.dataChannel; return dc ? dc.bufferedAmount + (c.bufferSize || 0) * 16000 : 0; }
  broadcast(msg) { for (const c of this.conns.values()) if (c.open) try { c.send(msg); } catch { /* */ } }
  kick(pid) { const c = this.conns.get(pid); if (c) c.close(); }
  close() { try { this.peer && this.peer.destroy(); } catch { /* */ } this.conns.clear(); }
}

export class ClientNet {
  constructor(h) { this.h = h; this.peer = null; this.conn = null; }
  join(code) {
    return new Promise((resolve, reject) => {
      const peer = new Peer(undefined, ICE);
      this.peer = peer;
      let done = false;
      const to = setTimeout(() => { if (!done) { done = true; reject({ type: 'timeout' }); } }, 20000);
      peer.on('open', () => {
        // canal não ordenado: um pacote perdido não atrasa os seguintes (melhor para jogos)
        const conn = peer.connect(PREFIX + code.trim().toUpperCase(), { reliable: false, serialization: 'json' });
        this.conn = conn;
        conn.on('open', () => { if (!done) { done = true; clearTimeout(to); resolve(); } });
        conn.on('data', (d) => this.h.onData(d));
        conn.on('close', () => this.h.onClose());
        conn.on('error', () => { /* */ });
      });
      peer.on('error', (err) => {
        if (!done) { done = true; clearTimeout(to); reject(err); return; }
        this.h.onError && this.h.onError(err);
      });
    });
  }
  send(msg) { if (this.conn && this.conn.open) try { this.conn.send(msg); } catch { /* */ } }
  close() { try { this.peer && this.peer.destroy(); } catch { /* */ } }
}

// ------------------------------------------------------------ codificação das entidades
const MSUB = ['melee', 'ranged', 'siege'];
const r1 = (v) => Math.round(v);
export function encodeEntity(e) {
  switch (e.kind) {
    case 'champ': return [1, e.id, r1(e.x), r1(e.y), r1(e.hp), r1(e.maxHp), r1(e.mana), r1(e.maxMana), e.level, e.fx, r1(e.shieldAmt || 0), Math.round((e.facing || 0) * 100), e.dead ? 1 : 0, e.slot, e.windup ? 1 : 0, e.team];
    case 'minion': return [2, e.id, r1(e.x), r1(e.y), r1(e.hp), r1(e.maxHp), e.team, MSUB.indexOf(e.sub), e.fx, Math.round((e.facing || 0) * 10)];
    case 'monster': return [3, e.id, r1(e.x), r1(e.y), r1(e.hp), r1(e.maxHp), e.sub, e.fx, Math.round((e.facing || 0) * 10), e.aggroId ? 1 : 0];
    case 'tower': return [4, e.id, e.x, e.y, r1(e.hp), r1(e.maxHp), e.team, e.tier, e.dead ? 1 : 0];
    case 'nexus': return [5, e.id, e.x, e.y, r1(e.hp), r1(e.maxHp), e.team, e.dead ? 1 : 0];
    case 'turret': return [6, e.id, r1(e.x), r1(e.y), r1(e.hp), r1(e.maxHp), e.team];
    case 'proj': return [7, e.id, r1(e.x), r1(e.y), r1(e.vx || 0), r1(e.vy || 0), e.team, e.style, e.color, r1(e.r || 8)];
    case 'area': return [8, e.id, r1(e.x), r1(e.y), r1(e.radius), e.team, e.style, e.color, Math.round(e.startAt * 100), Math.round(e.triggerAt * 100), Math.round(e.endAt * 100), e.triggered ? 1 : 0, e.fromX === undefined ? null : r1(e.fromX), e.fromY === undefined ? null : r1(e.fromY)];
    default: return null;
  }
}
const KINDS = ['', 'champ', 'minion', 'monster', 'tower', 'nexus', 'turret', 'proj', 'area'];
function decodeEntity(a, e, slots) {
  const k = a[0];
  e.kind = KINDS[k];
  e.x = a[2]; e.y = a[3];
  switch (k) {
    case 1: {
      e.hp = a[4]; e.maxHp = a[5]; e.mana = a[6]; e.maxMana = a[7]; e.level = a[8]; e.fx = a[9]; e.shieldAmt = a[10];
      e.facing = a[11] / 100; e.dead = !!a[12]; e.slot = a[13]; e.windup = !!a[14]; e.team = a[15]; e.r = 34;
      const p = slots.get(e.slot);
      if (p) { e.name = p.name; e.champId = p.champId; }
      break;
    }
    case 2: e.hp = a[4]; e.maxHp = a[5]; e.team = a[6]; e.sub = MSUB[a[7]]; e.fx = a[8]; e.facing = a[9] / 10; e.r = MINION_TYPES[e.sub].r; break;
    case 3: e.hp = a[4]; e.maxHp = a[5]; e.sub = a[6]; e.fx = a[7]; e.facing = a[8] / 10; e.aggroId = a[9]; e.team = 2; e.r = MONSTERS[e.sub].r; e.epic = !!MONSTERS[e.sub].epic; break;
    case 4: e.hp = a[4]; e.maxHp = a[5]; e.team = a[6]; e.tier = a[7]; e.dead = !!a[8]; e.r = 68; break;
    case 5: e.hp = a[4]; e.maxHp = a[5]; e.team = a[6]; e.dead = !!a[7]; e.r = 110; break;
    case 6: e.hp = a[4]; e.maxHp = a[5]; e.team = a[6]; e.r = 26; break;
    case 7: e.vx = a[4]; e.vy = a[5]; e.team = a[6]; e.style = a[7]; e.color = a[8]; e.r = a[9]; break;
    case 8: e.radius = a[4]; e.team = a[5]; e.style = a[6]; e.color = a[7]; e.startAt = a[8] / 100; e.triggerAt = a[9] / 100; e.endAt = a[10] / 100; e.triggered = !!a[11]; if (a[12] !== null) { e.fromX = a[12]; e.fromY = a[13]; } break;
    default: break;
  }
}

// ------------------------------------------------------------ "mundos" que o ecrã desenha
export class HostWorld {
  constructor(game, slot, spectator = false) {
    this.game = game;
    this.slot = slot;
    this.spectator = spectator;
    this.me = spectator ? null : game.champBySlot(slot);
    this.myTeam = this.me ? this.me.team : 0;
    this.pings = [];
    this.score = game.scoreboard();
    this.scoreAt = 0;
    this._vis = [];
    this.meDetail = null;
  }
  get time() { return this.game.time; }
  get winner() { return this.game.winner; }
  update(alpha) {
    const team = this.myTeam, out = [];
    for (const e of this.game.entities) {
      if (e.removed) continue;
      e.rx = e.px + (e.x - e.px) * alpha;
      e.ry = e.py + (e.y - e.py) * alpha;
      if (this.spectator || e.team === team || e.vis[team]) out.push(e);
    }
    this._vis = out;
    if (this.me) this.meDetail = this.game.champDetail(this.me);
    const now = performance.now();
    if (now - this.scoreAt > 400) { this.score = this.game.scoreboard(); this.scoreAt = now; }
  }
  visibleEntities() { return this._vis; }
}

export class ClientWorld {
  constructor(start) {
    this.slots = new Map(start.players.map((p) => [p.slot, p]));
    this.mySlot = start.slot;
    this.myTeam = this.slots.get(start.slot).team;
    this.ents = new Map();
    this.list = [];
    this.me = null;
    this.meDetail = null;
    this.score = null;
    this.winner = -1;
    this.pings = [];
    this.lastSnapAt = 0;
    this.snapInt = 100;
    this.serverTime = 0;
    this.recvAt = performance.now();
    this.pred = null;
    this.lastUpdate = performance.now();
  }
  // ---- previsão local do movimento do meu campeão
  predictMove(x, y) {
    const me = this.me;
    if (!me || me.dead) return;
    if (!this.nav) this.nav = new NavGrid(MAP_SIZE, 50, WALLS, 32);
    const sx = this.pred && !this.pred.done ? this.pred.x : me.rx, sy = this.pred && !this.pred.done ? this.pred.y : me.ry;
    this.pred = { x: sx, y: sy, path: this.nav.findPath(sx, sy, x, y), done: false, doneAt: 0, blendAt: 0 };
  }
  cancelPredict() { this.pred = null; }
  get time() { return this.serverTime + Math.min(0.5, (performance.now() - this.recvAt) / 1000); }
  applySnapshot(s) {
    const now = performance.now();
    if (s.ts < this.serverTime) return; // chegou fora de ordem: já temos uma mais recente
    if (this.lastSnapAt) this.snapInt = this.snapInt * 0.85 + Math.max(40, Math.min(250, now - this.lastSnapAt)) * 0.15;
    this.lastSnapAt = now;
    this.serverTime = s.ts; this.recvAt = now;
    const seen = new Set();
    for (const a of s.e) {
      const id = a[1];
      seen.add(id);
      let e = this.ents.get(id);
      const isNew = !e;
      if (!e) { e = { id }; this.ents.set(id, e); }
      decodeEntity(a, e, this.slots);
      if (isNew) { e.rx = e.x; e.ry = e.y; e.ox = e.x; e.oy = e.y; }
      else {
        e.ox = e.rx; e.oy = e.ry;
        if (Math.hypot(e.x - e.rx, e.y - e.ry) > 450) { e.ox = e.x; e.oy = e.y; e.rx = e.x; e.ry = e.y; }
      }
      e.t0 = now;
      if (e.kind === 'champ' && e.slot === this.mySlot) this.me = e;
    }
    for (const id of this.ents.keys()) if (!seen.has(id)) this.ents.delete(id);
    this.list = [...this.ents.values()];
    if (s.me) this.meDetail = s.me;
    if (s.w !== undefined && s.w >= 0) this.winner = s.w;
  }
  update() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastUpdate) / 1000);
    this.lastUpdate = now;
    for (const e of this.list) {
      if (e.kind === 'proj') {
        const dt = Math.min(0.25, (now - e.t0) / 1000);
        e.rx = e.x + (e.vx || 0) * dt; e.ry = e.y + (e.vy || 0) * dt;
      } else if (e.kind === 'tower' || e.kind === 'nexus') { e.rx = e.x; e.ry = e.y; }
      else {
        const k = Math.min(1.15, (now - e.t0) / this.snapInt);
        e.rx = e.ox + (e.x - e.ox) * k; e.ry = e.oy + (e.y - e.oy) * k;
      }
    }
    this.applyPrediction(now, dt);
  }
  applyPrediction(now, dt) {
    const p = this.pred, me = this.me;
    if (!p || !me) return;
    const blocked = me.dead || (me.fx & (FX.STUN | FX.ROOT | FX.KNOCKUP | FX.DASH | FX.RECALL));
    // se o anfitrião discordar muito (salto, empurrão, morte...), confiar no anfitrião
    if (blocked || Math.hypot(me.x - p.x, me.y - p.y) > 320) { this.pred = null; return; }
    if (!p.done) {
      let step = ((this.meDetail && this.meDetail.st && this.meDetail.st.ms) || 340) * dt;
      while (step > 0 && p.path.length) {
        const w = p.path[0];
        const dx = w.x - p.x, dy = w.y - p.y, d = Math.hypot(dx, dy);
        if (d > 0.5) me.facing = Math.atan2(dy, dx);
        if (d <= step) { p.x = w.x; p.y = w.y; step -= d; p.path.shift(); }
        else { p.x += (dx / d) * step; p.y += (dy / d) * step; step = 0; }
      }
      if (!p.path.length) { p.done = true; p.doneAt = now; }
      me.rx = p.x; me.ry = p.y;
      return;
    }
    // chegou: esperar que o anfitrião também chegue e depois devolver o controlo suavemente
    const sx = me.rx, sy = me.ry;
    if (!p.blendAt && (Math.hypot(sx - p.x, sy - p.y) < 30 || now - p.doneAt > 900)) p.blendAt = now;
    if (p.blendAt) {
      const k = Math.min(1, (now - p.blendAt) / 200);
      me.rx = p.x + (sx - p.x) * k; me.ry = p.y + (sy - p.y) * k;
      if (k >= 1) this.pred = null;
    } else { me.rx = p.x; me.ry = p.y; }
  }
  visibleEntities() { return this.list; }
}

// ------------------------------------------------------------ fotografia por equipa
export function buildTeamSnapshot(game, team) {
  const out = [];
  for (const e of game.entities) {
    if (e.removed) continue;
    if (e.team !== team && !e.vis[team]) continue;
    const a = encodeEntity(e);
    if (a) out.push(a);
  }
  return out;
}
export function eventForTeam(game, ev, team) {
  switch (ev.t) {
    case 'kill': case 'ann': case 'win': case 'tower': case 'chat': return true;
    case 'atk': return false;
    case 'cast': { const c = game.byId.get(ev.id); return !!c && (c.team === team || !!c.vis[team]); }
    case 'lvl': case 'gold': case 'buy': { const c = game.byId.get(ev.id); return !!c && c.team === team; }
    case 'dmg': { const s = game.byId.get(ev.s), d = game.byId.get(ev.d); return (s && s.team === team) || (d && d.team === team); }
    default: return ev.x === undefined || game.posVisible(team, ev.x, ev.y);
  }
}
