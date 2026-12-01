// =============================================================
//  Campeões de pé: esqueleto 2D animado + roupas, cabeças e armas
//  configuráveis (dados em champions.js -> rig)
// =============================================================
import { FX } from './sim.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const lerp = (u, v, k) => u + (v - u) * k;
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

// poses de repouso por arma: [ombro, cotovelo, arma] em graus (0 = para baixo, + = para a frente)
const POSE = {
  blade: { f: [32, 78, 112], b: [-28, 2, -158] },
  axe: { f: [38, 92, 160], b: [-22, 20, 0] },
  pistol: { f: [48, 86, 92], b: [-6, 64, 96] },
  claw: { f: [35, 82, 112], b: [-30, -2, -135] },
  staff: { f: [26, 72, 180], b: [-22, 12, 0] },
  wrench: { f: [30, 72, 152], b: [-20, 18, 0] },
  shield: { f: [52, 88, 90], b: [-24, 14, 0] },
  fan: { f: [42, 92, 105], b: [-32, -8, -118] },
  wand: { f: [42, 90, 138], b: [-40, -70, 0] },
  branch: { f: [36, 84, 150], b: [-24, 10, 0] },
};
const AIM = new Set(['pistol', 'wand', 'staff']);

export function heroScale(def) { return 1.18 * ((def.rig && def.rig.scale) || 1); }

export function drawHeroModel(r, ctx, e, def, x, fy, ghost) {
  const R = def.rig, t = r.time;
  const a = r.animOf(e.id);
  if (!ghost) {
    if (a.px === null) { a.px = x; a.py = fy; }
    const d = Math.hypot(x - a.px, fy - a.py);
    a.px = x; a.py = fy;
    const dt = Math.max(1 / 240, r.lastDt);
    a.speed += (Math.min(d / dt, 900) - a.speed) * Math.min(1, dt * 12);
    a.phase += Math.min(d, 60) * 0.075;
    const w = !!e.windup;
    if (w && !a.lastW) { a.atkT = t; a.slashed = false; }
    a.lastW = w;
  }
  const fx = e.fx || 0;
  const moving = a.speed > 40 && !(fx & (FX.STUN | FX.ROOT | FX.KNOCKUP));
  const flip = Math.cos(e.facing || 0) < 0;
  const ph = a.phase, sw = moving ? Math.sin(ph) : 0;
  const bob = moving ? -Math.abs(Math.sin(ph)) * 3.2 : Math.sin(t * 2.2 + e.id) * 1.2;
  const lean = fx & FX.DASH ? 0.3 : moving ? 0.07 : 0;
  const bulk = R.bulk || 1;
  const sc = heroScale(def);
  const W = R.front || 'none', WB = R.back || 'none';
  const base = POSE[W] || POSE.blade;
  let [f1, f2, fs] = base.f, [b1, b2, bs] = base.b;
  if (moving) { f1 -= sw * 22; f2 -= sw * 16; b1 += sw * 22; b2 += sw * 12; }
  // ataque
  const ap = (t - a.atkT) / 0.32;
  let recoil = 0;
  if (ap >= 0 && ap < 1) {
    if (AIM.has(W)) {
      const k = ap < 0.25 ? ap / 0.25 : Math.max(0, 1 - (ap - 0.25) / 0.75);
      f1 = lerp(f1, 84, k); f2 = lerp(f2, 88, k); fs = lerp(fs, 90, k);
      if (WB === 'pistol') { b1 = lerp(b1, 70, k * 0.8); b2 = lerp(b2, 86, k * 0.8); bs = lerp(bs, 90, k * 0.8); }
      if (ap > 0.25 && ap < 0.45) recoil = (0.45 - ap) * 45;
      f2 -= recoil;
    } else if (W === 'shield') {
      const k = Math.sin(ap * Math.PI);
      f1 = lerp(f1, 96, k); f2 = lerp(f2, 96, k);
    } else if (ap < 0.4) {
      const k = ap / 0.4; f1 = lerp(f1, 160, k); f2 = lerp(f2, 175, k); fs = lerp(fs, 215, k);
    } else {
      const k = 1 - Math.pow(1 - (ap - 0.4) / 0.6, 3); f1 = lerp(160, 70, k); f2 = lerp(175, 80, k); fs = lerp(215, 45, k);
      if (WB === 'claw' || WB === 'fan' || WB === 'blade') { b1 = lerp(b1, 60, k * 0.7); bs = lerp(bs, 40, k * 0.7); }
    }
  }
  // lançar habilidade: braços para cima
  const cp = (t - a.castT) / 0.5;
  let glow = 0.55 + 0.35 * Math.sin(t * 4 + e.id);
  if (cp >= 0 && cp < 1) {
    const k = Math.sin(Math.min(1, cp * 1.6) * Math.PI * 0.5) * (cp < 0.7 ? 1 : (1 - cp) / 0.3);
    f1 = lerp(f1, 168, k); f2 = lerp(f2, 178, k); fs = lerp(fs, AIM.has(W) || W === 'branch' || W === 'axe' ? 180 : 182, k);
    b1 = lerp(b1, -168, k); b2 = lerp(b2, -178, k); bs = lerp(bs, -182, k);
    glow += k * 1.2;
  }

  ctx.save();
  if (ghost === true) ctx.globalAlpha *= 0.55;
  ctx.translate(x, fy);
  ctx.scale(flip ? -sc : sc, sc);
  ctx.rotate(lean);
  ctx.translate(0, bob);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const glowCol = R.glowColor || R.weaponColor || '#ffffff';
  if (glow > 1.1 && !ghost) {
    const g = ctx.createRadialGradient(0, -60, 10, 0, -60, 90);
    g.addColorStop(0, rgba(glowCol, 0.35 * (glow - 1))); g.addColorStop(1, rgba(glowCol, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -60, 90, 0, TAU); ctx.fill();
  }
  const tips = [];
  let frontTip = null;
  const shX = 13 * bulk, sway = moving ? Math.sin(ph) * 3 : Math.sin(t * 1.6 + e.id) * 1;
  const armW = 11 * Math.min(1.3, bulk);

  const arm = (sx, sy, d1, d2, ds, front, weapon) => {
    const r1 = d1 * DEG, r2 = d2 * DEG, rs = ds * DEG;
    const ex = sx + Math.sin(r1) * 17, ey = sy + Math.cos(r1) * 17;
    const hx = ex + Math.sin(r2) * 16, hy = ey + Math.cos(r2) * 16;
    const behindHand = weapon === 'shield' ? false : true;
    if (behindHand) { const tp = drawWeapon(r, ctx, weapon, hx, hy, rs, R, glow, front); if (tp) { tips.push(tp); if (front) frontTip = tp; } }
    ctx.strokeStyle = front ? R.sleeve || R.top : shade(R.sleeve || R.top, -0.3); ctx.lineWidth = armW + 1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = front ? R.forearm || R.sleeve || R.top : shade(R.forearm || R.sleeve || R.top, -0.35); ctx.lineWidth = armW - 1;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    if (R.armLeaves) { ctx.fillStyle = front ? '#4c9a2a' : '#2f6b1c'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, TAU); ctx.fill(); }
    if (R.trim && R.forearm) {
      ctx.strokeStyle = R.trim; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(lerp(ex, hx, 0.45) - 3, lerp(ey, hy, 0.45)); ctx.lineTo(lerp(ex, hx, 0.45) + 3, lerp(ey, hy, 0.45)); ctx.stroke();
    }
    ctx.fillStyle = front ? R.glove || R.skin : shade(R.glove || R.skin, -0.3);
    ctx.beginPath(); ctx.arc(hx, hy, 5.5 * Math.min(1.2, bulk), 0, TAU); ctx.fill();
    if (!behindHand) { const tp = drawWeapon(r, ctx, weapon, hx, hy, rs, R, glow, front); if (tp && front) frontTip = tp; }
    if (weapon === 'none' && R.handSpark && !front) { ctx.fillStyle = rgba(R.handSpark, 0.5 + 0.4 * Math.sin(t * 6)); ctx.beginPath(); ctx.arc(hx, hy - 6, 4, 0, TAU); ctx.fill(); }
  };
  const leg = (hx, ang, front) => {
    const L = 21;
    const kx = hx + Math.sin(ang) * L, ky = -40 + Math.cos(ang) * L;
    const bend = moving ? Math.max(0, Math.sin(ph + (front ? Math.PI : 0))) * 0.7 : 0.06;
    const a2 = ang - bend;
    const fx2 = kx + Math.sin(a2) * L, fy2 = ky + Math.cos(a2) * L;
    ctx.strokeStyle = front ? R.pants : shade(R.pants, -0.3); ctx.lineWidth = 12 * Math.min(1.3, bulk);
    ctx.beginPath(); ctx.moveTo(hx, -40); ctx.lineTo(kx, ky); ctx.lineTo(fx2, fy2); ctx.stroke();
    ctx.fillStyle = front ? R.boots : shade(R.boots, -0.35);
    ctx.beginPath(); ctx.ellipse(fx2 + 3.5, fy2 - 1.5, 8.5 * Math.min(1.25, bulk), 5.2, 0, 0, TAU); ctx.fill();
    if (R.roots) { ctx.strokeStyle = front ? R.boots : shade(R.boots, -0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx2 - 4, fy2); ctx.lineTo(fx2 - 12, fy2 + 3); ctx.moveTo(fx2 + 8, fy2); ctx.lineTo(fx2 + 15, fy2 + 3); ctx.stroke(); }
  };

  // ---- capa (atrás de tudo)
  if (R.cape) drawCape(ctx, R, sway, moving, t, e);
  // ---- braço de trás
  arm(-12 * bulk, -74, b1, b2, bs, false, WB);
  drawPauldron(ctx, R, -12 * bulk, -76, false);
  // ---- pernas
  leg(-4 * bulk, -sw * 0.5, false);
  leg(4 * bulk, sw * 0.5, true);
  // ---- saia/manto
  drawSkirt(ctx, R, bulk, sway, t);
  // ---- tronco
  const tw = 19 * bulk, hw = 16 * bulk;
  const tg = ctx.createLinearGradient(-tw, -84, tw, -44);
  tg.addColorStop(0, shade(R.top, 0.2)); tg.addColorStop(1, shade(R.top, -0.12));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-tw, -82); ctx.quadraticCurveTo(0, -88, tw, -82);
  ctx.lineTo(hw, -44); ctx.lineTo(-hw, -44); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.3; ctx.stroke();
  drawChest(ctx, R, bulk, t);
  if (R.belt) {
    ctx.fillStyle = R.belt; ctx.fillRect(-hw - 1, -49, (hw + 1) * 2, 6.5);
    ctx.fillStyle = R.buckle || R.steel || '#c9a227'; ctx.fillRect(1, -49.5, 8, 7.5);
  }
  // ---- cabeça
  drawHead(r, ctx, R, def, t, e, moving);
  // ---- frente
  drawPauldron(ctx, R, shX, -76, true);
  arm(shX, -74, f1, f2, fs, true, W);
  ctx.restore();

  if (ghost === false) {
    const sgn = flip ? -1 : 1;
    const toWorld = (p) => ({ x: x + sgn * p[0] * sc, y: fy + (bob + p[1]) * sc });
    if (R.sparks && Math.random() < 0.22 && tips.length) {
      const w = toWorld(tips[(Math.random() * tips.length) | 0]);
      r.addP({ x: w.x, y: w.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90, life: 0.25, max: 0.25, size: 3.5, color: R.sparks, add: true, drag: 2 });
    }
    if (!a.slashed) {
      if (AIM.has(W) && ap > 0.25 && frontTip) {
        a.slashed = true;
        const w = toWorld(frontTip);
        r.addP({ type: 'flash', x: w.x, y: w.y, r: W === 'pistol' ? 34 : 26, life: 0.12, max: 0.12, color: R.glowColor || '#ffd166' });
      } else if (!AIM.has(W) && ap > 0.5) {
        a.slashed = true;
        r.addP({ type: 'spin', x: x + sgn * 30, y: fy - 50, r: 60, life: 0.2, max: 0.2, color: R.glowColor || '#ffffff' });
      }
    }
  }
}

// ------------------------------------------------------------ peças
function drawPauldron(ctx, R, px, py, front) {
  const type = R.pauldron || 'none';
  if (type === 'none') return;
  if (type === 'steel') {
    const g = ctx.createLinearGradient(px - 12, py - 10, px + 12, py + 10);
    g.addColorStop(0, shade(R.steel, front ? 0.35 : 0)); g.addColorStop(1, shade(R.steel, front ? -0.25 : -0.5));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(px, py, 15 * (R.bulk || 1), 11.5, -0.25, 0, TAU); ctx.fill();
    ctx.strokeStyle = R.trim || '#c9a227'; ctx.lineWidth = 2.6; ctx.stroke();
    if (R.rune) { ctx.fillStyle = R.rune; ctx.beginPath(); ctx.arc(px + 1, py - 1, 2.6, 0, TAU); ctx.fill(); }
  } else if (type === 'fur') {
    ctx.fillStyle = front ? R.fur : shade(R.fur, -0.3);
    for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.6; ctx.beginPath(); ctx.arc(px + Math.cos(a) * 8, py + Math.sin(a) * 6, 7, 0, TAU); ctx.fill(); }
    ctx.fillStyle = front ? shade(R.fur, 0.25) : shade(R.fur, -0.1);
    ctx.beginPath(); ctx.arc(px, py - 2, 6, 0, TAU); ctx.fill();
  } else if (type === 'leaf') {
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = i % 2 ? (front ? '#3f8f2a' : '#2a611c') : (front ? '#58b33a' : '#357a24');
      ctx.beginPath(); ctx.ellipse(px - 6 + i * 4, py - 2 + (i % 2) * 3, 8, 5, -0.6 + i * 0.4, 0, TAU); ctx.fill();
    }
  } else if (type === 'puff') {
    ctx.fillStyle = front ? R.top2 || R.top : shade(R.top2 || R.top, -0.3);
    ctx.beginPath(); ctx.ellipse(px, py + 1, 10, 8, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = R.trim || '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  } else if (type === 'cloth') {
    ctx.fillStyle = front ? R.top2 || R.top : shade(R.top2 || R.top, -0.3);
    ctx.beginPath(); ctx.ellipse(px, py, 11, 8.5, -0.2, 0, TAU); ctx.fill();
  }
}
function drawCape(ctx, R, sway, moving, t, e) {
  const wind = moving ? 10 : 3 + Math.sin(t * 1.3 + e.id) * 2;
  ctx.fillStyle = shade(R.cape, -0.15);
  ctx.beginPath();
  ctx.moveTo(-14, -84); ctx.lineTo(10, -84);
  ctx.quadraticCurveTo(0, -50, -10 - wind * 0.6 + sway, -10);
  if (R.capeEdge === 'feathers') {
    for (let i = 0; i < 6; i++) ctx.lineTo(-14 - wind - i * 4 + sway, -10 - (i % 2 ? 8 : 0) - i * 3);
  } else {
    ctx.quadraticCurveTo(-24 - wind + sway, -8, -34 - wind * 1.4 + sway, -18);
  }
  ctx.lineTo(-20 - wind * 0.4, -60);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2; ctx.stroke();
}
function drawSkirt(ctx, R, bulk, sway, t) {
  const type = R.skirt || 'none';
  const col = R.skirtColor || R.top;
  const hw = 16 * bulk;
  ctx.fillStyle = shade(col, -0.08);
  ctx.beginPath();
  switch (type) {
    case 'robe':
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(hw + 1, -46); ctx.lineTo(hw + 7 + sway, -13);
      for (let i = 0; i <= 8; i++) ctx.lineTo(hw + 7 + sway - (i * (hw * 2 + 14)) / 8, -13 + (i % 2 ? -6 : 0));
      break;
    case 'longrobe':
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(hw + 1, -46);
      ctx.quadraticCurveTo(hw + 6, -20, hw + 9 + sway, -4);
      ctx.quadraticCurveTo(0 + sway, 0, -hw - 9 + sway, -4);
      ctx.quadraticCurveTo(-hw - 6, -20, -hw - 1, -46);
      break;
    case 'dress':
      ctx.moveTo(-hw, -46); ctx.lineTo(hw, -46); ctx.lineTo(hw + 13 + sway, -18);
      for (let i = 0; i <= 6; i++) ctx.quadraticCurveTo(hw + 13 + sway - (i + 0.5) * ((hw + 13) * 2 / 7), -12, hw + 13 + sway - (i + 1) * ((hw + 13) * 2 / 7), -18);
      break;
    case 'coat':
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(-2, -46); ctx.lineTo(-6 + sway, -12); ctx.lineTo(-hw - 8 + sway * 1.5, -14);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3, -46); ctx.lineTo(hw + 1, -46); ctx.lineTo(hw + 5 + sway, -16); ctx.lineTo(5 + sway, -14);
      break;
    case 'kilt':
      ctx.fillStyle = R.fur || col;
      ctx.moveTo(-hw - 1, -47); ctx.lineTo(hw + 1, -47);
      for (let i = 0; i <= 7; i++) ctx.lineTo(hw + 3 - (i * (hw * 2 + 6)) / 7, -30 + (i % 2 ? -5 : 2) + sway * 0.3);
      break;
    case 'plates':
      for (let i = -1; i <= 1; i++) {
        ctx.fillStyle = i === 0 ? shade(R.steel, 0.1) : shade(R.steel, -0.15);
        ctx.fillRect(i * 11 - 6, -47, 12, 19);
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.2; ctx.strokeRect(i * 11 - 6, -47, 12, 19);
      }
      return;
    case 'feathers':
      ctx.fillStyle = R.cape || col;
      ctx.moveTo(-hw - 1, -47); ctx.lineTo(hw + 1, -47);
      for (let i = 0; i <= 6; i++) { const xx = hw + 2 - (i * (hw * 2 + 4)) / 6; ctx.lineTo(xx + 3, -32); ctx.lineTo(xx, -24 + (i % 2) * 4 + sway * 0.4); }
      break;
    case 'flow':
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(hw + 1, -46);
      ctx.quadraticCurveTo(hw + 4, -24, hw + 2 + sway, -8);
      ctx.quadraticCurveTo(-4 + sway, -4, -hw - 18 + sway * 2 - Math.sin(t * 3) * 3, -12);
      ctx.quadraticCurveTo(-hw - 6, -30, -hw - 1, -46);
      break;
    default:
      ctx.fillStyle = R.pants;
      ctx.fillRect(-hw, -47, hw * 2, 9);
      return;
  }
  ctx.closePath(); ctx.fill();
  if (R.skirtTrim) { ctx.strokeStyle = R.skirtTrim; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawChest(ctx, R, bulk, t) {
  switch (R.chest) {
    case 'gem': {
      const eg = ctx.createRadialGradient(5, -65, 1, 5, -65, 15);
      eg.addColorStop(0, rgba(R.emblem, 0.9)); eg.addColorStop(1, rgba(R.emblem, 0));
      ctx.fillStyle = eg; ctx.beginPath(); ctx.arc(5, -65, 15, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(R.emblem, 0.3); ctx.beginPath(); ctx.arc(5, -65, 4.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(R.emblem, -0.3); ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = '#8d99a6'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-1, -82); ctx.lineTo(-3, -70); ctx.moveTo(5, -82); ctx.lineTo(7, -72); ctx.stroke();
      break;
    }
    case 'heart':
      ctx.fillStyle = R.emblem;
      heart(ctx, 5, -66, 6 + Math.sin(t * 3) * 0.6);
      ctx.strokeStyle = R.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, -84); ctx.lineTo(4, -46); ctx.stroke();
      break;
    case 'star':
      ctx.fillStyle = R.emblem; star(ctx, 5, -66, 6.5, 2.8); ctx.fill();
      ctx.strokeStyle = R.trim; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-14, -60); ctx.quadraticCurveTo(5, -54, 15, -60); ctx.stroke();
      break;
    case 'straps':
      ctx.fillStyle = R.top2;
      ctx.fillRect(-12 * bulk, -64, 25 * bulk, 18);
      ctx.strokeStyle = R.top2; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-9, -63); ctx.lineTo(-11, -84); ctx.moveTo(10, -63); ctx.lineTo(12, -84); ctx.stroke();
      ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-9, -63, 2, 0, TAU); ctx.arc(10, -63, 2, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.2; ctx.strokeRect(-5, -60, 10, 7);
      break;
    case 'scarf':
      ctx.fillStyle = R.top2;
      ctx.beginPath(); ctx.ellipse(2, -82, 14, 5, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-6, -80); ctx.lineTo(-14, -64 + Math.sin(t * 4) * 2); ctx.lineTo(-8, -64); ctx.lineTo(-2, -78); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(4, -78); ctx.lineTo(5, -46); ctx.stroke();
      ctx.fillStyle = '#ffd166'; for (const yy of [-70, -60, -52]) { ctx.beginPath(); ctx.arc(7, yy, 1.6, 0, TAU); ctx.fill(); }
      break;
    case 'plate': {
      const g = ctx.createLinearGradient(-14, -82, 14, -50);
      g.addColorStop(0, shade(R.steel, 0.3)); g.addColorStop(1, shade(R.steel, -0.3));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-15 * bulk, -80); ctx.quadraticCurveTo(0, -86, 15 * bulk, -80); ctx.lineTo(12 * bulk, -52); ctx.quadraticCurveTo(0, -47, -12 * bulk, -52); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = R.trim; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#e9ecef'; for (const [xx, yy] of [[-9, -76], [9, -76], [-7, -56], [7, -56]]) { ctx.beginPath(); ctx.arc(xx, yy, 1.5, 0, TAU); ctx.fill(); }
      break;
    }
    case 'fur':
      ctx.strokeStyle = R.belt || '#5a3a22'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-14 * bulk, -82); ctx.lineTo(14 * bulk, -50); ctx.stroke();
      ctx.fillStyle = R.fur;
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(-14 + i * 5.5, -83 + (i % 2) * 2, 5, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-6, -70); ctx.quadraticCurveTo(-2, -66, -6, -62); ctx.moveTo(8, -70); ctx.quadraticCurveTo(4, -66, 8, -62); ctx.stroke();
      break;
    case 'bark':
      ctx.strokeStyle = 'rgba(40,25,10,0.55)'; ctx.lineWidth = 1.6;
      for (const xx of [-10, -3, 4, 11]) { ctx.beginPath(); ctx.moveTo(xx, -82); ctx.quadraticCurveTo(xx + 3, -64, xx - 1, -46); ctx.stroke(); }
      ctx.fillStyle = '#5c8d2f'; ctx.beginPath(); ctx.ellipse(-4, -80, 9, 4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(9, -79, 7, 3.5, 0, 0, TAU); ctx.fill();
      break;
    case 'feather':
      ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1.5;
      for (const yy of [-76, -68, -60, -52]) { ctx.beginPath(); ctx.moveTo(-10, yy - 4); ctx.lineTo(3, yy); ctx.lineTo(14, yy - 4); ctx.stroke(); }
      break;
    case 'sash':
      ctx.strokeStyle = R.top2; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(-14, -82); ctx.lineTo(15, -50); ctx.stroke();
      ctx.fillStyle = R.top2; ctx.beginPath(); ctx.ellipse(2, -84, 13, 4, 0, 0, TAU); ctx.fill();
      break;
    default: break;
  }
}
function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.9);
  ctx.bezierCurveTo(x - s * 1.6, y - s * 0.2, x - s * 0.6, y - s * 1.3, x, y - s * 0.4);
  ctx.bezierCurveTo(x + s * 0.6, y - s * 1.3, x + s * 1.6, y - s * 0.2, x, y + s * 0.9);
  ctx.fill();
}
function star(ctx, x, y, ro, ri) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? ri : ro;
    ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

// ------------------------------------------------------------ cabeças
function drawHead(r, ctx, R, def, t, e, moving) {
  const hx = 3, hy = -99;
  if (R.head === 'face') {
    if (R.hood) {
      ctx.fillStyle = R.hood;
      ctx.beginPath(); ctx.ellipse(-1, -96, 19.5, 21, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, -86); ctx.quadraticCurveTo(-2, -76, 19, -84); ctx.lineTo(14, -92); ctx.lineTo(-14, -92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(R.hood, 0.25); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(-1, -96, 19.5, 21, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    }
    const img = r.faces[def.id];
    if (img && img.complete && img.naturalWidth) {
      const w = 32, h = w * (img.naturalHeight / img.naturalWidth);
      ctx.drawImage(img, hx - w / 2, -99 - h / 2, w, h);
    } else { ctx.fillStyle = R.skin; ctx.beginPath(); ctx.ellipse(hx, hy, 14, 17, 0, 0, TAU); ctx.fill(); }
    return;
  }
  if (R.head === 'eagle') { eagleHead(ctx, R, t, e); return; }
  if (R.head === 'tree') { treeHead(ctx, R, t, e); return; }
  // ---- cabeça humana desenhada
  const skin = R.skin;
  // cabelo de trás
  if (R.hairStyle === 'long') {
    ctx.fillStyle = shade(R.hair, -0.15);
    ctx.beginPath(); ctx.moveTo(-10, -108); ctx.quadraticCurveTo(-16, -90, -12, -76); ctx.lineTo(4, -78); ctx.lineTo(2, -104); ctx.closePath(); ctx.fill();
  } else if (R.hairStyle === 'ponytail') {
    const s = Math.sin(t * 3 + e.id) * 3 + (moving ? 6 : 0);
    ctx.strokeStyle = shade(R.hair, -0.1); ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(-8, -108); ctx.quadraticCurveTo(-22 - s, -104, -26 - s, -88); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-26 - s, -88); ctx.lineTo(-27 - s * 1.2, -80); ctx.stroke();
  }
  // pescoço e cabeça
  ctx.fillStyle = shade(skin, -0.18); ctx.fillRect(-2, -88, 9, 7);
  const g = ctx.createRadialGradient(hx + 2, hy - 5, 2, hx, hy, 17);
  g.addColorStop(0, shade(skin, 0.18)); g.addColorStop(1, shade(skin, -0.12));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(hx, hy, 13.5, 15.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = shade(skin, -0.1); ctx.beginPath(); ctx.ellipse(-7, -98, 3.2, 4.2, 0, 0, TAU); ctx.fill();
  // barba (antes da boca)
  if (R.beard) {
    ctx.fillStyle = R.beard;
    ctx.beginPath(); ctx.moveTo(-6, -98); ctx.quadraticCurveTo(-6, -84, 6, -82); ctx.quadraticCurveTo(16, -84, 16, -96); ctx.quadraticCurveTo(10, -90, 4, -92); ctx.quadraticCurveTo(-2, -92, -6, -98); ctx.fill();
  }
  // olhos
  const blink = Math.sin(t * 0.9 + e.id * 3) > 0.985;
  for (const ex of [4.5, 11]) {
    if (blink) { ctx.strokeStyle = '#2b1d14'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(ex - 2.4, -101); ctx.lineTo(ex + 2.4, -101); ctx.stroke(); continue; }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(ex, -101, 2.6, 3, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = R.eyes || '#3b2a1e'; ctx.beginPath(); ctx.arc(ex + 0.8, -100.8, 1.7, 0, TAU); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ex + 1.3, -101.6, 0.6, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = shade(R.hair, -0.2); ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(2.2, -105.5); ctx.lineTo(7, -105); ctx.moveTo(9, -105); ctx.lineTo(13.5, -105.5); ctx.stroke();
  // nariz e boca
  ctx.strokeStyle = shade(skin, -0.3); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(14, -100); ctx.lineTo(15.5, -96); ctx.lineTo(13, -95.5); ctx.stroke();
  ctx.strokeStyle = '#7a2f2a'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(9.5, -94, 3.3, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  if (R.blush) { ctx.fillStyle = 'rgba(255,120,150,0.35)'; ctx.beginPath(); ctx.arc(2, -96, 2.6, 0, TAU); ctx.arc(14, -96, 2.2, 0, TAU); ctx.fill(); }
  // cabelo de cima
  ctx.fillStyle = R.hair;
  switch (R.hairStyle) {
    case 'bald':
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.beginPath(); ctx.ellipse(0, -110, 5, 2.5, -0.3, 0, TAU); ctx.fill();
      break;
    case 'spiky':
      ctx.beginPath(); ctx.moveTo(-11, -100);
      for (let i = 0; i < 6; i++) { ctx.lineTo(-9 + i * 4.5, -119 + (i % 2) * 6); ctx.lineTo(-7 + i * 4.5, -110); }
      ctx.lineTo(16, -104); ctx.quadraticCurveTo(4, -112, -11, -100); ctx.fill();
      break;
    case 'curly':
      for (const [cx, cy, cr] of [[-6, -108, 6], [1, -112, 6.5], [8, -112, 6], [14, -108, 5], [-10, -101, 5], [-8, -94, 4]]) { ctx.beginPath(); ctx.arc(cx, cy, cr, 0, TAU); ctx.fill(); }
      break;
    case 'long':
    case 'ponytail':
      ctx.beginPath(); ctx.moveTo(-11, -98); ctx.quadraticCurveTo(-10, -117, 4, -116); ctx.quadraticCurveTo(16, -115, 17, -104); ctx.quadraticCurveTo(8, -109, -2, -106); ctx.quadraticCurveTo(-6, -102, -11, -98); ctx.fill();
      break;
    default: // curto
      ctx.beginPath(); ctx.moveTo(-11, -98); ctx.quadraticCurveTo(-11, -116, 4, -115); ctx.quadraticCurveTo(16, -114, 16, -105); ctx.quadraticCurveTo(6, -108, -3, -106); ctx.quadraticCurveTo(-7, -102, -11, -98); ctx.fill();
  }
  if (R.goggles) {
    ctx.strokeStyle = '#3a3a3a'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(-10, -107); ctx.lineTo(16, -108); ctx.stroke();
    for (const gx of [5, 12]) { ctx.fillStyle = '#6c757d'; ctx.beginPath(); ctx.arc(gx, -108.5, 4, 0, TAU); ctx.fill(); ctx.fillStyle = R.goggles; ctx.beginPath(); ctx.arc(gx, -108.5, 2.6, 0, TAU); ctx.fill(); }
  }
  if (R.hairClip) { ctx.fillStyle = R.hairClip; star(ctx, -3, -112, 5, 2.2); ctx.fill(); }
  // chapéus
  switch (R.hat) {
    case 'cowboy':
      ctx.fillStyle = shade(R.hatColor, -0.15);
      ctx.beginPath(); ctx.ellipse(3, -111, 23, 5.5, -0.05, 0, TAU); ctx.fill();
      ctx.fillStyle = R.hatColor;
      ctx.beginPath(); ctx.moveTo(-9, -111); ctx.quadraticCurveTo(-9, -127, 3, -126); ctx.quadraticCurveTo(15, -127, 14, -111); ctx.closePath(); ctx.fill();
      ctx.fillStyle = R.top2 || '#c9a227'; ctx.fillRect(-9, -115, 23, 3);
      break;
    case 'hardhat':
      ctx.fillStyle = R.hatColor;
      ctx.beginPath(); ctx.ellipse(3, -108, 15.5, 12, 0, Math.PI, TAU); ctx.fill();
      ctx.fillRect(-14, -109, 33, 3.5);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.beginPath(); ctx.ellipse(-1, -115, 5, 2.5, -0.3, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff7b0'; ctx.beginPath(); ctx.arc(15, -111, 2.6, 0, TAU); ctx.fill();
      break;
    case 'helmet': {
      const hg = ctx.createLinearGradient(-12, -120, 16, -96);
      hg.addColorStop(0, shade(R.steel, 0.35)); hg.addColorStop(1, shade(R.steel, -0.3));
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.moveTo(-12, -94); ctx.quadraticCurveTo(-14, -120, 3, -120); ctx.quadraticCurveTo(18, -120, 17, -104); ctx.lineTo(6, -104); ctx.lineTo(6, -96); ctx.lineTo(-2, -92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = R.trim; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = R.plume || '#e63946';
      ctx.beginPath(); ctx.moveTo(0, -120); ctx.quadraticCurveTo(-14 + Math.sin(t * 3) * 2, -132, -22, -116); ctx.quadraticCurveTo(-10, -122, 0, -120); ctx.fill();
      break;
    }
    default: break;
  }
}
function eagleHead(ctx, R, t, e) {
  const hx = 3, hy = -100;
  ctx.fillStyle = shade(R.hair, -0.2);
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-6, -108 + i * 5); ctx.lineTo(-22 - i * 2 - Math.sin(t * 2 + e.id) * 1.5, -114 + i * 7); ctx.lineTo(-6, -103 + i * 5); ctx.fill(); }
  const g = ctx.createRadialGradient(hx + 3, hy - 5, 2, hx, hy, 16);
  g.addColorStop(0, shade(R.hair, 0.45)); g.addColorStop(1, R.hair);
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(hx, hy, 13, 14.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#f4c430';
  ctx.beginPath(); ctx.moveTo(11, -104); ctx.quadraticCurveTo(25, -102, 23, -93); ctx.quadraticCurveTo(21, -90, 18, -94); ctx.lineTo(11, -95); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#3d2c00'; ctx.beginPath(); ctx.moveTo(22, -95); ctx.lineTo(23, -92); ctx.lineTo(20, -93.5); ctx.fill();
  ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.ellipse(7, -104, 3.4, 3, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(7.8, -103.8, 1.7, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#1b3b36'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(2, -109); ctx.lineTo(12, -106); ctx.stroke();
}
function treeHead(ctx, R, t, e) {
  const sway = Math.sin(t * 1.4 + e.id) * 1.5;
  const tg = ctx.createLinearGradient(-9, -112, 15, -86);
  tg.addColorStop(0, shade(R.top, 0.15)); tg.addColorStop(1, shade(R.top, -0.2));
  ctx.fillStyle = tg;
  ctx.beginPath(); ctx.moveTo(-9, -86); ctx.lineTo(-8, -108); ctx.quadraticCurveTo(3, -113, 15, -108); ctx.lineTo(15, -86); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(40,25,10,0.5)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(-4, -108); ctx.lineTo(-3, -88); ctx.moveTo(1, -110); ctx.lineTo(2, -104); ctx.stroke();
  ctx.fillStyle = '#c6ff8a';
  for (const ex of [5, 11]) { ctx.beginPath(); ctx.arc(ex, -100, 2.2, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = 'rgba(30,15,5,0.8)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(8.5, -93, 3, 0.2 * Math.PI, 0.8 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#5c8d2f'; ctx.beginPath(); ctx.ellipse(8, -90, 6, 2.2, 0, 0, TAU); ctx.fill();
  // copa de pinheiro
  const layers = [[-108, 22, '#1f5e2e'], [-118, 18, '#24703a'], [-127, 14, '#2b8a45'], [-135, 9, '#33a352']];
  for (const [yy, w, c] of layers) {
    ctx.fillStyle = c;
    ctx.beginPath(); ctx.moveTo(3 + sway - w, yy + 4); ctx.lineTo(3 + sway * 1.4, yy - 14); ctx.lineTo(3 + sway + w, yy + 4); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.ellipse(12 + sway, -112, 3, 4, 0.3, 0, TAU); ctx.fill();
}

// ------------------------------------------------------------ armas (devolvem a ponta para faíscas)
function drawWeapon(r, ctx, kind, hx, hy, ang, R, glow, front) {
  const dx = Math.sin(ang), dy = Math.cos(ang), px = dy, py = -dx;
  const col = R.weaponColor || '#cccccc';
  const dim = (c) => (front ? c : shade(c.startsWith('#') ? c : '#888888', -0.25));
  switch (kind) {
    case 'blade':
      r.drawBlade(ctx, hx, hy, ang, 62, 10, glow, col);
      return [hx + dx * 50, hy + dy * 50];
    case 'axe': {
      ctx.strokeStyle = dim('#5d4037'); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 14, hy - dy * 14); ctx.lineTo(hx + dx * 54, hy + dy * 54); ctx.stroke();
      const cx = hx + dx * 46, cy = hy + dy * 46;
      ctx.fillStyle = dim(col);
      ctx.beginPath();
      ctx.moveTo(cx - dx * 7, cy - dy * 7);
      ctx.quadraticCurveTo(cx + px * 26 - dx * 12, cy + py * 26 - dy * 12, cx + px * 24 + dx * 14, cy + py * 24 + dy * 14);
      ctx.quadraticCurveTo(cx + px * 14, cy + py * 14, cx + dx * 7, cy + dy * 7);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - dx * 5, cy - dy * 5);
      ctx.quadraticCurveTo(cx - px * 15, cy - py * 15, cx - px * 14 + dx * 7, cy - py * 14 + dy * 7);
      ctx.lineTo(cx + dx * 5, cy + dy * 5);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + px * 24 - dx * 8, cy + py * 24 - dy * 8); ctx.quadraticCurveTo(cx + px * 27, cy + py * 27, cx + px * 23 + dx * 12, cy + py * 23 + dy * 12); ctx.stroke();
      return [cx + px * 22, cy + py * 22];
    }
    case 'pistol': {
      ctx.fillStyle = dim('#5d4037');
      ctx.beginPath(); ctx.moveTo(hx - px * 2, hy - py * 2); ctx.lineTo(hx - px * 2 - dx * 4 + px * -10, hy - py * 2 - dy * 4 + py * -10); ctx.lineTo(hx + px * 3 - dx * 1 + px * -10, hy + py * 3 + py * -10); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dim('#343a40'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hx - dx * 3, hy - dy * 3); ctx.lineTo(hx + dx * 26, hy + dy * 26); ctx.stroke();
      ctx.strokeStyle = dim(col); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(hx + dx * 2, hy + dy * 2); ctx.lineTo(hx + dx * 18, hy + dy * 18); ctx.stroke();
      return [hx + dx * 28, hy + dy * 28];
    }
    case 'claw':
      ctx.strokeStyle = dim(col); ctx.lineWidth = 3;
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath(); ctx.moveTo(hx + px * k * 3.5, hy + py * k * 3.5);
        ctx.quadraticCurveTo(hx + dx * 16 + px * k * 6, hy + dy * 16 + py * k * 6, hx + dx * 28 + px * (k * 7 - 4), hy + dy * 28 + py * (k * 7 - 4));
        ctx.stroke();
      }
      return [hx + dx * 26, hy + dy * 26];
    case 'staff': {
      ctx.strokeStyle = dim('#f1e3c8'); ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 28, hy - dy * 28); ctx.lineTo(hx + dx * 46, hy + dy * 46); ctx.stroke();
      const tx = hx + dx * 52, ty = hy + dy * 52;
      const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, 16);
      g.addColorStop(0, rgba(col, 0.7 * Math.min(1, glow))); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, 16, 0, TAU); ctx.fill();
      ctx.fillStyle = col;
      if (R.staffTop === 'heart') heart(ctx, tx, ty, 6.5); else { ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.fill(); }
      return [tx, ty];
    }
    case 'wrench': {
      ctx.strokeStyle = dim('#adb5bd'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hx - dx * 6, hy - dy * 6); ctx.lineTo(hx + dx * 40, hy + dy * 40); ctx.stroke();
      const tx = hx + dx * 44, ty = hy + dy * 44;
      ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.arc(tx, ty, 8, ang * -1 + Math.PI / 2 + 0.7, ang * -1 + Math.PI / 2 + TAU - 0.7); ctx.stroke();
      ctx.strokeStyle = dim('#e63946'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hx - dx * 6, hy - dy * 6); ctx.lineTo(hx + dx * 8, hy + dy * 8); ctx.stroke();
      return [tx, ty];
    }
    case 'shield': {
      const cx = hx + 6, cy = hy - 2;
      ctx.fillStyle = dim('#5d4037');
      ctx.beginPath(); ctx.ellipse(cx, cy, 12, 24, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = dim(R.steel || '#adb5bd'); ctx.lineWidth = 3.5; ctx.stroke();
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + r.time * (R.spin || 0); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 21); ctx.stroke(); }
      ctx.fillStyle = dim(R.trim || '#c9a227'); ctx.beginPath(); ctx.ellipse(cx, cy, 4, 6, 0, 0, TAU); ctx.fill();
      return [cx + 10, cy];
    }
    case 'fan': {
      ctx.fillStyle = dim('#f8f9fa');
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.arc(hx, hy, 26, Math.PI / 2 - ang - 0.85, Math.PI / 2 - ang + 0.85); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = dim(col); ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(hx, hy, 26, Math.PI / 2 - ang - 0.85, Math.PI / 2 - ang + 0.85); ctx.stroke();
      ctx.strokeStyle = 'rgba(120,120,140,0.6)'; ctx.lineWidth = 1;
      for (let i = -3; i <= 3; i++) { const a2 = Math.PI / 2 - ang + i * 0.26; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a2) * 25, hy + Math.sin(a2) * 25); ctx.stroke(); }
      return [hx + dx * 24, hy + dy * 24];
    }
    case 'wand': {
      ctx.strokeStyle = dim('#f8f9fa'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx - dx * 4, hy - dy * 4); ctx.lineTo(hx + dx * 24, hy + dy * 24); ctx.stroke();
      const tx = hx + dx * 28, ty = hy + dy * 28;
      const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, 14);
      g.addColorStop(0, rgba(col, 0.8)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, 14, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffe066'; star(ctx, tx, ty, 7.5, 3.2); ctx.fill();
      return [tx, ty];
    }
    case 'branch': {
      ctx.strokeStyle = dim('#6d4c41'); ctx.lineWidth = 7;
      const mx = hx + dx * 22 + px * 4, my = hy + dy * 22 + py * 4;
      ctx.beginPath(); ctx.moveTo(hx - dx * 8, hy - dy * 8); ctx.lineTo(mx, my); ctx.lineTo(hx + dx * 48, hy + dy * 48); ctx.stroke();
      ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(mx + px * 12 + dx * 8, my + py * 12 + dy * 8); ctx.stroke();
      for (const [k, s] of [[0.55, 7], [0.8, 8], [1.0, 9]]) {
        ctx.fillStyle = front ? '#4c9a2a' : '#2f6b1c';
        ctx.beginPath(); ctx.arc(hx + dx * 48 * k - px * 3, hy + dy * 48 * k - py * 3, s, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#8d6e63'; ctx.beginPath(); ctx.ellipse(hx + dx * 50, hy + dy * 50, 4.5, 6, ang, 0, TAU); ctx.fill();
      return [hx + dx * 50, hy + dy * 50];
    }
    default:
      return null;
  }
}
