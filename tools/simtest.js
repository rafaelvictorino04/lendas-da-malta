// Teste sem ecrã: valida o mapa e corre partidas só com bots.
import { Game } from '../js/sim.js';
import { CHAMPIONS } from '../js/champions.js';
import { LANES, WALLS, CAMPS, EPICS, TOWERS, LANE_WIDTH, DT } from '../js/config.js';

// --- validação do mapa
function segDist(p, a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy;
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2; t = Math.max(0, Math.min(1, t));
  return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
}
let problems = 0;
for (const [name, pts] of Object.entries(LANES)) {
  for (let i = 1; i < pts.length; i++) for (const w of WALLS) {
    const d = segDist(w, pts[i - 1], pts[i]);
    if (d < w.r + LANE_WIDTH / 2 - 20) { console.log(`parede perto da rota ${name}:`, w, d.toFixed(0)); problems++; }
  }
}
for (const c of [...CAMPS, ...EPICS]) for (const [, dx, dy] of c.spawn) for (const w of WALLS) {
  const d = Math.hypot(c.x + dx - w.x, c.y + dy - w.y);
  if (d < w.r + 40) { console.log(`acampamento ${c.name} dentro de parede`, d.toFixed(0)); problems++; }
}
for (const t of TOWERS) for (const w of WALLS) if (Math.hypot(t.x - w.x, t.y - w.y) < w.r + 90) { console.log('torre em parede', t); problems++; }
console.log(problems ? `${problems} problemas no mapa` : 'mapa OK');

// --- partida de bots
const fast = process.argv.includes('--fast');
const size = +(process.argv.find((a) => a.startsWith('--size='))?.split('=')[1] || 5);
const games = +(process.argv.find((a) => a.startsWith('--games='))?.split('=')[1] || 1);
let wins = [0, 0];
for (let gi = 0; gi < games; gi++) {
  const players = [];
  const champs = CHAMPIONS.map((c) => c.id).sort(() => Math.random() - 0.5);
  for (let i = 0; i < size * 2; i++) players.push({ slot: i, team: i < size ? 0 : 1, champId: champs[i], bot: true, difficulty: 1, name: champs[i] });
  const g = new Game({ players, fast, seed: 1234 + gi });
  const t0 = Date.now();
  let lastLog = 0, maxEnt = 0;
  const limit = 60 * 60; // 60 min de jogo
  while (g.winner < 0 && g.time < limit) {
    g.step();
    g.events.length = 0;
    maxEnt = Math.max(maxEnt, g.entities.length);
    if (g.time - lastLog >= 120) {
      lastLog = g.time;
      const sb = g.scoreboard();
      const line = sb.players.map((p) => `${p.champ.slice(0, 4)}${p.team ? 'R' : 'A'}:L${p.lvl} ${p.k}/${p.d}/${p.a} cs${p.cs}`).join(' | ');
      console.log(`[${(g.time / 60).toFixed(0)}m] abates ${sb.kills.join('-')} torres ${sb.towers.join('-')} ent=${g.entities.length}\n   ${line}`);
    }
  }
  const sb = g.scoreboard();
  console.log(`== Partida ${gi + 1}: vencedor ${g.winner < 0 ? 'nenhum' : g.winner === 0 ? 'Azul' : 'Vermelha'} aos ${(g.time / 60).toFixed(1)} min | abates ${sb.kills.join('-')} | torres ${sb.towers.join('-')} | ${(Date.now() - t0) / 1000}s reais | máx entidades ${maxEnt}`);
  for (const p of sb.players) {
    const c = g.champBySlot(p.slot);
    console.log(`   ${p.team ? 'V' : 'A'} ${p.champ.padEnd(8)} ${p.role.padEnd(4)} L${p.lvl} ${p.k}/${p.d}/${p.a} cs${p.cs} ouro ${Math.round(c.gold)} itens ${p.items.filter(Boolean).join(',')}`);
  }
  if (g.winner >= 0) wins[g.winner]++;
}
if (games > 1) console.log('vitórias', wins);
