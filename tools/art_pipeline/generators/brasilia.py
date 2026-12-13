# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Brasília HD: céu do cerrado, Esplanada em névoa (Torre de TV, Catedral), Congresso (cúpulas e torres gêmeas),
gramado e praça em perspectiva, Palácio do Planalto com colunas curvas e servidores de terno.
Geometria igual à procedural (src/stages/brasilia/paint.ts).

  uv run tools/art_pipeline/generators/brasilia.py [sky horizon congress ground palace]

Processamento: sky com `--res 1`; ground em webp; o resto em png.
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Art, Sprite, arc_pts, rgb, shade  # noqa: E402
from _people import person  # noqa: E402
from _sky import cumulus, gradient, save_sky  # noqa: E402
from _tex import Field, hexc, js_hash, out_path, wanted  # noqa: E402

X0, X1 = -300, 1902
W = X1 - X0
LAWN_TOP, PLAZA_TOP = 384, 423
WHITE, HI, MID, SHD, DEEP = "#f4f0e4", "#fffdf4", "#dedacb", "#c4bfb0", "#9a9484"
GLASS, GLASS_HI = "#2a4a6a", "#5a8ab0"
INKC = rgb("#1c1a24")

# ================================================================== céu
if wanted("sky"):
    y0, hh = -702, 1095
    sky = gradient(X0, y0, W, hh, [(-702, "#1762cc"), (-374, "#1f6fd6"), (-198, "#3a8ce8"), (-45, "#58a8f0"), (97, "#86c6f6"),
                                   (218, "#b0dcf8"), (316, "#d8eefa"), (393, "#fff4d0")], sun=(1240, 90, 16, "#fffbe8"), glow="#fff6d0", seed=7)
    for i, (cx, cy, wd, sc) in enumerate([(-120, 40, 170, 1.15), (230, -20, 120, 0.9), (520, 90, 210, 1.25), (860, 20, 140, 1.0),
                                          (1180, 150, 120, 0.8), (1450, 55, 200, 1.2), (1780, 120, 150, 1.0), (60, 190, 90, 0.6),
                                          (1000, 235, 80, 0.5), (1640, 245, 90, 0.55)]):
        cumulus(sky, X0, y0, cx, cy, wd, 40 + i, sc, light=1, alpha=0.75 if cy > 180 else 1)
    save_sky(sky, out_path("brasilia_sky"))


# ================================================================== horizonte (Esplanada em névoa)
def catedral(sp: Sprite, cx: float, base: float, col: str, dark: str) -> None:
    for k in range(16):                                         # pilares curvos do hiperboloide
        a = (k + 0.5) / 16 * math.pi
        x = cx + math.cos(a) * 18
        front = math.sin(a) > 0
        pts = [(x + (cx - x) * (1 - abs(1 - 2 * u) ** 1.6) * 0.55 + (x - cx) * 0.25 * u, base - 40 * u) for u in np.linspace(0, 1, 12)]
        sp.line(pts, col if front else dark, 1.4)
    sp.ellipse(cx, base - 18, 10, 6, dark, 120)
    sp.line([(cx, base - 40), (cx, base - 47)], col, 0.6).line([(cx - 2, base - 45), (cx + 2, base - 45)], col, 0.5)


if wanted("horizon"):
    hy0, hh = 222, 177
    art = Art(X0, hy0, W, hh, 4)
    far = "#a4b8d0"
    sp = art.sprite(X0, hy0, W, hh)
    rnd = random.Random(2)
    for x in np.arange(X0, X1, 3):                              # copas do cerrado em névoa
        r = rnd.uniform(3, 7)
        sp.ellipse(x, 374 - rnd.uniform(0, 3), r, r * 0.6, "#94acc0")
    for x in range(X0, X1, 40):                                 # blocos dos ministérios
        if 380 < x < 1250 or 1300 < x < 1370:
            continue
        sp.rect(x, 350, x + 36, 378, far).rect(x, 350, x + 36, 351.5, "#c2d2e2")
        for i in range(10):
            sp.rect(x + 2.5 + i * 3.3, 354, x + 3.6 + i * 3.3, 376, "#8ea6c0")
        sp.rect(x + 31, 351.5, x + 36, 378, "#8aa2bc")
    # Torre de TV
    sp.rect(255, 234, 261, 378, "#8ea6c0").rect(255, 234, 256.6, 378, "#b2c4d8").rect(259.4, 234, 261, 378, "#7690ac")
    sp.poly([(243, 270), (273, 270), (268, 279), (248, 279)], "#8ea6c0").rect(243, 270, 273, 271.4, "#b8c8da")
    sp.poly([(246, 340), (270, 340), (266, 345), (250, 345)], "#8ea6c0")
    sp.poly([(244, 378), (272, 378), (264, 366), (252, 366)], "#8ea6c0")
    sp.line([(258, 234), (258, 211)], "#8ea6c0", 0.8)
    catedral(sp, 1335, 377, "#b8c8da", "#8aa2bc")
    sp.rect(X0, 376, X1, 399, "#9fb4cc")
    sp.ink(0.3, rgb("#7a92ae"))
    sp.clip(lambda c: [c.rect(X0, 340 + i * 3, X1, 343 + i * 3, "#d8e6f2", a=int(18 + i * 9)) for i in range(20)])
    art.put(sp)
    art.save(out_path("brasilia_horizon"))


# ================================================================== Congresso Nacional
def box(art: Art, x0, y0, x1, y1, face=WHITE, lit=True) -> Sprite:
    sp = art.sprite(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4)
    sp.rect(x0, y0, x1, y1, face)
    if lit:
        sp.rect(x0, y0, x1, y0 + 1.5, HI)
    return sp


def soft_light(c: Sprite, cx, cy, rx, ry, lx, ly, steps=40) -> None:
    """Degradê suave por elipses concêntricas deslocadas para a luz (sombreado de concreto liso)."""
    lo, hi = np.array(rgb("#b8b2a2")[:3], float), np.array(rgb("#fffdf4")[:3], float)
    for k in range(steps):                      # elipses opacas aninhadas, do tom de sombra até o realce
        t = k / (steps - 1)
        col = "#%02x%02x%02x" % tuple(int(v) for v in lo + (hi - lo) * t ** 0.8)
        c.ellipse(cx + lx * t, cy + ly * t, rx * (1.3 - 1.05 * t), ry * (1.3 - 1.05 * t), col)


if wanted("congress"):
    cy0, ch = 99, 303
    art = Art(X0, cy0, W, ch, 4)
    # torres gêmeas (atrás da laje)
    for tx in (762, 807):
        sp = box(art, tx, 141, tx + 36, 339)
        sp.rect(tx, 141, tx + 3, 339, HI).rect(tx + 25, 141, tx + 36, 339, SHD).rect(tx + 22, 141, tx + 25, 339, MID)
        for y in np.arange(150, 330, 6):
            sp.rect(tx + 6, y, tx + 33, y + 3, GLASS).rect(tx + 6, y, tx + 24, y + 0.9, GLASS_HI)
            sp.rect(tx + 24, y, tx + 33, y + 3, "#1c3450")
        sp.clip(lambda c, tx=tx: c.poly([(tx, 141), (tx + 36, 141), (tx + 36, 220), (tx, 300)], "#ffffff", 30))
        sp.ink(0.45, INKC)
        art.put(sp)
    for by in (195, 261):
        sp = box(art, 795, by, 807, by + 12, SHD, lit=False)
        sp.rect(795, by + 9, 807, by + 12, DEEP)
        sp.ink(0.4, INKC)
        art.put(sp)
    ant = art.sprite(780, 105, 50, 40)
    ant.line([(786.7, 112), (786.7, 141)], "#3a3a48", 0.8).line([(825.7, 121), (825.7, 141)], "#3a3a48", 0.8)
    ant.ellipse(786.7, 111.5, 1.2, 1.2, "#ff4040")
    art.put(ant)
    # rampa de acesso
    for i in range(5):
        e = i * 10
        sp = art.sprite(600 - e - 2, 370 + i * 3, 404 + 2 * e, 6)
        sp.rect(600 - e, 372 + i * 3, 1000 + e, 373.6 + i * 3, "#efe9d8" if i % 2 == 0 else "#e2dcc8")
        sp.rect(600 - e, 373.6 + i * 3, 1000 + e, 375 + i * 3, "#b8b29e")
        art.put(sp)
    # laje com fita de janelas
    sp = box(art, 519, 334, 1080, 378)
    sp.rect(519, 369, 1080, 378, SHD).rect(519, 368, 1080, 369.4, MID)
    for x in np.arange(528, 1070, 12):
        sp.rect(x, 345, x + 9, 372, GLASS).rect(x, 345, x + 9, 346.2, GLASS_HI).rect(x, 345, x + 1.2, 372, "#3c6c94")
        sp.poly([(x + 1.5, 346), (x + 5, 346), (x + 1.5, 356)], "#8ab8d8", 150)
        sp.rect(x + 4.2, 346.5, x + 4.8, 371.5, "#1a3a5a").rect(x, 370.6, x + 9, 372, "#8ab0c8")
    sp.ink(0.45, INKC)
    art.put(sp)
    # plataforma do teto
    sp = box(art, 501, 327, 1101, 336, WHITE)
    sp.rect(501, 333, 1101, 336, SHD)
    sp.ink(0.45, INKC)
    art.put(sp)
    # Senado: cúpula convexa
    cx, cyd, r = 650, 330, 68
    sp = art.sprite(cx - r - 3, cyd - r - 3, 2 * r + 6, r + 5)
    sp.poly(arc_pts(cx, cyd, r, r, 180, 360, 60), "#b4ae9e")
    sp.clip(lambda c: soft_light(c, cx, cyd, r, r, -26, -40))
    sp.clip(lambda c: c.rect(cx - r, cyd - 3, cx + r, cyd, DEEP, a=110))
    sp.ink(0.5, INKC)
    art.put(sp)
    # Câmara: tigela côncava
    bx, byy = 950, 300
    sp = art.sprite(bx - 92, byy - 18, 184, 64)
    sp.poly(arc_pts(bx, byy, 87, 41, 0, 180, 60), "#b4ae9e")
    sp.clip(lambda c: soft_light(c, bx, byy + 10, 87, 32, -40, 2))
    sp.ellipse(bx, byy, 87, 15, HI)                               # aba
    sp.ellipse(bx, byy, 82, 11.5, "#4a5a6a")                     # interior
    sp.ellipse(bx, byy + 1.5, 72, 8, "#2e3844")
    sp.clip(lambda c: c.poly(arc_pts(bx, byy, 82, 11.5, 180, 360, 30), "#6a7c8e", 160))
    sp.ink(0.5, INKC)
    art.put(sp)
    art.save(out_path("brasilia_congress"))


# ================================================================== gramado e praça
SUIT_SKINS = ["#f1c9a5", "#e0ad85", "#c98b5e", "#a8683c", "#7a4a2a", "#5a3620"]


def suits(art: Art, spots, seed0: int) -> None:
    for i, (y, x, near) in enumerate(sorted(spots)):
        rnd = random.Random(seed0 + i)
        person(art, x, y, (48 + rnd.uniform(-3, 4)) if near else 38, seed0 + i, ["clap", "stand", "cheer", "stand", "wave"][i % 5],
               {"suit": True, "top": rnd.choice(["#16181f", "#232838", "#2a2a2a", "#3a3a44"]), "bottom": "#14161c",
                "tie": rnd.choice(["#c0392b", "#2c6fd0", "#e8c020", "#1a9a3a"]), "shades": rnd.random() > 0.75, "hat": None, "long": rnd.random() > 0.7})


def crowd_spots(left: bool):
    out = []
    for i in range(18):
        if (i < 9) != left:
            continue
        x = 520 - js_hash(i * 3.1) * 440 + (i % 2) * 6 if i < 9 else 1100 + js_hash(i * 3.1) * 420
        x = max(30, x)
        near = i % 3 != 2
        y = PLAZA_TOP + 14 + js_hash(i * 1.9) * 12 if near else PLAZA_TOP + 7 + js_hash(i * 1.9) * 3
        if left:
            y = min(y, 440)                                     # a camada do palácio vai até y=441
        out.append([y, x, near])
    # espaça as figuras (ninguém exatamente atrás de outro, o que dava a impressão de 4 braços)
    out.sort(key=lambda o: o[1])
    gap, hi = 26, 486 if left else 1e9                          # o palácio vai até x=510
    for k in range(1, len(out)):
        out[k][1] = max(out[k][1], out[k - 1][1] + gap)
        if not left and 1452 < out[k][1] < 1488:                # deixa o mastro da bandeira livre
            out[k][1] = 1488
    out[-1][1] = min(out[-1][1], hi)
    for k in range(len(out) - 2, -1, -1):
        out[k][1] = min(out[k][1], out[k + 1][1] - gap)
    return [tuple(o) for o in out]


if wanted("ground"):
    gy0, gh = 378, 270
    f = Field(X0, gy0, W, gh, 4)
    X, Y = f.X, f.Y
    edge = LAWN_TOP + (f.vnoise(0.8, 1, 3) - 0.5) * 2.2           # borda do gramado com folhas irregulares
    m = (Y >= edge) & (Y < 417)
    t = (Y - LAWN_TOP) / 33
    grass = f.ramp(t, [(0, "#a8d06c"), (0.3, "#8cbc5a"), (0.7, "#74a848"), (1, "#5e963c")])
    stripe = np.mod((X - 800) / (1 + (Y - LAWN_TOP) * 0.02) / 60, 2) < 1      # faixas de corte convergindo
    grass *= np.where(stripe, 1.05, 0.95)[..., None]
    grass *= (1 + (f.vnoise(0.4, 0.9, 5) - 0.5)[..., None] * 0.18)
    grass *= (1 - (f.fbm(30, 8, 7, 3) > 0.6)[..., None] * 0.08)
    flowers = (f.vnoise(0.7, 0.7, 9) > 0.965) & (t > 0.25)
    grass = np.where(flowers[..., None], f.ramp(f.vnoise(3, 3, 11), [(0, "#fff8d0"), (1, "#f8e070")]), grass)
    f.fill(m, grass)
    m = (Y >= 417) & (Y < PLAZA_TOP)
    f.fill(m, f.ramp(Y, [(417, "#2a2630"), (417.8, "#ffffff"), (419.5, "#f2f0ea"), (421.2, "#d8d6cc"), (423, "#b8b4a8")]))
    # praça: lajotas em perspectiva (mesmas juntas da versão procedural)
    m = Y >= PLAZA_TOP
    fz = 0.55 + (Y - PLAZA_TOP) / 217 * 1.05
    ju = ((X - 800) / fz + 2000) / 90
    jcol = np.floor(ju)
    hy = [round((PLAZA_TOP + 6 + i * i * 3.2 + i * 6) / 1.5) * 1.5 for i in range(12)]
    band = np.searchsorted(np.array(hy, np.float32), Y)
    tone = f.hash2(jcol * 5.3, band * 11.7)
    tile = f.ramp(tone, [(0, "#e6e0cc"), (0.35, "#ece6d6"), (0.7, "#f0eadc"), (1, "#f6f0e4")])
    tile *= (1 + (f.vnoise(0.5, 0.5, 13) - 0.5)[..., None] * 0.06)
    tile *= (1 - (f.fbm(25, 12, 17, 3) > 0.62)[..., None] * 0.035)
    jx = np.minimum(ju - jcol, 1 - (ju - jcol)) * 90 * fz
    hyd = np.full(Y.shape, 99, np.float32)
    for h in hy:
        hyd = np.minimum(hyd, np.abs(Y - h))
    joint = (jx < 0.35 + fz * 0.25) | (hyd < 0.3 + (Y - PLAZA_TOP) * 0.004)
    tile = np.where(joint[..., None], hexc("#c8c0aa"), tile)
    tile *= (1 - np.clip(1 - (Y - PLAZA_TOP) / 5, 0, 1) * 0.22)[..., None]   # sombra do meio-fio
    f.fill(m, tile)
    art = Art(X0, gy0, W, gh, 4)
    art.im = f.image()
    suits(art, crowd_spots(False), 700)
    art.save(out_path("brasilia_ground"))


# ================================================================== Palácio do Planalto (+ servidores à esquerda)
if wanted("palace"):
    art = Art(0, 318, 510, 123, 4)
    top, base, L, R = 330, 420, 30, 429
    art.soft_shadow((L + R) / 2 + 12, 428, (R - L) / 2 + 14, 7, a=70, blur=2.5)
    g = art.sprite(L, top, R - L, base - top)
    g.rect(L + 9, top + 12, R - 18, base, "#1c3a56")
    for x in np.arange(51, R - 30, 36):
        g.rect(x, top + 24, x + 12, base - 6, "#2a5276").rect(x, top + 24, x + 1.3, base - 6, "#5a8ab0")
        g.poly([(x + 2, top + 25), (x + 7, top + 25), (x + 2, top + 40)], "#8ac0e0", 120)
        for y in np.arange(top + 33, base - 9, 9):
            g.rect(x, y, x + 12, y + 1, "#1c3a56")
    art.put(g)
    for i in range(7):                                          # colunas curvas
        cx = 70 + i * 52
        lft, rgt = [], []
        for u in np.linspace(0, 1, 40):
            y = top + 12 + u * (base - top - 12)
            wu = 24 - 18 * (u / 0.5) if u < 0.5 else 6 + 4 * ((u - 0.5) / 0.5)
            lft.append((cx - wu / 2, y))
            rgt.append((cx + wu / 2, y))
        sp = art.sprite(cx - 16, top + 8, 32, base - top - 6)
        sp.poly(lft + rgt[::-1], WHITE)
        sp.clip(lambda c, rgt=rgt, cx=cx: c.poly([(p[0] - 3.2, p[1]) for p in rgt] + rgt[::-1], SHD))
        sp.clip(lambda c, lft=lft: c.poly(lft + [(p[0] + 2, p[1]) for p in lft][::-1], HI))
        sp.ink(0.4, INKC)
        art.put(sp)
    sp = art.sprite(L - 2, top - 2, R - L + 4, 20)                # laje chanfrada
    sp.poly([(L, top), (R, top), (R - 9, top + 15), (L + 9, top + 15)], WHITE)
    sp.rect(L + 6, top + 9, R - 6, top + 15, MID).rect(L + 8, top + 12, R - 8, top + 15, SHD)
    sp.rect(L + 12, top + 3, R - 12, top + 4.4, HI)
    sp.ink(0.45, INKC)
    art.put(sp)
    sp = art.sprite(R - 26, top + 13, 12, base - top - 10)       # pilar de fechamento
    sp.rect(R - 24, top + 15, R - 15, base, WHITE).rect(R - 18, top + 15, R - 15, base, SHD).rect(R - 24, top + 15, R - 22.6, base, HI)
    sp.ink(0.4, INKC)
    art.put(sp)
    sp = art.sprite(L - 2, base - 8, R - L + 4, 12)               # embasamento
    sp.rect(L, base - 6, R, base + 3, SHD).rect(L, base - 6, R, base - 4.6, "#e6e0ce")
    sp.ink(0.4, INKC)
    art.put(sp)
    suits(art, crowd_spots(True), 600)
    art.save(out_path("brasilia_palace"))
