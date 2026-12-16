# art_pipeline: arte pronta para `art/`

Utilitário offline em Python. Gera camadas de cenário e sprite sheets dos lutadores no formato que o
jogo espera, descrito em [`art/README.md`](../../art/README.md).

## Instalação

**Com [uv](https://docs.astral.sh/uv/)** (recomendado, não instala nada no sistema). O Pillow é baixado sozinho no primeiro uso:

```powershell
uv run tools/art_pipeline/art_pipeline.py layers
```

Opcional, remoção de fundo por IA:

```powershell
uv run --with rembg tools/art_pipeline/art_pipeline.py fighter p1 C:\arte\quadros --remove-bg
uv run --with "rembg[gpu]" tools/art_pipeline/art_pipeline.py fighter p1 C:\arte\quadros --remove-bg
```

A segunda linha usa a GPU NVIDIA (CUDA). Se o CUDA/cuDNN não estiver disponível, o script avisa e
continua na CPU. Use `--cpu` para forçar a CPU.

**Com pip** (Python 3.10+):

```powershell
pip install pillow
pip install rembg onnxruntime
pip install rembg onnxruntime-gpu
```

A segunda linha é a remoção de fundo na CPU; a terceira, no lugar dela, para CUDA. Sem `rembg`,
`--remove-bg` recorta a **cor dos cantos** de cada quadro (bom para fundo liso ou chroma key) e avisa isso no terminal.

Rode sempre a partir da raiz do projeto. A saída vai para `art/`, ou para outra pasta com `--art-root PASTA`,
que vem **antes** do comando.

## Cenários

```powershell
uv run tools/art_pipeline/art_pipeline.py layers
uv run tools/art_pipeline/art_pipeline.py template rio far
uv run tools/art_pipeline/art_pipeline.py stage rio far C:\arte\rio_morros.png
uv run tools/art_pipeline/art_pipeline.py stage rio sky C:\arte\ceu.jpg --fit cover --res 1
```

- `layers` lista as camadas e os tamanhos.
- `template` gera um PNG-guia com as linhas do horizonte, da areia, do chão e da arena. Desenhe por cima dele.
- `stage` gera, por exemplo, `art/stages/rio/far.png` com 4404x498 px.
- `--res` define os pixels por unidade de mundo: 2 = Full HD (padrão), 3 = 4K.
- `--fit exact` (padrão) recusa imagens com outra proporção. Assim a geometria (horizonte, base do morro) nunca
  é distorcida sem você perceber. Alternativas:
  - `width`: encaixa pela largura e alinha embaixo com `--valign bottom`.
  - `cover`, `contain` e `stretch`.
- O comando informa em que `y` da imagem final cada linha de encaixe precisa estar. No Rio, o horizonte de `far` fica em y=360 px a 2x.
- O céu sai opaco e em WebP. As outras camadas saem em PNG com transparência, e o script avisa se não houver nenhum pixel transparente.
- Use `--format webp|png|jpg` para trocar o formato. Arquivos antigos da mesma camada com outra extensão são removidos.

## Lutadores

Os quadros podem vir em subpastas por animação ou soltos, com o nome da animação e um número:

```
quadros/idle/01.png, 02.png ...
quadros/walk/01.png ...
quadros/lp_01.png, lp_02.png, hk_01.png, special_01.png ...
```

Nomes válidos: `idle walk walkBack jump crouch block crouchBlock hurt crouchHurt knockdown down lp hp lk hk clp chp clk chk jl jh special super`.
Outros nomes são ignorados com aviso. Animações ausentes usam o desenho procedural do jogo.

```powershell
uv run tools/art_pipeline/art_pipeline.py fighter p1 C:\arte\quadros
uv run tools/art_pipeline/art_pipeline.py fighter p2 C:\arte\quadros --remove-bg --fps idle=6,walk=10
uv run tools/art_pipeline/art_pipeline.py fighter shared C:\arte\pixel --pixel-art
```

- O que o comando faz:
  - Remove o fundo, se pedido.
  - Mede a altura do lutador em pé nos quadros de `idle` e redimensiona para **165 unidades × `--ppu`** (padrão 2 → 330 px, `scale` 0.5).
  - Alinha todos os quadros pelos **pés**.
  - Monta uma linha por animação e grava `sheet.png` + `sheet.json` em `art/fighters/<slot>/`.
- `--align`: `canvas` quando todos os quadros foram exportados na mesma tela, com o personagem já registrado.
  `auto` alinha pelo centro da base de cada quadro. O padrão escolhe sozinho: `canvas` se todos têm o mesmo tamanho.
- `--keep-size` não redimensiona e calcula o `scale`. `--height` muda a altura de referência.
- `--facing left` se o desenho olha para a esquerda. `--pixel-art` usa redimensionamento sem suavização e `"smoothing": false`.
- Golpes sem `--fps` acompanham o frame data do motor (veja a tabela em `art/README.md`).

## Guias para o ComfyUI (v2)

```powershell
uv run tools/art_pipeline/art_pipeline.py export-guides
```

- Recorta cada quadro de `art/fighters/<slot>/sheet.*` e grava em `tools/art_pipeline/comfy_raw/guides/<slot>/`:
  - `color/` é o lutador sobre fundo liso, para os pré-processadores do ControlNet (lineart, depth, openpose);
  - `mask/` é a silhueta branca sobre preto.
- Todos os quadros ficam numa tela de 1024x1024, ampliados 2x, com a âncora dos pés no mesmo ponto (512, 960).
  O `guides.json` registra a tela e a âncora.
- Os nomes (`idle_01.png`, `lp_02.png`...) são os que o comando `fighter` reconhece. Salve os renders do ComfyUI
  com o mesmo nome em `comfy_raw/fighters/<slot>/` e monte o sheet com
  `fighter <slot> tools/art_pipeline/comfy_raw/fighters/<slot> --align canvas --anchor-x 512 --lock-feet --remove-bg --format webp`.
  O `--anchor-x 512` põe a âncora no mesmo x dos guias. Sem ele, a âncora vai para o centro entre os pés, que
  na arte nova ficam à frente do tronco e deslocam o corpo para fora das hurtboxes.
- Opções: `--modes color,mask,rgba`, `--size 768x768`, `--scale`, `--floor-margin`, `--bg`, `--anims idle,walk`.
- Tudo dentro de `comfy_raw/` fica fora do git, menos a estrutura de pastas.

Para gerar um quadro sem abrir a interface, com o ComfyUI rodando em `http://127.0.0.1:8188`:

```powershell
uv run python tools/art_pipeline/comfy_client.py --guide tools/art_pipeline/comfy_raw/guides/p1/color/idle_01.png --seed 1234
```

- Envia o guia, monta o grafo, espera a geração e baixa o PNG em `comfy_raw/fighters/<slot>/<nome>`.
- Grafo: geração limpa (latente vazio, `--denoise 1`) guiada pela pose do `DWPreprocessor` no ControlNet
  `OpenPoseXL2`, IP-Adapter Plus com `--ref` como referência (padrão: o próprio guia; só se os modelos existirem)
  e o checkpoint `Illustrious-XL-v2.0`.
- O DWPreprocessor roda sem detector de pessoa (`--bbox-detector None`), porque o yolox não acha personagens
  desenhados e devolve uma pose vazia. `--preprocessor openpose` usa o OpenPose básico.
- `--denoise` abaixo de 1 (ex.: 0.92) parte do guia para prender a escala e a posição, mas herda as proporções dele.
- O prompt padrão descreve a roupa do slot (p1/p2) pelo caminho do guia. Troque com `--prompt` e `--negative`.
- Ajustes: `--cfg`, `--steps`, `--cn-strength`, `--cn-end`, `--ipa-weight` (0 desliga), `--ipa-end`, `--ref` e `--url`.
- `--extra` e `--extra-negative` somam termos ao prompt de um quadro (ex.: `--extra "yellow bandana covering top of head"`).
- Cada animação tem termos de pose próprios (`ANIM_HINTS`); o slot é lido pelo caminho do guia.
- `--lock-feet` no `fighter` desloca cada render na vertical até a base do desenho coincidir com a base do guia
  de mesmo nome (máscaras do `export-guides`). Em pé, os pés ficam na âncora (y 960); pulos e quedas mantêm
  a altura do guia. Corrige variações de alguns pixels entre os renders.
- Os renders já saem com fundo transparente: o grafo termina no nó `RMBG` do ComfyUI-RMBG (`--rmbg BEN3`).
  O BEN3 abre vãos fechados, como entre as pernas, sem furar olhos, luvas nem tênis. O RMBG-2.0 e o INSPYRENET
  deixaram o vão branco, e o BEN2 furou o olho. `--rmbg none` volta ao fundo branco.
- `--cutout <imagem> --out <png>` só recorta uma imagem que já existe, sem gerar.
- O `fighter` não mexe em quadros que já têm transparência, então `--remove-bg` pode ficar no comando.
  Sem rembg, ele recorta só o fundo ligado às bordas (`--key-mode border`) e mantém os brancos internos.
  `--key-mode global` volta ao recorte da cor em todo o quadro.
- Referências aprovadas para o `--ref` ficam em `art/v2_refs/`, versionadas e fora do jogo (o `src/art/loader.ts`
  ignora essa pasta).

### Cenários no ComfyUI (`comfy_stage.py`)

```
uv run tools/art_pipeline/comfy_stage.py rio            # todas as camadas do Rio
uv run tools/art_pipeline/comfy_stage.py rio far sky    # só algumas
uv run tools/art_pipeline/art_pipeline.py stage rio far tools/art_pipeline/comfy_raw/stages/rio/far.png --fit exact --format webp
```

- Redesenha as camadas atuais com img2img no Illustrious, em blocos sobrepostos com emenda suave, guiado pelo
  contorno da camada original (`controlnet-union-sdxl-1.0`, tipo canny/lineart). No fim, a camada volta ao
  tamanho original e recebe de novo a máscara alfa original: horizonte, piso e recortes não saem do lugar.
- Na primeira rodada as camadas de `art/stages/<cenário>/` são copiadas para `comfy_raw/stages/<cenário>/_orig/`,
  que passa a ser a fonte de toda nova rodada. O resultado vai para `comfy_raw/stages/<cenário>/<camada>.png`.
- Padrões calibrados no `rio/far`: `--preprocessor lineart`, `--denoise 0.72`, `--cn-strength 0.8`, `--cn-end 0.9`,
  22 steps. Denoise mais alto ou ControlNet mais fraco inventam objetos (neve, gaivotas, nadadores).
- Funciona bem em cenário puro (céu, morros, prédios ao fundo, piso). Em camadas com gente, texto ou carros
  pequenos, a IA estraga esses detalhes; essas camadas ficaram com a arte anterior.
- Importe camadas pintadas com `--format webp`: em PNG a textura passa de 2 MB por faixa. Céus ficam em `--res 1`.

## Validação

```powershell
uv run tools/art_pipeline/art_pipeline.py check
```

Confere a proporção e a resolução das camadas, nomes desconhecidos, formatos duplicados e os campos do `sheet.json`.
Também verifica se cada animação cabe na imagem. Sai com código 1 se houver problema.
Depois, no jogo, use **F1** para comparar o desenho com as hurtboxes/hitboxes.

## Templates e geradores

- `templates/` tem os PNG-guia de todas as camadas a 2x (horizonte, areia, chão e limites da arena).
- `generators/rio_*.py` pintam as camadas HD do Rio na mesma geometria do jogo (saída em `out/`, não versionada):
  - `rio_sky.py`: degradê tropical, sol e cúmulos ilustrados (opaco, vai como `--res 1`).
  - `rio_far.py`: Dois Irmãos, Vidigal, Pão de Açúcar, cidade e mar.
  - `rio_props.py`: barraca, guarda-sóis com cadeiras, orelhão, sambista e plateia (transparente).
    Com ela carregada, o jogo esconde a plateia e o sambista em pixel; as nuvens em pixel somem com o `rio/sky` HD.
  - `rio_ground.py`: areia, mureta e calçadão de Copacabana (transparente acima da areia; vai em webp, ~0,7 MB).
- `generators/saopaulo.py`, `brasilia.py` e `paraiba.py` geram todas as camadas de cada cenário
  (ou só as citadas: `uv run tools/art_pipeline/generators/saopaulo.py road props`). Saída: `out/<cenário>_<camada>_src.png`.
  - São Paulo: céu ao entardecer, skylines (Banespa, Itália, Copan), rio, Ponte Estaiada com cabos, avenida com os carros
    nas mesmas posições do trânsito procedural, guard-rail, postes, torcida e Fusca.
  - Brasília: céu, Esplanada em névoa (Torre de TV, Catedral), Congresso, gramado e praça, Palácio do Planalto e servidores.
  - Paraíba: céu, falésia e mar, areia com sanfoneiro e cachorro caramelo, barraca de palha, coqueiros de copa cheia
    e plateia, bandeirinhas de São João.
  - Com a camada HD carregada, o jogo esconde o equivalente em pixel (`Layer.hdActive()`). O que é animado continua no
    código, em traço liso: faróis e LED da ponte, bandeira, pássaros e jangada.
- `generators/fighters.py` desenha os quadros HD dos lutadores (`p1` "Brasa" e `p2` "Maré", cores de
  `src/render/palette.ts`). O corpo é um esqueleto 2D com IK, com sombreamento em 3 tons e contorno por peça.
  Todos os quadros saem na mesma tela, com os pés na origem, e os golpes acertam as hitboxes de `moves.ts`.
  A saída vai para `out/fighters/<slot>/<animação>/NN.png`.
  São 22 animações e 92 quadros por lutador, com tudo menos `super`, que reaproveita o `special`. O gerador imprime a
  altura exata a passar em `--height`, para o `scale` ficar em 0.5. O sheet vai em webp (~1,4 MB contra 3,8 MB em png).
- Módulos compartilhados: `_illus.py` (formas vetoriais com supersample, sombra recortada e contorno), `_people.py`
  (pessoas: poses, roupa, terno, chapéu), `_tex.py` (texturas numpy e o `hash` do jogo) e `_sky.py` (degradê, sol, nuvens, estrelas).

```powershell
uv run tools/art_pipeline/generators/rio_sky.py
uv run tools/art_pipeline/art_pipeline.py stage rio sky tools/art_pipeline/out/rio_sky_src.png --res 1
uv run tools/art_pipeline/generators/rio_far.py
uv run tools/art_pipeline/art_pipeline.py stage rio far tools/art_pipeline/out/rio_far_src.png
uv run tools/art_pipeline/generators/rio_props.py
uv run tools/art_pipeline/art_pipeline.py stage rio props tools/art_pipeline/out/rio_props_src.png
uv run tools/art_pipeline/generators/rio_ground.py
uv run tools/art_pipeline/art_pipeline.py stage rio ground tools/art_pipeline/out/rio_ground_src.png --format webp --quality 88
uv run tools/art_pipeline/generators/fighters.py
uv run tools/art_pipeline/art_pipeline.py fighter p1 tools/art_pipeline/out/fighters/p1 --align canvas --keep-size --height 164.5 --format webp --fps idle=6,walk=10,walkBack=10,jump=8,crouch=20,block=20,crouchBlock=20,hurt=10,crouchHurt=10,knockdown=8,down=8
uv run tools/art_pipeline/art_pipeline.py fighter p2 tools/art_pipeline/out/fighters/p2 --align canvas --keep-size --height 164.5 --format webp --fps idle=6,walk=10,walkBack=10,jump=8,crouch=20,block=20,crouchBlock=20,hurt=10,crouchHurt=10,knockdown=8,down=8
```

Nos outros cenários vale a mesma receita: `sky` com `--res 1`; camadas de textura ou totalmente opacas em webp
(`saopaulo` road/river, `brasilia` ground, `paraiba` sand/sea: `--format webp --quality 88`); o resto em png.
