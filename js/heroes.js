// =============================================================
//  Campeões de pé: esqueleto 2D animado + roupas, cabeças e armas
//  configuráveis (dados em champions.js -> rig)
// =============================================================
import { FX } from './sim.js';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;
const lerp = (u, v, k) => u + (v - u) * k;
function shade(hex, f) {
  if (!hex || hex[0] !== '#') return hex || '#888';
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
  keyboard: { f: [40, 95, 100], b: [-30, -20, 0] },
  sugar: { f: [55, 95, 90], b: [-45, -85, 0] },
  register: { f: [45, 90, 90], b: [-28, 8, 0] },
  turntable: { f: [50, 92, 90], b: [-20, 25, 0] },
  fists: { f: [50, 110, 90], b: [-40, -95, 0] },
  bigglove: { f: [48, 85, 90], b: [-35, -40, 0] },
  bonesickle: { f: [30, 70, 140], b: [-30, -60, -150] },
  bighand: { f: [30, 40, 90], b: [-15, 5, 175] },
  none: { f: [20, 30, 0], b: [-20, -10, 0] },
};
const AIM = new Set(['pistol', 'wand', 'staff', 'sugar', 'fists', 'bighand']);
const HAND_WEAPONS = new Set(['bigglove', 'bighand', 'fists', 'sugar']); // a "arma" é a própria mão

export function heroScale(def) { return 1.18 * ((def.rig && def.rig.scale) || 1); }

export function drawHeroModel(r, ctx, e, def, x, fy, ghost) {
  const R = def.rig, t = r.time;
  const a = r.animOf(e.id);
  if (ghost === false) {
    if (a.px === null) { a.px = x; a.py = fy; }
    const d = Math.hypot(x - a.px, fy - a.py);
    a.px = x; a.py = fy;
    const dt = Math.max(1 / 240, r.lastDt);
    a.speed += (Math.min(d / dt, 900) - a.speed) * Math.min(1, dt * 12);
    a.phase += Math.min(d, 60) * 0.075 / Math.sqrt(R.scale || 1);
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
  if (WB === 'stoneclub') { b1 = -14; b2 = -6; bs = -12; }
  if (WB === 'boneclub') { b1 = -30; b2 = -10; bs = -150; }
  if (moving) { f1 -= sw * 22; f2 -= sw * 16; b1 += sw * 22; b2 += sw * 12; }
  // ataque
  const ap = (t - a.atkT) / 0.32;
  let recoil = 0, kick = 0;
  if (ap >= 0 && ap < 1) {
    if (R.attack === 'kick') {
      kick = ap < 0.35 ? -ap / 0.35 * 0.5 : ap < 0.6 ? lerp(-0.5, 1.3, (ap - 0.35) / 0.25) : lerp(1.3, 0, (ap - 0.6) / 0.4);
    } else if (AIM.has(W)) {
      const k = ap < 0.25 ? ap / 0.25 : Math.max(0, 1 - (ap - 0.25) / 0.75);
      f1 = lerp(f1, 84, k); f2 = lerp(f2, 88, k); fs = lerp(fs, 90, k);
      if (WB === 'pistol') { b1 = lerp(b1, 70, k * 0.8); b2 = lerp(b2, 86, k * 0.8); bs = lerp(bs, 90, k * 0.8); }
      if (ap > 0.25 && ap < 0.45) recoil = (0.45 - ap) * 45;
      f2 -= recoil;
    } else if (W === 'shield' || W === 'bigglove' || W === 'turntable' || W === 'register') {
      const k = Math.sin(ap * Math.PI);
      f1 = lerp(f1, 98, k); f2 = lerp(f2, 96, k);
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
  const LEG = 21 * (R.legScale || 1);
  ctx.translate(0, (21 - LEG) * 2);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const hunch = R.hunch || 0;
  const bend = (fnc) => { // corpo curvado para a frente a partir da anca
    if (!hunch) { fnc(); return; }
    ctx.save(); ctx.translate(0, -44); ctx.rotate(hunch); ctx.translate(0, 44); fnc(); ctx.restore();
  };
  const glowCol = R.glowColor || R.weaponColor || '#ffffff';
  if (glow > 1.1 && ghost !== true) {
    const g = ctx.createRadialGradient(0, -60, 10, 0, -60, 90);
    g.addColorStop(0, rgba(glowCol, 0.35 * (glow - 1))); g.addColorStop(1, rgba(glowCol, 0));
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, -60, 90, 0, TAU); ctx.fill();
  }
  const tips = [];
  let frontTip = null;
  const shX = 13 * bulk, sway = moving ? Math.sin(ph) * 3 : Math.sin(t * 1.6 + e.id) * 1;
  const armW = 11 * Math.min(1.85, bulk);
  const S = { R, t, e, bulk, sway, moving, ph, glow, armW };

  const arm = (sx, sy, d1, d2, ds, front, weapon) => {
    const r1 = d1 * DEG, r2 = d2 * DEG, rs = ds * DEG;
    const L = 17 * Math.min(1.2, Math.sqrt(bulk));
    const ex = sx + Math.sin(r1) * L, ey = sy + Math.cos(r1) * L;
    const hx = ex + Math.sin(r2) * (L - 1), hy = ey + Math.cos(r2) * (L - 1);
    const inHand = HAND_WEAPONS.has(weapon);
    const behind = !inHand && weapon !== 'shield' && weapon !== 'turntable' && weapon !== 'register';
    if (behind) { const tp = drawWeapon(r, ctx, weapon, hx, hy, rs, R, glow, front); if (tp) { tips.push(tp); if (front) frontTip = tp; } }
    const sleeve = R.sleeve || R.top;
    ctx.strokeStyle = front ? sleeve : shade(sleeve, -0.3); ctx.lineWidth = armW + 1;
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
    const fore = R.forearm || sleeve;
    ctx.strokeStyle = front ? fore : shade(fore, -0.35); ctx.lineWidth = armW - 1 + (R.bracerBulk || 0);
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(hx, hy); ctx.stroke();
    drawForearmDetails(ctx, R, ex, ey, hx, hy, front, t);
    if (R.armLeaves) { ctx.fillStyle = front ? '#4c9a2a' : '#2f6b1c'; ctx.beginPath(); ctx.arc(ex, ey, 5, 0, TAU); ctx.fill(); }
    if (!inHand) {
      ctx.fillStyle = front ? R.glove || R.skin : shade(R.glove || R.skin, -0.3);
      ctx.beginPath(); ctx.arc(hx, hy, 5.5 * Math.min(1.35, bulk), 0, TAU); ctx.fill();
      if (R.fingerless) { ctx.fillStyle = front ? R.skin : shade(R.skin, -0.3); ctx.beginPath(); ctx.arc(hx + Math.sin(r2) * 4, hy + Math.cos(r2) * 4, 2.6, 0, TAU); ctx.fill(); }
    }
    if (!behind) { const tp = drawWeapon(r, ctx, weapon, hx, hy, rs, R, glow, front, r2); if (tp) { tips.push(tp); if (front) frontTip = tp; } }
    if (weapon === 'none' && R.handSpark && !front) { ctx.fillStyle = rgba(R.handSpark, 0.5 + 0.4 * Math.sin(t * 6)); ctx.beginPath(); ctx.arc(hx, hy - 6, 4, 0, TAU); ctx.fill(); }
  };
  const leg = (hx, ang, front) => {
    const L = LEG;
    const kx = hx + Math.sin(ang) * L, ky = -40 + Math.cos(ang) * L;
    const bend = moving ? Math.max(0, Math.sin(ph + (front ? Math.PI : 0))) * 0.7 : 0.06;
    const a2 = ang - bend * (front && kick > 0.3 ? 0.1 : 1);
    const fx2 = kx + Math.sin(a2) * L, fy2 = ky + Math.cos(a2) * L;
    const lw = 12 * Math.min(1.8, bulk);
    ctx.strokeStyle = front ? R.pants : shade(R.pants, -0.3); ctx.lineWidth = lw;
    ctx.beginPath(); ctx.moveTo(hx, -40); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = front ? R.shin || R.pants : shade(R.shin || R.pants, -0.3); ctx.lineWidth = lw * (R.shin ? 1.05 : 1);
    ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx2, fy2); ctx.stroke();
    if (R.shinRunes) { ctx.strokeStyle = R.shinRunes; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(lerp(kx, fx2, 0.3), lerp(ky, fy2, 0.3)); ctx.lineTo(lerp(kx, fx2, 0.6) + 2, lerp(ky, fy2, 0.6)); ctx.stroke(); }
    if (R.knee) { ctx.fillStyle = front ? R.knee : shade(R.knee, -0.3); ctx.beginPath(); ctx.ellipse(kx + 2, ky, lw * 0.45, lw * 0.4, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke(); }
    const bw = 8.5 * Math.min(1.35, bulk);
    ctx.fillStyle = front ? R.boots : shade(R.boots, -0.35);
    if (R.barefoot) {
      ctx.beginPath(); ctx.ellipse(fx2 + 3, fy2 - 1, bw * 0.85, 4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = shade(R.boots, -0.15); ctx.beginPath(); ctx.arc(fx2 + 9, fy2 - 1, 1.6, 0, TAU); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(fx2 + 3.5, fy2 - 1.5, bw, 5.2, 0, 0, TAU); ctx.fill();
      if (R.studs) { ctx.fillStyle = '#f1f3f5'; for (const o of [-3, 2, 7]) { ctx.beginPath(); ctx.moveTo(fx2 + o, fy2 + 2.5); ctx.lineTo(fx2 + o + 1.5, fy2 + 6); ctx.lineTo(fx2 + o + 3, fy2 + 2.5); ctx.fill(); } }
      if (R.fur) { ctx.fillStyle = front ? R.fur : shade(R.fur, -0.3); ctx.beginPath(); ctx.ellipse(fx2 + 1, fy2 - 6, bw * 0.8, 3.5, 0, 0, TAU); ctx.fill(); }
    }
    if (R.roots) { ctx.strokeStyle = front ? R.boots : shade(R.boots, -0.35); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(fx2 - 4, fy2); ctx.lineTo(fx2 - 12, fy2 + 3); ctx.moveTo(fx2 + 8, fy2); ctx.lineTo(fx2 + 15, fy2 + 3); ctx.stroke(); }
    return { x: fx2, y: fy2 };
  };

  // ---- atrás de tudo
  if (R.cables) drawCables(ctx, R, t, e);
  if (R.backpack) drawBackpack(ctx, R, t);
  bend(() => {
    if (R.cape) drawCape(ctx, R, sway, moving, t, e);
    // ---- braço de trás
    arm(-12 * bulk, -74, b1, b2, bs, false, WB);
    drawPauldron(ctx, R, -12 * bulk, -76, false, t);
  });
  // ---- pernas (a da frente pode chutar)
  const legSpread = R.wideStance ? 0.25 : 0;
  leg(-4 * bulk, -sw * 0.5 - legSpread, false);
  const foot = leg(4 * bulk, sw * 0.5 + legSpread + kick, true);
  // ---- saia/manto
  drawSkirt(ctx, R, bulk, sway, t);
  // ---- tronco
  ctx.save();
  if (hunch) { ctx.translate(0, -44); ctx.rotate(hunch); ctx.translate(0, 44); }
  const tw = 19 * bulk, hw = 16 * bulk;
  const bottom = R.belly ? -60 : -44;
  const tg = ctx.createLinearGradient(-tw, -84, tw, bottom);
  tg.addColorStop(0, shade(R.top, 0.2)); tg.addColorStop(1, shade(R.top, -0.12));
  ctx.fillStyle = tg;
  ctx.beginPath();
  ctx.moveTo(-tw, -82); ctx.quadraticCurveTo(0, -88, tw, -82);
  ctx.lineTo(hw * (R.belly ? 1.05 : 1), bottom); ctx.lineTo(-hw * (R.belly ? 1.05 : 1), bottom); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1.3; ctx.stroke();
  if (R.belly) drawBelly(ctx, R, bulk);
  drawChest(ctx, R, bulk, t, S);
  if (R.belt) drawBelt(ctx, R, hw, t, sway);
  if (R.neck) drawNeck(ctx, R, t);
  // ---- cabeça (quem anda curvado levanta a cabeça para olhar em frente)
  if (hunch) { ctx.save(); ctx.translate(3, -86); ctx.rotate(-hunch * 0.6); ctx.translate(-3, 86); drawHead(r, ctx, R, def, t, e, moving); ctx.restore(); }
  else drawHead(r, ctx, R, def, t, e, moving);
  // ---- frente
  drawPauldron(ctx, R, shX, -76, true, t);
  arm(shX, -74, f1, f2, fs, true, W);
  ctx.restore();
  if (R.ball) {
    // bola de fogo junto ao pé (desaparece no momento do remate)
    const show = !(ap > 0.45 && ap < 0.9);
    if (show) {
      const bx = foot.x + 12, by = -6 + Math.abs(Math.sin(t * 5 + e.id)) * -4;
      drawBall(ctx, bx, by, 8.5, t, true);
      tips.push([bx, by]);
    }
  }
  ctx.restore();

  if (ghost === false) {
    const sgn = flip ? -1 : 1;
    const toWorld = (p) => ({ x: x + sgn * p[0] * sc, y: fy + (bob + p[1]) * sc });
    if (R.sparks && Math.random() < 0.22 && tips.length) {
      const w = toWorld(tips[(Math.random() * tips.length) | 0]);
      r.addP({ x: w.x, y: w.y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.5) * 90 - (R.sparkUp ? 60 : 0), life: 0.3, max: 0.3, size: 3.5, color: R.sparks, add: true, drag: 2 });
    }
    if (!a.slashed) {
      if ((AIM.has(W) || R.attack === 'kick') && ap > 0.3 && (frontTip || R.attack === 'kick')) {
        a.slashed = true;
        const w = R.attack === 'kick' ? toWorld([foot.x + 14, foot.y - 6]) : toWorld(frontTip);
        r.addP({ type: 'flash', x: w.x, y: w.y, r: W === 'pistol' ? 34 : 28, life: 0.14, max: 0.14, color: R.glowColor || '#ffd166' });
      } else if (!AIM.has(W) && R.attack !== 'kick' && ap > 0.5) {
        a.slashed = true;
        r.addP({ type: 'spin', x: x + sgn * 30, y: fy - 50 * sc / 1.18, r: 60 * sc / 1.18, life: 0.2, max: 0.2, color: R.glowColor || '#ffffff' });
      }
    }
  }
}

// ------------------------------------------------------------ peças
function drawForearmDetails(ctx, R, ex, ey, hx, hy, front, t) {
  const mx = lerp(ex, hx, 0.5), my = lerp(ey, hy, 0.5);
  if (R.trim && R.forearm && !R.noTrimMark) {
    ctx.strokeStyle = R.trim; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(mx - 3, my); ctx.lineTo(mx + 3, my); ctx.stroke();
  }
  if (R.bracerRunes) {
    ctx.strokeStyle = rgba(R.bracerRunes, front ? 0.95 : 0.6); ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(lerp(ex, hx, 0.25), lerp(ey, hy, 0.25)); ctx.lineTo(lerp(ex, hx, 0.75), lerp(ey, hy, 0.75)); ctx.stroke();
  }
  if (R.ropeWrap) {
    ctx.strokeStyle = front ? '#b08d57' : '#7d633d'; ctx.lineWidth = 2.2;
    for (const k of [0.3, 0.45, 0.6]) { const px = lerp(ex, hx, k), py = lerp(ey, hy, k); ctx.beginPath(); ctx.moveTo(px - 6, py - 2); ctx.lineTo(px + 6, py + 2); ctx.stroke(); }
  }
  if (R.cuff) { ctx.strokeStyle = R.cuff; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lerp(ex, hx, 0.8) - 6, lerp(ey, hy, 0.8)); ctx.lineTo(lerp(ex, hx, 0.8) + 6, lerp(ey, hy, 0.8)); ctx.stroke(); }
  if (R.wristSpike && front) {
    ctx.fillStyle = '#c7ccd1';
    ctx.beginPath(); ctx.moveTo(mx - 3, my - 3); ctx.lineTo(mx - 12, my - 9); ctx.lineTo(mx + 2, my - 6); ctx.fill();
  }
  if (R.screen && front) { ctx.fillStyle = rgba(R.screen, 0.6 + 0.3 * Math.sin(t * 5)); ctx.fillRect(mx - 3, my - 2.5, 6, 5); }
}
function drawPauldron(ctx, R, px, py, front, t) {
  const type = (front ? R.pauldron : R.pauldronBack || R.pauldron) || 'none';
  const bulk = R.bulk || 1;
  switch (type) {
    case 'none': return;
    case 'steel': {
      const base = R.pauldronColor || R.steel;
      const g = ctx.createLinearGradient(px - 12, py - 10, px + 12, py + 10);
      g.addColorStop(0, shade(base, front ? 0.35 : 0)); g.addColorStop(1, shade(base, front ? -0.25 : -0.5));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(px, py, 15 * bulk, 11.5, -0.25, 0, TAU); ctx.fill();
      ctx.strokeStyle = R.trim || '#c9a227'; ctx.lineWidth = 2.6; ctx.stroke();
      if (R.rune) { ctx.fillStyle = R.rune; ctx.beginPath(); ctx.arc(px + 1, py - 1, 2.6, 0, TAU); ctx.fill(); }
      return;
    }
    case 'fur':
      ctx.fillStyle = front ? R.fur : shade(R.fur, -0.3);
      for (let i = 0; i < 5; i++) { const a = -2.6 + i * 0.6; ctx.beginPath(); ctx.arc(px + Math.cos(a) * 8, py + Math.sin(a) * 6, 7, 0, TAU); ctx.fill(); }
      return;
    case 'leaf':
      for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? (front ? '#3f8f2a' : '#2a611c') : (front ? '#58b33a' : '#357a24'); ctx.beginPath(); ctx.ellipse(px - 6 + i * 4, py - 2 + (i % 2) * 3, 8, 5, -0.6 + i * 0.4, 0, TAU); ctx.fill(); }
      return;
    case 'puff':
      ctx.fillStyle = front ? R.top2 || R.top : shade(R.top2 || R.top, -0.3);
      ctx.beginPath(); ctx.ellipse(px, py + 1, 10, 8, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = R.trim || '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
      return;
    case 'cloth':
      ctx.fillStyle = front ? R.top2 || R.top : shade(R.top2 || R.top, -0.3);
      ctx.beginPath(); ctx.ellipse(px, py, 11, 8.5, -0.2, 0, TAU); ctx.fill();
      return;
    case 'rgbfan': {
      ctx.fillStyle = front ? '#2b2d42' : '#1b1c2b';
      ctx.beginPath(); ctx.arc(px, py, 12.5 * bulk, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6c757d'; ctx.lineWidth = 2; ctx.stroke();
      const spin = t * 9 * (front ? 1 : -1);
      const cols = ['#ff006e', '#fb5607', '#ffbe0b', '#3a86ff', '#8338ec', '#06d6a0'];
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = front ? cols[i] : shade(cols[i], -0.4);
        const a0 = spin + (i / 6) * TAU;
        ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 9.5 * bulk, a0, a0 + 0.7); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(px, py, 3, 0, TAU); ctx.fill();
      return;
    }
    case 'vials': {
      const g = ctx.createLinearGradient(px - 12, py - 10, px + 12, py + 10);
      g.addColorStop(0, shade(R.steel, front ? 0.3 : -0.1)); g.addColorStop(1, shade(R.steel, front ? -0.25 : -0.5));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, 15 * bulk, 11.5, -0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = R.trim; ctx.lineWidth = 2.6; ctx.stroke();
      if (front) {
        const vc = ['#ff4d8d', '#2ee6c5', '#b15cff'];
        vc.forEach((c, i) => {
          const vx = px - 7 + i * 6, vy = py - 12;
          ctx.fillStyle = '#5a3a22'; ctx.fillRect(vx - 2.4, vy - 8, 4.8, 2.5);
          ctx.fillStyle = c; ctx.fillRect(vx - 2.2, vy - 5.5, 4.4, 8);
          ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(vx - 1.5, vy - 4.5, 1.2, 5);
        });
      }
      return;
    }
    case 'neon': {
      ctx.fillStyle = front ? '#a7adb6' : '#6b717a';
      ctx.beginPath(); ctx.ellipse(px, py, 14 * bulk, 11, -0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#4cc9f0', front ? 0.95 : 0.5); ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(px, py, 8, 6, -0.2, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba('#ff2bd6', 0.8); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(px - 12, py + 5); ctx.lineTo(px + 10, py + 7); ctx.stroke();
      return;
    }
    case 'goldswirl': {
      const g = ctx.createLinearGradient(px - 12, py - 10, px + 12, py + 10);
      g.addColorStop(0, front ? '#f1f3f5' : '#adb5bd'); g.addColorStop(1, front ? '#ced4da' : '#868e96');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py, 14 * bulk, 11, -0.25, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2.6; ctx.stroke();
      ctx.beginPath(); ctx.arc(px + 1, py, 4.5, 0.5, 5.2); ctx.stroke();
      return;
    }
    case 'greenarmor': {
      ctx.fillStyle = front ? '#8d99a6' : '#5c6670';
      ctx.beginPath(); ctx.ellipse(px, py - 1, 17 * bulk * 0.85, 13, -0.2, 0, TAU); ctx.fill();
      ctx.fillStyle = front ? '#16a34a' : '#0f6b31';
      ctx.beginPath(); ctx.ellipse(px + 1, py + 1, 12 * bulk * 0.85, 8.5, -0.2, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#4ade80', front ? 0.9 : 0.4); ctx.lineWidth = 1.6; ctx.stroke();
      return;
    }
    case 'gold': {
      const g = ctx.createLinearGradient(px - 12, py - 12, px + 12, py + 10);
      g.addColorStop(0, front ? '#ffe08a' : '#a8841c'); g.addColorStop(1, front ? '#b8860b' : '#6b5210');
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(px, py + 1, 12 * bulk, 9.5, -0.25, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#7a5a0a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = rgba('#5ef2f2', front ? 0.95 : 0.5); ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(px + 1, py, 4.5, 0, TAU); ctx.stroke();
      return;
    }
    case 'skull': {
      ctx.fillStyle = front ? '#cbbf9f' : '#8a8068';
      for (const [sx, sy] of [[-10, -10], [-2, -14], [7, -12]]) { ctx.beginPath(); ctx.moveTo(px + sx - 3, py + sy + 6); ctx.lineTo(px + sx, py + sy - 6); ctx.lineTo(px + sx + 3, py + sy + 6); ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(px + 2, py, 13 * bulk, 11, 0, 0, TAU); ctx.fill();
      if (front) {
        ctx.fillStyle = '#2b2236';
        ctx.beginPath(); ctx.ellipse(px - 1, py - 1, 3, 3.6, 0, 0, TAU); ctx.ellipse(px + 7, py - 1, 3, 3.6, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = rgba('#34d399', 0.6 + 0.3 * Math.sin(t * 4)); ctx.beginPath(); ctx.arc(px - 1, py - 1, 1.3, 0, TAU); ctx.arc(px + 7, py - 1, 1.3, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#2b2236'; ctx.lineWidth = 1.2;
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px - 2 + i * 3, py + 5); ctx.lineTo(px - 2 + i * 3, py + 8); ctx.stroke(); }
      }
      return;
    }
    case 'spikes':
      ctx.fillStyle = '#8a8068';
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(px - 10 + i * 6, py + 4); ctx.lineTo(px - 12 + i * 6, py - 14 - (i % 2) * 4); ctx.lineTo(px - 5 + i * 6, py + 4); ctx.fill(); }
      return;
    case 'stonespike': {
      const g = ctx.createLinearGradient(px - 14, py - 14, px + 14, py + 12);
      g.addColorStop(0, front ? '#b9bec4' : '#7c8187'); g.addColorStop(1, front ? '#6f757c' : '#45494e');
      ctx.fillStyle = front ? '#d1d5db' : '#9ca3af';
      for (const [sx, h] of [[-12, 10], [-4, 15], [5, 18], [13, 11]]) { ctx.beginPath(); ctx.moveTo(px + sx - 3, py - 5); ctx.lineTo(px + sx, py - 5 - h); ctx.lineTo(px + sx + 3, py - 5); ctx.fill(); }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(px - 17, py + 6); ctx.lineTo(px - 14, py - 8); ctx.lineTo(px - 2, py - 12); ctx.lineTo(px + 14, py - 9); ctx.lineTo(px + 18, py + 4); ctx.lineTo(px + 6, py + 11); ctx.lineTo(px - 8, py + 11); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7c4a2d'; ctx.lineWidth = 1.6; ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px - 6, py - 10); ctx.lineTo(px - 2, py + 2); ctx.lineTo(px + 8, py + 6); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.beginPath(); ctx.ellipse(px - 3, py - 10, 7, 2.2, -0.15, 0, TAU); ctx.fill();
      ctx.fillStyle = '#7c4a2d'; ctx.beginPath(); ctx.arc(px - 9, py + 5, 1.5, 0, TAU); ctx.arc(px + 9, py + 5, 1.5, 0, TAU); ctx.fill();
      return;
    }
    default: return;
  }
}
function drawCables(ctx, R, t, e) {
  const cols = ['#e63946', '#8338ec', '#3a86ff'];
  ctx.lineWidth = 2.2;
  cols.forEach((c, i) => {
    const w = Math.sin(t * 2 + i + e.id) * 4;
    ctx.strokeStyle = c;
    ctx.beginPath(); ctx.moveTo(-10, -80 + i * 3);
    ctx.bezierCurveTo(-34 - i * 5, -78 + w, -30 - i * 4, -44 - w, -8, -50 + i * 4);
    ctx.stroke();
  });
}
function drawBackpack(ctx, R, t) {
  ctx.fillStyle = '#4b5059';
  ctx.beginPath(); ctx.rect(-28, -92, 16, 34); ctx.fill();
  ctx.strokeStyle = '#2b2f36'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = rgba('#ff2bd6', 0.7 + 0.3 * Math.sin(t * 6));
  for (let i = 0; i < 3; i++) ctx.fillRect(-25, -86 + i * 7, 10, 2.5);
}
function drawCape(ctx, R, sway, moving, t, e) {
  const wind = moving ? 10 : 3 + Math.sin(t * 1.3 + e.id) * 2;
  ctx.fillStyle = shade(R.cape, -0.15);
  ctx.beginPath();
  ctx.moveTo(-14, -84); ctx.lineTo(10, -84);
  ctx.quadraticCurveTo(0, -50, -10 - wind * 0.6 + sway, -10);
  if (R.capeEdge === 'feathers') {
    for (let i = 0; i < 6; i++) ctx.lineTo(-14 - wind - i * 4 + sway, -10 - (i % 2 ? 8 : 0) - i * 3);
  } else if (R.capeEdge === 'torn') {
    for (let i = 0; i < 6; i++) ctx.lineTo(-14 - wind - i * 4 + sway, -14 - (i % 2 ? -6 : 4) - i * 4);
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
    case 'coat':
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(-2, -46); ctx.lineTo(-6 + sway, -12); ctx.lineTo(-hw - 8 + sway * 1.5, -14);
      ctx.closePath(); ctx.fill();
      if (R.skirtTrim) { ctx.strokeStyle = R.skirtTrim; ctx.lineWidth = 2; ctx.stroke(); }
      ctx.beginPath();
      ctx.moveTo(3, -46); ctx.lineTo(hw + 1, -46); ctx.lineTo(hw + 5 + sway, -16); ctx.lineTo(5 + sway, -14);
      break;
    case 'kilt':
      ctx.fillStyle = R.fur || col;
      ctx.moveTo(-hw - 1, -47); ctx.lineTo(hw + 1, -47);
      for (let i = 0; i <= 7; i++) ctx.lineTo(hw + 3 - (i * (hw * 2 + 6)) / 7, -30 + (i % 2 ? -5 : 2) + sway * 0.3);
      break;
    case 'apron':
      // avental branco comprido à frente + saiote vermelho dos lados
      ctx.fillStyle = shade(R.top2 || '#b91c1c', -0.1);
      ctx.moveTo(-hw - 2, -46); ctx.lineTo(hw + 2, -46); ctx.lineTo(hw + 5 + sway, -22); ctx.lineTo(-hw - 5 + sway, -22);
      ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.fillStyle = '#f1f3f5';
      ctx.moveTo(-6, -46); ctx.lineTo(14, -46); ctx.lineTo(16 + sway, -12); ctx.lineTo(-4 + sway, -12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.6; ctx.stroke();
      return;
    case 'gi':
      ctx.fillStyle = '#f1f3f5';
      ctx.moveTo(-hw - 1, -46); ctx.lineTo(hw + 1, -46); ctx.lineTo(hw + 4 + sway, -32); ctx.lineTo(-hw - 3 + sway, -32);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-hw - 3 + sway, -32.5); ctx.lineTo(hw + 4 + sway, -32.5); ctx.stroke();
      return;
    case 'tatters':
      ctx.fillStyle = col;
      ctx.moveTo(-hw - 1, -47); ctx.lineTo(hw + 1, -47);
      for (let i = 0; i <= 6; i++) { const xx = hw + 2 - (i * (hw * 2 + 4)) / 6; ctx.lineTo(xx, -20 + (i % 2 ? -10 : 0) + sway * (i % 3) * 0.5); }
      break;
    case 'loincloth':
      ctx.fillStyle = '#6b4a2f';
      ctx.moveTo(-hw, -47); ctx.lineTo(hw, -47);
      for (let i = 0; i <= 6; i++) { const xx = hw - (i * hw * 2) / 6; ctx.lineTo(xx + sway * 0.6, -26 + (i % 2 ? -7 : 2)); }
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#8d99a6'; ctx.fillRect(-hw + 2, -47, 9, 14); ctx.fillRect(hw - 11, -47, 9, 14);
      return;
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
    case 'dress':
      ctx.moveTo(-hw, -46); ctx.lineTo(hw, -46); ctx.lineTo(hw + 13 + sway, -18);
      for (let i = 0; i <= 6; i++) ctx.quadraticCurveTo(hw + 13 + sway - (i + 0.5) * ((hw + 13) * 2 / 7), -12, hw + 13 + sway - (i + 1) * ((hw + 13) * 2 / 7), -18);
      break;
    default:
      ctx.fillStyle = R.pants;
      ctx.fillRect(-hw, -47, hw * 2, R.belly ? 13 : 9);
      return;
  }
  ctx.closePath(); ctx.fill();
  if (R.skirtTrim) { ctx.strokeStyle = R.skirtTrim; ctx.lineWidth = 2; ctx.stroke(); }
}
function drawBelly(ctx, R, bulk) {
  const g = ctx.createRadialGradient(9, -58, 3, 5, -54, 22 * bulk * 0.75);
  g.addColorStop(0, shade(R.skin, 0.12)); g.addColorStop(1, shade(R.skin, -0.18));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(6 + bulk * 2, -52, 19 * bulk * 0.78, 12 + 3.5 * bulk, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = shade(R.skin, -0.25); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(6 + bulk * 2, -46, 10 * bulk * 0.7, 0.3, Math.PI - 0.3); ctx.stroke();
  ctx.strokeStyle = shade(R.skin, -0.35); ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(11, -51, 1.8, 0.2, Math.PI * 1.2); ctx.stroke();
  // bainha da camisola
  ctx.strokeStyle = R.trim || '#4ade80'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-17 * bulk * 0.9, -61); ctx.quadraticCurveTo(4, -66, 18 * bulk * 0.95, -61); ctx.stroke();
}
function drawBelt(ctx, R, hw, t, sway) {
  ctx.fillStyle = R.belt; ctx.fillRect(-hw - 1, -49, (hw + 1) * 2, 6.5);
  if (R.rope) {
    ctx.strokeStyle = '#b08d57'; ctx.lineWidth = 1.5;
    for (let xx = -hw; xx < hw; xx += 4) { ctx.beginPath(); ctx.moveTo(xx, -49); ctx.lineTo(xx + 3, -42.5); ctx.stroke(); }
    ctx.fillStyle = '#8b4a2b'; ctx.beginPath(); ctx.moveTo(-3, -54); ctx.lineTo(12, -54); ctx.lineTo(10, -38); ctx.lineTo(4, -35); ctx.lineTo(-1, -38); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5c3018'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 2.2; ctx.setLineDash([3, 2]);
    ctx.beginPath(); ctx.moveTo(-8, -44); ctx.quadraticCurveTo(-6 + sway, -30, -2 + sway, -22); ctx.stroke(); ctx.setLineDash([]);
    return;
  }
  if (R.beltRunes) {
    ctx.fillStyle = rgba(R.beltRunes, 0.65 + 0.3 * Math.sin(t * 4));
    for (let xx = -hw + 3; xx < hw - 2; xx += 6) ctx.fillRect(xx, -47, 2.5, 2.5);
    ctx.strokeStyle = R.belt; ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo(8, -45); ctx.quadraticCurveTo(12 + sway, -36, 15 + sway * 1.5, -26);
    ctx.moveTo(6, -45); ctx.quadraticCurveTo(6 + sway, -34, 4 + sway * 1.5, -24); ctx.stroke();
    ctx.fillStyle = R.belt; ctx.beginPath(); ctx.arc(7, -46, 3.5, 0, TAU); ctx.fill();
    return;
  }
  ctx.fillStyle = R.buckle || R.steel || '#c9a227'; ctx.fillRect(1, -49.5, 8, 7.5);
  if (R.pouches) {
    ctx.fillStyle = '#6b4226';
    ctx.fillRect(-hw + 1, -46, 9, 9); ctx.fillRect(hw - 9, -46, 9, 10);
    ctx.strokeStyle = '#3e2412'; ctx.lineWidth = 1; ctx.strokeRect(-hw + 1, -46, 9, 9); ctx.strokeRect(hw - 9, -46, 9, 10);
  }
  if (R.pump) {
    // o aparelho no cinto, como na imagem
    ctx.fillStyle = '#c5ccd3'; ctx.beginPath(); ctx.rect(-6, -51, 11, 8); ctx.fill();
    ctx.strokeStyle = '#6b7280'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#22d3ee'; ctx.fillRect(-4.5, -49.5, 6, 3.5);
    ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(-6, -46); ctx.quadraticCurveTo(-13, -38, -4, -36); ctx.stroke();
  }
}
function drawNeck(ctx, R, t) {
  if (R.neck === 'headphones') {
    ctx.strokeStyle = '#1f2937'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(3, -85, 13, 5, 0, 0, Math.PI); ctx.stroke();
    for (const hx of [-9, 15]) {
      ctx.fillStyle = '#111827'; ctx.beginPath(); ctx.ellipse(hx, -84, 5, 6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = rgba('#4cc9f0', 0.7 + 0.3 * Math.sin(t * 5)); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx, -84, 3.5, 4.5, 0, 0, TAU); ctx.stroke();
    }
  }
}
function drawChest(ctx, R, bulk, t, S) {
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
    case 'circuit': {
      ctx.strokeStyle = rgba('#22d3ee', 0.85); ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(-10, -78); ctx.lineTo(-10, -66); ctx.lineTo(-4, -66); ctx.lineTo(-4, -56);
      ctx.moveTo(10, -78); ctx.lineTo(10, -70); ctx.lineTo(4, -70); ctx.lineTo(4, -54);
      ctx.moveTo(-12, -54); ctx.lineTo(13, -54);
      ctx.stroke();
      ctx.fillStyle = rgba('#a855f7', 0.75 + 0.25 * Math.sin(t * 6)); ctx.fillRect(-2, -64, 6, 5);
      ctx.strokeStyle = '#5a3a22'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(-15, -82); ctx.lineTo(14, -50); ctx.stroke();
      ctx.fillStyle = '#9ca3af'; ctx.fillRect(-1, -68, 5, 4);
      break;
    }
    case 'alchemist': {
      const g = ctx.createLinearGradient(-14, -82, 14, -50);
      g.addColorStop(0, '#f2d27a'); g.addColorStop(0.5, '#b8862b'); g.addColorStop(1, '#8d99a6');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-15 * bulk, -80); ctx.quadraticCurveTo(0, -86, 15 * bulk, -80); ctx.lineTo(12 * bulk, -52); ctx.quadraticCurveTo(0, -48, -12 * bulk, -52); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#7a5a0a'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#e83f8b'; ctx.beginPath(); ctx.arc(9, -72, 3.5, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#6b4226'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-14, -80); ctx.lineTo(13, -52); ctx.stroke();
      const vc = ['#ff4d8d', '#2ee6c5'];
      vc.forEach((c, i) => { ctx.fillStyle = c; ctx.save(); ctx.translate(-6 + i * 9, -71 + i * 9); ctx.rotate(0.8); ctx.fillRect(-1.8, -4, 3.6, 8); ctx.restore(); });
      ctx.fillStyle = '#6b1d3a'; ctx.beginPath(); ctx.moveTo(-3, -86); ctx.lineTo(3, -80); ctx.lineTo(9, -86); ctx.closePath(); ctx.fill();
      break;
    }
    case 'apron': {
      ctx.fillStyle = '#f1f3f5';
      ctx.beginPath(); ctx.moveTo(-8, -80); ctx.lineTo(13, -80); ctx.lineTo(15, -46); ctx.lineTo(-10, -46); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.strokeStyle = '#b91c1c'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-6, -80); ctx.lineTo(-3, -86); ctx.moveTo(11, -80); ctx.lineTo(9, -86); ctx.stroke();
      ctx.fillStyle = '#c1121f'; ctx.fillRect(-1, -62, 11, 9);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(7, -76, 6, 3.5); ctx.fillStyle = '#c1121f'; ctx.fillRect(7, -76, 6, 1.2);
      break;
    }
    case 'neon': {
      ctx.strokeStyle = rgba('#ff2bd6', 0.9); ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(-13, -78); ctx.lineTo(-4, -64); ctx.lineTo(-10, -50); ctx.moveTo(15, -78); ctx.lineTo(8, -64); ctx.lineTo(14, -50); ctx.stroke();
      ctx.strokeStyle = rgba('#4cc9f0', 0.8); ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-13, -56); ctx.lineTo(14, -56); ctx.stroke();
      const g = ctx.createRadialGradient(2, -66, 1, 2, -66, 12);
      g.addColorStop(0, rgba('#ff7ae6', 0.95)); g.addColorStop(1, rgba('#ff2bd6', 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(2, -66, 12, 0, TAU); ctx.fill();
      ctx.fillStyle = '#ffd6f6'; ctx.beginPath(); ctx.moveTo(-3, -69); ctx.lineTo(7, -69); ctx.lineTo(2, -61); ctx.closePath(); ctx.fill();
      break;
    }
    case 'gi': {
      ctx.fillStyle = shade(R.skin, -0.05);
      ctx.beginPath(); ctx.moveTo(-5, -85); ctx.lineTo(11, -85); ctx.lineTo(3, -62); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(R.skin, -0.3); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(3, -79); ctx.lineTo(3, -70); ctx.stroke();
      ctx.strokeStyle = '#d4a017'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(-6, -85); ctx.lineTo(3, -61); ctx.lineTo(12, -85); ctx.stroke();
      ctx.strokeStyle = 'rgba(0,0,0,0.12)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-12, -70); ctx.quadraticCurveTo(-6, -62, -10, -50); ctx.moveTo(14, -70); ctx.quadraticCurveTo(9, -62, 12, -50); ctx.stroke();
      break;
    }
    case 'jersey': {
      ctx.fillStyle = '#0f3d22'; ctx.fillRect(-18 * bulk * 0.95, -80, 7, 18); ctx.fillRect(14 * bulk * 0.95, -80, 6, 18);
      ctx.strokeStyle = rgba('#4ade80', 0.85 + 0.15 * Math.sin(t * 3)); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-4, -76); ctx.lineTo(-1, -70); ctx.lineTo(-4, -66); ctx.moveTo(4, -75); ctx.lineTo(7, -69); ctx.stroke();
      ctx.fillStyle = '#14532d'; ctx.beginPath(); ctx.moveTo(-4, -86); ctx.lineTo(3, -78); ctx.lineTo(10, -86); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#86efac';
      ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx[i ? 'lineTo' : 'moveTo'](13 + Math.cos(a) * 3.5, -74 + Math.sin(a) * 3.5); } ctx.closePath(); ctx.fill();
      break;
    }
    case 'goldplate': {
      const g = ctx.createLinearGradient(-14, -82, 14, -50);
      g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#a87b0a');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-14, -80); ctx.quadraticCurveTo(0, -86, 14, -80); ctx.lineTo(11, -54); ctx.quadraticCurveTo(0, -50, -11, -54); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#6b5210'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.strokeStyle = rgba('#5ef2f2', 0.85 + 0.15 * Math.sin(t * 4)); ctx.lineWidth = 1.6;
      ctx.strokeRect(-2, -72, 8, 8);
      ctx.beginPath(); ctx.arc(-7, -64, 3, 0, TAU); ctx.moveTo(8, -60); ctx.lineTo(11, -66); ctx.stroke();
      break;
    }
    case 'ribs': {
      ctx.strokeStyle = '#cbbf9f'; ctx.lineWidth = 3;
      for (const yy of [-77, -70, -63, -56]) { ctx.beginPath(); ctx.moveTo(-12, yy + 3); ctx.quadraticCurveTo(2, yy - 3, 15, yy + 3); ctx.stroke(); }
      ctx.lineWidth = 3.5; ctx.beginPath(); ctx.moveTo(2, -82); ctx.lineTo(2, -52); ctx.stroke();
      ctx.strokeStyle = rgba('#34d399', 0.6 + 0.35 * Math.sin(t * 4)); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-8, -66); ctx.lineTo(-5, -60); ctx.lineTo(-8, -56); ctx.stroke();
      break;
    }
    case 'chains': {
      ctx.strokeStyle = shade(R.skin, -0.3); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(-5, -74, 9, 0.2, 2.6); ctx.arc(11, -74, 9, 0.6, 3.0); ctx.stroke();
      for (const yy of [-62, -56, -50]) { ctx.beginPath(); ctx.moveTo(-2, yy); ctx.lineTo(2, yy + 1); ctx.moveTo(5, yy + 1); ctx.lineTo(9, yy); ctx.stroke(); }
      ctx.strokeStyle = '#9ca3af'; ctx.lineWidth = 3.2; ctx.setLineDash([3.5, 2]);
      ctx.beginPath(); ctx.moveTo(-17 * bulk * 0.9, -82); ctx.lineTo(18 * bulk * 0.9, -50); ctx.moveTo(18 * bulk * 0.9, -82); ctx.lineTo(-17 * bulk * 0.9, -50); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#d1d5db'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(1.5, -66, 5.5, 0, TAU); ctx.stroke();
      ctx.fillStyle = 'rgba(160,210,220,0.55)'; ctx.beginPath(); ctx.moveTo(-19 * bulk * 0.9, -84); ctx.lineTo(-10, -84); ctx.lineTo(-14, -74); ctx.closePath(); ctx.fill();
      break;
    }
    case 'heart':
      ctx.fillStyle = R.emblem; heart(ctx, 5, -66, 6 + Math.sin(t * 3) * 0.6);
      break;
    case 'straps':
      ctx.fillStyle = R.top2; ctx.fillRect(-12 * bulk, -64, 25 * bulk, 18);
      ctx.strokeStyle = R.top2; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(-9, -63); ctx.lineTo(-11, -84); ctx.moveTo(10, -63); ctx.lineTo(12, -84); ctx.stroke();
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
export function drawBall(ctx, x, y, rr, t, fire) {
  if (fire) {
    const g = ctx.createRadialGradient(x, y, rr * 0.3, x, y, rr * 2.2);
    g.addColorStop(0, 'rgba(255,200,80,0.9)'); g.addColorStop(0.5, 'rgba(255,110,20,0.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rr * 2.2, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#f8f9fa'; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.fill();
  ctx.fillStyle = '#212529';
  const a0 = t * 6;
  ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * TAU; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr * 0.38, y + Math.sin(a) * rr * 0.38); } ctx.closePath(); ctx.fill();
  for (let i = 0; i < 5; i++) { const a = a0 + (i / 5) * TAU + 0.6; ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr * 0.85, y + Math.sin(a) * rr * 0.85, rr * 0.2, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = '#495057'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, rr, 0, TAU); ctx.stroke();
}

// ------------------------------------------------------------ cabeças
function drawHead(r, ctx, R, def, t, e) {
  const hx = 3;
  if (R.head === 'face') {
    if (R.hood) {
      ctx.fillStyle = R.hood;
      ctx.beginPath(); ctx.ellipse(-1, -96, 19.5, 21, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.moveTo(-19, -86); ctx.quadraticCurveTo(-2, -76, 19, -84); ctx.lineTo(14, -92); ctx.lineTo(-14, -92); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = shade(R.hood, 0.25); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(-1, -96, 19.5, 21, 0, Math.PI * 0.95, Math.PI * 2.05); ctx.stroke();
    } else {
      ctx.fillStyle = shade(R.skin || '#d9a07a', -0.18); ctx.fillRect(-3, -89, 11, 8);
    }
    const img = r.faces[def.id];
    if (img && img.complete && img.naturalWidth) {
      const w = 33 * (R.headScale || 1), h = w * (img.naturalHeight / img.naturalWidth);
      const cy = -99 - (h - 39) * 0.35;
      ctx.drawImage(img, hx - w / 2, cy - h / 2, w, h);
    } else { ctx.fillStyle = R.skin; ctx.beginPath(); ctx.ellipse(hx, -99, 14, 17, 0, 0, TAU); ctx.fill(); }
    return;
  }
  // (cabeças desenhadas: usadas se faltar foto)
  ctx.fillStyle = R.skin || '#d9a07a';
  ctx.beginPath(); ctx.ellipse(hx, -99, 13.5, 15.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = R.hair || '#3b2a1e';
  ctx.beginPath(); ctx.ellipse(hx - 1, -110, 14, 7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#222'; for (const ex of [5, 11]) { ctx.beginPath(); ctx.arc(ex, -101, 1.8, 0, TAU); ctx.fill(); }
}

// ------------------------------------------------------------ armas (devolvem a ponta para faíscas)
function drawWeapon(r, ctx, kind, hx, hy, ang, R, glow, front, armAng = 0) {
  const dx = Math.sin(ang), dy = Math.cos(ang), px = dy, py = -dx;
  const col = R.weaponColor || '#cccccc';
  const dim = (c) => (front ? c : shade(c, -0.25));
  const t = r.time;
  switch (kind) {
    case 'blade':
      r.drawBlade(ctx, hx, hy, ang, 62, 10, glow, col);
      return [hx + dx * 50, hy + dy * 50];
    case 'keyboard': {
      // teclado RGB comprido
      const len = 52, wd = 13;
      const x0 = hx - dx * 8, y0 = hy - dy * 8;
      ctx.save(); ctx.translate(x0, y0); ctx.rotate(Math.PI / 2 - ang);
      ctx.fillStyle = dim('#1f2230'); ctx.beginPath(); ctx.rect(0, -wd / 2, len, wd); ctx.fill();
      const g = ctx.createLinearGradient(0, 0, len, 0);
      ['#ff006e', '#ffbe0b', '#06d6a0', '#3a86ff', '#8338ec'].forEach((c, i) => g.addColorStop(i / 4, c));
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.strokeRect(0, -wd / 2, len, wd);
      for (let row = 0; row < 3; row++) for (let k = 0; k < 9; k++) {
        ctx.fillStyle = front ? `hsl(${(k * 35 + row * 50 + t * 120) % 360},90%,62%)` : '#444a5a';
        ctx.fillRect(3 + k * 5.4, -wd / 2 + 2 + row * 3.4, 4.2, 2.6);
      }
      ctx.restore();
      return [hx + dx * 40, hy + dy * 40];
    }
    case 'sugar': case 'fists': {
      // mão a brilhar (açúcar ou chi)
      const c = kind === 'sugar' ? '#ffd6f2' : '#ffd166';
      const g = ctx.createRadialGradient(hx, hy, 1, hx, hy, 14 + glow * 3);
      g.addColorStop(0, rgba(c === '#ffd6f2' ? '#ffffff' : '#fff3b0', 0.95)); g.addColorStop(0.4, rgba(kind === 'sugar' ? '#ff8fd1' : '#ffb703', 0.6)); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(hx, hy, 14 + glow * 3, 0, TAU); ctx.fill();
      ctx.fillStyle = dim(R.skin); ctx.beginPath(); ctx.arc(hx, hy, 6, 0, TAU); ctx.fill();
      if (kind === 'sugar') {
        for (let i = 0; i < 3; i++) {
          const a = t * 3 + i * 2.1 + (front ? 0 : 1), rr = 11;
          ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.save(); ctx.translate(hx + Math.cos(a) * rr, hy + Math.sin(a) * rr * 0.7); ctx.rotate(a); ctx.fillRect(-2.2, -2.2, 4.4, 4.4); ctx.restore();
        }
      }
      return [hx, hy];
    }
    case 'register': {
      const cx = hx + 6, cy = hy - 3;
      ctx.fillStyle = dim('#5c636a'); ctx.beginPath(); ctx.rect(cx - 9, cy - 8, 22, 16); ctx.fill();
      ctx.fillStyle = dim('#343a40'); ctx.fillRect(cx - 9, cy + 4, 22, 5);
      ctx.fillStyle = dim('#adb5bd'); for (let k = 0; k < 4; k++) for (let j = 0; j < 2; j++) ctx.fillRect(cx - 6 + k * 4.5, cy - 4 + j * 3.6, 3, 2.4);
      ctx.fillStyle = '#212529'; ctx.fillRect(cx + 1, cy - 16, 3, 8); ctx.fillRect(cx - 3, cy - 20, 12, 6);
      ctx.fillStyle = '#22c55e'; ctx.fillRect(cx - 1.5, cy - 18.5, 9, 3);
      ctx.fillStyle = '#f8f9fa'; ctx.beginPath(); ctx.moveTo(cx + 13, cy - 6); ctx.quadraticCurveTo(cx + 24, cy - 2 + Math.sin(t * 6) * 4, cx + 30, cy + 6); ctx.lineTo(cx + 28, cy + 8); ctx.quadraticCurveTo(cx + 22, cy, cx + 13, cy - 2); ctx.fill();
      ctx.strokeStyle = rgba('#ffb703', 0.5 + 0.4 * Math.sin(t * 10)); ctx.lineWidth = 1.6; ctx.strokeRect(cx - 10, cy - 9, 24, 18);
      return [cx + 4, cy];
    }
    case 'turntable': {
      const cx = hx + 9, cy = hy - 2;
      ctx.fillStyle = dim('#1f2230'); ctx.beginPath(); ctx.rect(cx - 16, cy - 6, 34, 12); ctx.fill();
      ctx.strokeStyle = rgba('#ff2bd6', 0.85); ctx.lineWidth = 1.5; ctx.strokeRect(cx - 16, cy - 6, 34, 12);
      for (const ox of [-8, 9]) {
        ctx.fillStyle = '#0b0b12'; ctx.beginPath(); ctx.ellipse(cx + ox, cy - 6, 7.5, 3.4, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba(ox < 0 ? '#4cc9f0' : '#ff2bd6', 0.9); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.ellipse(cx + ox, cy - 6, 5 + Math.sin(t * 8) * 0.5, 2.2, 0, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = '#22d3ee'; for (let k = 0; k < 5; k++) ctx.fillRect(cx - 12 + k * 6, cy + 1, 3, 2 + ((Math.sin(t * 12 + k) + 1) * 1.5));
      return [cx, cy - 6];
    }
    case 'bigglove': {
      const s = 1.35 * Math.min(1.25, R.bulk || 1);
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI / 2 - armAng);
      const g = ctx.createRadialGradient(4, 0, 2, 4, 0, 16 * s);
      g.addColorStop(0, rgba('#4ade80', 0.45 * glow)); g.addColorStop(1, 'rgba(74,222,128,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(4, 0, 16 * s, 0, TAU); ctx.fill();
      ctx.fillStyle = dim('#6b7280'); ctx.beginPath(); ctx.ellipse(3, 0, 9 * s, 8 * s, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = dim('#16a34a'); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(10 * s, -6 * s + k * 4 * s, 3.2 * s, 2 * s, 0, 0, TAU); ctx.fill(); }
      ctx.fillStyle = dim('#86efac'); for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(12 * s, -6 * s + k * 4 * s, 1 * s, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = dim('#22c55e'); ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(3, 0, 9 * s, 8 * s, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      return [hx, hy];
    }
    case 'bonesickle': {
      ctx.strokeStyle = dim('#cbbf9f'); ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 8, hy - dy * 8); ctx.lineTo(hx + dx * 34, hy + dy * 34); ctx.stroke();
      const tx = hx + dx * 34, ty = hy + dy * 34;
      ctx.fillStyle = dim('#a89f86');
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(tx + px * 22 + dx * 6, ty + py * 22 + dy * 6, tx + px * 26 - dx * 12, ty + py * 26 - dy * 12);
      ctx.quadraticCurveTo(tx + px * 14 - dx * 2, ty + py * 14 - dy * 2, tx - dx * 4, ty - dy * 4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = rgba('#34d399', 0.5 + 0.4 * Math.sin(t * 5)); ctx.lineWidth = 2; ctx.stroke();
      return [tx + px * 20, ty + py * 20];
    }
    case 'boneclub': {
      ctx.strokeStyle = dim('#cbbf9f'); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 6, hy - dy * 6); ctx.lineTo(hx + dx * 34, hy + dy * 34); ctx.stroke();
      const tx = hx + dx * 38, ty = hy + dy * 38;
      const g = ctx.createRadialGradient(tx, ty, 1, tx, ty, 16);
      g.addColorStop(0, 'rgba(200,120,255,0.9)'); g.addColorStop(1, 'rgba(120,40,200,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, ty, 16 + Math.sin(t * 7) * 2, 0, TAU); ctx.fill();
      ctx.fillStyle = dim('#cbbf9f'); ctx.beginPath(); ctx.arc(tx + px * 4, ty + py * 4, 5.5, 0, TAU); ctx.arc(tx - px * 4, ty - py * 4, 5.5, 0, TAU); ctx.fill();
      return [tx, ty];
    }
    case 'stoneclub': {
      ctx.strokeStyle = dim('#6b4a2f'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hx - dx * 6, hy - dy * 6); ctx.lineTo(hx + dx * 12, hy + dy * 12); ctx.stroke();
      ctx.save(); ctx.translate(hx + dx * 34, hy + dy * 34); ctx.rotate(Math.PI / 2 - ang);
      const g = ctx.createLinearGradient(-26, -12, 26, 12);
      g.addColorStop(0, dim('#a8adb3')); g.addColorStop(1, dim('#5b6066'));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-24, -10); ctx.lineTo(18, -14); ctx.lineTo(28, -4); ctx.lineTo(26, 12); ctx.lineTo(-22, 13); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-6, -11); ctx.lineTo(-2, 1); ctx.lineTo(8, 4); ctx.moveTo(12, -13); ctx.lineTo(14, 12); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.beginPath(); ctx.ellipse(2, -12, 18, 3, -0.05, 0, TAU); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#b08d57'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(hx - px * 4, hy - py * 4); ctx.lineTo(hx + px * 4, hy + py * 4); ctx.stroke();
      return [hx + dx * 50, hy + dy * 50];
    }
    case 'bighand': {
      ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.PI / 2 - armAng);
      ctx.fillStyle = dim(R.skin);
      ctx.beginPath(); ctx.ellipse(4, 0, 9, 8, 0, 0, TAU); ctx.fill();
      for (let k = 0; k < 4; k++) { ctx.beginPath(); ctx.ellipse(13, -5 + k * 3.5, 5, 1.8, 0.15 * (k - 1.5), 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.ellipse(6, -8, 4, 2, -0.8, 0, TAU); ctx.fill();
      ctx.strokeStyle = shade(R.skin, -0.35); ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(4, 0, 9, 8, 0, 0, TAU); ctx.stroke();
      ctx.restore();
      return [hx, hy];
    }
    case 'axe': {
      ctx.strokeStyle = dim('#5d4037'); ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 14, hy - dy * 14); ctx.lineTo(hx + dx * 54, hy + dy * 54); ctx.stroke();
      const cx = hx + dx * 46, cy = hy + dy * 46;
      ctx.fillStyle = dim(col);
      ctx.beginPath(); ctx.moveTo(cx - dx * 7, cy - dy * 7);
      ctx.quadraticCurveTo(cx + px * 26 - dx * 12, cy + py * 26 - dy * 12, cx + px * 24 + dx * 14, cy + py * 24 + dy * 14);
      ctx.quadraticCurveTo(cx + px * 14, cy + py * 14, cx + dx * 7, cy + dy * 7); ctx.closePath(); ctx.fill();
      return [cx + px * 22, cy + py * 22];
    }
    case 'wrench': {
      ctx.strokeStyle = dim('#adb5bd'); ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(hx - dx * 6, hy - dy * 6); ctx.lineTo(hx + dx * 40, hy + dy * 40); ctx.stroke();
      return [hx + dx * 44, hy + dy * 44];
    }
    case 'staff': {
      ctx.strokeStyle = dim('#f1e3c8'); ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.moveTo(hx - dx * 28, hy - dy * 28); ctx.lineTo(hx + dx * 46, hy + dy * 46); ctx.stroke();
      const tx = hx + dx * 52, ty = hy + dy * 52;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(tx, ty, 6, 0, TAU); ctx.fill();
      return [tx, ty];
    }
    case 'wand': {
      ctx.strokeStyle = dim('#f8f9fa'); ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(hx - dx * 4, hy - dy * 4); ctx.lineTo(hx + dx * 24, hy + dy * 24); ctx.stroke();
      const tx = hx + dx * 28, ty = hy + dy * 28;
      ctx.fillStyle = '#ffe066'; star(ctx, tx, ty, 7.5, 3.2); ctx.fill();
      return [tx, ty];
    }
    default:
      return null;
  }
}
