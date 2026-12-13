# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Pinta a camada `rio/far` em alta resolução (origem para `art_pipeline.py stage rio far`).

Mesma geometria da camada procedural (src/stages/rio/paint.ts): mundo x -300..1902, y 150..399,
horizonte em y=330, mar até y=396, Dois Irmãos centrados em x=1130/1290 apoiados no horizonte.
Renderiza em 4 px/unidade e reduz para 2x (4404x498) com antisserrilhado. Céu transparente.

  uv run tools/art_pipeline/generators/rio_far.py [saida.png]
"""
from __future__ import annotations

import sys
from pathlib import Path

import numpy as np
from PIL import Image

S = 4                                   # px por unidade no supersample (saída final = 2 px/unidade)
X0, Y0, WW, HH = -300, 150, 2202, 249
HOR, SEA_END = 330.0, 396.0
W, H = WW * S, HH * S
xs = ((np.arange(W, dtype=np.float32) + 0.5) / S + X0)
ys = ((np.arange(H, dtype=np.float32) + 0.5) / S + Y0)
X, Y = np.meshgrid(xs, ys)


def hexc(h: str) -> np.ndarray:
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], dtype=np.float32)


def ramp(v: np.ndarray, stops: list[tuple[float, str]]) -> np.ndarray:
    pos = [p for p, _ in stops]
    cols = np.stack([hexc(c) for _, c in stops])
    return np.stack([np.interp(v, pos, cols[:, k]) for k in range(3)], axis=-1).astype(np.float32)


def vnoise(x: np.ndarray, y: np.ndarray, sx: float, sy: float, seed: int) -> np.ndarray:
    """Value noise suave (0..1), células de sx x sy unidades de mundo."""
    u = (x - X0 + 1000) / sx
    v = (y - Y0 + 1000) / sy
    iu, iv = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
    fu, fv = u - iu, v - iv
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    grid = np.random.default_rng(seed).random((int(iv.max()) + 2, int(iu.max()) + 2), dtype=np.float32)
    a, b = grid[iv, iu], grid[iv, iu + 1]
    c, d = grid[iv + 1, iu], grid[iv + 1, iu + 1]
    return (a + (b - a) * fu) + ((c + (d - c) * fu) - (a + (b - a) * fu)) * fv


def fbm(x, y, sx, sy, seed, octaves=4) -> np.ndarray:
    tot, amp, norm = 0.0, 1.0, 0.0
    for i in range(octaves):
        tot = tot + amp * vnoise(x, y, sx / 2 ** i, sy / 2 ** i, seed + i * 17)
        norm += amp
        amp *= 0.5
    return tot / norm


def hash2(ix: np.ndarray, iy: np.ndarray) -> np.ndarray:
    return np.modf(np.abs(np.sin(ix * 12.9898 + iy * 78.233) * 43758.5453))[0].astype(np.float32)


def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


rgb = np.zeros((H, W, 3), np.float32)
alpha = np.zeros((H, W), np.float32)


def put(mask: np.ndarray, col: np.ndarray, a: np.ndarray | float = 1.0) -> None:
    """Composição 'over' de col (H,W,3 ou 3) com opacidade a onde mask."""
    a = np.where(mask, a, 0).astype(np.float32)
    col = np.broadcast_to(col, rgb.shape)
    out_a = a + alpha * (1 - a)
    safe = np.maximum(out_a, 1e-6)[..., None]
    rgb[:] = (col * a[..., None] + rgb * (alpha * (1 - a))[..., None]) / safe
    alpha[:] = out_a


# ------------------------------------------------------------------ morros distantes em névoa
x1 = xs
ridge = 292 - np.sin((x1 + 300) / 160) * 18 - fbm(x1, np.zeros_like(x1), 40, 1, 3) * 10
ridge = np.where(x1 > 600, ridge + (HOR - ridge) * smooth(600, 700, x1), ridge)
ridge = np.where(x1 < 700, ridge, np.inf)
# Pão de Açúcar e Urca (perfil de domo íngreme), ao fundo à esquerda
sug = np.where(np.abs(x1 - 232) < 40, 246 + 92 * (np.abs(x1 - 232) / 40) ** 1.7, np.inf)
urca = np.where(np.abs(x1 - 300) < 34, 284 + 52 * (np.abs(x1 - 300) / 34) ** 1.5, np.inf)
# Pedra da Gávea atrás dos Dois Irmãos (topo chato), à direita
gav_pts = np.array([[1440, 330], [1500, 300], [1548, 252], [1580, 240], [1660, 238], [1700, 252], [1760, 270], [1902, 296]])
gav = np.where(x1 >= 1440, np.interp(x1, gav_pts[:, 0], gav_pts[:, 1]) - fbm(x1, np.zeros_like(x1), 12, 1, 9) * 4, np.inf)
far_top = np.minimum.reduce([ridge, sug, urca, gav])
m_far = Y >= far_top[None, :]
m_far &= Y < HOR
tex = fbm(X, Y, 14, 6, 21, 3)
depth_far = np.clip((Y - far_top[None, :]) / 60, 0, 1)
dome = np.minimum(sug, urca) <= ridge                                  # colunas onde o Pão de Açúcar/Urca são o topo
lit = (np.clip((232 - X) / 40, -1, 1) * smooth(44, 30, np.abs(X - 232)) * dome[None, :])  # face esquerda iluminada
far_col = ramp(0.35 + (tex - 0.5) * 0.35 + lit * 0.15 * (1 - depth_far) - depth_far * 0.1, [(0, "#6f93ab"), (0.5, "#87a9bf"), (1, "#b2cddc")])
far_col = far_col + (hexc("#cfe6ee") - far_col) * smooth(HOR - 30, HOR, Y)[..., None] * 0.6
put(m_far, far_col)
edge = m_far & (Y < far_top[None, :] + 1.0)
put(edge, hexc("#c4dcea"), 0.8)

# ------------------------------------------------------------------ mar
t = np.clip((Y - HOR) / (SEA_END - HOR), 0, 1)
sea = ramp(t, [(0, "#8fdcec"), (0.08, "#6cc9e6"), (0.3, "#3fb0dc"), (0.55, "#2690cc"), (0.8, "#1774ba"), (1, "#0f5ea6")])
wave = vnoise(X, Y, 22, 0.8, 31)
fine = vnoise(X, Y, 6, 0.5, 37)
sea = sea + (wave > 0.7)[..., None] * (0.10 + 0.18 * t)[..., None] * (hexc("#e8f8fc") - sea)
sea = sea * (1 - (wave < 0.25)[..., None] * 0.08 * (0.5 + t)[..., None])
sea = sea + ((fine > 0.8) & (wave > 0.55))[..., None] * 0.35 * (hexc("#ffffff") - sea)
glit = (np.abs(X - 430) < 220) & (vnoise(X, Y, 1.3, 0.45, 41) > 0.9 + 0.08 * np.abs(X - 430) / 220) & (Y > HOR + 6)
sea = np.where(glit[..., None], sea + (hexc("#fffbe8") - sea) * 0.55, sea)
sea = sea + (hexc("#d8f2f6") - sea) * (1 - smooth(HOR, HOR + 2.5, Y))[..., None] * 0.6
put((Y >= HOR) & (Y < SEA_END), sea)

# ------------------------------------------------------------------ cidade distante (fileira de trás)
rng = np.random.default_rng(5)


def building(x0: float, w: float, h: float, haze: float, base: float = HOR) -> None:
    c0, c1 = int((x0 - X0) * S), int((x0 + w - X0) * S)
    r0, r1 = int((base - h - Y0) * S), int((base - Y0) * S)
    if c1 <= 0 or c0 >= W:
        return
    c0, c1 = max(c0, 0), min(c1, W)
    facade = hexc(rng.choice(["#eef3f5", "#e6ddcc", "#d9e5ec", "#f3ead8", "#dfe7ea"]))
    block = np.broadcast_to(facade, (r1 - r0, c1 - c0, 3)).copy()
    cw = c1 - c0
    block[:, int(cw * 0.74):] *= 0.80                              # lado na sombra
    block[: max(1, S // 2)] = np.minimum(1, facade * 1.08)          # topo iluminado
    yy, xx = np.mgrid[0:r1 - r0, 0:cw]
    win = ((yy % int(2.6 * S)) >= int(1.2 * S)) & ((xx % int(2.4 * S)) >= int(1.1 * S)) & (yy > S) & (xx < cw * 0.72)
    block[win] = hexc("#6f97b4") * (0.9 + 0.2 * rng.random())
    block = block + (hexc("#cde4ee") - block) * haze
    rgb[r0:r1, c0:c1] = block          # prédio é opaco: escreve direto na fatia
    alpha[r0:r1, c0:c1] = 1.0


x = float(X0)
while x < X0 + WW:
    w = float(rng.uniform(7, 15))
    if not (975 < x < 1405):
        h = float(rng.choice([rng.uniform(5, 11), rng.uniform(10, 19)], p=[0.6, 0.4]))
        building(x, w, h, haze=0.34)
    x += w + float(rng.uniform(0.5, 3))

# ------------------------------------------------------------------ Dois Irmãos
PEAKS = [  # cx, meia-largura, altura, expoentes (esquerda p,q / direita p,q)
    (1130.0, 78.0, 100.0, 1.55, 1.35, 1.9, 1.05),
    (1290.0, 100.0, 135.0, 1.5, 1.4, 1.85, 1.1),
]


def peak_top(x: np.ndarray, cx, hw, h, pl, ql, pr, qr) -> np.ndarray:
    dx = (x - cx) / hw
    a = np.abs(dx)
    f = np.where(dx < 0, (1 - np.clip(a, 0, 1) ** pl) ** ql, (1 - np.clip(a, 0, 1) ** pr) ** qr)
    return np.where(a < 1, HOR - h * f, np.inf)


tops = np.stack([peak_top(xs, *p) for p in PEAKS])
owner = np.argmin(tops, axis=0)
top = tops.min(axis=0) - (fbm(xs, np.zeros_like(xs), 2.5, 1, 51, 3) - 0.5) * 2.4 * np.isfinite(tops.min(axis=0))
cx = np.array([p[0] for p in PEAKS])[owner]
hw = np.array([p[1] for p in PEAKS])[owner]
hh = np.array([p[2] for p in PEAKS])[owner]
m_pk = (Y >= top[None, :]) & (Y < HOR + 0.6)
dxp = ((X - cx[None, :]) / hw[None, :])
depth = np.clip((Y - top[None, :]) / hh[None, :], 0, 1)

light = 0.62 - 0.5 * dxp                                            # sol à esquerda
gully = (vnoise(X, Y, 5.5, 26, 61) - 0.5) * 0.9 + (vnoise(X, Y, 2.2, 11, 63) - 0.5) * 0.4
canopy = fbm(X, Y, 4.2, 3.6, 71, 4)
leaf = vnoise(X, Y, 0.9, 0.8, 79)
crown_a = vnoise(X, Y, 2.0, 1.7, 73)
crown_b = vnoise(X, Y, 5.0, 4.2, 75)
emboss = (crown_a - vnoise(X + 0.45, Y + 0.45, 2.0, 1.7, 73)) * 1.9 + (crown_b - vnoise(X + 0.9, Y + 0.9, 5.0, 4.2, 75)) * 1.8
v = light + gully * 0.45 + (canopy - 0.5) * 0.6 + emboss * 0.55 + (leaf - 0.5) * 0.18 - depth * 0.22
veg = ramp(v, [(-0.25, "#0a2219"), (0.12, "#143a29"), (0.38, "#1f5a3a"), (0.6, "#2f7a49"), (0.82, "#4a9858"), (1.08, "#78bf7e"), (1.3, "#a6d896")])

big = owner[None, :] == 1
rock_noise = fbm(X, Y, 3.2, 9, 81, 3)
lim = np.where(big, 0.36, 0.2)
rock_zone = (dxp > -0.6) & (dxp < 0.25) & (depth < lim)
rock = rock_zone & (rock_noise > 0.5 + depth / lim * 0.12) & (canopy < 0.62)
streak = vnoise(X, Y, 1.6, 9, 87)
rv = light * 0.8 + (streak - 0.5) * 0.3 + (rock_noise - 0.5) * 0.5 + emboss * 0.25
rock_col = ramp(rv, [(-0.1, "#4c4c46"), (0.3, "#7d7a6c"), (0.6, "#aaa38e"), (0.9, "#d4cbb2"), (1.2, "#ece4cc")])
# borda da rocha: sombra de 1px onde a mata encosta
pk = np.where(rock[..., None], rock_col, veg)

# Vidigal: casinhas coloridas na encosta baixa voltada para o mar
cellx, celly = 3.4, 2.6
ix = np.floor((X - 1040) / cellx + np.floor((Y - 250) / celly) * 0.5)
iy = np.floor((Y - 250) / celly)
fx = (X - 1040) / cellx + iy * 0.5 - ix
fy = (Y - 250) / celly - iy
hsh = hash2(ix, iy)
zone = (X > 1062) & (X < 1215) & (Y > HOR - 42) & (depth > 0.42) & (Y < HOR - 3)
dens = fbm(X, Y, 34, 22, 91, 2) * 0.7 + smooth(HOR - 44, HOR - 10, Y) * 0.45
house = zone & (hsh > 0.42 - dens * 0.3) & (dens > 0.52) & (fx > 0.1) & (fx < 0.9) & (fy > 0.12)
pal = np.stack([hexc(c) for c in ["#e8dccb", "#d9724a", "#f1d27a", "#c94f3d", "#f4f1ea", "#9fc3d8", "#e9a35c", "#b85c8a"]])
hcol = pal[(hash2(ix * 3.1, iy * 1.7) * len(pal)).astype(int) % len(pal)]
hcol = np.where((fy < 0.32)[..., None], hcol * 0.72, hcol)                   # telhado/laje mais escura
hcol = np.where(((fx > 0.42) & (fx < 0.6) & (fy > 0.5) & (fy < 0.8))[..., None], hcol * 0.45, hcol)  # janela
hcol = np.where((fx > 0.7)[..., None], hcol * 0.82, hcol)                    # lateral sombreada
pk = np.where(house[..., None], hcol * 0.82 + pk * 0.18, pk)   # casas um pouco fundidas na mata

# brilho de contorno no topo (luz da esquerda) e névoa atmosférica crescente até a base
rim = (Y < top[None, :] + 0.9) & (dxp < 0.3)
pk = np.where(rim[..., None], pk + (hexc("#cfe9d2") - pk) * 0.45, pk)
haze = 0.16 + 0.42 * smooth(HOR - 42, HOR, Y)
pk = pk + (hexc("#a9c9d6") - pk) * haze[..., None]
# linha de costa: pedras escuras com espuma
shore = (Y >= HOR - 1.1) & (Y < HOR + 0.6)
pk = np.where(shore[..., None], np.where((vnoise(X, Y, 1.4, 1, 97) > 0.72)[..., None], hexc("#f2fbfc"), hexc("#13342c")), pk)
put(m_pk, pk)

# reflexo dos morros no mar, ondulado e esmaecendo
reflect_rows = (Y >= HOR) & (Y < HOR + 26) & np.isfinite(top)[None, :]
ry = 2 * HOR - Y + (vnoise(X, Y, 7, 0.7, 101) - 0.5) * 2.2
ri = np.clip(((ry - Y0) * S).astype(int), 0, H - 1)
src = pk[ri, np.arange(W)[None, :]]
inside = ry >= top[None, :]
ra = 0.5 * (1 - (Y - HOR) / 26) * inside
put(reflect_rows & inside, src * 0.55 + hexc("#0e4a6a") * 0.45, ra)

# Leblon: prédios baixos na frente da base do morro (assentam a encosta na cidade)
for bx in np.arange(1048, 1225, 9.5):
    if rng.random() < 0.8:
        building(float(bx + rng.uniform(-1, 1)), float(rng.uniform(6, 9)), float(rng.uniform(4, 8)), haze=0.22)

# ------------------------------------------------------------------ redução 2x com antisserrilhado
img = Image.fromarray(np.dstack([np.clip(rgb, 0, 1), np.clip(alpha, 0, 1)[..., None]]).__mul__(255).round().astype(np.uint8), "RGBA")
img = img.convert("RGBa").resize((WW * 2, HH * 2), Image.LANCZOS).convert("RGBA")
out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "out" / "rio_far_src.png"
out.parent.mkdir(parents=True, exist_ok=True)
img.save(out, optimize=True)
print(f"rio/far {img.width}x{img.height} -> {out}")
