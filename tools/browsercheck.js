// Abre o jogo no Chrome, deixa correr e reporta erros/FPS.
// Uso: node --experimental-websocket tools/browsercheck.js "<url>" <segundos> [captura.png]
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL_ = process.argv[2] || 'http://localhost:8765/index.html';
const SECS = +(process.argv[3] || 20);
const OUT = process.argv[4];
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const PORT = 9334;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'ldm-'))}`, '--window-size=1600,900', 'about:blank'], { stdio: 'ignore' });
try {
  let t;
  for (let i = 0; i < 50 && !t; i++) { try { t = await (await fetch(`http://127.0.0.1:${PORT}/json/new?${encodeURIComponent(URL_)}`, { method: 'PUT' })).json(); } catch { await sleep(200); } }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  let id = 0; const pend = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } };
  await new Promise((r) => { ws.onopen = r; });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (e) => (await send('Runtime.evaluate', { expression: e, returnByValue: true })).result?.result?.value;
  if (process.env.EVAL) { await sleep(1500); console.log('eval:', await ev(process.env.EVAL)); }
  for (let s = 0; s < SECS; s += 5) {
    await sleep(5000);
    console.log(await ev(`JSON.stringify({t: app.world && Math.round(app.world.time), fps: Math.round(app.fps), ents: app.world && app.world.visibleEntities().length, parts: app.renderer.particles.length, err: (document.getElementById('errbox')||{}).innerText || ''})`));
  }
  if (OUT) { const s = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(OUT, Buffer.from(s.result.data, 'base64')); }
  ws.close();
} catch (e) { console.error('FALHOU', e.message); } finally { chrome.kill(); }
