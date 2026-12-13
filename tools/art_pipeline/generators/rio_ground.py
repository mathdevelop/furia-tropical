# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Chão HD do Rio (`rio/ground`): areia dourada, mureta com juntas e calçadão de pedras portuguesas.

Mundo x -300..1902, y 381..648 (transparente até a areia, y=390). Mureta 417..429, calçadão a partir de 429.
As ondas são contínuas (limite calculado por pixel) e as pedrinhas, com rejunte, dão a textura por cima.

  uv run tools/art_pipeline/generators/rio_ground.py [saida.png]
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Art, shade  # noqa: E402

S = 4
X0, Y0, WW, HH = -300, 381, 2202, 267
SAND, WALL, WALK = 390.0, 417.0, 429.0
W, H = WW * S, HH * S
xs = (np.arange(W, dtype=np.float32) + 0.5) / S + X0
ys = (np.arange(H, dtype=np.float32) + 0.5) / S + Y0
X, Y = np.meshgrid(xs, ys)
rng = np.random.default_rng(11)


def hexc(h):
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


def ramp(v, stops):
    p = [a for a, _ in stops]
    c = np.stack([hexc(b) for _, b in stops])
    return np.stack([np.interp(v, p, c[:, k]) for k in range(3)], -1).astype(np.float32)


def vnoise(x, y, sx, sy, seed):
    u, v = (x - X0 + 100) / sx, (y - Y0 + 100) / sy
    iu, iv = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    fu, fv = u - iu, v - iv
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    g = np.random.default_rng(seed).random((int(iv.max()) + 2, int(iu.max()) + 2), dtype=np.float32)
    a, b, c, d = g[iv, iu], g[iv, iu + 1], g[iv + 1, iu], g[iv + 1, iu + 1]
    return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv


def hash2(a, b):
    return np.modf(np.abs(np.sin(a * 12.9898 + b * 78.233) * 43758.5453))[0].astype(np.float32)


img = np.zeros((H, W, 3), np.float32)
alpha = np.zeros((H, W), np.float32)

# ------------------------------------------------------------------ areia
m = (Y >= SAND) & (Y < WALL)
t = (Y - SAND) / (WALL - SAND)
sand = ramp(t, [(0, "#c9ad74"), (0.05, "#d6bb82"), (0.16, "#e3c88f"), (0.22, "#f3dfa6"), (0.6, "#f0d496"), (0.92, "#e6c584"), (1, "#d8b676")])
grain = vnoise(X, Y, 0.35, 0.3, 3) - 0.5
ripple = np.sin(X / 7 + vnoise(X, Y, 30, 6, 5) * 6) * (t > 0.2) * 0.02
sand *= (1 + grain[..., None] * 0.07 + ripple[..., None])
sand += (vnoise(X, Y, 0.5, 0.5, 7) > 0.93)[..., None] * (255 - sand) * 0.45        # brilho de grãos
sand *= 1 - (vnoise(X, Y, 0.6, 0.6, 9) > 0.95)[..., None] * 0.18                  # pontos escuros
wet_shine = (t < 0.15) & (vnoise(X, Y, 18, 1.2, 13) > 0.62)
sand += wet_shine[..., None] * (hexc("#fff6dc") - sand) * 0.35
# pegadas: pares de ovais rasas
for _ in range(70):
    fx, fy = rng.uniform(X0, X0 + WW), rng.uniform(SAND + 6, WALL - 3)
    for dx, dy in ((0, 0), (2.2, 1.3)):
        e = ((X - fx - dx) / 1.0) ** 2 + ((Y - fy - dy) / 0.55) ** 2 < 1
        sand = np.where(e[..., None], sand * 0.9, sand)
img[m], alpha[m] = sand[m], 1

# ------------------------------------------------------------------ mureta (meio-fio)
m = (Y >= WALL) & (Y < WALK)
wt = (Y - WALL) / (WALK - WALL)
wall = ramp(wt, [(0, "#2a2634"), (0.06, "#f6f2e6"), (0.2, "#ebe6d6"), (0.24, "#c9c3b0"), (0.3, "#dad4c2"), (0.8, "#bdb6a2"), (0.9, "#9a9482"), (1, "#5d5a4e")])
wall *= (1 + (vnoise(X, Y, 3, 2, 17) - 0.5)[..., None] * 0.08)
stain = vnoise(X, Y, 9, 3, 19) > 0.68
wall = np.where((stain & (wt > 0.3))[..., None], wall * 0.92, wall)
jx = np.mod(X - X0 - 18, 54)
wall = np.where(((jx < 0.5) & (wt > 0.22))[..., None], wall * 0.62, wall)              # junta
wall = np.where(((jx >= 0.5) & (jx < 1.0) & (wt > 0.22))[..., None], np.minimum(255, wall * 1.08), wall)
img[m], alpha[m] = wall[m], 1

# ------------------------------------------------------------------ calçadão de pedras portuguesas
m = Y >= WALK
yp = np.maximum(Y - WALK, 0)
s0, sb = 0.8, 0.006                                     # pedra cresce com a perspectiva
row_f = np.log1p(sb * yp / s0) / sb / s0
row = np.floor(row_f)
size = s0 + sb * (np.expm1(sb * s0 * (row + 0.5)) / sb)  # tamanho da pedra na linha
col_f = (X - X0) / size + (row % 2) * 0.5 + hash2(row, row * 0.3) * 0.7
col = np.floor(col_f)
fx, fy = col_f - col, row_f - row
jit = (hash2(col, row) - 0.5) * 0.18
edge = np.minimum.reduce([fx - jit * 0.5, 1 - fx + jit * 0.3, fy, 1 - fy]) + (vnoise(X, Y, 0.45, 0.45, 23) - 0.5) * 0.14
# ondas: faixas paralelas que engrossam com a perspectiva, limite contínuo por pixel
k, h0 = 0.14, 9.0
band = np.log1p(k * yp / h0) / k
L = 120 + 0.55 * yp
band = band + 0.36 * np.sin(2 * np.pi * (X - X0) / L + 0.6) + 0.06 * np.sin(2 * np.pi * (X - X0) / (L * 3.1) + 1.7)
dark = (np.floor(band + 0.35) % 2) == 0
tone = hash2(col * 1.7, row * 2.3)
white = ramp(tone, [(0, "#d9d3c4"), (0.5, "#ece7da"), (1, "#f8f5ec")])
black = ramp(tone, [(0, "#2a2832"), (0.5, "#36343f"), (1, "#45434e")])
stone = np.where(dark[..., None], black, white)
stone *= (1 + (vnoise(X, Y, 0.5, 0.5, 29) - 0.5)[..., None] * 0.08)   # textura da pedra
stone += np.clip(0.2 - fy, 0, 0.2)[..., None] / 0.2 * (np.where(dark, 16, 8))[..., None]  # luz na borda de cima
grout = edge < 0.08
stone = np.where(grout[..., None], stone * np.where(dark, 1.35, 0.8)[..., None], stone)   # rejunte suave
# sombra da mureta e leve escurecimento ao longe (topo) para assentar a perspectiva
sh = np.clip(1 - (Y - WALK) / 7, 0, 1) * 0.38
stone *= (1 - sh)[..., None]
img[m], alpha[m] = stone[m], 1

base = Image.fromarray(np.dstack([np.clip(img, 0, 255), alpha[..., None] * 255]).astype(np.uint8), "RGBA")

# ------------------------------------------------------------------ toalhas (traço ilustrado)
art = Art(X0, Y0, WW, HH, S)
art.im = base
for x, colr, stripe in [(600, "#e03a3a", "#ffffff"), (760, "#2a9ad8", "#f6e27a"), (1180, "#f0c020", "#ffffff")]:
    sp = art.sprite(x - 4, 396, 34, 16)
    q = [(x + 1, 399.2), (x + 23, 398.6), (x + 25.5, 408.4), (x - 1.5, 409)]
    sp.poly(q, colr)
    sp.clip(lambda t, x=x: [t.poly([(x + i, 398), (x + i + 2.2, 398), (x + i + 2.7, 410), (x + i + 0.5, 410)], stripe) for i in (4, 10, 16)])
    sp.clip(lambda t, x=x, c=colr: t.poly([(x - 3, 406.5), (x + 27, 405.8), (x + 27, 411), (x - 3, 411)], shade(c, -0.25), a=150))
    sp.ink(0.35)
    art.soft_shadow(x + 13, 409.6, 14, 1.1, a=55, blur=0.8)
    art.put(sp)

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "out" / "rio_ground_src.png"
art.save(out)
