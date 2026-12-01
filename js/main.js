// =============================================================
//  Lendas da Malta — aplicação: menus, sala, ciclo de jogo e rede
// =============================================================
import { Game } from './sim.js';
import { DT, TEAMS, ROLE_NAMES } from './config.js';
import { CHAMPIONS, CHAMP_BY_ID, SPELLS, avatarStyle, avatarText } from './champions.js';
import { Renderer } from './render.js';
import { Hud } from './hud.js';
import { Input } from './input.js';
import { Audio } from './audio.js';
import { HostNet, ClientNet, HostWorld, ClientWorld, buildTeamSnapshot, eventForTeam, peerAvailable, netError } from './net.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEYS = ['Q', 'W', 'E', 'R'];
const DIFF_NAMES = ['Fácil', 'Normal', 'Difícil'];
const BOT_KILL = ['Fácil 😎', 'Isso foi lag, de certeza.', 'Volta à base, amigo.', 'Próximo!', 'Treina mais um bocadinho 😅', 'Ui, essa doeu.', 'Nem vi, foi o rato.', 'Quem é que tem a pinha agora?'];
const BOT_DEATH = ['Foi sem querer...', 'Estava a deixar-te ganhar.', 'LAG!!!', 'Ok, essa foi boa.', 'Vou voltar mais forte.', 'Alguém me ajuda?!', 'Isto é tudo culpa do suporte.'];

class App {
  constructor() {
    this.canvas = $('#game');
    this.minimap = $('#minimap');
    this.audio = new Audio();
    this.renderer = new Renderer(this.canvas, this.minimap);
    try { this.renderer.makePortraits(); } catch (e) { console.warn('retratos', e); }
    this.hud = new Hud(this);
    this.input = new Input(this);
    this.session = null;
    this.world = null;
    this.lobby = null;
    this.acc = 0;
    this.lastPump = performance.now();
    this.lastFrame = performance.now();
    this.renderEvents = [];
    this.paused = false;
    this.fps = 60;
    this.setupTimer();
    this.setupMenus();
    this.startAttract();
    requestAnimationFrame((t) => this.frame(t));
    const m = location.hash.match(/^#([A-Za-z0-9]{5})$/);
    if (m) { $('#codeIn').value = m[1].toUpperCase(); this.toast('Convite detetado! Escreve o teu nome e carrega em Entrar.'); }
    const qp = new URLSearchParams(location.search);
    if (qp.has('test')) this.testStart(qp);
    if (qp.has('nethost')) {
      this.autoStartNet = true;
      $('#nameIn').value = 'Anfitrião';
      this.openLobby('host');
      const iv = setInterval(() => { if (this.lobby && this.lobby.code) { window.__code = this.lobby.code; clearInterval(iv); } }, 100);
    }
    if (qp.get('netjoin')) { $('#nameIn').value = 'Cliente'; this.joinRoom(qp.get('netjoin')); }
  }

  // Atalho de teste: ?test&champ=ivan&t=300&shop&sb  (salta para uma partida já avançada)
  testStart(qp) {
    this.openLobby('local');
    const me = this.myLobbyPlayer();
    me.champ = CHAMP_BY_ID[qp.get('champ')] ? qp.get('champ') : 'rafaelv';
    me.name = qp.get('name') || 'Tester';
    this.lobby.state.settings.fast = true;
    this.lobby.state.settings.size = +(qp.get('size') || 5);
    this.startFromLobby();
    const s = this.session, g = s.game;
    const t = +(qp.get('t') || 0);
    if (t > 0) {
      g.makeBot(s.mySlot, 1);
      for (let i = 0; i < t * 30; i++) { g.step(); g.events.length = 0; }
      const c = g.champBySlot(s.mySlot);
      if (!qp.has('bot')) { c.brain = null; c.bot = false; }
    }
    if (qp.has('shop')) this.hud.toggleShop(true);
    if (qp.has('sb')) this.hud.showScoreboard(true);
    if (qp.has('pause')) this.togglePause(true);
  }

  // ------------------------------------------------------------ relógio (um Worker não é travado em separadores escondidos)
  setupTimer() {
    try {
      const src = 'let iv=null;onmessage=(e)=>{clearInterval(iv);if(e.data)iv=setInterval(()=>postMessage(0),12);};';
      this.timer = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
      this.timer.onmessage = () => this.simPump();
      this.timer.postMessage(1);
    } catch {
      setInterval(() => this.simPump(), 12);
    }
  }
  simPump() {
    const now = performance.now();
    const dt = (now - this.lastPump) / 1000;
    this.lastPump = now;
    const s = this.session;
    if (!s || !s.game || (this.paused && s.kind === 'local')) { this.acc = 0; return; }
    this.acc += Math.min(dt, 0.25);
    let steps = 0;
    while (this.acc >= DT && steps < 10) { this.acc -= DT; steps++; this.stepGame(s); }
    if (steps >= 10) this.acc = 0;
  }
  stepGame(s) {
    const g = s.game;
    if (g.winner >= 0) {
      if (s.kind === 'host' && !s.sentEnd) { s.sentEnd = true; this.sendSnapshots(s); s.net.broadcast({ t: 'sb', sb: g.scoreboard() }); }
      if (s.kind === 'attract' && !s.restartAt) s.restartAt = performance.now() + 4000;
      if (s.restartAt && performance.now() > s.restartAt) this.startAttract();
      return;
    }
    g.step();
    s.tick++;
    const evs = g.events; g.events = [];
    if (s.kind === 'attract') {
      for (const e of evs) if (e.t === 'fx' || e.t === 'shake') this.renderEvents.push(e);
      if (g.time > 25 * 60) this.startAttract();
      return;
    }
    // falas dos bots
    for (const e of evs) {
      if (e.t !== 'kill') continue;
      const k = g.byId.get(e.k), v = g.byId.get(e.v);
      if (k && k.bot && g.rand() < 0.22) evs.push({ t: 'chat', n: k.name, s: BOT_KILL[(g.rand() * BOT_KILL.length) | 0], team: k.team });
      else if (v && v.bot && g.rand() < 0.15) evs.push({ t: 'chat', n: v.name, s: BOT_DEATH[(g.rand() * BOT_DEATH.length) | 0], team: v.team });
    }
    if (document.hidden) {
      // separador escondido: não acumular efeitos visuais, só o que importa para o HUD
      for (const e of evs) if (e.t === 'kill' || e.t === 'ann' || e.t === 'chat' || e.t === 'win') this.renderEvents.push(e);
      if (this.renderEvents.length > 200) this.renderEvents.splice(0, this.renderEvents.length - 200);
    } else for (const e of evs) this.renderEvents.push(e);
    if (s.kind === 'host') {
      for (const e of evs) {
        const ok = [eventForTeam(g, e, 0), eventForTeam(g, e, 1)];
        for (const [pid, slot] of s.remote) {
          const c = g.champBySlot(slot);
          if (!c || !ok[c.team]) continue;
          const q = s.queues.get(pid);
          if (q) { q.push(e); if (q.length > 300) q.splice(0, q.length - 300); }
        }
      }
      if (s.tick % 2 === 0) this.sendSnapshots(s);
      if (s.tick % 30 === 0) s.net.broadcast({ t: 'sb', sb: g.scoreboard() });
    }
  }
  sendSnapshots(s) {
    const g = s.game;
    const snaps = [buildTeamSnapshot(g, 0), buildTeamSnapshot(g, 1)];
    for (const [pid, slot] of s.remote) {
      const c = g.champBySlot(slot);
      if (!c) continue;
      // controlo de fluxo: se a ligação deste jogador está entupida, salta esta fotografia (a próxima leva tudo)
      if (s.net.buffered(pid) > 48000 && g.winner < 0) { s.skipped = (s.skipped || 0) + 1; continue; }
      const q = s.queues.get(pid) || [];
      s.net.send(pid, { t: 's', ts: +g.time.toFixed(3), e: snaps[c.team], me: g.champDetail(c), ev: q, w: g.winner });
      s.queues.set(pid, []);
    }
  }

  hostEvent(s, ev) {
    this.renderEvents.push(ev);
    if (s.kind === 'host') for (const q of s.queues.values()) q.push(ev);
  }

  // ------------------------------------------------------------ ciclo de desenho
  frame(t) {
    const dt = Math.min(0.1, (t - this.lastFrame) / 1000 || 0.016);
    this.lastFrame = t;
    this.fps = this.fps * 0.95 + (1 / Math.max(0.001, dt)) * 0.05;
    const s = this.session;
    if (s) {
      const w = s.world;
      if (s.game) w.update(Math.min(1, (this.acc + (performance.now() - this.lastPump) / 1000) / DT));
      else w.update();
      this.world = w;
      const evs = this.renderEvents; this.renderEvents = [];
      this.renderer.myTeam = w.myTeam;
      this.renderer.handleEvents(evs, w);
      if (s.kind === 'attract') this.attractCamera(dt);
      else { this.hud.handleEvents(evs, w); this.soundEvents(evs, w); }
      this.input.update(dt);
      this.renderer.render(w, dt, s.kind === 'attract' ? null : this.input);
      if (s.kind !== 'attract') {
        this.hud.update(w, dt);
        if (t - (this.netLabelAt || 0) > 500) {
          this.netLabelAt = t;
          const parts = [`${Math.round(this.fps)} FPS`];
          if (s.kind === 'client') parts.push(`📶 ${s.ping ?? '…'} ms`);
          if (s.kind === 'host') parts.push(`👑 anfitrião · ${s.remote.size} ligado${s.remote.size === 1 ? '' : 's'}`);
          $('#ping').textContent = parts.join(' · ');
        }
        if (w.winner >= 0 && !s.ended) this.endGame(w);
        if (s.kind === 'client' && performance.now() - (s.lastPingAt || 0) > 2000) { s.lastPingAt = performance.now(); s.net.send({ t: 'ping', c: performance.now() }); }
      }
    }
    requestAnimationFrame((tt) => this.frame(tt));
  }
  soundEvents(evs, w) {
    const cam = this.renderer.cam;
    const meId = w.me ? w.me.id : -1;
    for (const e of evs) {
      if (e.t === 'snd') {
        const d = Math.hypot(e.x - cam.x, e.y - cam.y);
        if (d < 1900) this.audio.play(e.n, 1 - d / 1900);
      } else if (e.t === 'lvl' && e.id === meId) this.audio.play('levelup');
      else if (e.t === 'gold' && e.id === meId) this.audio.play('gold', 0.6);
      else if (e.t === 'tower') this.audio.play('towerfall', 0.5);
    }
  }
  attractCamera(dt) {
    const s = this.session, g = s.game, cam = this.renderer.cam;
    if (!s.focus || performance.now() > s.switchAt || s.focus.dead) {
      const alive = g.champs.filter((c) => !c.dead);
      const fighting = alive.filter((c) => g.time - c.lastHurtAt < 2 && g.champs.some((o) => o.team !== c.team && !o.dead && Math.hypot(o.x - c.x, o.y - c.y) < 900));
      const pool = fighting.length ? fighting : alive;
      s.focus = pool[(Math.random() * pool.length) | 0];
      s.switchAt = performance.now() + (fighting.length ? 9000 : 6000);
    }
    if (s.focus) {
      const k = Math.min(1, dt * 1.5);
      cam.x += (s.focus.rx - cam.x) * k; cam.y += (s.focus.ry - cam.y) * k;
    }
    cam.zoom += (0.72 - cam.zoom) * Math.min(1, dt * 2);
  }

  // ------------------------------------------------------------ modo demonstração no menu
  startAttract() {
    const ids = CHAMPIONS.map((c) => c.id).sort(() => Math.random() - 0.5);
    const players = ids.map((id, i) => ({ slot: i, team: i < 5 ? 0 : 1, champId: id, bot: true, difficulty: 2, name: CHAMP_BY_ID[id].name }));
    const game = new Game({ players, fast: true, seed: (Math.random() * 1e9) | 0 });
    // avançar um pouco para já haver ação
    for (let i = 0; i < 30 * 70; i++) { game.step(); game.events.length = 0; }
    const world = new HostWorld(game, 0, true);
    this.session = { kind: 'attract', game, world, tick: 0 };
    this.input.enabled = false;
    const f = game.champs[0];
    this.renderer.cam.x = f.x; this.renderer.cam.y = f.y;
  }

  // ------------------------------------------------------------ menus
  setupMenus() {
    $('#nameIn').value = localStorage.getItem('ldm_name') || '';
    $('#nameIn').addEventListener('input', () => localStorage.setItem('ldm_name', $('#nameIn').value.trim()));
    $('#btnSolo').addEventListener('click', () => { this.audio.unlock(); this.openLobby('local'); });
    $('#btnHost').addEventListener('click', () => { this.audio.unlock(); this.openLobby('host'); });
    $('#btnJoin').addEventListener('click', () => { this.audio.unlock(); this.joinRoom($('#codeIn').value); });
    $('#codeIn').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btnJoin').click(); });
    $('#codeIn').addEventListener('input', () => { $('#codeIn').value = $('#codeIn').value.toUpperCase().replace(/[^A-Z0-9]/g, ''); });
    $('#btnHow').addEventListener('click', () => this.showControls());
    $('#btnSettings').addEventListener('click', () => this.showSettings());
    document.querySelectorAll('.overlay .closeOv').forEach((b) => b.addEventListener('click', () => b.closest('.overlay').classList.add('hidden')));
    $('#pResume').addEventListener('click', () => this.togglePause(false));
    $('#pSettings').addEventListener('click', () => this.showSettings());
    $('#pControls').addEventListener('click', () => this.showControls());
    $('#pLeave').addEventListener('click', () => { this.togglePause(false); this.leaveGame(); });
    // definições
    const vol = $('#setVol');
    vol.value = this.audio.volume;
    vol.addEventListener('input', () => { this.audio.unlock(); this.audio.setVolume(+vol.value); });
    vol.addEventListener('change', () => this.audio.play('click'));
    $('#setVoice').checked = this.audio.voice;
    $('#setVoice').addEventListener('change', (e) => { this.audio.setVoice(e.target.checked); if (e.target.checked) this.audio.say('Bem-vindos às Lendas da Malta'); });
    $('#setLeft').checked = this.input.leftMove;
    $('#setLeft').addEventListener('change', (e) => { this.input.leftMove = e.target.checked; localStorage.setItem('ldm_leftmove', e.target.checked ? '1' : '0'); });
    $('#setQuality').value = this.renderer.quality;
    $('#setQuality').addEventListener('change', (e) => this.renderer.setQuality(e.target.value));
    $('#setCam').checked = this.input.camLock;
    $('#setCam').addEventListener('change', (e) => { this.input.camLock = e.target.checked; localStorage.setItem('ldm_camlock', e.target.checked ? '1' : '0'); });
    // tira de campeões no menu
    $('#champStrip').innerHTML = CHAMPIONS.map((c) => `<div class="cs" style="--c:${c.color}" title="${esc(c.name)} — ${esc(c.title)}"><span style="${avatarStyle(c)}">${avatarText(c)}</span><b>${esc(c.name)}</b></div>`).join('');
    // controlos
    $('#controlsBody').innerHTML = `
      <div class="ctl-grid">
        <div><kbd>Botão direito</kbd> Andar / atacar (manter premido para continuar a andar)</div>
        <div><kbd>Q</kbd><kbd>W</kbd><kbd>E</kbd><kbd>R</kbd> Habilidades — mantém para apontar, larga para lançar (ou clica com o esquerdo)</div>
        <div><kbd>Ctrl</kbd>+<kbd>Q/W/E/R</kbd> Subir o nível de uma habilidade (ou clica no <b>+</b>)</div>
        <div><kbd>D</kbd> Salto (teleporte curto) · <kbd>F</kbd> Cura</div>
        <div><kbd>B</kbd> Voltar à base · <kbd>P</kbd> Loja · <kbd>1</kbd>–<kbd>6</kbd> Usar item (poções)</div>
        <div><kbd>A</kbd> + clique esquerdo: ataque em movimento · <kbd>S</kbd> Parar · <kbd>C</kbd> Ver alcance</div>
        <div><kbd>Espaço</kbd> Centrar câmara · <kbd>Y</kbd> Prender/soltar câmara · <kbd>Roda</kbd> Zoom</div>
        <div><kbd>Tab</kbd> Placar · <kbd>Enter</kbd> Chat · <kbd>G</kbd> Sinal no mapa · <kbd>Esc</kbd> Menu</div>
      </div>
      <h3>Objetivo</h3>
      <p>Destrói as torres de uma rota e depois as torres da base para chegar ao <b>Núcleo</b> inimigo. Quem destruir o Núcleo primeiro ganha.</p>
      <h3>Dicas rápidas</h3>
      <ul>
        <li>Mata minions com o último golpe para ganhar ouro. Compra itens na loja quando voltas à base.</li>
        <li>As torres atacam-te se bateres num campeão inimigo debaixo delas. Deixa os teus minions entrar primeiro.</li>
        <li>Na selva há monstros. O <b>Colosso de Pedra</b> dá +10% de dano à equipa; a <b>Serpente do Rio</b> dá regeneração e velocidade.</li>
        <li>No ritmo <b>Rápido</b> uma partida dura uns 20 minutos.</li>
      </ul>`;
  }
  showControls() { $('#controls').classList.remove('hidden'); }
  showSettings() { $('#settings').classList.remove('hidden'); }
  toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(this.toastT);
    this.toastT = setTimeout(() => t.classList.remove('show'), 3500);
  }
  myName() { return ($('#nameIn').value.trim() || '').slice(0, 16); }
  showScreen(id) {
    for (const el of document.querySelectorAll('.screen')) el.classList.toggle('hidden', el.id !== id);
    document.body.classList.toggle('in-menu', id !== null);
  }

  // ------------------------------------------------------------ sala
  openLobby(kind) {
    const name = this.myName() || 'Jogador';
    this.lobby = {
      kind, myPid: kind === 'client' ? null : 'host', code: null, net: null, chat: [],
      state: { settings: { size: 5, diff: 1, fast: kind !== 'local' }, players: [{ pid: 'host', name, team: 0, champ: null }] },
    };
    this.showScreen('lobby');
    this.renderLobby();
    if (kind === 'host') {
      if (!peerAvailable()) { this.lobbyMsg('Não foi possível carregar o módulo de rede (PeerJS). Verifica a internet.'); return; }
      this.lobbyMsg('A criar sala...');
      const net = new HostNet({
        onData: (pid, d) => this.hostData(pid, d),
        onLeave: (pid) => this.hostLeave(pid),
        onError: (e) => this.toast(netError(e)),
      });
      this.lobby.net = net;
      net.start().then((code) => {
        if (!this.lobby || this.lobby.net !== net) { net.close(); return; }
        this.lobby.code = code;
        this.lobbyMsg('');
        this.renderLobby();
      }).catch((e) => this.lobbyMsg(netError(e)));
    }
  }
  joinRoom(code) {
    code = (code || '').trim().toUpperCase();
    if (code.length !== 5) { this.toast('O código da sala tem 5 caracteres.'); return; }
    if (!peerAvailable()) { this.toast('Não foi possível carregar o módulo de rede (PeerJS). Verifica a internet.'); return; }
    const name = this.myName() || 'Jogador';
    this.lobby = { kind: 'client', myPid: null, code, net: null, chat: [], state: null };
    this.showScreen('lobby');
    this.renderLobby();
    this.lobbyMsg('A ligar à sala ' + code + '...');
    const net = new ClientNet({
      onData: (d) => this.clientData(d),
      onClose: () => this.clientClosed(),
      onError: (e) => this.toast(netError(e)),
    });
    this.lobby.net = net;
    net.join(code).then(() => { net.send({ t: 'hello', name }); this.lobbyMsg('Ligado! À espera da sala...'); })
      .catch((e) => { this.lobbyMsg(netError(e)); });
  }
  lobbyMsg(m) { const el = $('#lobbyMsg'); if (el) el.textContent = m; }
  leaveLobby() {
    if (this.lobby && this.lobby.net) {
      if (this.lobby.kind === 'host') this.lobby.net.broadcast({ t: 'closed' });
      setTimeout(((n) => () => n.close())(this.lobby.net), 200);
    }
    this.lobby = null;
    this.showScreen('menu');
  }
  lobbyEditable() { return this.lobby && this.lobby.kind !== 'client'; }
  broadcastLobby() {
    if (this.lobby && this.lobby.kind === 'host') { this.lobby.state.v = (this.lobby.state.v || 0) + 1; this.lobby.net.broadcast({ t: 'lobby', state: this.lobby.state }); }
    this.renderLobby();
  }
  hostData(pid, d) {
    const L = this.lobby;
    // durante o jogo
    if (this.session && this.session.kind === 'host' && this.session.net && L === null) {
      const s = this.session;
      const slot = s.remote.get(pid);
      if (d.t === 'in' && slot !== undefined) {
        const a = d.a || {};
        if (a.type === 'move' || a.type === 'amove') {
          const last = s.lastSeq.get(pid) || 0;
          if (d.q && d.q < last) return; // ordem de movimento antiga que chegou atrasada
          s.lastSeq.set(pid, d.q || last);
        }
        s.game.input(slot, a);
      }
      else if (d.t === 'chat' && slot !== undefined) {
        const c = s.game.champBySlot(slot);
        this.hostEvent(s, { t: 'chat', n: c.name, s: String(d.s).slice(0, 120), team: c.team });
      } else if (d.t === 'ping') s.net.send(pid, { t: 'pong', c: d.c });
      else if (d.t === 'mping' && slot !== undefined) this.relayPing(s.game.champBySlot(slot).team, d.x, d.y, pid);
      return;
    }
    if (!L || L.kind !== 'host') return;
    const st = L.state;
    const p = st.players.find((x) => x.pid === pid);
    switch (d.t) {
      case 'hello': {
        if (st.players.length >= st.settings.size * 2) { L.net.send(pid, { t: 'full' }); setTimeout(() => L.net.kick(pid), 300); return; }
        const counts = [0, 1].map((t) => st.players.filter((x) => x.team === t).length);
        const team = counts[0] <= counts[1] ? 0 : 1;
        let name = String(d.name || 'Jogador').slice(0, 16);
        while (st.players.some((x) => x.name === name)) name += '+';
        st.players.push({ pid, name, team, champ: null });
        L.net.send(pid, { t: 'welcome', pid });
        this.lobbyChat(null, `${name} entrou na sala.`);
        if (this.autoStartNet) setTimeout(() => { if (this.lobby) this.startFromLobby(); }, 1500);
        this.audio.play('click');
        this.broadcastLobby();
        break;
      }
      case 'pick': if (p) this.pickChamp(p, d.champ); break;
      case 'team': if (p) this.switchTeam(p); break;
      case 'chat': if (p) this.lobbyChat(p.name, String(d.s).slice(0, 120)); break;
      case 'ping': L.net.send(pid, { t: 'pong', c: d.c }); break;
      default: break;
    }
  }
  hostLeave(pid) {
    const s = this.session;
    if (s && s.kind === 'host' && s.remote.has(pid)) {
      const slot = s.remote.get(pid);
      s.remote.delete(pid);
      s.game.makeBot(slot, 1);
      const c = s.game.champBySlot(slot);
      s.queues.delete(pid);
      this.hostEvent(s, { t: 'chat', n: '', s: `${c.name} desligou-se. Um bot assumiu o controlo.`, team: -1 });
      return;
    }
    const L = this.lobby;
    if (!L || L.kind !== 'host') return;
    const p = L.state.players.find((x) => x.pid === pid);
    if (p) { L.state.players = L.state.players.filter((x) => x !== p); this.lobbyChat(null, `${p.name} saiu da sala.`); this.broadcastLobby(); }
  }
  clientData(d) {
    const L = this.lobby;
    switch (d.t) {
      case 'welcome': if (L) { L.myPid = d.pid; if (L.state) this.renderLobby(); } break;
      case 'lobby': if (L && (!L.state || (d.state.v || 0) >= (L.state.v || 0))) { L.state = d.state; this.lobbyMsg(''); this.renderLobby(); } break;
      case 'full': this.lobbyMsg('A sala está cheia.'); break;
      case 'closed': this.toast('O anfitrião fechou a sala.'); if (this.session && this.session.kind === 'client') this.leaveGame(); else this.leaveLobby(); break;
      case 'lchat': if (L) { L.chat.push({ n: d.n, s: d.s }); this.renderLobbyChat(); } break;
      case 'start': this.startClientGame(d); break;
      case 's': if (this.session && this.session.kind === 'client') {
        this.session.world.applySnapshot(d);
        if (d.ev && d.ev.length) this.renderEvents.push(...d.ev);
        if (this.renderEvents.length > 400) this.renderEvents.splice(0, this.renderEvents.length - 400);
      } break;
      case 'sb': if (this.session && this.session.kind === 'client') this.session.world.score = d.sb; break;
      case 'pong': if (this.session) this.session.ping = Math.round(performance.now() - d.c); break;
      case 'mping': if (this.world) this.addPing(d.x, d.y); break;
      default: break;
    }
  }
  clientClosed() {
    if (this.session && this.session.kind === 'client' && !this.session.ended) { this.toast('Ligação ao anfitrião perdida.'); this.leaveGame(); }
    else if (this.lobby && this.lobby.kind === 'client') { this.toast('Ligação à sala perdida.'); this.leaveLobby(); }
  }
  lobbyChat(name, text) {
    const L = this.lobby;
    if (!L) return;
    L.chat.push({ n: name, s: text });
    if (L.kind === 'host') L.net.broadcast({ t: 'lchat', n: name, s: text });
    this.renderLobbyChat();
  }
  pickChamp(p, champ) {
    const L = this.lobby;
    if (!CHAMP_BY_ID[champ]) return;
    if (L.state.players.some((x) => x !== p && x.champ === champ)) return;
    p.champ = champ;
    this.broadcastLobby();
  }
  switchTeam(p) {
    const L = this.lobby, st = L.state;
    const other = 1 - p.team;
    if (st.players.filter((x) => x.team === other).length >= st.settings.size) { if (p.pid === L.myPid) this.toast('A outra equipa está cheia.'); return; }
    p.team = other;
    this.broadcastLobby();
  }
  myLobbyPlayer() { const L = this.lobby; return L && L.state ? L.state.players.find((x) => x.pid === L.myPid) : null; }

  renderLobby() {
    const L = this.lobby;
    const el = $('#lobby');
    if (!L) return;
    const st = L.state;
    const title = L.kind === 'local' ? 'Treino contra bots' : L.kind === 'host' ? 'Sala online (és o anfitrião)' : `Sala online ${L.code}`;
    const me = this.myLobbyPlayer();
    const link = L.code ? `${location.origin}${location.pathname}#${L.code}` : '';
    const sel = this.lobbySel || (me && me.champ) || 'rafaelv';
    const def = CHAMP_BY_ID[sel];
    const edit = this.lobbyEditable();
    const taken = new Map(st ? st.players.filter((p) => p.champ).map((p) => [p.champ, p]) : []);
    const team = (t) => {
      if (!st) return '';
      const ps = st.players.filter((p) => p.team === t);
      const bots = Math.max(0, st.settings.size - ps.length);
      return `<div class="lteam t${t}"><h3>Equipa ${TEAMS[t].name}</h3>
        ${ps.map((p) => { const c = p.champ ? CHAMP_BY_ID[p.champ] : null; return `<div class="lslot ${p.pid === L.myPid ? 'me' : ''}"><span class="em" style="${c ? avatarStyle(c) : '--c:#444'}">${c ? avatarText(c) : '❔'}</span><span class="nm">${esc(p.name)}<small>${c ? esc(c.name) : 'a escolher...'}</small></span>${p.pid === 'host' && L.kind !== 'local' ? '<span class="tag">anfitrião</span>' : ''}</div>`; }).join('')}
        ${Array.from({ length: bots }, () => `<div class="lslot bot"><span class="em">🤖</span><span class="nm">Bot<small>${DIFF_NAMES[st.settings.diff]}</small></span></div>`).join('')}
      </div>`;
    };
    el.innerHTML = `
      <div class="lobby-wrap">
        <div class="lobby-head">
          <button class="btn ghost" id="lBack">← Voltar</button>
          <h2>${title}</h2>
          ${L.kind === 'host' ? (L.code ? `<div class="roomcode">Código: <b>${L.code}</b> <button class="btn small" id="lCopy">Copiar convite</button></div>` : '<div class="roomcode">A abrir sala…</div>') : ''}
        </div>
        <div id="lobbyMsg" class="lmsg"></div>
        ${st ? `
        <div class="lobby-grid">
          <div class="lcol left">
            <div class="lsettings">
              <h3>Definições da partida</h3>
              <label>Tamanho das equipas
                <select id="lSize" ${edit ? '' : 'disabled'}>${[1, 2, 3, 4, 5].map((n) => `<option value="${n}" ${n === st.settings.size ? 'selected' : ''}>${n} contra ${n}</option>`).join('')}</select></label>
              <label>Dificuldade dos bots
                <select id="lDiff" ${edit ? '' : 'disabled'}>${DIFF_NAMES.map((n, i) => `<option value="${i}" ${i === st.settings.diff ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
              <label>Ritmo
                <select id="lFast" ${edit ? '' : 'disabled'}><option value="0" ${!st.settings.fast ? 'selected' : ''}>Normal (~35 min)</option><option value="1" ${st.settings.fast ? 'selected' : ''}>Rápido (~20 min)</option></select></label>
            </div>
            ${team(0)}${team(1)}
            <button class="btn" id="lTeam">⇄ Mudar de equipa</button>
          </div>
          <div class="lcol mid">
            <h3>Escolhe o teu campeão</h3>
            <div class="cgrid">
              ${CHAMPIONS.map((c) => { const tk = taken.get(c.id); const mine = me && me.champ === c.id; return `<div class="ccard ${mine ? 'mine' : ''} ${tk && !mine ? 'taken' : ''} ${sel === c.id ? 'sel' : ''}" data-id="${c.id}" style="--c:${c.color}"><div class="ce" style="${avatarStyle(c)}">${avatarText(c)}</div><div class="cn">${esc(c.name)}</div><div class="cr">${c.role}</div>${tk && !mine ? `<div class="ctk">${esc(tk.name)}</div>` : ''}</div>`; }).join('')}
            </div>
            ${L.kind === 'local' ? '' : '<div class="lchat"><div id="lchatlog"></div><input id="lchatin" maxlength="120" placeholder="Escreve para a sala e carrega Enter"></div>'}
          </div>
          <div class="lcol right">
            <div class="cdetail" style="--c:${def.color}">
              ${def.art && def.art.splash ? `<div class="cd-splash" style="background-image:url('${def.art.splash}')"></div>` : ''}
              <div class="cd-head"><span class="ce" style="${avatarStyle(def)}">${avatarText(def)}</span><div><h2>${esc(def.name)}</h2><div class="ct">${esc(def.title)} · ${def.role}</div><div class="cl">Rotas preferidas: ${def.lanes.slice(0, 2).map((r) => ROLE_NAMES[r]).join(', ')}</div></div></div>
              <p class="lore">${esc(def.lore)}</p>
              <div class="cab"><span class="k">P</span><span class="i">${def.passive.icon}</span><div><b>${esc(def.passive.name)}</b><p>${esc(def.passive.desc)}</p></div></div>
              ${def.abilities.map((a, i) => `<div class="cab ${i === 3 ? 'ult' : ''}"><span class="k">${KEYS[i]}</span><span class="i">${a.icon}</span><div><b>${esc(a.name)}</b><p>${esc(a.desc)}</p></div></div>`).join('')}
              <div class="cab small"><span class="k">D/F</span><span class="i">${SPELLS[0].icon}${SPELLS[1].icon}</span><div><b>Salto e Cura</b><p>Feitiços que todos os campeões têm.</p></div></div>
              <button class="btn primary wide" id="lPick" ${taken.get(def.id) && !(me && me.champ === def.id) ? 'disabled' : ''}>${me && me.champ === def.id ? '✔ Escolhido' : `Escolher ${esc(def.name)}`}</button>
            </div>
          </div>
        </div>
        <div class="lobby-foot">
          ${L.kind === 'client' ? '<div class="wait">À espera que o anfitrião comece a partida…</div>' : `<button class="btn primary big" id="lStart" ${L.kind === 'host' && !L.code ? 'disabled' : ''}>⚔️ Começar partida</button>`}
          ${L.kind === 'host' && L.code ? `<div class="share">Envia este link aos teus amigos: <code>${esc(link)}</code></div>` : ''}
        </div>` : ''}
      </div>`;
    $('#lBack').addEventListener('click', () => this.leaveLobby());
    if ($('#lCopy')) $('#lCopy').addEventListener('click', () => { navigator.clipboard?.writeText(link).then(() => this.toast('Convite copiado! Cola-o no grupo da malta.'), () => this.toast(link)); });
    if (!st) return;
    el.querySelectorAll('.ccard').forEach((c) => {
      c.addEventListener('click', () => { this.lobbySel = c.dataset.id; this.audio.play('click'); this.renderLobby(); });
      c.addEventListener('dblclick', () => this.doPick(c.dataset.id));
    });
    $('#lPick').addEventListener('click', () => this.doPick(sel));
    $('#lTeam').addEventListener('click', () => {
      if (L.kind === 'client') L.net.send({ t: 'team' }); else this.switchTeam(me);
    });
    if (edit) {
      const upd = () => {
        const size = +$('#lSize').value;
        const maxTeam = Math.max(...[0, 1].map((t) => st.players.filter((p) => p.team === t).length));
        if (size < maxTeam) { this.toast('Há mais jogadores numa equipa do que esse tamanho.'); this.renderLobby(); return; }
        st.settings.size = size; st.settings.diff = +$('#lDiff').value; st.settings.fast = $('#lFast').value === '1';
        this.broadcastLobby();
      };
      ['#lSize', '#lDiff', '#lFast'].forEach((s) => $(s).addEventListener('change', upd));
    }
    if ($('#lStart')) $('#lStart').addEventListener('click', () => this.startFromLobby());
    const ci = $('#lchatin');
    if (ci) ci.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || !ci.value.trim()) return;
      const txt = ci.value.trim(); ci.value = '';
      if (L.kind === 'client') L.net.send({ t: 'chat', s: txt });
      else this.lobbyChat(me ? me.name : 'Eu', txt);
    });
    this.renderLobbyChat();
  }
  renderLobbyChat() {
    const log = $('#lchatlog');
    if (!log || !this.lobby) return;
    log.innerHTML = this.lobby.chat.slice(-30).map((m) => (m.n ? `<div><b>${esc(m.n)}:</b> ${esc(m.s)}</div>` : `<div class="sys">${esc(m.s)}</div>`)).join('');
    log.scrollTop = log.scrollHeight;
  }
  doPick(id) {
    const L = this.lobby;
    const me = this.myLobbyPlayer();
    if (!me) return;
    this.audio.play('click');
    if (L.kind === 'client') L.net.send({ t: 'pick', champ: id });
    else this.pickChamp(me, id);
  }
  startFromLobby() {
    const L = this.lobby, st = L.state;
    const size = st.settings.size;
    const used = new Set(st.players.map((p) => p.champ).filter(Boolean));
    const free = CHAMPIONS.map((c) => c.id).filter((id) => !used.has(id)).sort(() => Math.random() - 0.5);
    for (const p of st.players) if (!p.champ) { p.champ = free.pop(); }
    const players = [];
    let slot = 0;
    for (const team of [0, 1]) {
      const humans = st.players.filter((p) => p.team === team).slice(0, size);
      for (const h of humans) players.push({ slot: slot++, team, champId: h.champ, name: h.name || CHAMP_BY_ID[h.champ].name, bot: false, pid: h.pid });
      for (let i = humans.length; i < size; i++) {
        const id = free.pop();
        players.push({ slot: slot++, team, champId: id, name: CHAMP_BY_ID[id].name, bot: true, difficulty: st.settings.diff });
      }
    }
    const game = new Game({ players, fast: st.settings.fast, seed: (Math.random() * 1e9) | 0 });
    const mine = players.find((p) => p.pid === L.myPid);
    const pub = players.map((p) => ({ slot: p.slot, name: p.name, team: p.team, champId: p.champId, bot: p.bot }));
    const remote = new Map();
    if (L.kind === 'host') {
      for (const p of players) if (!p.bot && p.pid !== 'host') remote.set(p.pid, p.slot);
      for (const [pid, s] of remote) L.net.send(pid, { t: 'start', slot: s, players: pub, fast: st.settings.fast });
    }
    const net = L.net;
    const kind = L.kind;
    this.lobby = null;
    const queues = new Map([...remote.keys()].map((pid) => [pid, []]));
    this.beginGame({ kind, game, world: new HostWorld(game, mine.slot), net, remote, queues, lastSeq: new Map(), tick: 0, mySlot: mine.slot, myName: mine.name });
  }
  startClientGame(d) {
    const L = this.lobby;
    const net = L ? L.net : this.session && this.session.net;
    this.lobby = null;
    const world = new ClientWorld({ players: d.players, slot: d.slot });
    const me = d.players.find((p) => p.slot === d.slot);
    this.beginGame({ kind: 'client', world, net, mySlot: d.slot, myName: me ? me.name : '' });
  }
  beginGame(session) {
    this.session = session;
    this.renderEvents = [];
    this.acc = 0;
    this.paused = false;
    this.hud.reset();
    this.showScreen(null);
    document.body.classList.add('in-game');
    $('#hud').classList.remove('hidden');
    $('#ping').textContent = session.kind === 'local' ? '' : session.kind === 'host' ? '👑 Anfitrião' : '📶 …';
    this.input.enabled = true;
    this.renderer.cam.zoom = 0.9;
    const me = session.world.me || (session.game && session.game.champBySlot(session.mySlot));
    if (me) { this.renderer.cam.x = me.x; this.renderer.cam.y = me.y; }
    this.audio.unlock();
    this.audio.say('Bem-vindos às Lendas da Malta');
    this.hud.announce('Bem-vindos às Lendas da Malta!', -1, false, session.world);
    if (session.kind === 'host') this.toast('Não feches nem minimizes este separador: és tu que alojas a partida.');
  }
  endGame(w) {
    const s = this.session;
    s.ended = true;
    const win = w.winner === w.myTeam;
    this.audio.play(win ? 'victory' : 'defeat');
    this.audio.say(win ? 'Vitória' : 'Derrota');
    setTimeout(() => { if (this.session === s) { this.input.enabled = false; this.hud.showEnd(w, win); } }, 2500);
  }
  leaveGame() {
    const s = this.session;
    if (s && s.net) {
      if (s.kind === 'host') s.net.broadcast({ t: 'closed' });
      const n = s.net;
      setTimeout(() => n.close(), 300);
    }
    this.session = null;
    this.input.enabled = false;
    this.paused = false;
    $('#pause').classList.add('hidden');
    $('#hud').classList.add('hidden');
    document.body.classList.remove('in-game', 'is-dead');
    this.hud.reset();
    this.showScreen('menu');
    this.startAttract();
  }
  togglePause(on) {
    const s = this.session;
    if (!s || s.kind === 'attract') return;
    const el = $('#pause');
    const show = on === undefined ? el.classList.contains('hidden') : on;
    el.classList.toggle('hidden', !show);
    this.paused = show && s.kind === 'local';
    $('#pauseNote').textContent = s.kind === 'local' ? 'Jogo em pausa.' : 'A partida online continua a decorrer!';
  }

  // ------------------------------------------------------------ ações do jogador
  sendAction(a) {
    const s = this.session;
    if (!s || s.kind === 'attract' || s.ended) return;
    if (s.kind === 'client') {
      s.seq = (s.seq || 0) + 1;
      s.net.send({ t: 'in', a, q: s.seq });
      // previsão local: o meu boneco começa a andar já, sem esperar pelo anfitrião
      if (a.type === 'move') s.world.predictMove(a.x, a.y);
      else if (a.type !== 'buy' && a.type !== 'sell' && a.type !== 'lvl' && a.type !== 'use') s.world.cancelPredict();
    } else s.game.input(s.mySlot, a);
  }
  sendChat(text) {
    text = String(text || '').trim().slice(0, 120);
    const s = this.session;
    if (!text || !s) return;
    if (s.kind === 'client') { s.net.send({ t: 'chat', s: text }); return; }
    const c = s.game.champBySlot(s.mySlot);
    this.hostEvent(s, { t: 'chat', n: c.name, s: text, team: c.team });
  }
  ping(p) {
    const s = this.session;
    if (!s || !this.world) return;
    this.addPing(p.x, p.y);
    if (s.kind === 'client') s.net.send({ t: 'mping', x: p.x | 0, y: p.y | 0 });
    else if (s.kind === 'host') this.relayPing(this.world.myTeam, p.x | 0, p.y | 0, null);
  }
  relayPing(team, x, y, fromPid) {
    const s = this.session;
    if (team === this.world.myTeam && fromPid) this.addPing(x, y);
    for (const [pid, slot] of s.remote) {
      if (pid === fromPid) continue;
      const c = s.game.champBySlot(slot);
      if (c && c.team === team) s.net.send(pid, { t: 'mping', x, y });
    }
  }
  addPing(x, y) {
    const w = this.world;
    w.pings = (w.pings || []).filter((p) => performance.now() - p.at < 2500);
    w.pings.push({ x, y, at: performance.now() });
    this.renderer.addP({ type: 'ring', x, y, r0: 160, r1: 20, life: 1.2, max: 1.2, color: '#ffd166', width: 10 });
    this.renderer.addP({ type: 'ring', x, y, r0: 220, r1: 30, life: 1.6, max: 1.6, color: '#ffd166', width: 6 });
    this.audio.play('click');
  }
}

function showError(msg) {
  let box = document.getElementById('errbox');
  if (!box) { box = document.createElement('div'); box.id = 'errbox'; document.body.appendChild(box); }
  const line = document.createElement('div');
  line.textContent = '⚠️ ' + msg;
  box.appendChild(line);
  while (box.children.length > 4) box.firstChild.remove();
}
window.addEventListener('error', (e) => showError(`${e.message} (${(e.filename || '').split('/').pop()}:${e.lineno})`));
window.addEventListener('unhandledrejection', (e) => showError(String(e.reason && (e.reason.message || e.reason.type) || e.reason)));
window.addEventListener('load', () => { window.app = new App(); });
