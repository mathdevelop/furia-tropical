# Arte externa (opcional)

Tudo nesta pasta é opcional. Sem nenhum arquivo, o jogo usa 100% o desenho procedural.

- O Vite varre `art/` no build (`import.meta.glob`) e só inclui os arquivos que existem, já com o
  prefixo `/furia-tropical/` e hash no nome. Por isso não há como gerar `404`, nem local nem no GitHub Pages.
- As imagens carregam em segundo plano. Até ficarem prontas, cada peça usa o fallback procedural.
  No menu aparece "Carregando arte HD n/N" enquanto isso.
- Formatos aceitos: `.png`, `.webp`, `.jpg`/`.jpeg` (use PNG ou WebP quando houver transparência).
- Depois de adicionar ou remover arquivos, recarregue a página (`npm run dev`) ou rode `npm run build`.

```
art/
├── fighters/
│   ├── p1/      sheet.json + sheet.png   (lutador do 1P)
│   ├── p2/      sheet.json + sheet.png   (lutador do 2P/CPU)
│   └── shared/  sheet.json + sheet.png   (usado por quem não tiver pasta própria)
└── stages/
    ├── rio/        sky.png far.png props.png ground.png
    ├── saopaulo/   sky.png skylineFar.png skylineNear.png river.png bridge.png road.png props.png
    ├── brasilia/   sky.png horizon.png congress.png ground.png palace.png
    └── paraiba/    sky.png sea.png sand.png barraca.png trunks.png bunting.png
```

Há um exemplo pronto em `art-exemplo/`, com um sheet do P1 (cores trocadas de propósito) e os morros
do Rio em HD (tom roxo). Copie `art-exemplo/fighters` e `art-exemplo/stages` para `art/` para ver a
troca funcionando, e apague para voltar ao normal.

---

## Lutadores: `art/fighters/<p1|p2|shared>/sheet.json`

O sheet é uma grade em que **cada animação ocupa uma linha** e os quadros vão da esquerda para a direita,
todos do mesmo tamanho.

```json
{
  "image": "sheet.png",
  "frameWidth": 300,
  "frameHeight": 240,
  "anchorX": 136,
  "anchorY": 232,
  "scale": 0.75,
  "facing": "right",
  "smoothing": true,
  "animations": {
    "idle":  { "row": 0, "frames": 6, "fps": 8 },
    "walk":  { "row": 1, "frames": 8, "fps": 12 },
    "hk":    { "row": 2, "frames": 7 },
    "down":  { "row": 3, "frames": 3, "fps": 10 }
  }
}
```

| Campo | Obrigatório | Significado |
|---|---|---|
| `frameWidth`, `frameHeight` | sim | Tamanho de um quadro em pixels. |
| `anchorX`, `anchorY` | sim | Ponto dos **pés** (centro entre os pés, no chão) dentro do quadro. O motor coloca esse ponto na posição do lutador, a mesma origem das hurtboxes/hitboxes (F1). |
| `scale` | não (padrão `0.5`) | Unidades de mundo por pixel do sheet. Um lutador em pé tem cerca de **165 unidades** de altura: se o personagem tem 330 px no sheet, use `0.5`. |
| `facing` | não (padrão `right`) | Para onde o desenho olha. O motor espelha sozinho para o outro lado. |
| `smoothing` | não (padrão `true`) | `true` para arte em alta resolução (suavizada), `false` para pixel art nítida. |
| `image` | não (padrão `sheet.png`) | Nome da imagem na mesma pasta. |
| `animations.<nome>` | — | `row` (linha, a partir de 0), `frames` (quantidade), `fps` (opcional) e `loop` (opcional). |

**Resolução recomendada:** em tela Full HD, 1 unidade de mundo ≈ 2 px (até 2,3 px com o zoom da câmera).
Desenhe o lutador com uns 330 a 400 px de altura (`scale` ≈ 0,5 a 0,41).

### Nomes das animações

Qualquer animação ausente cai no desenho procedural **só naquele estado**, então dá para ir entregando aos poucos.

| Nome | Quando toca | Ciclo |
|---|---|---|
| `idle` | parado | loop |
| `walk` | andando para frente | loop |
| `walkBack` | andando para trás (sem ele, usa `walk` ao contrário) | loop |
| `jump` | no ar | uma vez |
| `crouch` | agachado | uma vez |
| `block`, `crouchBlock` | guarda em pé / agachada (sem `crouchBlock`, usa `block`) | uma vez |
| `hurt`, `crouchHurt` | levando golpe (sem `crouchHurt`, usa `hurt`) | uma vez |
| `knockdown` | caindo após nocaute (sem ele, usa `hurt`) | uma vez |
| `down` | deitado no chão (começa ao tocar o chão) | uma vez |
| `lp` `hp` `lk` `hk` | soco fraco/forte, chute fraco/forte em pé | golpe |
| `clp` `chp` `clk` `chk` | os mesmos agachado | golpe |
| `jl` `jh` | ataque fraco/forte no ar | golpe |
| `special` | projétil (↓→ + soco) | golpe |
| `super` | projétil SUPER (sem ele, usa `special`) | golpe |

"Uma vez" toca e segura o último quadro (fps padrão 10). Nas animações de **golpe** sem `fps`, os quadros
são distribuídos pela duração do golpe no frame data (startup + active + recovery, a 60 fps). Isso mantém
o quadro de impacto sincronizado com a hitbox. Para o impacto coincidir, ponha o quadro de contato na
proporção `startup / total`:

| Golpe | startup / active / recovery | total |
|---|---|---|
| `lp` | 4 / 3 / 7 | 14 |
| `hp` | 9 / 4 / 16 | 29 |
| `lk` | 5 / 3 / 9 | 17 |
| `hk` | 11 / 5 / 19 | 35 |
| `clp` | 4 / 3 / 8 | 15 |
| `chp` | 8 / 4 / 16 | 28 |
| `clk` | 5 / 3 / 9 | 17 |
| `chk` | 10 / 4 / 22 | 36 |
| `jl` | 4 / 10 / 6 | 20 |
| `jh` | 7 / 8 / 8 | 23 |
| `special` / `super` | 12 / 2 / 22 | 36 |

O sheet só muda o **visual**. Hurtboxes, hitboxes, física e frame data continuam vindo do motor.
Use **F1** no jogo para conferir se o desenho bate com as caixas.

---

## Cenários: `art/stages/<cenário>/<camada>.png`

Cada imagem substitui **uma camada estática inteira** do cenário e é esticada sobre o mesmo retângulo
de mundo da camada procedural, com suavização. A ordem de desenho e o parallax não mudam. Os elementos
animados (brilho do mar, carros, plateia, músicos, nuvens, LEDs da ponte, confete) continuam sendo
desenhados por cima/entre as camadas.

- Camadas que ficam na frente de outras (`far`, `props`, `bunting`, `trunks`, `palace`, `barraca`...)
  precisam de **fundo transparente** (PNG/WebP com alfa).
- Mantenha a proporção largura × altura da tabela. A coluna "2x" é o tamanho recomendado em pixels
  para telas Full HD; use 3x para 4K.
- A imagem substitui tudo o que a camada procedural desenhava. Exemplo: `rio/far` contém morros, mar
  e cidade distante, então o morro precisa vir inteiro na arte, apoiado no horizonte do mar (y = 330 no mundo),
  sem faixa cortando.

Coordenadas em unidades de mundo. A arena vai de x = 0 a 1600 e o chão fica em y = 460.

| Chave | Origem (x, y) | Área (w × h) | Parallax | Imagem 2x (px) |
|---|---|---|---|---|
| `rio/sky` | -300, -702 | 2202 × 1035 | 1 | 4404 × 2070 |
| `rio/far` | -300, 150 | 2202 × 249 | 0.55 | 4404 × 498 |
| `rio/props` | -300, 291 | 2202 × 156 | 1 | 4404 × 312 |
| `rio/ground` | -300, 381 | 2202 × 267 | 1 | 4404 × 534 |
| `saopaulo/sky` | -300, -702 | 2202 × 1047 | 1 | 4404 × 2094 |
| `saopaulo/skylineFar` | -300, 93 | 2202 × 261 | 0.3 | 4404 × 522 |
| `saopaulo/skylineNear` | -300, 120 | 2202 × 231 | 0.5 | 4404 × 462 |
| `saopaulo/river` | -300, 333 | 2202 × 48 | 1 | 4404 × 96 |
| `saopaulo/bridge` | -300, 78 | 2202 × 306 | 0.6 | 4404 × 612 |
| `saopaulo/road` | -300, 366 | 2202 × 282 | 1 | 4404 × 564 |
| `saopaulo/props` | -300, 219 | 2202 × 267 | 1 | 4404 × 534 |
| `brasilia/sky` | -300, -702 | 2202 × 1095 | 1 | 4404 × 2190 |
| `brasilia/horizon` | -300, 222 | 2202 × 177 | 0.4 | 4404 × 354 |
| `brasilia/congress` | -300, 99 | 2202 × 303 | 0.75 | 4404 × 606 |
| `brasilia/ground` | -300, 378 | 2202 × 270 | 1 | 4404 × 540 |
| `brasilia/palace` | 0, 318 | 510 × 123 | 1 | 1020 × 246 |
| `paraiba/sky` | -300, -702 | 2202 × 1002 | 1 | 4404 × 2004 |
| `paraiba/sea` | -300, 267 | 2202 × 126 | 0.7 | 4404 × 252 |
| `paraiba/sand` | -300, 387 | 2202 × 261 | 1 | 4404 × 522 |
| `paraiba/barraca` | 246, 297 | 168 × 135 | 1 | 336 × 270 |
| `paraiba/trunks` | -300, 99 | 2202 × 330 | 1 | 4404 × 660 |
| `paraiba/bunting` | -300, 135 | 2202 × 297 | 1 | 4404 × 594 |

O céu é alto porque cobre o zoom e o tremor da câmera. A parte que aparece em jogo fica mais ou menos
entre y = 0 e o horizonte, e o resto pode ser um degradê simples. Para o céu, 1x (2202 px de largura) já basta.

Pesos: o Pages serve tudo, mas imagens de 4404 px pesam. Prefira **WebP** (qualidade 85–90) para céu e chão.
