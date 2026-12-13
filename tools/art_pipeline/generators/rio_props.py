# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Props HD do Rio (`rio/props`): barraca, guarda-sóis com cadeiras, orelhão, sambista e plateia.

Mundo x -300..1902, y 291..447, fundo transparente. Mesmas âncoras do cenário procedural:
barraca x=210 (base 420), guarda-sóis x=470 e 1010 (base 414, na areia), orelhão x=1470 (base 438),
sambista x=1290 (base 436, no calçadão), plateia na areia em x 320..560 e 1210..1430 (pés em y≈408..412).
Com esta camada carregada, o jogo esconde a plateia/sambista em pixel (src/stages/rio/index.ts).

  uv run tools/art_pipeline/generators/rio_props.py [saida.png]
"""
from __future__ import annotations

import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Art, Sprite, arc_pts, shade  # noqa: E402
from _people import person as _person  # noqa: E402

X0, Y0, WW, HH = -300, 291, 2202, 156
art = Art(X0, Y0, WW, HH, s=4)
SHADE = "#1a1426"


def right_shade(sp: Sprite, x0: float, x1: float, y0: float, y1: float, a: int = 60) -> None:
    """Luz vinda da esquerda: escurece o terço direito da forma inteira."""
    sp.clip(lambda t: t.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], SHADE, a))


# ------------------------------------------------------------------ barraca de praia (quiosque)
def barraca(cx: float, base: float) -> None:
    l, r = cx - 70, cx + 70
    sp = art.sprite(l - 6, base - 70, 152, 74)
    body = "#f5f0e4"
    sp.rect(l + 4, base - 38, r - 4, base, body, r=1.5)
    sp.rect(l + 2, base - 4, r - 2, base, "#ddd5c2")                         # rodapé
    # vitrine dos cocos e balcão de bebidas
    sp.rect(l + 12, base - 31, cx - 8, base - 12, "#16324c", r=1)
    sp.rect(l + 14, base - 29, cx - 10, base - 22, "#2f7fb8", r=0.8)
    sp.poly([(l + 16, base - 29), (l + 22, base - 29), (l + 15, base - 21)], "#9fd6f2")   # reflexo
    for i in range(7):
        bx = l + 16 + i * 6.6
        sp.rect(bx, base - 21, bx + 3, base - 13.5, ["#2a8a3a", "#e03a3a", "#f2f2f2", "#f0b020"][i % 4], r=0.8)
        sp.rect(bx + 0.8, base - 23, bx + 2.2, base - 21, "#c8c8d0")
    sp.rect(cx + 6, base - 31, r - 12, base - 12, "#5a3418", r=1)
    for i, (dx, dy) in enumerate([(0, 0), (6.5, 0), (13, 0), (19.5, 0), (26, 0), (3.2, -5), (9.7, -5), (16.2, -5), (22.7, -5), (6.5, -10), (13, -10), (19.5, -10)]):
        x, y = cx + 14 + dx, base - 16 + dy
        sp.ellipse(x, y, 3.3, 3.0, "#4f9a2c")
        sp.ellipse(x - 1, y - 1, 1.4, 1.1, "#8ed05a")
    sp.rect(l + 4, base - 11, r - 4, base - 8, "#c9c0aa")                       # balcão
    # toldo listrado com franja recortada
    aw_top, aw_bot = base - 50, base - 38
    sp.poly([(l - 2, aw_bot), (l + 6, aw_top), (r - 6, aw_top), (r + 2, aw_bot)], "#f8f8f8")
    sp.clip(lambda t: [t.poly([(l - 4 + i * 12, aw_bot), (l + 4 + i * 12, aw_top), (l + 10 + i * 12, aw_top), (l + 2 + i * 12, aw_bot)], "#d42a2a") for i in range(13)])
    for i in range(14):
        x = l - 2 + i * 10.3
        sp.poly(arc_pts(x + 5.15, aw_bot, 5.15, 4, 0, 180, 10), "#d42a2a" if i % 2 == 0 else "#f8f8f8")
    sp.clip(lambda t: t.poly([(l - 4, aw_bot - 1.2), (r + 4, aw_bot - 1.2), (r + 4, aw_bot + 5), (l - 4, aw_bot + 5)], SHADE, 40))
    # placa no topo
    sp.rect(cx - 34, base - 62, cx + 34, base - 50, "#d42a2a", r=2)
    sp.rect(cx - 32, base - 61, cx + 32, base - 58.5, "#ef5a4a", r=1.2)
    sp.text(cx, base - 55.7, "COCO GELADO", 7.2, "#ffffff")
    right_shade(sp, r - 30, r + 8, base - 70, base + 2, 45)
    sp.ink(0.5)
    art.soft_shadow(cx + 6, base, 74, 3.2, a=80)
    art.put(sp)


# ------------------------------------------------------------------ guarda-sol (haste ancorada na areia) e cadeira
def umbrella(cx: float, base: float, c1: str, c2: str, w: float = 38) -> None:
    top = base - 46
    sp = art.sprite(cx - w - 4, top - 4, 2 * w + 8, base - top + 6)
    sp.line([(cx, top + 2), (cx + 0.6, base + 0.5)], "#ece9e2", 1.5)        # haste até dentro da areia
    sp.line([(cx + 0.45, top + 4), (cx + 0.95, base)], "#a9a49a", 0.5)
    dome = arc_pts(cx, top + 11, w, 11, 180, 360, 40)
    sp.poly(dome + [(cx + w, top + 11)], c2)
    n = 8
    for i in range(n):
        if i % 2 == 0:
            a0, a1 = 180 + 180 * i / n, 180 + 180 * (i + 1) / n
            sp.poly([(cx, top)] + arc_pts(cx, top + 11, w, 11, a0, a1, 8), c1)
    for i in range(n * 2):                                                   # franja ondulada
        x = cx - w + (i + 0.5) * w / n
        sp.poly(arc_pts(x, top + 11, w / (2 * n), 2.2, 0, 180, 8), c1 if (i // 2) % 2 == 0 else c2)
    sp.clip(lambda t: t.poly([(cx + w * 0.15, top - 4), (cx + w + 2, top - 4), (cx + w + 2, top + 15), (cx + w * 0.15, top + 15)], SHADE, 55))
    sp.clip(lambda t: t.poly(arc_pts(cx - w * 0.35, top + 4, w * 0.35, 3.5, 180, 360, 12), "#ffffff", 90))
    sp.ellipse(cx, top - 0.5, 1.6, 1.6, "#ece9e2")                           # ponteira
    sp.ink(0.45)
    art.soft_shadow(cx + 6, base + 0.5, w * 0.8, 2.6, a=60, blur=1.5)        # sombra da copa na areia
    art.soft_shadow(cx, base, 3, 0.9, a=110, blur=0.4)
    sp2 = art.sprite(cx - 4, base - 3, 8, 5)
    sp2.poly(arc_pts(cx, base + 0.4, 3.2, 1.4, 180, 360, 10), "#e3c88f")     # montinho de areia na base
    art.put(sp)
    art.put(sp2)


def chair(cx: float, base: float, fabric: str, stripe: str, facing: int = 1) -> None:
    sp = art.sprite(cx - 10, base - 18, 20, 20)
    f = facing
    sp.line([(cx - 6 * f, base), (cx + 5 * f, base - 14)], "#cfd3d8", 0.9)   # encosto
    sp.line([(cx + 6 * f, base), (cx - 5 * f, base - 7)], "#b4b9bf", 0.9)    # pernas
    sp.poly([(cx - 5.5 * f, base - 6.5), (cx + 4.6 * f, base - 13.4), (cx + 2.8 * f, base - 15.5), (cx - 7 * f, base - 8.2)], fabric)
    sp.poly([(cx - 7 * f, base - 6.5), (cx + 4 * f, base - 6.5), (cx + 4.5 * f, base - 4.8), (cx - 6.5 * f, base - 4.8)], fabric)
    sp.clip(lambda t: [t.poly([(cx - 8 + i, base - 17), (cx - 6.8 + i, base - 17), (cx - 6.8 + i, base - 3), (cx - 8 + i, base - 3)], stripe) for i in (3, 7, 11)])
    sp.ink(0.35)
    art.soft_shadow(cx, base, 8, 1.2, a=60, blur=0.8)
    art.put(sp)


# ------------------------------------------------------------------ orelhão
def orelhao(cx: float, base: float) -> None:
    sp = art.sprite(cx - 22, base - 52, 44, 54)
    sp.rect(cx - 2, base - 26, cx + 2, base - 1, "#8d9399")                 # poste
    sp.rect(cx - 0.6, base - 26, cx + 0.4, base - 1, "#c3c8cd")
    sp.rect(cx - 7, base - 2, cx + 7, base + 0.6, "#6c7177", r=0.8)          # base
    shell = "#f4a51c"
    sp.ellipse(cx, base - 33, 17, 18.5, shell)                               # concha
    sp.ellipse(cx, base - 28.5, 12.5, 13.5, "#7a3e08")                       # abertura (dentro escuro)
    sp.ellipse(cx, base - 26.5, 12, 11.5, "#2a1a10")
    sp.rect(cx - 5.5, base - 34, cx + 5.5, base - 20, "#1f3e6e", r=1.2)      # aparelho
    sp.rect(cx - 4, base - 32.5, cx + 4, base - 28.5, "#9fc7e8", r=0.5)      # visor
    for i in range(3):
        for j in range(3):
            sp.rect(cx - 3.6 + j * 2.6, base - 27.4 + i * 2.1, cx - 2.2 + j * 2.6, base - 26.2 + i * 2.1, "#e6e9ee", r=0.3)
    sp.rect(cx + 6, base - 33, cx + 8.2, base - 23, "#10284c", r=1)          # fone
    sp.clip(lambda t: t.ellipse(cx - 6, base - 44, 7, 4.5, "#ffe6a0", 170))   # brilho no topo
    sp.clip(lambda t: t.poly([(cx + 8, base - 54), (cx + 20, base - 54), (cx + 20, base - 12), (cx + 8, base - 12)], SHADE, 60))
    sp.ink(0.5)
    art.soft_shadow(cx + 3, base, 10, 1.6, a=85, blur=0.8)
    art.put(sp)


# ------------------------------------------------------------------ pessoas (módulo compartilhado _people.py)
def person(*a, **k) -> None:
    _person(art, *a, **k)



def sambista(x: float, base: float) -> None:
    h = 54
    person(x, base, h, 99, "clap", {"skin": "#a8683c", "hair": "#101010", "top": "#f4f4f0", "bottom": "#2a6aa8", "hat": "straw", "long": False, "swim": False, "pants": True})
    # cavaquinho na diagonal, braço do instrumento para a esquerda (ele olha para a esquerda)
    sp = art.sprite(x - 26, base - 44, 40, 26)
    bx, by = x + 2, base - 27
    sp.line([(bx - 4, by - 2.4), (x - 22, by - 13)], "#5a3418", 2.2)                                     # braço
    for i in range(4):
        sp.line([(x - 20.5 + i * 0.1, by - 12.6 + i * 0.55), (bx - 2, by - 2.1 + i * 0.55)], "#e8e0c8", 0.15)
    sp.rect(x - 24.5, by - 15, x - 20, by - 11.5, "#3a2010", r=0.8)                                       # mão do braço (cabeça)
    sp.ellipse(bx + 2, by + 1.2, 7.2, 5.6, "#c47a32")                                                    # corpo
    sp.ellipse(bx - 3, by - 1, 5, 4.2, "#c47a32")
    sp.ellipse(bx - 1.2, by - 0.2, 1.8, 1.6, "#2a160a")                                                  # boca
    sp.clip(lambda t: t.ellipse(bx + 4, by + 3, 6, 4, "#8a4e1c", 200))
    sp.line([(bx + 5, by - 1.5), (bx + 6.5, by + 4)], "#3a2010", 0.6)                                     # cavalete
    sp.ink(0.4)
    sp.ellipse(bx + 2.5, by - 0.5, 2.0, 2.0, "#a8683c")                                                  # mão no ponteado
    sp.ellipse(x - 20, by - 11.2, 1.8, 1.8, "#a8683c")                                                   # mão no braço
    art.put(sp)


# ------------------------------------------------------------------ composição (de trás para a frente)
barraca(210, 420)
chair(452, 412, "#2a9ad8", "#ffffff", 1)
umbrella(470, 414, "#2a9ad8", "#f8f8f8")
chair(494, 412, "#f0c020", "#e03a3a", -1)
umbrella(1010, 414, "#f0b020", "#f8f8f8", w=34)
chair(1024, 412, "#e03a3a", "#ffffff", -1)
art.soft_shadow(998, 413, 4, 1, a=60)
cool = art.sprite(990, 404, 14, 12)                                                    # isopor
cool.rect(992, 405.5, 1003, 413, "#f4f4f8", r=1).rect(992, 405, 1003, 407.2, "#2a9ad8", r=1)
cool.ink(0.35)
art.put(cool)

for x, b, h, seed, pose in [(328, 409, 34, 1, "stand"), (352, 411, 24, 2, "cheer"), (384, 408, 33, 3, "clap"), (452, 411, 31, 4, "sit"),
                            (494, 411, 31, 5, "sit"), (530, 409, 35, 6, "wave"), (556, 410, 33, 7, "stand"),
                            (1216, 410, 34, 8, "cheer"), (1246, 409, 33, 9, "clap"), (1336, 410, 26, 10, "cheer"),
                            (1364, 408, 35, 11, "stand"), (1398, 411, 33, 12, "wave"), (1426, 409, 34, 13, "clap")]:
    person(x, b, h, seed, pose)
sambista(1290, 436)
orelhao(1470, 438)

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "out" / "rio_props_src.png"
art.save(out)
