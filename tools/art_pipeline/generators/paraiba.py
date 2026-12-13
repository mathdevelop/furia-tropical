# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Paraíba HD: céu de fim de tarde, falésia do Cabo Branco e mar verde-azulado, areia com sanfoneiro e cachorro caramelo,
barraca de palha, coqueiros com copas cheias e plateia, bandeirinhas de São João.
Geometria igual à procedural (src/stages/paraiba/*.ts).

  uv run tools/art_pipeline/generators/paraiba.py [sky sea sand barraca trunks bunting]

Processamento: sky com `--res 1`; sand em webp; o resto em png.
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Art, Sprite, arc_pts, rgb, shade  # noqa: E402
from _people import person, right_shade  # noqa: E402
from _sky import cumulus, gradient, save_sky  # noqa: E402
from _tex import Field, hexc, js_hash, out_path, wanted  # noqa: E402

X0, X1 = -300, 1902
W = X1 - X0
SEA_TOP, SAND_TOP = 300, 390
FLAGS = ["#e8302a", "#ffd22a", "#2a7ae8", "#2ab85a", "#f08a1e", "#e85ab0"]
INKC = rgb("#1e140c")

# ================================================================== céu
if wanted("sky"):
    y0, hh = -702, 1002
    sky = gradient(X0, y0, W, hh, [(-702, "#1450bc"), (-401, "#1a58c8"), (-241, "#2c72dc"), (-101, "#4a9aec"), (19, "#7ac0f2"),
                                   (120, "#b0dcf2"), (200, "#ffe6a8"), (260, "#ffca84"), (300, "#ffa86a")],
                   sun=(1260, 231, 24, "#fff6dc"), glow="#ffd890", seed=9)
    warm = ("#f2d6cc", "#fff4ea", "#fffbf2", "#e0b4aa")
    for i, (cx, cy, wd, sc) in enumerate([(-150, 60, 160, 1.1), (200, 10, 120, 0.9), (520, 110, 180, 1.1), (860, 30, 130, 0.95),
                                          (1500, 70, 170, 1.1), (1800, 150, 120, 0.8), (380, 230, 90, 0.55), (1050, 255, 80, 0.5)]):
        cumulus(sky, X0, y0, cx, cy, wd, 60 + i, sc, pal=warm, light=1, alpha=0.8 if cy > 200 else 1)
    save_sky(sky, out_path("paraiba_sky"))


# ================================================================== mar e falésia do Cabo Branco
if wanted("sea"):
    sy0, sh = 267, 126
    f = Field(X0, sy0, W, sh, 4)
    X, Y = f.X, f.Y
    ctop = SEA_TOP - 18 - np.sin(X / 90) * 10 - f.vnoise(15, 99, 3) * 4
    ctop = ctop + np.clip(X - 400, 0, None) ** 1.5 * 0.13       # ponta da falésia desce até o mar
    cliff = (Y >= ctop) & (Y < SEA_TOP + 1) & (X < 470)
    depth = Y - ctop
    layer = np.floor((Y + f.vnoise(40, 3, 5) * 3) / 4.2)
    strata = f.ramp(f.hash2(layer, layer * 0.37), [(0, "#c85a30"), (0.25, "#d8683a"), (0.5, "#e07848"), (0.75, "#e89060"), (1, "#f0a878")])
    gully = f.vnoise(2.2, 40, 7)
    strata *= np.where(gully > 0.72, 0.8, 1.0)[..., None] * (1 + (f.vnoise(0.8, 0.8, 9) - 0.5)[..., None] * 0.12)
    strata *= np.clip(1 - (X - 280) / 600, 0.75, 1)[..., None]                      # lado voltado à sombra
    strata += np.clip(1 - depth / 2.5, 0, 1)[..., None] * (hexc("#7a3a1c") - strata) * 0.8
    veg = (Y >= ctop - 4.5 - f.vnoise(2, 9, 11) * 3) & (Y < ctop + 1) & (X < 470)
    vcol = f.ramp(f.vnoise(1.5, 1.5, 13), [(0, "#2e6a3c"), (0.5, "#4a9a5a"), (1, "#7ccc70")])
    vcol *= np.clip(0.75 + (ctop - Y) / 9, 0.75, 1.15)[..., None]
    f.fill(cliff, strata)
    f.fill(veg, vcol)
    sea = Y >= SEA_TOP
    t = np.clip((Y - SEA_TOP) / 93, 0, 1)
    water = f.ramp(t, [(0, "#3c9cc8"), (0.08, "#2ea6c4"), (0.35, "#1cb4bc"), (0.65, "#2cc6c0"), (0.85, "#5adccc"), (1, "#8aeadb")])
    rip = f.vnoise(18 + t * 30, 0.7 + t * 2, 15) - 0.5
    water *= (1 + rip[..., None] * 0.14)
    crest = (f.vnoise(9 + t * 20, 0.5 + t, 17) > 0.8) & (t > 0.05)
    water += crest[..., None] * (hexc("#e8fff8") - water) * 0.35
    glit = np.exp(-((X - 1260) / (20 + t * 70)) ** 2) * (f.vnoise(2, 0.5, 19) > 0.6) * np.clip(1 - t, 0, 1)
    water += glit[..., None] * (hexc("#fff4d8") - water) * 0.8
    water += np.clip(1 - (Y - SEA_TOP) / 2.2, 0, 1)[..., None] * (hexc("#eaf8f6") - water) * 0.7   # névoa no horizonte
    f.fill(sea & ~cliff, water)
    art = Art(X0, sy0, W, sh, 4)
    art.im = f.image()
    for x in (640, 930):                                       # velas de jangadas ao longe
        sp = art.sprite(x - 6, SEA_TOP - 16, 20, 18)
        sp.poly([(x + 1, SEA_TOP - 13.5), (x + 1, SEA_TOP - 2), (x + 10, SEA_TOP - 2)], "#fbfbf6")
        sp.poly([(x + 1, SEA_TOP - 8), (x + 1, SEA_TOP - 2), (x + 10, SEA_TOP - 2)], "#dfe8f0")
        sp.line([(x, SEA_TOP - 14), (x, SEA_TOP - 1)], "#5a3a1a", 0.5).rect(x - 3, SEA_TOP - 1.8, x + 9, SEA_TOP - 0.6, "#6a4a22")
        art.put(sp)
    art.save(out_path("paraiba_sea"))


# ================================================================== areia, cachorro caramelo e sanfoneiro
def dog(art: Art, x: float, base: float) -> None:
    """Cachorro caramelo sentado, olhando para a luta (à direita)."""
    c, lo, hi = "#d28a3a", "#a8642a", "#f0b86a"
    art.soft_shadow(x + 2, base, 15, 1.6, a=80, blur=0.8)
    sp = art.sprite(x - 20, base - 34, 42, 36)
    sp.line([(x - 10, base - 4), (x - 17, base - 9), (x - 15, base - 16)], c, 2.4)               # rabo
    sp.ellipse(x - 3, base - 9, 10, 8.5, c)                                                    # quadril sentado
    sp.poly([(x - 4, base - 15), (x + 5, base - 25), (x + 11, base - 22), (x + 7, base - 6), (x - 2, base - 6)], c)   # peito
    sp.line([(x + 6, base - 12), (x + 7, base - 1.2)], c, 3).line([(x + 1.5, base - 11), (x + 2, base - 1.2)], lo, 2.8)  # patas
    sp.ellipse(x + 7.6, base - 1, 2.2, 1.3, hi).ellipse(x + 2.4, base - 1, 2.1, 1.2, c)
    sp.ellipse(x - 6, base - 2, 5, 2.4, c)
    sp.ellipse(x + 10, base - 26, 7, 6.2, c)                                                   # cabeça
    sp.poly([(x + 14, base - 27), (x + 21, base - 24.5), (x + 20, base - 21.5), (x + 14, base - 21.5)], c)   # focinho
    sp.ellipse(x + 20.5, base - 24.3, 1.5, 1.2, "#1a1010")
    sp.poly([(x + 5, base - 30), (x + 6, base - 37), (x + 10, base - 31)], lo)                  # orelhas em pé
    sp.poly([(x + 11, base - 31), (x + 14, base - 37.5), (x + 15, base - 29.5)], c)
    sp.clip(lambda t: t.ellipse(x + 13, base - 21, 6, 3.4, hi))                                # focinho claro
    sp.clip(lambda t: t.ellipse(x + 5, base - 15, 3.5, 6, hi))                                 # peito claro
    sp.ellipse(x + 13.2, base - 27.5, 1.2, 1.3, "#1a1010").ellipse(x + 12.9, base - 27.9, 0.4, 0.4, "#ffffff")
    sp.poly([(x + 18, base - 21.5), (x + 20, base - 21.5), (x + 19.4, base - 18.5)], "#e86a7a")   # língua
    sp.line([(x + 4, base - 20), (x + 10, base - 19)], "#c0392b", 1.2)                         # coleira
    right_shade(sp, x + 9, x + 25, base - 40, base + 1, 25)
    sp.ink(0.45, INKC)
    art.put(sp)


def sanfoneiro(art: Art, x: float, base: float) -> None:
    h = 54
    person(art, x, base, h, 77, "clap", {"skin": "#8a5a38", "hair": "#1a1010", "top": "#2a7ae8", "bottom": "#3a3a4a", "hat": None,
                                        "long": False, "swim": False, "pants": True})
    hr = h * 0.105
    head_y = base - h * 0.47 - h * 0.31 - hr * 1.05
    hat = art.sprite(x - 14, head_y - 12, 28, 12)                     # chapéu de couro de vaqueiro (meia-lua)
    hat.poly(arc_pts(x, head_y - 3.4, 9.5, 2.6, 0, 180, 16) + arc_pts(x, head_y - 3.4, 9.5, 5.5, 180, 360, 16), "#8a5420")
    hat.poly(arc_pts(x, head_y - 4.6, 5.6, 4.4, 180, 360, 16), "#a86a2c")
    hat.line([(x - 7, head_y - 4), (x + 7, head_y - 4)], "#f0c040", 0.6)
    for k in (-1, 0, 1):
        hat.ellipse(x + k * 3, head_y - 6.8, 0.7, 0.7, "#f0c040")
    hat.ink(0.4, INKC)
    art.put(hat)
    sp = art.sprite(x - 14, base - 40, 28, 22)                      # sanfona no peito
    bx, by = x, base - 30
    sp.rect(bx - 10, by - 6.5, bx - 5, by + 7.5, "#c0262a", r=1)         # teclado (lado esquerdo)
    for i in range(6):
        sp.rect(bx - 9.2, by - 5.5 + i * 2.1, bx - 5.8, by - 4.6 + i * 2.1, "#f6f0e4")
    for i in range(6):                                                    # fole
        sp.rect(bx - 5 + i * 1.6, by - 6.8, bx - 3.4 + i * 1.6, by + 7.8, "#f2ece0" if i % 2 == 0 else "#c0262a")
    sp.rect(bx + 4.6, by - 6.5, bx + 10, by + 7.5, "#c0262a", r=1)       # baixos (lado direito)
    for i in range(3):
        for j in range(2):
            sp.ellipse(bx + 6.4 + j * 2, by - 3.5 + i * 3, 0.65, 0.65, "#f6f0e4")
    sp.ink(0.4, INKC)
    sp.ellipse(bx - 10, by + 1, 1.8, 1.8, "#8a5a38").ellipse(bx + 10, by, 1.8, 1.8, "#8a5a38")   # mãos
    art.put(sp)


if wanted("sand"):
    ay0, ah = 387, 261
    f = Field(X0, ay0, W, ah, 4)
    X, Y = f.X, f.Y
    m = Y >= SAND_TOP
    t = (Y - SAND_TOP) / 258
    sand = f.ramp(t, [(0, "#d2b47a"), (0.02, "#dcc08a"), (0.045, "#ead09a"), (0.07, "#fbe6b2"), (0.4, "#f6dca4"), (0.8, "#ecca8c"), (1, "#e2bc7c")])
    sand *= (1 + (f.vnoise(0.35, 0.3, 3) - 0.5)[..., None] * 0.07)
    sand *= (1 + (np.sin(X / 6.5 + f.vnoise(30, 8, 5) * 6) * 0.02 * (t > 0.08))[..., None])
    sand += (f.vnoise(0.5, 0.5, 7) > 0.93)[..., None] * (255 - sand) * 0.45
    sand *= 1 - (f.vnoise(0.6, 0.6, 9) > 0.95)[..., None] * 0.15
    wet = (t < 0.05) & (f.vnoise(16, 1.2, 13) > 0.58)
    sand += wet[..., None] * (hexc("#fff8e0") - sand) * 0.4
    sand *= (1 - np.clip(1 - np.abs(Y - 463.5) / 2.5, 0, 1) * 0.1)[..., None]
    f.fill(m, sand)
    art = Art(X0, ay0, W, ah, 4)
    art.im = f.image()
    rnd = random.Random(5)
    for _ in range(46):                                              # conchas e estrelas-do-mar
        x, y = rnd.uniform(X0, X1), rnd.uniform(SAND_TOP + 12, 640)
        if 120 < x < 1500 and 440 < y < 475:
            continue
        sp = art.sprite(x - 4, y - 4, 8, 8)
        if rnd.random() < 0.2:
            sp.poly([(x + 2.4 * math.cos(a) * (1 if k % 2 == 0 else 0.42), y + 2.4 * math.sin(a) * (1 if k % 2 == 0 else 0.42) * 0.6)
                     for k, a in enumerate(np.linspace(-math.pi / 2, 1.5 * math.pi, 11)[:-1])], "#f0784a")
        else:
            sp.ellipse(x, y, 1.3, 0.9, rnd.choice(["#ffffff", "#f4a8a0", "#e8d0f0", "#fff0d0"]))
        art.put(sp)
    for _ in range(60):                                              # pegadas
        fx, fy = rnd.uniform(X0, X1), rnd.uniform(SAND_TOP + 8, 440)
        art.soft_shadow(fx, fy, 1.1, 0.5, a=40, blur=0.25)
        art.soft_shadow(fx + 2.4, fy + 1.3, 1.1, 0.5, a=40, blur=0.25)
    dog(art, 150, 447)
    sanfoneiro(art, 1290, 444)
    art.save(out_path("paraiba_sand"))


# ================================================================== barraca de palha
if wanted("barraca"):
    art = Art(246, 297, 168, 135, 4)
    cx, base = 330, 429
    art.soft_shadow(cx + 10, base, 82, 3.5, a=90, blur=1.5)
    sp = art.sprite(246, 297, 168, 135)
    for px in (262, 290, 370, 398):                                  # esteios
        sp.rect(px - 2.6, 350, px + 2.6, base, "#8a5a2a").rect(px - 2.6, 350, px - 1.2, base, "#b88848").rect(px + 1.2, 350, px + 2.6, base, "#5a3a18")
    sp.rect(266, 372, 394, base, "#7a4a20")                          # balcão de tábuas
    for y in np.arange(374, base, 6):
        sp.rect(266, y, 394, y + 0.8, "#5a3410")
    sp.rect(262, 392, 398, 397, "#c8883a", r=1).rect(262, 392, 398, 393.4, "#f0b860")
    for i, x in enumerate(np.arange(276, 386, 15)):                  # cocos e garrafas no balcão
        if i % 2 == 0:
            sp.ellipse(x, 388.5, 4, 3.7, "#4f9a2c").ellipse(x - 1.2, 387.2, 1.6, 1.2, "#8ed05a")
        else:
            sp.rect(x - 1.4, 382, x + 1.4, 392, FLAGS[i % 6], r=0.8).rect(x - 0.6, 380, x + 0.6, 382, "#d8d8e0")
    # telhado de palha
    roof = [(250, 362), (282, 306), (378, 306), (410, 362)]
    sp.poly(roof, "#d8a83a")
    sp.clip(lambda c: [c.line([(256 + i * 4.2 + (i % 3) * 0.6, 364), (284 + i * 2.9, 305)], "#b88424" if i % 2 else "#f0c860", 0.8) for i in range(37)])
    sp.clip(lambda c: [c.line([(250, y), (410, y)], "#a8761c", 0.7) for y in (322, 338, 352)])
    sp.clip(lambda c: c.poly([(250, 352), (410, 352), (410, 364), (250, 364)], "#6a4410", 70))
    for i in range(32):                                              # franja irregular da palha
        x = 251 + i * 5
        sp.poly([(x, 361), (x + 5, 361), (x + 2.5 + (i % 3 - 1), 366 + (i * 7 % 4))], "#c89430")
    sp.rect(302, 300, 358, 309, "#e8c068", r=2)                       # cumeeira
    for i in range(6):                                               # bandeirolas sob o beiral
        x = 270 + i * 22
        sp.poly([(x, 367), (x + 9, 367), (x + 4.5, 376)], FLAGS[i])
    sp.rect(304, 352, 356, 366, "#2a8a4a", r=1.5).rect(305.5, 353.5, 354.5, 364.5, "#ffe04a", r=1)   # placa
    sp.text(330, 359.2, "JAMPA", 8.5, "#c0262a")
    right_shade(sp, 360, 412, 297, base + 1, 40)
    sp.ink(0.5, INKC)
    art.put(sp)
    art.save(out_path("paraiba_barraca"))


# ================================================================== coqueiros (troncos + copas cheias) e plateia
PALMS = [(60, 300, 40, 1.1), (470, 230, -30, 0.85), (1170, 240, 34, 0.85), (1500, 310, -44, 1.1)]
BASE_Y = 420


def trunk_pt(p, u):
    x, h, lean, _ = p
    tx, ty = x + lean, BASE_Y - h
    a = 1 - u
    return a * a * x + 2 * a * u * (x - lean * 0.2) + u * u * tx, a * a * BASE_Y + 2 * a * u * (BASE_Y - h * 0.55) + u * u * ty


def frond(sp: Sprite, ox, oy, ang, length, droop, width, col, mid, dark, rnd, ymin=101.0):
    """Folha de coqueiro: ráquis curvada e folíolos pendentes formando uma lâmina cheia e serrilhada.
    O comprimento é limitado para a folha não subir acima de `ymin` (topo da camada)."""
    n = 26
    ca, sa = math.cos(ang), math.sin(ang)
    k = -sa * 0.75
    allow = max(4.0, oy - ymin - width * 0.4)
    if k > 0:
        rise = k * k / (4 * droop) if k < 2 * droop else k - droop
        length = min(length, allow / rise)
    pts = [(ox + ca * length * u, oy + sa * length * u * 0.75 + droop * length * u * u) for u in np.linspace(0, 1, n)]
    upper, lower = [], []
    for i, (x, y) in enumerate(pts):
        u = i / (n - 1)
        if i < n - 1:
            dx, dy = pts[i + 1][0] - x, pts[i + 1][1] - y
        nl = math.hypot(dx, dy) or 1
        nx, ny = -dy / nl, dx / nl
        if ny < 0:
            nx, ny = -nx, -ny                                 # normal apontando para baixo (folíolos caem)
        wv = width * math.sin(math.pi * min(1, u * 1.15)) ** 0.6 * (1 if i % 2 else 0.82)
        hang = 0.6 + 0.4 * u
        upper.append((x - nx * wv * 0.35, y - ny * wv * 0.35))
        lower.append((x + nx * wv * hang + dx / nl * wv * 0.35, y + ny * wv * hang + dy / nl * wv * 0.35))
    sp.poly(upper + lower[::-1], mid)
    for i in range(2, n - 1, 1):                               # folíolos (linhas) dão a textura de palha
        x, y = pts[i]
        lx, ly = lower[i]
        sp.line([(x, y), (lx + rnd.uniform(-0.6, 0.6), ly)], dark if i % 2 else col, 0.55)
    sp.line(pts, shade(col, 0.25), 0.7)


def palm(art: Art, p, rnd) -> None:
    x, h, lean, s = p
    tx, ty = x + lean, BASE_Y - h
    # tronco
    sp = art.sprite(min(x, tx) - 20, ty - 4, abs(lean) + 40, h + 12)
    us = np.linspace(0, 1, 80)
    cen = [trunk_pt(p, u) for u in us]
    wb = (8 if s > 1 else 6.4)
    left = [(cx_ - wb * (1 - 0.3 * u) - (2.5 if u < 0.04 else 0), cy_) for (cx_, cy_), u in zip(cen, us)]
    right = [(cx_ + wb * (1 - 0.3 * u) + (2.5 if u < 0.04 else 0), cy_) for (cx_, cy_), u in zip(cen, us)]
    sp.poly(left + right[::-1], "#8a6a3a")
    sp.clip(lambda c: c.poly(left + [(q[0] + 3.2, q[1]) for q in left][::-1], "#b89058"))
    sp.clip(lambda c: c.poly([(q[0] - 4, q[1]) for q in right] + right[::-1], "#4e3616"))
    sp.clip(lambda c: [c.line([(l[0] - 2, l[1] + 0.8), (r[0] + 2, r[1] - 0.8)], "#5e4222", 0.7) for l, r in list(zip(left, right))[::3]])
    sp.ink(0.5, INKC)
    art.put(sp)
    # copa: folhas de trás (escuras) e da frente (claras) em volta do topo
    L = 112 if s > 1 else 88
    cr = art.sprite(tx - L - 14, max(99.5, ty - 30), 2 * L + 28, L * 1.25 + 30)
    angles = [math.pi + k * math.pi / 9 for k in range(10)]           # leque de 180°, da esquerda para a direita
    back = [(a + 0.17, 0.95) for a in angles[:-1]]
    for a, k in back:                                                 # camada de trás
        up = math.sin(a) < -0.5
        frond(cr, tx, ty, a, L * k * rnd.uniform(0.86, 1), 0.35 if up else 0.55, 10 * (L / 112), "#2a8a3a", "#1c6a2c", "#124a20", rnd)
    for a in angles:                                                  # camada da frente
        up = math.sin(a) < -0.5
        frond(cr, tx, ty, a, L * rnd.uniform(0.9, 1.04), 0.42 if up else 0.62, 12 * (L / 112), "#86e870", "#3cb04a", "#2a8a3a", rnd)
    for a in (0.35 * math.pi, 0.65 * math.pi):                       # duas folhas caídas
        frond(cr, tx, ty, a, L * 0.55, 0.4, 9 * (L / 112), "#6ac05a", "#2f9a3e", "#1c6a2c", rnd)
    for dx, dy in ((-4, 4), (3, 5), (-0.5, 8), (5.5, 1.5)):           # cachos de coco
        cr.ellipse(tx + dx, ty + dy, 3.6, 3.4, "#6a8a2a").ellipse(tx + dx - 1, ty + dy - 1, 1.3, 1.1, "#a8c850")
    cr.ink(0.45, rgb("#0e3418"))
    art.put(cr)


if wanted("trunks"):
    art = Art(X0, 99, W, 330, 4)
    rnd = random.Random(12)
    palette = ["#e03a3a", "#f0c020", "#2a9ad8", "#3ac060", "#f08a2a", "#e85ab0"]
    blocked = [(60, 14), (470, 14), (1170, 14), (1500, 14), (40, 9), (460, 9), (1140, 9), (1560, 9), (330, 90)]
    for i in range(10):                                               # plateia recuada na areia (atrás dos coqueiros)
        left = i % 2 == 0
        x = 40 + js_hash(i * 4.1) * 440 if left else 1120 + js_hash(i * 4.1) * 440
        while any(abs(x - bx) < r + 9 for bx, r in blocked):
            x += 12
        blocked.append((x, 8))
        r2 = random.Random(90 + i)
        person(art, x, 400 + js_hash(i) * 6, 30 + r2.uniform(-2, 2), 900 + i, ["cheer", "clap", "wave", "cheer", "stand"][i % 5],
               {"top": palette[i % 6], "hat": "straw" if r2.random() > 0.35 else None, "swim": False, "pants": r2.random() > 0.5})
    for p in PALMS:
        palm(art, p, rnd)
    art.save(out_path("paraiba_trunks"))


# ================================================================== bandeirinhas de São João
POLES = [40, 460, 1140, 1560]
ROWS = [(147, 21), (180, 18)]

if wanted("bunting"):
    art = Art(X0, 135, W, 297, 4)
    cords, flags = [], []
    for r, (y0, sag) in enumerate(ROWS):
        pts = [X0] + [px + (14 if r % 2 else 0) for px in POLES] + [X1]
        k = 0
        for s in range(len(pts) - 1):
            a, b = pts[s], pts[s + 1]
            depth = sag * 1.2 if b - a > 700 else sag * 0.6
            cords.append((a, b, y0, depth))
            n = math.floor((b - a) / 27)
            for i in range(n):
                u = (i + 0.5) / n
                flags.append((a + (b - a) * u, y0 + 4 * depth * u * (1 - u), k % 6, (b - a) / n, depth, a, b))
                k += 1
    for px in POLES:                                                  # postes de madeira
        sp = art.sprite(px - 6, 136, 12, 292)
        sp.rect(px - 3.2, 138, px + 3.2, 426, "#8a5a2a").rect(px - 3.2, 138, px - 1.6, 426, "#b88848").rect(px + 1.6, 138, px + 3.2, 426, "#5a3a18")
        for y in range(150, 420, 18):
            sp.line([(px - 2.5, y), (px + 1, y + 1.2)], "#6a4018", 0.5)
        sp.ink(0.45, INKC)
        art.put(sp)
    cl = art.sprite(X0, 135, W, 80)
    for a, b, y0, depth in cords:
        cl.line([(x, y0 + 4 * depth * ((x - a) / (b - a)) * (1 - (x - a) / (b - a))) for x in np.linspace(a, b, 80)], "#3a2412", 0.55)
    art.put(cl)
    rnd = random.Random(3)
    for x, y, c, gap, depth, a, b in flags:
        u = (x - a) / (b - a)
        slope = 4 * depth * (1 - 2 * u) / (b - a)
        col = FLAGS[c]
        w2, hh = 9.5, 16 + rnd.uniform(-1, 1)
        sk = rnd.uniform(-1.6, 1.6)                                   # balanço parado
        tl, tr = (x - w2, y - slope * w2), (x + w2, y + slope * w2)
        tip = (x + sk, y + hh)
        sp = art.sprite(x - 14, y - 4, 28, 24)
        sp.poly([tl, tr, tip], col)
        sp.clip(lambda t, tl=tl, tip=tip, x=x, y=y: t.poly([tl, (x - 2, y), tip], shade(col, 0.22)))
        sp.clip(lambda t, tr=tr, tip=tip, x=x, y=y: t.poly([(x + 3.5, y), tr, tip], shade(col, -0.2)))
        sp.clip(lambda t, tl=tl, tr=tr: t.line([(tl[0], tl[1] + 1.4), (tr[0], tr[1] + 1.4)], shade(col, -0.3), 0.5))
        sp.ink(0.35, INKC)
        art.put(sp)
    art.save(out_path("paraiba_bunting"))
