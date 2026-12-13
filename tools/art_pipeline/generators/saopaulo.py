# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""São Paulo HD: céu ao entardecer, skylines (Banespa, Itália, Copan), rio, Ponte Estaiada, avenida com trânsito,
guard-rail, postes, Fusca e torcida. Geometria igual à procedural (src/stages/saoPaulo/*.ts).

  uv run tools/art_pipeline/generators/saopaulo.py [sky skylineFar skylineNear river bridge road props]

Processamento: sky com `--res 1`; road em webp (textura); o resto em png.
"""
from __future__ import annotations

import math
import random
import sys
from pathlib import Path

import numpy as np
from PIL import ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Art, Sprite, arc_pts, rgb, shade  # noqa: E402
from _people import person  # noqa: E402
from _sky import cumulus, gradient, save_sky, stars, streak  # noqa: E402
from _tex import Field, hexc, js_hash, js_round, out_path, wanted  # noqa: E402

X0, X1 = -300, 1902
W = X1 - X0
RIVER_TOP, ROAD_TOP, WALK_TOP = 339, 375, 435
BRIDGE_X = 1010
LAMPS = [90, 470, 1160, 1520]
DUSK = "#2a1a48"

# ================================================================== céu
if wanted("sky"):
    y0, hh = -702, 1047
    sky = gradient(X0, y0, W, hh, [(-702, "#08061f"), (-390, "#100a34"), (-260, "#1a1046"), (-150, "#2a175c"), (-50, "#45216c"),
                                   (50, "#6e2e78"), (150, "#a44370"), (235, "#d65c62"), (290, "#f48654"), (322, "#ffb062"), (345, "#ffd88a")],
                   sun=(210, 326, 20, "#fff2c8"), glow="#ffc27a", seed=5)
    stars(sky, X0, y0, W, 60, 520, seed=8)
    rnd = random.Random(4)
    for i in range(16):
        cy = rnd.uniform(60, 270)
        k = (cy - 60) / 210
        col = "#%02x%02x%02x" % tuple(int(a + (b - a) * k) for a, b in zip((58, 32, 92), (176, 70, 112)))
        lit = "#%02x%02x%02x" % tuple(int(a + (b - a) * k) for a, b in zip((196, 104, 150), (255, 176, 112)))
        streak(sky, X0, y0, rnd.uniform(X0, X1), cy, rnd.uniform(90, 260), rnd.uniform(3, 7), col, lit, 20 + i, alpha=0.75)
    save_sky(sky, out_path("saopaulo_sky"))


# ================================================================== skylines
WIN = ["#ffd870", "#fff2b8", "#ff9a58", "#b8d8ff", "#ffe08a"]
SIGNS = ["#e83030", "#30c8e8", "#f0a020", "#e850a8"]


def windows(sp: Sprite, x0, x1, top, base, body, lit, rnd, cw=2.4, ch=2.6, gx=6, gy=6, mul=1.0):
    dark, ledge = shade(body, -0.18), shade(body, 0.1)
    for wy in np.arange(top + 5, base - 4, gy):
        sp.rect(x0 + 1, wy - 1.6, x1 - 2, wy - 1.0, ledge)
        for wx in np.arange(x0 + 3, x1 - 4, gx):
            q = rnd.random()
            if q < lit * mul:
                c = rnd.choice(WIN)
                sp.rect(wx, wy, wx + cw, wy + ch, c).rect(wx, wy + ch * 0.55, wx + cw, wy + ch, shade(c, -0.2))
            else:
                sp.rect(wx, wy, wx + cw, wy + ch, dark if q > lit + 0.2 else shade(body, 0.08))


def tower(sp: Sprite, x, w, top, base, t, lit, rnd, rim="#ff9a70"):
    body, side, cap = t["body"], t["side"], t["top"]
    sp.rect(x, top, x + w, base, body)
    sp.rect(x + w - min(7, w * 0.22), top, x + w, base, side)
    sp.rect(x, top, x + 1.1, base, rim, a=150)                      # borda acesa pelo pôr do sol
    sp.rect(x, top, x + w, top + 1.5, cap)
    windows(sp, x, x + w - min(7, w * 0.22), top, base, body, lit, rnd)
    sp.rect(x + w - 0.5, top, x + w + 0.3, base, shade(side, -0.3))   # separa do vizinho


def roof(sp: Sprite, x, w, top, t, rnd, n):
    r = rnd.random()
    side = t["side"]
    if r > 0.72:
        sp.line([(x + w / 2, top), (x + w / 2, top - 22)], side, 0.9)
        sp.line([(x + w / 2 - 4, top - 9), (x + w / 2 + 4, top - 9)], side, 0.6)
        sp.ellipse(x + w / 2, top - 22.5, 1.2, 1.2, "#ff4a40")
    elif r > 0.5:
        sp.rect(x + 3, top - 8, x + 17, top, side).rect(x + 3, top - 8, x + 17, top - 6.5, t["top"])
        for lx in np.arange(x + 5, x + 16, 3):
            sp.rect(lx, top - 6, lx + 0.8, top - 1, shade(side, -0.25))
    elif r > 0.4:
        c = SIGNS[n % len(SIGNS)]
        sp.rect(x + 5, top - 7, x + 6, top, side).rect(x + w - 6, top - 7, x + w - 5, top, side)
        sp.rect(x + 3, top - 15, x + w - 3, top - 7, c, r=1).rect(x + 5, top - 13, x + w - 5, top - 11.5, "#ffffff", a=220)


def banespa(sp, cx, base, t, rnd):
    tiers = [(50, 150), (38, 186), (28, 208), (18, 224), (10, 234)]
    for wd, hgt in tiers:
        tower(sp, cx - wd / 2, wd, base - hgt, base if wd == 50 else base - tiers[0][1] + 6, t, 0.45, rnd)
    sp.line([(cx, base - 234), (cx, base - 262)], t["side"], 1.4)
    sp.ellipse(cx, base - 262, 1.3, 1.3, "#ff4a40")


def italia(sp, cx, base, t, rnd):
    w, h = 56, 228
    tower(sp, cx - w / 2, w, base - h, base, t, 0.4, rnd)
    sp.rect(cx - w / 2 - 2, base - h - 4, cx + w / 2 + 2, base - h + 4, t["top"])
    sp.rect(cx - w / 2, base - h + 4, cx + w / 2, base - h + 10, "#ffd890", a=200)   # restaurante do topo aceso


def copan(sp, cx, base, t, rnd):
    w, h = 176, 142
    x0 = cx - w / 2
    for i in range(int(w * 2)):
        x = x0 + i / 2
        u = (x - x0) / w
        k = 0.5 + 0.5 * math.sin(u * math.pi * 1.6 + 0.4)       # fachada em S: a luz desliza pela curva
        col = "#%02x%02x%02x" % tuple(int(a + (b - a) * k) for a, b in zip((30, 24, 60), (92, 66, 118)))
        sp.rect(x, base - h - math.sin(u * math.pi) * 6, x + 0.55, base, col)
    for y in np.arange(base - h + 2, base - 1, 3.0):            # brises horizontais
        sp.rect(x0, y, x0 + w, y + 0.8, "#c8889a", a=170)
        for wx in np.arange(x0 + 2, x0 + w - 2, 4.5):
            if rnd.random() < 0.22:
                sp.rect(wx, y + 1.1, wx + 3, y + 2.4, rnd.choice(WIN), a=230)


def skyline(name, rect, base, seed, min_h, max_h, t, lit, marks, haze, tint, tint_a):
    x_, y_, w_, h_ = rect
    art = Art(x_, y_, w_, h_, s=4)
    sp = art.sprite(x_, y_, w_, h_)
    rnd = random.Random(seed)
    x, n = X0, 0
    while x < X1:
        mk = next((m for m in marks if x <= m[0] < x + 60), None)
        if mk:
            mx, fn, mw = mk
            fn(sp, mx, base, t, rnd)
            marks = [m for m in marks if m is not mk]
            x = mx + mw / 2 + rnd.choice([0, 3])
            continue
        w = rnd.randint(8, 19) * 3
        h = min_h + rnd.random() * (max_h - min_h)
        top = base - h
        tower(sp, x, w, top, base, t, lit, rnd)
        roof(sp, x, w, top, t, rnd, n)
        x += w + (3 if rnd.random() > 0.7 else 0)
        n += 1
    sp.clip(lambda c: c.rect(X0, y_, X1, base, tint, a=tint_a))                 # perspectiva atmosférica
    sp.clip(lambda c: [c.rect(X0, base - 42 + i * 3, X1, base - 39 + i * 3, haze, a=int(12 + i * 11)) for i in range(14)])
    sp.ink(0.45, rgb(DUSK))
    art.put(sp)
    art.save(out_path(f"saopaulo_{name}"))


if wanted("skylineFar"):
    skyline("skylineFar", (X0, 93, W, 261), 351, 11, 90, 210,
            {"body": "#4e3c80", "side": "#3a2c68", "top": "#7060a8"}, 0.28,
            [(420, banespa, 50), (1420, italia, 56)], "#e0605a", "#8a4a8a", 70)
if wanted("skylineNear"):
    skyline("skylineNear", (X0, 120, W, 231), 348, 57, 54, 160,
            {"body": "#262048", "side": "#17132f", "top": "#3e366c"}, 0.5,
            [(260, copan, 176)], "#c8486a", "#2a1a48", 20)


# ================================================================== rio Pinheiros
if wanted("river"):
    f = Field(X0, 333, W, 48, s=4)
    X, Y = f.X, f.Y
    bank = Y < RIVER_TOP
    f.fill(bank, f.ramp(Y, [(333, "#3a2c5a"), (334.5, "#2a1e46"), (337, "#1a1030"), (339, "#120a24")]))
    t = (Y - RIVER_TOP) / 39
    water = f.ramp(t, [(0, "#f2905c"), (0.12, "#d26a72"), (0.3, "#8a4e84"), (0.5, "#4a3474"), (0.7, "#262256"), (0.88, "#161a44"), (1, "#10143a")])
    rip = f.vnoise(26, 0.9, 3) - 0.5
    water *= (1 + rip[..., None] * 0.22)
    sun = np.exp(-((X - 210) / (14 + t * 40)) ** 2) * (f.vnoise(9, 0.7, 7) > 0.42) * np.clip(1 - t * 1.3, 0, 1)
    water += sun[..., None] * (hexc("#ffd090") - water) * 0.85
    rnd = np.random.default_rng(9)
    for _ in range(170):                                   # reflexos das janelas acesas
        lx = rnd.uniform(X0, X1)
        col = hexc(["#ffd070", "#ff9a58", "#b8a8ff"][rnd.integers(0, 3)])
        m = (np.abs(X - lx) < 0.7) & (Y > RIVER_TOP + 1) & (Y < RIVER_TOP + 6 + rnd.uniform(4, 16)) & (f.vnoise(3, 0.6, 11) > 0.45)
        water = np.where(m[..., None], water + (col - water) * 0.55, water)
    f.fill(~bank, water)
    art = Art(X0, 333, W, 48, 4)
    art.im = f.image()
    art.save(out_path("saopaulo_river"))


# ================================================================== Ponte Estaiada
def leg(u, sd):
    a = 1 - u
    x = a * a * (-44 * sd) + 2 * a * u * (-6 * sd) + u * u * (34 * sd)
    y = a * a * 336 + 2 * a * u * 220 + u * u * 84
    return BRIDGE_X + x, y


if wanted("bridge"):
    by0, bh = 78, 306
    art = Art(X0, by0, W, bh, 4)
    sp = art.sprite(X0, by0, W, bh)
    for x in range(BRIDGE_X - 1200, X1, 240):              # pilares
        sp.rect(x - 9, 336, x + 9, 378, "#3a3858").rect(x - 9, 336, x - 6, 378, "#6a6890").rect(x + 4, 336, x + 9, 378, "#272540")
        sp.rect(x - 9, 336, x + 9, 342, "#1e1c34", a=200)
    cables = ["#f6e6ff", "#ffe4cc", "#e6ecff", "#ffd8c0"]
    for i in range(16):
        ay, ax, d = 96 + i * 7.5, 30 - i * 0.6, 64 + i * 24
        for sd in (-1, 1):
            sx = BRIDGE_X + sd * ax * (1 if i % 2 else -1)
            sp.line([(sx, ay), (BRIDGE_X + sd * d, 330)], cables[i % 4], 0.6, 235)
    # tabuleiro
    sp.rect(X0, 326, X1, 342, "#140a18")
    for i, c in enumerate(["#f0e4f4", "#d8cce6", "#c2b8d8", "#a69ec4", "#8a84ac", "#6c6890", "#504c72"]):
        sp.rect(X0, 327.5 + i * 1.5, X1, 329 + i * 1.5, c)
    sp.rect(X0, 338, X1, 341, "#2a2640")
    for x in range(X0, X1, 12):                            # guarda-corpo
        sp.rect(x, 323.2, x + 0.6, 326.5, "#b8b0d0")
    sp.rect(X0, 322.8, X1, 323.6, "#d8d0ec")
    sp.ink(0.4, rgb("#140a18"))
    art.put(sp)
    # mastro em X (numpy): centro de cada perna por linha, sombreado da esquerda (pôr do sol) para a direita
    f = Field(X0, by0, W, bh, 4)
    X, Y = f.X, f.Y
    u = np.linspace(0, 1, 4000)
    for sd in (-1, 1):
        lx, ly = leg(u, sd)
        cx = np.interp(Y, ly[::-1], lx[::-1])
        dx = X - cx
        inside = (np.abs(dx) < 10.5) & (Y >= 84) & (Y <= 337)
        edge = (np.abs(dx) < 12) & (Y >= 82.5) & (Y <= 337) & ~inside
        tt = (dx + 10.5) / 21
        col = f.ramp(tt, [(0, "#ffd6b0"), (0.08, "#fff4ff"), (0.35, "#e6e0f6"), (0.62, "#c4bedc"), (0.85, "#8e88b2"), (1, "#5e5884")])
        col *= (1 + (f.vnoise(4, 30, 13 + sd) - 0.5)[..., None] * 0.05)
        f.rgb = np.where(edge[..., None], hexc("#140a18"), f.rgb)
        f.a = np.where(edge, 1, f.a)
        f.fill(inside, col)
    m = (X > BRIDGE_X + 29) & (X < BRIDGE_X + 40) & (Y > 77) & (Y < 88)
    f.fill(m, np.broadcast_to(hexc("#3a3858"), f.rgb.shape))
    art.im.alpha_composite(f.image())
    art.save(out_path("saopaulo_bridge"))


# ================================================================== avenida (asfalto, faixas, calçada) com o trânsito parado
COLORS = ["#c02a2a", "#e8e8f0", "#2a5aa8", "#2a2a30", "#8a8a96", "#e0a020", "#2a8a5a", "#a02a8a"]


def car_list():
    cars = []
    for lane in (0, 1):
        big = lane == 1
        x = X0 + lane * 40
        i = 0
        while x < X1:
            truck = js_hash(i * 5.3 + lane * 17) > 0.88
            w = (48 if big else 36) * 3 if truck else (30 if big else 22) * 3
            cars.append(dict(x=x + w / 2, lane=lane, color=COLORS[math.floor(js_hash(i * 2.9 + lane * 7) * len(COLORS))], truck=truck, w=w, big=big))
            x += w + js_round(w * (0.9 + math.floor(js_hash(i * 1.3 + lane * 3.7) * 3) * 0.9) / 3) * 3
            i += 1
    return cars


def car(art: Art, c: dict) -> None:
    big, truck, w = c["big"], c["truck"], c["w"]
    y = 402 if c["lane"] == 0 else 423
    face = -1 if c["lane"] == 0 else 1
    hgt = (17 if big else 13) * 3 if truck else (12 if big else 9) * 3
    bot, top = y + 3, y + 3 - hgt
    ly = y - (9 if truck else 6) * (3 if big else 2.4)
    cx = c["x"]

    def P(fx, yy):                         # fx: 0 = traseira, 1 = frente
        return (cx + face * (fx - 0.5) * w, yy)

    col = c["color"]
    hi, lo = shade(col, 0.25), shade(col, -0.3)
    wr = (2.4 if big else 1.9) * 3
    art.soft_shadow(cx, bot - 0.5, w * 0.52, 2.2, a=110, blur=1.2)
    sp = art.sprite(cx - w / 2 - 4, top - 4, w + 8, hgt + 8)
    if truck:
        cab = 0.24
        sp.poly([P(0, top + 1), P(1 - cab - 0.01, top + 1), P(1 - cab - 0.01, bot - wr * 0.9), P(0, bot - wr * 0.9)], "#e6e6ee")
        for k in range(1, 8):
            sp.poly([P(k / 8 * (1 - cab), top + 2), P(k / 8 * (1 - cab) + 0.004, top + 2), P(k / 8 * (1 - cab) + 0.004, bot - wr - 1), P(k / 8 * (1 - cab), bot - wr - 1)], "#c4c4d2")
        sp.poly([P(1 - cab, top + hgt * 0.28), P(0.97, top + hgt * 0.3), P(1, top + hgt * 0.55), P(1, bot - wr * 0.6), P(1 - cab, bot - wr * 0.6)], col)
        sp.poly([P(1 - cab + 0.03, top + hgt * 0.33), P(0.95, top + hgt * 0.34), P(0.98, top + hgt * 0.52), P(1 - cab + 0.03, top + hgt * 0.52)], "#22344e")
        sp.poly([P(1 - cab + 0.04, top + hgt * 0.35), P(1 - cab + 0.1, top + hgt * 0.35), P(1 - cab + 0.06, top + hgt * 0.5), P(1 - cab + 0.04, top + hgt * 0.5)], "#6a8cb8")
        sp.poly([P(0, bot - wr * 1.25), P(1, bot - wr * 1.25), P(1, bot - wr * 0.6), P(0, bot - wr * 0.6)], lo)
        wheels = [0.13, 0.52, 0.8]
    else:
        roof_t = top + hgt * 0.06
        belt = top + hgt * 0.45
        sp.poly([P(0.01, belt), P(0.2, belt - 0.5), P(0.27, roof_t), P(0.66, roof_t), P(0.78, belt - 0.5), P(0.99, belt + 1), P(1, bot - wr * 0.7),
                 P(0, bot - wr * 0.7)], col)
        sp.poly([P(0.25, belt), P(0.29, roof_t + 1.6), P(0.47, roof_t + 1.6), P(0.47, belt)], "#22344e")
        sp.poly([P(0.5, belt), P(0.5, roof_t + 1.6), P(0.64, roof_t + 1.6), P(0.74, belt)], "#22344e")
        sp.poly([P(0.52, belt - 1), P(0.53, roof_t + 2), P(0.58, roof_t + 2), P(0.55, belt - 1)], "#7a9cc8")
        sp.poly([P(0.02, belt + 1.2), P(0.99, belt + 2), P(0.99, belt + 3), P(0.02, belt + 2.2)], hi)
        sp.poly([P(0, bot - wr * 1.15), P(1, bot - wr * 1.15), P(1, bot - wr * 0.7), P(0, bot - wr * 0.7)], lo)
        sp.poly([P(0.48, belt + 2.5), P(0.485, belt + 2.5), P(0.485, bot - wr * 1.2), P(0.48, bot - wr * 1.2)], shade(col, -0.4))
        wheels = [0.22, 0.78]
    for fx in wheels:
        wx, wy = P(fx, bot - wr)
        sp.ellipse(wx, wy, wr * 1.15, wr * 1.15, shade(col, -0.55))       # caixa de roda
        sp.ellipse(wx, wy, wr, wr, "#1a1a22").ellipse(wx, wy, wr * 0.5, wr * 0.5, "#c8c8d4").ellipse(wx - wr * 0.12, wy - wr * 0.12, wr * 0.18, wr * 0.18, "#ffffff")
    fx_, _ = P(1, ly)
    rx_, _ = P(0, ly)
    sp.ellipse(fx_ - face * 1.2, ly, 1.6, 1.3, "#fff6c8")
    sp.ellipse(rx_ + face * 1.2, ly, 1.4, 1.2, "#e02020")
    sp.ink(0.45)
    art.put(sp)


if wanted("road"):
    ry0, rh = 366, 282
    f = Field(X0, ry0, W, rh, s=4)
    X, Y = f.X, f.Y
    m = Y < ROAD_TOP
    f.fill(m, f.ramp(Y, [(366, "#140a18"), (366.8, "#e6e2ee"), (368.5, "#c4c2d4"), (370, "#9e9cb4"), (371.5, "#6e6c88"), (373.5, "#4a4862"), (375, "#34324a")]))
    m = (Y >= ROAD_TOP) & (Y < 429)
    t = (Y - ROAD_TOP) / 54
    asph = f.ramp(t, [(0, "#3c3a54"), (0.15, "#34344c"), (1, "#2a2b3e")])
    asph *= (1 + (f.vnoise(0.6, 0.5, 3) - 0.5)[..., None] * 0.14)
    asph *= (1 - (f.fbm(40, 6, 5, 3) > 0.62)[..., None] * 0.1)                 # remendos
    asph += np.exp(-((Y - 404) / 14) ** 2)[..., None] * (hexc("#c86a6a") - asph) * 0.05 * (f.vnoise(60, 4, 7) > 0.5)[..., None]
    dash = (np.mod(X - X0 - 6, 72) < 36) & (Y > 399) & (Y < 402.2) & (f.vnoise(1.5, 1, 9) > 0.18)
    asph = np.where(dash[..., None], f.ramp(Y, [(399, "#fff07a"), (400.5, "#f0d048"), (402.2, "#a88a28")]), asph)
    edge = ((np.abs(Y - 377.2) < 0.5) | (np.abs(Y - 427) < 0.6)) & (f.vnoise(2, 1, 13) > 0.25)
    asph = np.where(edge[..., None], asph + (hexc("#e8e6f0") - asph) * 0.65, asph)
    f.fill(m, asph)
    m = (Y >= 429) & (Y < WALK_TOP)
    f.fill(m, f.ramp(Y, [(429, "#9a98b2"), (430.5, "#76748e"), (432, "#4a4862"), (433.5, "#1a1428"), (435, "#dcdae6")]))
    # calçada de concreto em placas, com perspectiva e faixa de piso tátil
    m = Y >= WALK_TOP
    yp = Y - WALK_TOP
    s0, sb = 7.0, 0.06
    rf = np.log1p(sb * yp / s0) / sb          # índice contínuo da fileira (altura cresce com a perspectiva)
    rowh = s0 + sb * yp
    row = np.floor(rf)
    pw = rowh * 3.2
    cf = (X - X0) / pw + (row % 2) * 0.5
    col_ = np.floor(cf)
    fx, fy = cf - col_, rf - row
    tone = f.hash2(col_, row)
    pav = f.ramp(tone, [(0, "#9a9aae"), (0.5, "#a8a8ba"), (1, "#b4b4c4")])
    pav *= (1 + (f.vnoise(0.5, 0.5, 21) - 0.5)[..., None] * 0.08)
    pav = np.where(((fx < 0.012) | (fy < 0.05))[..., None], pav * 0.8, pav)
    pav = np.where(((fy > 0.05) & (fy < 0.12) & (fx > 0.012))[..., None], pav * 1.05, pav)
    tactile = (Y > 440) & (Y < 446.5)
    dots = (np.mod(X, 2.4) < 1.0) & (np.mod(Y - 440, 2.2) < 1.0)
    pav = np.where(tactile[..., None], np.where(dots[..., None], hexc("#f6d24a"), hexc("#e0b830")), pav)
    pav *= (1 - np.clip(1 - yp / 7, 0, 1) * 0.35)[..., None]                       # sombra do guard-rail
    pav += np.clip(1 - yp / 160, 0, 1)[..., None] * (hexc("#ffb080") - pav) * 0.06  # luz quente do entardecer
    f.fill(m, pav)
    art = Art(X0, ry0, W, rh, 4)
    art.im = f.image()
    for c in sorted(car_list(), key=lambda c: c["lane"]):
        car(art, c)
    art.save(out_path("saopaulo_road"))


# ================================================================== adereços: guard-rail, postes, torcida e Fusca
def fusca(art: Art, cx: float, base: float, color: str) -> None:
    w, h = 138, 58
    l = cx - w / 2
    art.soft_shadow(cx + 4, base, w * 0.55, 3, a=110, blur=1.5)
    sp = art.sprite(l - 6, base - h - 6, w + 12, h + 10)
    hi, lo = shade(color, 0.3), shade(color, -0.28)
    body = arc_pts(cx - 6, base - 22, 50, 34, 180, 360, 40)                  # teto arredondado
    sp.poly(body + [(cx + 44, base - 20), (cx - 56, base - 20)], color)
    sp.poly(arc_pts(cx + 46, base - 20, 22, 13, 180, 360, 20) + [(cx + 68, base - 10), (cx + 24, base - 10)], color)   # capô
    sp.poly(arc_pts(cx - 56, base - 20, 13, 13, 180, 300, 14) + [(cx - 44, base - 10), (cx - 69, base - 10)], color)    # traseira
    sp.rect(l + 2, base - 22, l + w - 2, base - 9, color, r=4)
    sp.rect(l + 4, base - 13, l + w - 4, base - 9, lo, r=2)                              # estribo
    sp.poly(arc_pts(cx - 8, base - 24, 39, 25, 190, 268, 16) + [(cx - 9, base - 24)], "#2a3c58")      # vidro traseiro
    sp.poly(arc_pts(cx - 6, base - 24, 38, 25, 274, 345, 16) + [(cx - 5, base - 24)], "#2a3c58")       # vidro dianteiro
    sp.poly([(cx + 8, base - 45), (cx + 18, base - 41), (cx + 6, base - 27), (cx + 2, base - 27)], "#8ab0d8", 200)
    for wx in (cx - 40, cx + 40):                                                         # paralamas e rodas
        sp.poly(arc_pts(wx, base - 10, 17, 15, 180, 360, 20), shade(color, -0.1))
        sp.ellipse(wx, base - 8, 11, 11, "#1a1a22").ellipse(wx, base - 8, 6, 6, "#e8e8f0").ellipse(wx, base - 8, 2.2, 2.2, "#8a8a98")
    sp.rect(l - 2, base - 14, l + 6, base - 11, "#e8e8f0", r=1).rect(l + w - 6, base - 14, l + w + 2, base - 11, "#e8e8f0", r=1)   # para-choques
    sp.ellipse(cx + 58, base - 24, 3.6, 3.6, "#fff2a0").ellipse(cx + 57, base - 25, 1.3, 1.3, "#ffffff")                  # farol
    sp.rect(l + 5, base - 27, l + 9, base - 21, "#d02020", r=1)
    sp.rect(cx - 2, base - 22, cx + 4, base - 21, "#e8e8f0").rect(cx + 24, base - 22, cx + 30, base - 21, "#e8e8f0")      # maçanetas
    sp.line([(cx + 12, base - 44), (cx + 12, base - 11)], lo, 0.6)
    sp.clip(lambda t: t.poly([(cx + 20, base - 60), (l + w + 10, base - 60), (l + w + 10, base), (cx + 20, base)], "#1a1426", 45))
    sp.ink(0.55)
    art.put(sp)


def lamp(art: Art, x: float) -> None:
    sp = art.sprite(x - 10, 240, 52, 200)
    sp.rect(x - 7, 431, x + 7, 438, "#4a4a5a", r=1).rect(x - 3, 246, x + 3, 434, "#5a5a6c")
    sp.rect(x - 3, 246, x - 1.6, 434, "#9a9ab4").rect(x + 1.5, 246, x + 3, 434, "#3a3a4a")
    sp.rect(x - 3, 246, x + 34, 251, "#5a5a6c", r=1).rect(x - 3, 246, x + 34, 247.3, "#9a9ab4")
    sp.poly([(x + 12, 250), (x + 37, 250), (x + 34, 258), (x + 15, 258)], "#3e3e50")
    sp.rect(x + 15, 256, x + 34, 258.5, "#fff6c8", r=1)
    sp.ink(0.45)
    art.put(sp)
    glow = art.sprite(x - 30, 236, 110, 210)
    for i in range(12):                                         # halo e cone de luz suaves
        r = 24 - i * 1.8
        glow.ellipse(x + 24, 258, r, r * 0.8, "#ffe8a0", 10 + i * 3)
    glow.poly([(x + 16, 259), (x + 33, 259), (x + 60, 438), (x - 12, 438)], "#ffe8a0", 16)
    glow.im = glow.im.filter(ImageFilter.GaussianBlur(4 * art.s))
    art.put(glow)


if wanted("props"):
    py0, ph = 219, 267
    art = Art(X0, py0, W, ph, 4)
    rail = art.sprite(X0, 420, W, 20)
    for x in range(X0, X1, 60):
        rail.rect(x, 427, x + 7, 438, "#6a6a80").rect(x, 427, x + 2, 438, "#a8a8c0")
    rail.rect(X0, 426, X1, 434.5, "#c8c8d8")
    rail.rect(X0, 426, X1, 427.4, "#f2f2fa").rect(X0, 429.6, X1, 430.8, "#8a8aa2").rect(X0, 430.8, X1, 432, "#e4e4ee").rect(X0, 433, X1, 434.5, "#6a6a82")
    for x in range(X0, X1, 60):
        rail.ellipse(x + 3.5, 430.2, 1.1, 1.1, "#4a4a5c")
    rail.ink(0.4)
    art.put(rail)
    for x in LAMPS:
        lamp(art, x)
    palette = ["#e03a3a", "#f0c020", "#2a9ad8", "#f8f8f8", "#3ac060", "#e07ad0", "#f08a2a", "#7a4ae0", "#20c0b0"]
    crowd = []
    for i in range(28):
        left = i % 2 == 0
        near = i < 20
        x = 20 + js_hash(i * 3.3) * 440 if left else 1130 + js_hash(i * 3.3) * 440
        y = WALK_TOP + 6 + js_hash(i * 1.9) * 8 if near else WALK_TOP + 3 + js_hash(i * 1.9) * 3
        crowd.append((y, x, near, i))
    poses = ["cheer", "clap", "wave", "stand", "cheer", "clap"]
    for y, x, near, i in sorted(crowd):
        rnd = random.Random(i)
        person(art, x, y, (50 + rnd.uniform(-4, 4)) if near else 38, 300 + i, poses[i % len(poses)],
               {"top": palette[i % len(palette)], "swim": False, "pants": True, "hat": "cap" if rnd.random() > 0.65 else None,
                "bottom": rnd.choice(["#243a6a", "#2a2a30", "#5a4a3a", "#3a5a4a", "#e8e0d0"]), "shades": rnd.random() > 0.85})
    fusca(art, 230, 453, "#e8c820")
    art.save(out_path("saopaulo_props"))
