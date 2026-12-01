# ⚔️ Lendas da Malta

MOBA 5 contra 5 que corre **diretamente no browser**: sem instalar nada, sem contas, sem servidor próprio.
Os campeões são a malta: **RafaelV, Ivan, Pedro, Grifo, Pinho, Pepe, Jorge, Rueda, Fufa e Gabi**.

- 3 rotas, torres, Núcleo, minions em vagas, selva com 12 acampamentos e 2 monstros épicos
- 10 campeões com passiva + 4 habilidades cada (Q W E R), feitiços Salto (D) e Cura (F)
- Loja com 30 itens e receitas, níveis 1–18, ouro, experiência, nevoeiro de guerra
- Bots com IA (fácil / normal / difícil) que jogam a rota, a selva, fazem emboscadas e compram itens
- **Multijogador online até 10 pessoas** (P2P por WebRTC), com bots a preencher lugares vazios
- Anúncios por voz em português, chat, sinais no mapa, placar, ecrã de vitória com MVP

## Como jogar

| Tecla | Ação |
|---|---|
| Botão direito | Andar / atacar (manter premido para continuar a andar) |
| Q W E R | Habilidades: mantém para apontar, larga para lançar |
| Ctrl + Q/W/E/R | Subir o nível de uma habilidade (ou clicar no **+**) |
| D / F | Salto (teleporte curto) / Cura |
| B | Voltar à base |
| P | Loja (só na base ou morto) |
| 1–6 | Usar item (poções) |
| A + clique esquerdo | Atacar em movimento |
| Espaço / Y | Centrar câmara / prender e soltar câmara |
| Tab | Placar |
| Enter | Chat |
| G | Sinal no mapa para a equipa |
| Esc | Menu |

Objetivo: destruir as torres de uma rota, depois as duas torres da base, e por fim o **Núcleo** inimigo.

## Jogar online com os amigos

1. Um de vocês (o **anfitrião**) carrega em **Criar sala online** e envia o link/código aos outros.
2. Os outros abrem o link (ou escrevem o código e carregam em **Entrar na sala**).
3. Cada um escolhe campeão e equipa; o anfitrião carrega em **Começar partida**. Lugares vazios ficam com bots.

Notas importantes:
- O anfitrião corre a partida no browser dele. **Não deve fechar nem minimizar o separador** durante o jogo.
  Convém ser quem tem o melhor PC e a melhor internet.
- A ligação é direta entre browsers (WebRTC). O PeerJS, um servidor público e gratuito, só serve para os browsers se encontrarem.
  Em algumas redes muito restritivas (certas redes empresariais/universitárias ou dados móveis com NAT estrita) a ligação pode falhar.
  Se acontecer, experimentem outra rede ou troquem de anfitrião.
- Se alguém cair durante a partida, um bot assume o campeão dessa pessoa.
- Funciona em Chrome, Edge, Firefox e Safari recentes, com rato e teclado.

## Correr no teu computador

Os módulos JavaScript precisam de ser servidos por HTTP (abrir o `index.html` com duplo clique não funciona):

```bash
python3 -m http.server 8080
# depois abre http://localhost:8080
```

## Publicar no GitHub Pages (grátis)

1. Cria um repositório no GitHub (ex.: `lendas-da-malta`) e envia esta pasta:
   ```bash
   git init && git add . && git commit -m "Lendas da Malta"
   git branch -M main
   git remote add origin https://github.com/<o-teu-utilizador>/lendas-da-malta.git
   git push -u origin main
   ```
2. No GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`**.
3. Passado um minuto, o jogo fica em `https://<o-teu-utilizador>.github.io/lendas-da-malta/`. Envia esse link à malta.

Alternativas igualmente gratuitas: **itch.io** (faz upload de um `.zip` da pasta como "HTML game"; boa montra para jogos),
**Netlify** ou **Cloudflare Pages** (arrastar a pasta para o site).

## Estrutura do código

| Ficheiro | O que faz |
|---|---|
| `js/config.js` | Mapa: rotas, torres, paredes, acampamentos, constantes |
| `js/champions.js` | Os 10 campeões: estatísticas, passivas, habilidades |
| `js/items.js` | Itens da loja e receitas |
| `js/sim.js` | Simulação autoritativa (combate, minions, torres, monstros, visão, ouro/XP) |
| `js/ai.js` | Inteligência dos bots |
| `js/nav.js` | Grelha de navegação e A* |
| `js/render.js` | Desenho em Canvas 2D (mapa, unidades, efeitos, nevoeiro, minimapa) |
| `js/hud.js` | Interface: habilidades, loja, placar, chat |
| `js/input.js` | Rato e teclado |
| `js/net.js` | Rede P2P (PeerJS) e sincronização de estado |
| `js/audio.js` | Sons sintetizados (WebAudio) e locutor por voz |
| `js/main.js` | Menus, sala, ciclo de jogo |

Testes (precisa de Node 21+):

```bash
node tools/simtest.js --fast --games=3       # partidas só com bots, sem ecrã
node --experimental-websocket tools/nettest.js   # anfitrião + cliente reais no Chrome (precisa do servidor local)
```

Para mudar o equilíbrio, edita os números em `js/champions.js` (dano, recargas) e `js/items.js` (preços, estatísticas).
