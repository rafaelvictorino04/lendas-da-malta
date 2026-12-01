// =============================================================
//  Rato e teclado (controlos ao estilo MOBA)
// =============================================================
import { MAP_SIZE } from './config.js';
import { CHAMP_BY_ID } from './champions.js';

const ABILITY_KEYS = { KeyQ: 0, KeyW: 1, KeyE: 2, KeyR: 3 };

export class Input {
  constructor(app) {
    this.app = app;
    this.canvas = app.canvas;
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2 };
    this.mouseWorld = { x: 0, y: 0 };
    this.keys = new Set();
    this.aiming = null;
    this.amove = false;
    this.showRange = false;
    this.rmbHeld = false;
    this.lastMoveSent = 0;
    this.camLock = localStorage.getItem('ldm_camlock') !== '0';
    this.leftMove = localStorage.getItem('ldm_leftmove') === '1';
    this.enabled = false;
    this.miniDrag = false;
    const c = this.canvas;
    c.addEventListener('contextmenu', (e) => e.preventDefault());
    c.addEventListener('mousemove', (e) => { this.mouse.x = e.clientX; this.mouse.y = e.clientY; });
    c.addEventListener('mousedown', (e) => this.onMouseDown(e));
    window.addEventListener('mouseup', (e) => { if (e.button === 2 || (this.leftMove && e.button === 0)) this.rmbHeld = false; this.miniDrag = false; });
    c.addEventListener('wheel', (e) => {
      if (!this.enabled) return;
      e.preventDefault();
      const r = app.renderer;
      r.cam.zoom = Math.max(0.55, Math.min(1.3, r.cam.zoom * (e.deltaY > 0 ? 0.92 : 1.08)));
    }, { passive: false });
    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.onKeyUp(e));
    window.addEventListener('blur', () => { this.keys.clear(); this.rmbHeld = false; this.aiming = null; this.app.hud.showScoreboard(false); });
    const mm = app.minimap;
    mm.addEventListener('contextmenu', (e) => e.preventDefault());
    mm.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      e.preventDefault(); e.stopPropagation();
      const p = this.miniToWorld(e);
      if (e.button === 2) { this.app.sendAction({ type: 'move', x: p.x, y: p.y }); this.clickFx(p); }
      else { this.miniDrag = true; this.camLock = false; this.app.renderer.cam.x = p.x; this.app.renderer.cam.y = p.y; }
    });
    mm.addEventListener('mousemove', (e) => {
      if (!this.miniDrag) return;
      const p = this.miniToWorld(e);
      this.app.renderer.cam.x = p.x; this.app.renderer.cam.y = p.y;
    });
  }
  miniToWorld(e) {
    const r = this.app.minimap.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * MAP_SIZE, y: ((e.clientY - r.top) / r.height) * MAP_SIZE };
  }
  get world() { return this.app.world; }
  me() { return this.world && this.world.me; }
  send(a) { this.app.sendAction(a); }
  clickFx(p, color = '#7bf1a8') { this.app.renderer.addP({ type: 'ring', x: p.x, y: p.y, r0: 40, r1: 10, life: 0.35, max: 0.35, color, width: 5 }); }

  hovered() {
    const w = this.world;
    if (!w) return null;
    return this.app.renderer.pick(w, this.mouse.x, this.mouse.y, w.myTeam);
  }

  onMouseDown(e) {
    if (!this.enabled) return;
    this.app.audio.unlock();
    if (document.activeElement && document.activeElement.id === 'chatin') document.activeElement.blur();
    const w = this.world, me = this.me();
    if (!w || !me) return;
    // Ctrl+clique (Mac) conta como botão direito
    if (e.button === 0 && e.ctrlKey) e = { button: 2 };
    const isMove = e.button === 2 || (this.leftMove && e.button === 0 && this.aiming === null && !this.amove);
    if (e.button === 0 && this.aiming !== null) { this.castAim(this.aiming); this.aiming = null; return; }
    if (e.button === 0 && this.amove) {
      this.amove = false; this.showRange = false;
      const p = this.app.renderer.screenToWorld(this.mouse.x, this.mouse.y);
      this.send({ type: 'amove', x: p.x, y: p.y }); this.clickFx(p, '#ff6b6b');
      return;
    }
    if (e.button === 2 && (this.aiming !== null || this.amove)) { this.aiming = null; this.amove = false; this.showRange = false; return; }
    if (isMove) { this.rmbHeld = true; this.moveOrAttack(true); }
  }
  moveOrAttack(click) {
    const w = this.world;
    const t = this.hovered();
    const p = this.app.renderer.screenToWorld(this.mouse.x, this.mouse.y);
    if (t && t.team !== w.myTeam && !t.dead) {
      if (click) { this.send({ type: 'attack', id: t.id }); this.clickFx({ x: t.rx ?? t.x, y: t.ry ?? t.y }, '#ff6b6b'); }
    } else {
      this.send({ type: 'move', x: p.x, y: p.y });
      if (click) this.clickFx(p);
    }
    this.lastMoveSent = performance.now();
  }

  abilityDef(slot) { const me = this.me(); return me ? CHAMP_BY_ID[me.champId].abilities[slot] : null; }
  castAim(slot) {
    const p = this.app.renderer.screenToWorld(this.mouse.x, this.mouse.y);
    const t = this.hovered();
    this.send({ type: 'cast', s: slot, x: p.x, y: p.y, id: t ? t.id : 0 });
  }
  castFromHud(slot) {
    if (slot >= 4) { this.castAim(slot); return; }
    const ab = this.abilityDef(slot);
    if (!ab) return;
    if (ab.target === 'self') this.castAim(slot); else this.aiming = slot;
  }

  onKeyDown(e) {
    const app = this.app;
    const active = document.activeElement;
    const typing = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');
    if (!this.enabled) return;
    if (typing) {
      if (active.id === 'chatin') {
        if (e.code === 'Enter') { e.preventDefault(); app.sendChat(active.value); active.value = ''; active.blur(); app.hud.root.classList.remove('chatting'); }
        else if (e.code === 'Escape') { active.value = ''; active.blur(); app.hud.root.classList.remove('chatting'); }
      }
      return;
    }
    if (e.code === 'Tab') { e.preventDefault(); app.hud.showScoreboard(true); return; }
    if (e.repeat && !(e.code in ABILITY_KEYS)) { if (e.code === 'Space') e.preventDefault(); return; }
    app.audio.unlock();
    this.keys.add(e.code);
    if (e.code in ABILITY_KEYS) {
      e.preventDefault();
      if (e.repeat) return;
      const slot = ABILITY_KEYS[e.code];
      if (e.ctrlKey || e.altKey || e.metaKey) { this.send({ type: 'lvl', s: slot }); app.audio.play('click'); return; }
      const ab = this.abilityDef(slot);
      if (!ab) return;
      const det = this.world?.meDetail;
      if (det && det.ranks[slot] === 0) {
        if (det.canLevel[slot]) { this.send({ type: 'lvl', s: slot }); app.audio.play('click'); } else app.audio.play('error');
        return;
      }
      if (ab.target === 'self') this.castAim(slot);
      else this.aiming = slot;
      return;
    }
    switch (e.code) {
      case 'KeyD': this.castAim(4); break;
      case 'KeyF': this.castAim(5); break;
      case 'KeyB': this.send({ type: 'recall' }); break;
      case 'KeyS': this.send({ type: 'stop' }); this.aiming = null; break;
      case 'KeyA': this.amove = true; this.showRange = true; break;
      case 'KeyC': this.showRange = !this.showRange; break;
      case 'KeyP': app.hud.toggleShop(); break;
      case 'KeyY': this.camLock = !this.camLock; localStorage.setItem('ldm_camlock', this.camLock ? '1' : '0'); app.toast(this.camLock ? 'Câmara presa ao campeão (Y)' : 'Câmara livre (Y)'); break;
      case 'KeyG': app.ping(this.app.renderer.screenToWorld(this.mouse.x, this.mouse.y)); break;
      case 'Space': e.preventDefault(); break;
      case 'Enter': {
        e.preventDefault();
        const ci = document.getElementById('chatin');
        app.hud.root.classList.add('chatting');
        ci.focus();
        break;
      }
      case 'Escape':
        if (this.aiming !== null || this.amove) { this.aiming = null; this.amove = false; this.showRange = false; }
        else if (app.hud.shopOpen()) app.hud.toggleShop(false);
        else app.togglePause();
        break;
      default:
        if (/^Digit[1-6]$/.test(e.code)) this.send({ type: 'use', idx: +e.code.slice(5) - 1 });
        break;
    }
  }
  onKeyUp(e) {
    this.keys.delete(e.code);
    if (!this.enabled) return;
    if (e.code === 'Tab') { this.app.hud.showScoreboard(false); return; }
    if (e.code in ABILITY_KEYS) {
      const slot = ABILITY_KEYS[e.code];
      if (this.aiming === slot) { this.castAim(slot); this.aiming = null; }
    }
  }

  update(dt) {
    const w = this.world;
    if (!w) return;
    const r = this.app.renderer;
    this.mouseWorld = r.screenToWorld(this.mouse.x, this.mouse.y);
    const t = this.enabled ? this.hovered() : null;
    r.hoverId = t ? t.id : 0;
    this.canvas.style.cursor = t && t.team !== w.myTeam ? 'crosshair' : 'default';
    if (!this.enabled) return;
    // segurar o botão direito = continuar a andar
    if (this.rmbHeld && performance.now() - this.lastMoveSent > 140) {
      const h = this.hovered();
      if (!(h && h.team !== w.myTeam)) this.moveOrAttack(false);
    }
    const me = this.me();
    const follow = this.camLock || this.keys.has('Space');
    if (me && follow) {
      const k = Math.min(1, dt * 10);
      r.cam.x += ((me.rx ?? me.x) - r.cam.x) * k;
      r.cam.y += ((me.ry ?? me.y) - r.cam.y) * k;
    } else {
      const sp = 1600 * dt / r.cam.zoom;
      const m = 14;
      if (this.mouse.x < m || this.keys.has('ArrowLeft')) r.cam.x -= sp;
      if (this.mouse.x > innerWidth - m || this.keys.has('ArrowRight')) r.cam.x += sp;
      if (this.mouse.y < m || this.keys.has('ArrowUp')) r.cam.y -= sp;
      if (this.mouse.y > innerHeight - m || this.keys.has('ArrowDown')) r.cam.y += sp;
    }
    r.cam.x = Math.max(0, Math.min(MAP_SIZE, r.cam.x));
    r.cam.y = Math.max(0, Math.min(MAP_SIZE, r.cam.y));
  }
}
