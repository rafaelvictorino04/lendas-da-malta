// =============================================================
//  HUD em DOM: barra principal, loja, placar, chat, anúncios
// =============================================================
import { CHAMP_BY_ID, SPELLS, V, avatarStyle, avatarText } from './champions.js';
import { ITEMS, ITEM_BY_ID, SHOP_CATS, fmtStat } from './items.js';
import { TEAMS, ROLE_NAMES } from './config.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtTime = (t) => `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const KEYS = ['Q', 'W', 'E', 'R'];

export class Hud {
  constructor(app) {
    this.app = app;
    this.root = $('#hud');
    this.cache = {};
    this.shopCat = 'Recomendados';
    this.shopSel = null;
    this.feed = [];
    this.annTimer = 0;
    this.champId = null;
    this.built = false;
    this.tooltip = $('#tooltip');
    this.bindStatic();
  }

  bindStatic() {
    $('#shopBtn').addEventListener('click', () => this.toggleShop());
    $('#recallBtn').addEventListener('click', () => this.app.sendAction({ type: 'recall' }));
    $('#shop .close').addEventListener('click', () => this.toggleShop(false));
    $('#helpBtn').addEventListener('click', () => this.app.showControls());
    const tabs = $('#shop .shop-tabs');
    tabs.innerHTML = ['Recomendados', ...SHOP_CATS].map((c) => `<button data-cat="${c}">${c}</button>`).join('');
    tabs.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; this.shopCat = b.dataset.cat; this.renderShop(true); });
    $('#shop .shop-grid').addEventListener('click', (e) => {
      const it = e.target.closest('.sitem'); if (!it) return;
      this.shopSel = it.dataset.id; this.renderShop(true);
    });
    $('#shop .shop-grid').addEventListener('dblclick', (e) => { const it = e.target.closest('.sitem'); if (it) this.buy(it.dataset.id); });
    $('#shop .shop-grid').addEventListener('contextmenu', (e) => { e.preventDefault(); const it = e.target.closest('.sitem'); if (it) this.buy(it.dataset.id); });
    $('#shop .shop-detail').addEventListener('click', (e) => {
      if (e.target.closest('.buy')) this.buy(this.shopSel);
      const comp = e.target.closest('[data-comp]'); if (comp) { this.shopSel = comp.dataset.comp; this.renderShop(true); }
    });
    $('#shop .shop-inv').addEventListener('click', (e) => { const b = e.target.closest('.sell'); if (b) this.app.sendAction({ type: 'sell', idx: +b.dataset.idx }); });
    // tooltips
    document.addEventListener('mouseover', (e) => {
      const t = e.target.closest('[data-tip]');
      if (!t) { this.hideTip(); return; }
      this.showTip(t.dataset.tip, t);
    });
    document.addEventListener('mouseout', (e) => { if (e.target.closest('[data-tip]')) this.hideTip(); });
  }
  buy(id) {
    if (!id) return;
    this.app.sendAction({ type: 'buy', item: id });
    this.app.audio.play('buy');
  }
  showTip(key, el) {
    const html = this.tipHtml(key);
    if (!html) return;
    const tt = this.tooltip;
    tt.innerHTML = html;
    tt.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    const w = tt.offsetWidth, h = tt.offsetHeight;
    let x = r.left + r.width / 2 - w / 2, y = r.top - h - 10;
    if (y < 8) y = r.bottom + 10;
    x = Math.max(8, Math.min(window.innerWidth - w - 8, x));
    tt.style.left = x + 'px'; tt.style.top = y + 'px';
  }
  hideTip() { this.tooltip.classList.add('hidden'); }
  tipHtml(key) {
    const [kind, a, b] = key.split(':');
    const det = this.app.world?.meDetail;
    if (kind === 'ab') {
      const def = CHAMP_BY_ID[a];
      const slot = +b;
      const ab = def.abilities[slot];
      const cd = Array.isArray(ab.cd) ? ab.cd.join('/') : ab.cd;
      const cost = Array.isArray(ab.cost) ? ab.cost.join('/') : ab.cost;
      return `<div class="tt-title">${ab.icon} ${esc(ab.name)} <span class="tt-key">[${KEYS[slot]}]</span></div>
        <div class="tt-meta">Recarga: ${cd}s · Mana: ${cost}${ab.range ? ` · Alcance: ${ab.range}` : ''}</div>
        <div class="tt-desc">${esc(ab.desc)}</div>
        ${det ? `<div class="tt-meta">Nível ${det.ranks[slot]} / ${slot === 3 ? 3 : 5}${det.canLevel[slot] ? ' · <b>Ctrl+' + KEYS[slot] + '</b> para subir' : ''}</div>` : ''}`;
    }
    if (kind === 'pas') {
      const def = CHAMP_BY_ID[a];
      return `<div class="tt-title">${def.passive.icon} ${esc(def.passive.name)} <span class="tt-key">[Passiva]</span></div><div class="tt-desc">${esc(def.passive.desc)}</div>`;
    }
    if (kind === 'sp') {
      const s = SPELLS[+a];
      return `<div class="tt-title">${s.icon} ${s.name} <span class="tt-key">[${s.key}]</span></div><div class="tt-meta">Recarga: ${s.cd}s</div><div class="tt-desc">${s.desc}</div>`;
    }
    if (kind === 'it') {
      const it = ITEM_BY_ID[a];
      if (!it) return '';
      return `<div class="tt-title">${it.icon} ${esc(it.name)} <span class="tt-gold">🪙 ${it.cost}</span></div>
        <div class="tt-stats">${Object.entries(it.stats).map(([k, v]) => fmtStat(k, v)).join('<br>')}</div>
        ${it.desc ? `<div class="tt-desc">${esc(it.desc)}</div>` : ''}`;
    }
    if (kind === 'st') return `<div class="tt-desc">${esc(a)}</div>`;
    return '';
  }

  // ------------------------------------------------------------ construção da barra
  build(world) {
    const me = world.me;
    if (!me) return;
    const def = CHAMP_BY_ID[me.champId];
    this.champId = def.id;
    $('#portrait .emoji').textContent = avatarText(def);
    $('#portrait .emoji').style.cssText = avatarStyle(def);
    $('#portrait').style.setProperty('--c', def.color);
    $('#portrait').dataset.tip = `st:${def.name} — ${def.title} (${def.role})`;
    const abs = $('#abilities');
    abs.innerHTML = `
      <div class="ab passive" data-tip="pas:${def.id}"><div class="icon">${def.passive.icon}</div><div class="key">P</div></div>
      ${def.abilities.map((ab, i) => `
        <div class="ab ${i === 3 ? 'ult' : ''}" data-slot="${i}" data-tip="ab:${def.id}:${i}">
          <div class="icon">${ab.icon}</div><div class="cd"></div><div class="cdt"></div>
          <div class="key">${KEYS[i]}</div><div class="cost"></div>
          <div class="ranks">${'<i></i>'.repeat(i === 3 ? 3 : 5)}</div>
          <button class="lvlup" data-slot="${i}" tabindex="-1">+</button>
        </div>`).join('')}
      <div class="spells">
        ${SPELLS.map((s, i) => `<div class="ab spell" data-slot="${4 + i}" data-tip="sp:${i}"><div class="icon">${s.icon}</div><div class="cd"></div><div class="cdt"></div><div class="key">${s.key}</div></div>`).join('')}
      </div>`;
    abs.querySelectorAll('.lvlup').forEach((b) => b.addEventListener('mousedown', (e) => { e.stopPropagation(); this.app.sendAction({ type: 'lvl', s: +b.dataset.slot }); this.app.audio.play('click'); }));
    abs.querySelectorAll('.ab[data-slot]').forEach((el) => el.addEventListener('mousedown', (e) => {
      if (e.target.closest('.lvlup')) return;
      this.app.input.castFromHud(+el.dataset.slot);
    }));
    const inv = $('#items');
    inv.innerHTML = [0, 1, 2, 3, 4, 5].map((i) => `<div class="item" data-idx="${i}"><span class="ic"></span><span class="cnt"></span><span class="k">${i + 1}</span></div>`).join('');
    inv.querySelectorAll('.item').forEach((el) => el.addEventListener('mousedown', () => this.app.sendAction({ type: 'use', idx: +el.dataset.idx })));
    this.built = true;
    this.cache = {};
  }
  set(key, val, fn) { if (this.cache[key] !== val) { this.cache[key] = val; fn(val); } }

  update(world, dt) {
    if (!world.me) return;
    if (!this.built || this.champId !== world.me.champId) this.build(world);
    const me = world.me, d = world.meDetail;
    if (!d) return;
    const def = CHAMP_BY_ID[me.champId];
    // barras
    const hp = Math.max(0, d.hp ?? me.hp), maxHp = d.maxHp ?? me.maxHp;
    const sh = me.shieldAmt || 0;
    const tot = Math.max(maxHp, hp + sh);
    this.set('hp', `${Math.ceil(hp)}|${Math.round(maxHp)}|${Math.round(sh)}`, () => {
      $('#hpbar .fill').style.width = (100 * hp) / tot + '%';
      $('#hpbar .shield').style.left = (100 * hp) / tot + '%';
      $('#hpbar .shield').style.width = (100 * sh) / tot + '%';
      $('#hpbar span').textContent = `${Math.ceil(hp)} / ${Math.round(maxHp)}`;
    });
    this.set('mp', `${Math.floor(d.mana)}|${Math.round(d.maxMana)}`, () => {
      $('#mpbar .fill').style.width = (100 * d.mana) / Math.max(1, d.maxMana) + '%';
      $('#mpbar span').textContent = `${Math.floor(d.mana)} / ${Math.round(d.maxMana)}`;
    });
    this.set('lvl', d.level, (v) => { $('#portrait .lvl').textContent = v; });
    const xpP = d.level >= 18 ? 1 : d.xp / d.xpNext;
    this.set('xp', Math.round(xpP * 100), (v) => $('#portrait').style.setProperty('--xp', v / 100));
    this.set('gold', d.gold, (v) => { $('#gold').textContent = v; $('#shop .gold').textContent = `🪙 ${v}`; });
    // habilidades
    for (let i = 0; i < 6; i++) {
      const el = $(`#abilities .ab[data-slot="${i}"]`);
      if (!el) continue;
      const cd = d.cd[i], max = d.cdMax[i] || 1;
      const learned = i >= 4 || d.ranks[i] > 0;
      let cost = 0;
      if (i < 4) { const ab = def.abilities[i]; cost = V(ab.cost, Math.max(0, d.ranks[i] - 1)) || 0; }
      const noMana = i < 4 && learned && d.mana < cost;
      const state = `${learned}|${noMana}|${cd > 0 ? Math.ceil(cd * 10) : 0}|${i < 4 ? d.ranks[i] : ''}|${i < 4 ? d.canLevel[i] : ''}|${cost}`;
      this.set('ab' + i, state, () => {
        el.classList.toggle('locked', !learned);
        el.classList.toggle('nomana', noMana);
        el.classList.toggle('oncd', cd > 0);
        el.querySelector('.cd').style.setProperty('--p', cd > 0 ? cd / max : 0);
        el.querySelector('.cdt').textContent = cd > 0 ? (cd < 1 ? cd.toFixed(1) : Math.ceil(cd)) : '';
        if (i < 4) {
          el.querySelector('.cost').textContent = learned && cost ? cost : '';
          el.querySelectorAll('.ranks i').forEach((r, k) => r.classList.toggle('on', k < d.ranks[i]));
          el.querySelector('.lvlup').classList.toggle('show', d.canLevel[i]);
        }
      });
    }
    this.set('casting', d.casting, (v) => document.querySelectorAll('#abilities .ab').forEach((el) => el.classList.toggle('casting', +el.dataset.slot === v)));
    // itens
    const itemsKey = JSON.stringify(d.items);
    this.set('items', itemsKey, () => {
      document.querySelectorAll('#items .item').forEach((el, i) => {
        const it = d.items[i];
        el.querySelector('.ic').textContent = it ? ITEM_BY_ID[it[0]].icon : '';
        el.querySelector('.cnt').textContent = it && it[1] > 1 ? it[1] : '';
        el.dataset.tip = it ? `it:${it[0]}` : '';
        el.classList.toggle('filled', !!it);
      });
      if (!$('#shop').classList.contains('hidden')) this.renderShop(false);
    });
    // stats
    const st = d.st;
    this.set('stats', JSON.stringify(st), () => {
      $('#stats').innerHTML = [
        ['⚔️', st.ad, 'Dano de Ataque'], ['✨', st.ap, 'Poder de Habilidade'], ['🛡️', st.armor, 'Armadura'], ['🔰', st.mr, 'Resistência Mágica'],
        ['⚡', st.as, 'Velocidade de Ataque'], ['👟', st.ms, 'Velocidade de Movimento'], ['⏱️', st.haste, 'Aceleração de Habilidade'], ['💥', st.crit + '%', 'Crítico'],
      ].map(([i, v, n]) => `<div data-tip="st:${n}"><span>${i}</span>${v}</div>`).join('');
    });
    // topo
    const sb = world.score;
    if (sb) {
      const mine = world.myTeam;
      this.set('kills', `${sb.kills[0]}-${sb.kills[1]}-${mine}`, () => {
        $('#kBlue').textContent = sb.kills[mine]; $('#kRed').textContent = sb.kills[1 - mine];
      });
      this.set('towers', `${sb.towers[mine]}-${sb.towers[1 - mine]}`, () => { $('#towers').textContent = `🏰 ${sb.towers[mine]} - ${sb.towers[1 - mine]}`; });
      this.set('kda', (() => { const p = sb.players.find((x) => x.slot === me.slot); return p ? `${p.k} / ${p.d} / ${p.a}  ·  🗡️ ${p.cs}` : ''; })(), (v) => { $('#mykda').textContent = v; });
    }
    this.set('clock', Math.floor(world.time), (v) => { $('#clock').textContent = fmtTime(v); });
    // recall
    this.set('recall', Math.round((d.recall || 0) * 50), (v) => {
      const el = $('#recallbar');
      el.classList.toggle('hidden', v <= 0);
      el.querySelector('.fill').style.width = v * 2 + '%';
    });
    // morte
    this.set('dead', me.dead ? Math.ceil(d.respawn) : -1, (v) => {
      const el = $('#death');
      el.classList.toggle('hidden', v < 0);
      document.body.classList.toggle('is-dead', v >= 0);
      if (v >= 0) el.innerHTML = `<div class="dtitle">Foste eliminado</div><div class="dtime">Renasces em <b>${v}</b>s</div><div class="dtip">Podes fazer compras enquanto esperas (tecla P).</div>`;
    });
    this.set('canShop', d.canShop, (v) => $('#shop').classList.toggle('far', !v));
    // anúncios
    if (this.annTimer > 0) { this.annTimer -= dt; if (this.annTimer <= 0) $('#announce').classList.remove('show'); }
    const now = performance.now();
    let changed = false;
    this.feed = this.feed.filter((f) => { if (now - f.at > 9000) { f.el.remove(); changed = true; return false; } return true; });
    void changed;
    if (!$('#scoreboard').classList.contains('hidden')) this.renderScoreboard(world);
  }

  // ------------------------------------------------------------ eventos
  handleEvents(evs, world) {
    for (const ev of evs) {
      if (ev.t === 'kill') this.addKill(ev, world);
      else if (ev.t === 'ann') this.announce(ev.s, ev.c, ev.big, world);
      else if (ev.t === 'chat') this.addChat(ev.n, ev.s, ev.team, world);
    }
  }
  addKill(ev, world) {
    const box = $('#killfeed');
    const el = document.createElement('div');
    const kc = ev.kc ? CHAMP_BY_ID[ev.kc] : null, vc = CHAMP_BY_ID[ev.vc];
    const mine = world.myTeam;
    const kcls = ev.kteam === mine ? 'ally' : 'enemy', vcls = ev.vteam === mine ? 'ally' : 'enemy';
    const killer = kc ? `<span class="${kcls}">${kc.emoji} ${esc(ev.kn)}</span>` : `<span class="neutral">${ev.kt === 'tower' ? '🏰 Torre' : ev.kt === 'minion' ? '👾 Minion' : ev.kt === 'monster' ? '🐺 Monstro' : '☠️'}</span>`;
    el.className = 'kf';
    el.innerHTML = `${killer}<span class="sword">⚔</span><span class="${vcls}">${vc ? vc.emoji : ''} ${esc(ev.vn)}</span>${ev.an ? `<span class="assist">+${ev.an}</span>` : ''}`;
    box.prepend(el);
    this.feed.push({ el, at: performance.now() });
    while (box.children.length > 6) { const last = box.lastChild; this.feed = this.feed.filter((f) => f.el !== last); last.remove(); }
    const meSlot = world.me ? world.me.id : -1;
    if (ev.k === meSlot) this.app.audio.play('kill');
  }
  announce(text, team, big, world) {
    const el = $('#announce');
    const mine = world ? world.myTeam : 0;
    el.className = 'show ' + (team < 0 ? 'neutral' : team === mine ? 'ally' : 'enemy') + (big ? ' big' : '');
    el.textContent = text;
    this.annTimer = big ? 3.5 : 2.5;
    if (big) this.app.audio.say(text);
  }
  addChat(name, text, team, world) {
    const log = $('#chatlog');
    const el = document.createElement('div');
    const cls = team === undefined || team < 0 ? 'sys' : team === (world ? world.myTeam : 0) ? 'ally' : 'enemy';
    el.innerHTML = name ? `<b class="${cls}">${esc(name)}:</b> ${esc(text)}` : `<i class="sys">${esc(text)}</i>`;
    log.appendChild(el);
    while (log.children.length > 8) log.firstChild.remove();
    log.classList.add('active');
    clearTimeout(this.chatFade);
    this.chatFade = setTimeout(() => log.classList.remove('active'), 8000);
  }

  // ------------------------------------------------------------ loja
  toggleShop(on) {
    const el = $('#shop');
    const show = on === undefined ? el.classList.contains('hidden') : on;
    el.classList.toggle('hidden', !show);
    if (show) this.renderShop(true);
  }
  shopOpen() { return !$('#shop').classList.contains('hidden'); }
  price(id, d) {
    const def = ITEM_BY_ID[id];
    if (!def.from || !d) return def.cost;
    let p = def.cost;
    const have = {};
    for (const it of d.items) if (it) have[it[0]] = (have[it[0]] || 0) + 1;
    for (const c of def.from) if (have[c] > 0) { have[c]--; p -= ITEM_BY_ID[c].cost; }
    return Math.max(0, p);
  }
  renderShop(full) {
    const w = this.app.world;
    const d = w?.meDetail;
    if (!d || !w.me) return;
    const def = CHAMP_BY_ID[w.me.champId];
    document.querySelectorAll('#shop .shop-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.cat === this.shopCat));
    let list;
    if (this.shopCat === 'Recomendados') {
      const ids = new Set(['pocao', ...def.build]);
      for (const id of def.build) for (const c of ITEM_BY_ID[id].from || []) ids.add(c);
      list = [...ids].map((id) => ITEM_BY_ID[id]);
    } else list = ITEMS.filter((i) => i.cat === this.shopCat);
    if (!this.shopSel) this.shopSel = def.build[0];
    const owned = new Set(d.items.filter(Boolean).map((i) => i[0]));
    $('#shop .shop-grid').innerHTML = list.map((it) => {
      const p = this.price(it.id, d);
      return `<div class="sitem ${it.id === this.shopSel ? 'sel' : ''} ${d.gold >= p ? 'can' : 'cant'} ${owned.has(it.id) ? 'owned' : ''}" data-id="${it.id}" data-tip="it:${it.id}">
        <div class="ic">${it.icon}</div><div class="nm">${esc(it.name)}</div><div class="pr">🪙 ${p}</div></div>`;
    }).join('');
    const sel = ITEM_BY_ID[this.shopSel];
    if (sel) {
      const p = this.price(sel.id, d);
      const builds = ITEMS.filter((i) => i.from && i.from.includes(sel.id));
      $('#shop .shop-detail').innerHTML = `
        <div class="sd-head"><span class="ic">${sel.icon}</span><div><div class="nm">${esc(sel.name)}</div><div class="pr">🪙 ${p}${p !== sel.cost ? ` <s>${sel.cost}</s>` : ''}</div></div></div>
        <div class="sd-stats">${Object.entries(sel.stats).map(([k, v]) => `<div>${fmtStat(k, v)}</div>`).join('') || ''}</div>
        ${sel.desc ? `<div class="sd-desc">${esc(sel.desc)}</div>` : ''}
        ${sel.from ? `<div class="sd-sub">Componentes</div><div class="sd-comps">${sel.from.map((c) => `<span data-comp="${c}" data-tip="it:${c}">${ITEM_BY_ID[c].icon}</span>`).join('')}</div>` : ''}
        ${builds.length ? `<div class="sd-sub">Evolui para</div><div class="sd-comps">${builds.map((c) => `<span data-comp="${c.id}" data-tip="it:${c.id}">${c.icon}</span>`).join('')}</div>` : ''}
        <button class="buy" ${d.gold >= p && d.canShop ? '' : 'disabled'}>Comprar</button>
        <div class="sd-hint">Duplo-clique ou botão direito num item para comprar.</div>`;
    }
    $('#shop .shop-inv').innerHTML = d.items.map((it, i) => it
      ? `<div class="inv" data-tip="it:${it[0]}"><span>${ITEM_BY_ID[it[0]].icon}${it[1] > 1 ? `<small>${it[1]}</small>` : ''}</span><button class="sell" data-idx="${i}">Vender ${Math.floor(ITEM_BY_ID[it[0]].cost * 0.7)}</button></div>`
      : '<div class="inv empty"></div>').join('');
    void full;
  }

  // ------------------------------------------------------------ placar
  showScoreboard(on) { $('#scoreboard').classList.toggle('hidden', !on); if (on) this.renderScoreboard(this.app.world); }
  renderScoreboard(world) {
    const sb = world?.score;
    if (!sb) return;
    const key = JSON.stringify(sb);
    if (this.cache.sb === key) return;
    this.cache.sb = key;
    const mine = world.myTeam;
    const col = (team) => {
      const ps = sb.players.filter((p) => p.team === team);
      return `<div class="sbteam ${team === mine ? 'ally' : 'enemy'}"><h3>${team === mine ? 'A tua equipa' : 'Inimigos'} · Equipa ${TEAMS[team].name} <span>${sb.kills[team]} abates</span></h3>
      ${ps.map((p) => {
        const c = CHAMP_BY_ID[p.champ];
        return `<div class="sbrow ${p.dead ? 'dead' : ''} ${world.me && p.slot === world.me.slot ? 'me' : ''}">
          <span class="em" style="${avatarStyle(c)}">${avatarText(c)}<b>${p.lvl}</b></span>
          <span class="nm">${esc(p.name)}<small>${c.name} · ${ROLE_NAMES[p.role] || ''}${p.bot ? ' · bot' : ''}</small></span>
          <span class="kda">${p.k} / ${p.d} / ${p.a}</span><span class="cs">🗡️ ${p.cs}</span>
          <span class="its">${p.items.map((i) => `<i>${i ? ITEM_BY_ID[i].icon : ''}</i>`).join('')}</span>
          ${p.dead ? `<span class="resp">${p.resp}s</span>` : ''}
        </div>`;
      }).join('')}</div>`;
    };
    $('#scoreboard').innerHTML = col(mine) + col(1 - mine);
  }

  showEnd(world, win) {
    const el = $('#endscreen');
    el.classList.remove('hidden');
    const sb = world.score;
    const rows = sb ? sb.players.slice().sort((a, b) => a.team - b.team).map((p) => {
      const c = CHAMP_BY_ID[p.champ];
      return `<tr class="${p.team === world.myTeam ? 'ally' : 'enemy'}"><td>${c.emoji} ${esc(p.name)}</td><td>${p.lvl}</td><td>${p.k}/${p.d}/${p.a}</td><td>${p.cs}</td><td>${p.dmg}</td><td>${p.items.map((i) => (i ? ITEM_BY_ID[i].icon : '')).join('')}</td></tr>`;
    }).join('') : '';
    let mvp = null;
    if (sb) for (const p of sb.players) { const s = p.k * 3 + p.a * 1.5 - p.d + p.dmg / 1500; if (!mvp || s > mvp.s) mvp = { ...p, s }; }
    el.innerHTML = `<div class="endbox ${win ? 'win' : 'lose'}">
      <h1>${win ? 'VITÓRIA' : 'DERROTA'}</h1>
      <div class="endsub">${win ? 'O Núcleo inimigo caiu. A malta agradece.' : 'O vosso Núcleo foi destruído. Há sempre a desforra!'} · ${fmtTime(world.time)}</div>
      ${mvp ? `<div class="mvp">⭐ MVP: <b>${esc(mvp.name)}</b> (${CHAMP_BY_ID[mvp.champ].name}) — ${mvp.k}/${mvp.d}/${mvp.a}</div>` : ''}
      <table><thead><tr><th>Jogador</th><th>Nív.</th><th>A/M/As</th><th>Minions</th><th>Dano</th><th>Itens</th></tr></thead><tbody>${rows}</tbody></table>
      <button id="endBack" class="btn primary">Voltar ao menu</button></div>`;
    $('#endBack').addEventListener('click', () => this.app.leaveGame());
  }
  reset() {
    this.built = false;
    this.cache = {};
    $('#killfeed').innerHTML = '';
    $('#chatlog').innerHTML = '';
    $('#endscreen').classList.add('hidden');
    $('#death').classList.add('hidden');
    $('#shop').classList.add('hidden');
    $('#scoreboard').classList.add('hidden');
    $('#announce').className = '';
    document.body.classList.remove('is-dead');
  }
}
