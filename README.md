# Fúria Tropical

[![Jogar online](https://img.shields.io/badge/▶_Jogar_online-math.dev.br%2Ffuria--tropical-ffd23a?style=for-the-badge)](https://math.dev.br/furia-tropical/)
[![Deploy](https://github.com/mathdevelop/furia-tropical/actions/workflows/deploy.yml/badge.svg)](https://github.com/mathdevelop/furia-tropical/actions/workflows/deploy.yml)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Canvas](https://img.shields.io/badge/HTML5-Canvas-e34f26?logo=html5&logoColor=white)
![Web Audio](https://img.shields.io/badge/Web_Audio-100%25_sintetizado-3ddc6a)
[![PT-BR | EN](https://img.shields.io/badge/lang-PT--BR_|_EN-lightgrey)](#english)

Jogo de luta 2D arcade, no estilo dos clássicos de fliperama dos anos 90, que roda direto no navegador. Dois lutadores se enfrentam em cenários brasileiros reconhecíveis: Copacabana, a Ponte Estaiada em São Paulo, a Esplanada em Brasília e uma praia da Paraíba em clima de São João. A trilha toca ritmos regionais sintetizados em tempo real.

**▶ Jogue agora: [math.dev.br/furia-tropical](https://math.dev.br/furia-tropical/)**. Ele é feito para teclado, em desktop ou notebook.

![Luta em Copacabana: o P1 lança um projétil contra o P2, que se defende](docs/preview.png)

## Destaques técnicos

- **60 FPS em HTML5 Canvas + TypeScript strict.** A lógica roda em passo fixo de 1/60 s com acumulador, e o `requestAnimationFrame` só desenha.
- **Frame data de verdade.** Cada golpe tem startup, active e recovery, com *hitboxes* e *hurtboxes* por postura (em pé, agachado, no ar, caído). Há *hitstop* de 3–4 frames, *screen shake*, *pushback* e dano de raspão (*chip*).
- **Input buffer.** O comando especial ↓↘→ + soco é lido de um histórico direcional. Botões apertados até 5 frames antes de o lutador poder agir não se perdem, inclusive durante o hitstop.
- **Guarda de proximidade (estilo SF2).** Segurando para trás, o lutador entra em guarda assim que um golpe ou projétil ameaça, sem precisar acertar o timing. Também há uma tecla de guarda dedicada, pensada para acessibilidade no teclado.
- **Arte HD ilustrada, gerada por código.** Cenários e lutadores usam camadas com parallax e sprite sheets em WebP/PNG, produzidos por um pipeline próprio em Python (`tools/art_pipeline`). Os quadros dos lutadores têm âncora nos pés, alinhada às *hurtboxes*, e o quadro de impacto de cada golpe cai na fase *active* do frame data. Se alguma imagem faltar, aquela peça volta para a pixel art procedural original: sprites em grades ASCII e cenários com *dithering* 16-bit.
- **4 cenários brasileiros animados.** Rio de Janeiro, São Paulo, Brasília e Paraíba têm plateia, trânsito com faróis acesos, Ponte Estaiada com LEDs, bandeira do Brasil tremulando, jangada no mar, bandeirinhas, Orelhão, Fusca e cachorro caramelo.
- **Áudio 100% sintetizado via Web Audio API.** São quatro trilhas regionais (funk carioca, rap boom bap, rock e forró/baião) e 17 efeitos sonoros, gerados com osciladores e ruído. Não há nenhum `.mp3`/`.wav`, então não há problema de direitos autorais.
- **CPU com 3 dificuldades** (fácil, normal e difícil), com tempo de reação humano e sem golpes pesados encadeados.
- **Deploy contínuo:** cada push na `main` builda e publica no GitHub Pages via GitHub Actions.

## Controles

| Ação | Jogador 1 | Jogador 2 |
|---|---|---|
| Andar | `A` / `D` | `←` / `→` |
| Pular | `W` | `↑` |
| Agachar | `S` | `↓` |
| Soco leve / pesado | `G` / `H` | `U` / `I` |
| Chute leve / pesado | `B` / `N` | `J` / `K` |
| Guarda parada (`↓` + tecla = agachada) | `F` | `L` |
| Defesa clássica | segurar para trás (`↓` + trás = agachada) | segurar para trás |
| Projétil | `↓` `↘` `→` + soco | `↓` `↘` `→` + soco |

Com a barra de especial cheia, o projétil sai na versão **SUPER**. Golpes baixos, como a rasteira, só são bloqueados com guarda agachada.

| Atalho | Função |
|---|---|
| `↑`/`↓` ou `W`/`S`, `1`/`2` | Escolher modo no menu (1P vs CPU, 1P vs 2P) |
| `←`/`→` ou `A`/`D` | Escolher cenário no menu |
| `X` | Mudar a dificuldade da CPU no menu |
| `Enter` | Confirmar |
| `Tab` ou `F3` | Trocar de cenário durante a luta |
| `C` | Alternar o P2 entre CPU e humano |
| `Esc` | Pausar (na pausa: `R` reinicia e `Q` volta ao menu) |
| `M` | Ligar ou desligar o som |
| `F1` ou `` ` `` | Mostrar hitboxes e hurtboxes |
| `F2` | Guia de teclas na tela |

## Rodando localmente

Requisitos: Node.js 20.19+ ou 22.12+.

```bash
npm install
npm run dev      # http://localhost:5173/furia-tropical/
npm run build    # typecheck + build de produção em dist/
```

O projeto é publicado sob o subcaminho `/furia-tropical/` (`base` em `vite.config.ts`).

## Estrutura

```
src/
├── engine/   loop, física, câmera, colisão, combate, guarda, input buffer, IA
├── art/      carregador da arte HD (import.meta.glob, sem 404)
├── render/   sprite sheets HD, sprites procedurais, efeitos, projéteis
├── stages/   Rio, São Paulo, Brasília, Paraíba e elementos comuns
├── audio/    sintetizador Web Audio, trilhas regionais e SFX
├── ui/       HUD, menu, guia de teclas, aviso para celular
└── types/    contratos tipados (Fighter, Stage, AudioEngine...)
art/          camadas HD dos cenários e sprite sheets dos lutadores (opcional; ver art/README.md)
tools/art_pipeline/  geradores em Python (uv) e validação da arte
```

## Licença

Distribuído sob a [licença MIT](LICENSE). Você pode usar, copiar, modificar e distribuir o código livremente, desde que mantenha o aviso de copyright.

---

## English

**Fúria Tropical** ("Tropical Fury") is a 2D arcade fighting game inspired by the 90s classics. It runs in the browser on HTML5 Canvas and TypeScript, and every stage is a recognizable Brazilian location: Rio de Janeiro, São Paulo, Brasília and Paraíba.

**▶ Play now: [math.dev.br/furia-tropical](https://math.dev.br/furia-tropical/)**. It is built for keyboard on desktop or laptop.

- **Engine:** fixed 60 Hz timestep with frame data (startup, active, recovery), hitboxes and hurtboxes, hitstop, an input buffer for special moves and actions, and SF2-style proximity guard with a dedicated guard key.
- **Graphics:** illustrated HD stages with parallax layers and fighter sprite sheets, all generated by code with an in-repo Python pipeline (`tools/art_pipeline`). Fighter frames are anchored at the feet to match the hurtboxes, and attack frames are synced to the frame data. The original procedural pixel art (ASCII sprites, dithered 16-bit backgrounds) is the fallback.
- **Audio:** regional music (funk, boom bap, rock, forró) and SFX synthesized live with the Web Audio API. There are no audio files and no copyright issues.
- **Controls:** P1 uses `WASD` + `G H B N` (guard `F`); P2 uses the arrow keys + `U I J K` (guard `L`). The special move is `↓ ↘ →` + punch. See the tables above.
- **Run locally:** `npm install`, then `npm run dev` or `npm run build`.
- **License:** [MIT](LICENSE). You may use, copy, modify and distribute it freely, as long as the copyright notice is kept.
