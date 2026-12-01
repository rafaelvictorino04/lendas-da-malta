// Teste ponta-a-ponta do multijogador: dois separadores do Chrome (anfitrião + cliente)
// Uso: node --experimental-websocket tools/nettest.js [url-base]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] || 'http://localhost:8765/index.html';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9333;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = mkdtempSync(join(tmpdir(), 'ldm-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--window-size=1400,850', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });

async function target(url) {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
      return await r.json();
    } catch { await sleep(200); }
  }
  throw new Error('chrome não arrancou');
}
function cdp(t) {
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  const ready = new Promise((r) => { ws.onopen = r; });
  const send = async (method, params = {}) => { await ready; return new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); }); };
  const evalJs = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); return r.result && r.result.result ? r.result.result.value : undefined; };
  return { send, evalJs, close: () => ws.close() };
}

try {
  const host = cdp(await target(`${BASE}?nethost`));
  let code = null;
  for (let i = 0; i < 100 && !code; i++) { await sleep(300); code = await host.evalJs('window.__code || null'); }
  console.log('código da sala:', code);
  if (!code) throw new Error('o anfitrião não abriu sala (PeerJS indisponível?)');
  const client = cdp(await target(`${BASE}?netjoin=${code}`));
  let st = null;
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    st = await client.evalJs(`JSON.stringify({kind: window.app && app.session && app.session.kind, ents: app.world && app.world.list && app.world.list.length, me: !!(app.world && app.world.me), t: app.world && +app.world.time.toFixed(1), err: (document.getElementById('errbox')||{}).innerText || ''})`);
    const o = JSON.parse(st || '{}');
    if (o.kind === 'client' && o.me && o.t > 3) break;
  }
  console.log('cliente:', st);
  // o cliente dá ordens: andar e lançar habilidades
  await client.evalJs(`(() => { const me = app.world.me; app.sendAction({type:'lvl', s:0}); app.sendAction({type:'move', x: me.x + 900, y: me.y - 900}); return 1; })()`);
  await sleep(4000);
  const moved = await host.evalJs(`(() => { const c = app.session.game.champs.find(c => !c.bot && c.slot !== app.session.mySlot); return JSON.stringify({x: Math.round(c.x), y: Math.round(c.y), ranks: c.ranks, name: c.name}); })()`);
  console.log('campeão do cliente visto pelo anfitrião:', moved);
  // frequência de fotografias e previsão local
  await client.evalJs(`(() => { const w = app.session.world; w.__n = 0; const o = w.applySnapshot.bind(w); w.applySnapshot = (s) => { w.__n++; o(s); }; return 1; })()`);
  await sleep(3000);
  console.log('fotografias/s no cliente:', (await client.evalJs('app.session.world.__n')) / 3);
  const x0 = await client.evalJs(`(() => { const me = app.world.me; app.sendAction({ type: 'move', x: me.rx - 1500, y: me.ry + 1500 }); return Math.round(me.rx); })()`);
  await sleep(250);
  const x1 = await client.evalJs('Math.round(app.world.me.rx)');
  console.log('previsão local: o boneco andou', Math.abs(x1 - x0), 'unidades em 250 ms após o clique');
  await sleep(2500);
  const drift = await client.evalJs('Math.round(Math.hypot(app.world.me.rx - app.world.me.x, app.world.me.ry - app.world.me.y))');
  console.log('diferença entre previsão e anfitrião:', drift, 'unidades');
  await client.evalJs(`app.sendChat('olá malta!')`);
  await sleep(1500);
  const hostChat = await host.evalJs(`document.getElementById('chatlog').innerText`);
  console.log('chat no anfitrião:', JSON.stringify(hostChat));
  const shot = await client.send('Page.captureScreenshot', { format: 'png' });
  writeFileSync('/tmp/claude-shots/client.png', Buffer.from(shot.result.data, 'base64'));
  const hostErr = await host.evalJs(`(document.getElementById('errbox')||{}).innerText || ''`);
  const clientErr = await client.evalJs(`(document.getElementById('errbox')||{}).innerText || ''`);
  console.log('erros anfitrião:', JSON.stringify(hostErr), '| erros cliente:', JSON.stringify(clientErr));
  host.close(); client.close();
} catch (e) {
  console.error('FALHOU:', e.message);
} finally {
  chrome.kill();
}
