# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Céu HD do Rio (`rio/sky`): degradê tropical, sol discreto e cúmulos ilustrados.

Mundo x -300..1902, y -702..333 (a parte que aparece em jogo fica entre y≈-100 e o horizonte, y=330).
Saída em 2 px/unidade; processe com `art_pipeline.py stage rio sky ... --res 1` (o céu dispensa 2x).

  uv run tools/art_pipeline/generators/rio_sky.py [saida.png]
"""
from __future__ import annotations

import random
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, str(Path(__file__).parent))
from _illus import Sprite  # noqa: E402

X0, Y0, WW, HH = -300, -702, 2202, 1035
PPU = 2
W, H = WW * PPU, HH * PPU
HOR = 330

# ------------------------------------------------------------------ degradê (y de mundo -> cor)
stops = [(-702, "#1d5fc4"), (-200, "#2f7ed6"), (0, "#4f9fe2"), (120, "#78bdec"), (220, "#a6d6f0"),
         (285, "#cdeaf2"), (318, "#e9f4ee"), (333, "#f8f0d8")]
ys = (np.arange(H) + 0.5) / PPU + Y0
cols = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for _, c in stops], np.float32)
grad = np.stack([np.interp(ys, [p for p, _ in stops], cols[:, k]) for k in range(3)], -1)
img = np.repeat(grad[:, None, :], W, axis=1)

# brilho do sol (mesma posição do sol procedural: x=420, y=150), bem difuso
xs = (np.arange(W) + 0.5) / PPU + X0
X, Y = np.meshgrid(xs, ys)
d = np.hypot(X - 420, (Y - 150) * 1.1)
glow = np.exp(-(d / 150) ** 2) * 0.55 + np.exp(-(d / 46) ** 2) * 0.5
img = img + (np.array([255, 250, 228], np.float32) - img) * np.clip(glow, 0, 1)[..., None]
disc = np.clip((15.5 - d) / 1.2, 0, 1)               # disco com borda suave
img = img + (np.array([255, 253, 240], np.float32) - img) * disc[..., None]
img += np.random.default_rng(1).uniform(-1.2, 1.2, img.shape[:2])[..., None]  # quebra o banding
sky = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


# ------------------------------------------------------------------ cúmulos ilustrados
def cloud(cx: float, cy: float, wd: float, seed: int, scale: float = 1.0) -> Image.Image:
    rnd = random.Random(seed)
    puffs = []
    n = max(4, int(wd / 14))
    for i in range(n):
        t = i / (n - 1)
        r = (10 + 19 * max(0.0, 1 - abs(t - 0.45) * 1.7) + rnd.uniform(-2, 3)) * scale
        puffs.append((cx - wd / 2 + wd * t + rnd.uniform(-3, 3), cy - r * 0.55 + rnd.uniform(-2, 1), r))
    pad = 30 * scale
    sp = Sprite(cx - wd / 2 - pad, cy - 56 * scale, wd + 2 * pad, 68 * scale, s=PPU * 2)
    base = "#d5e4f0"
    for x, y, r in puffs:
        sp.ellipse(x, y, r, r * 0.92, base)
    sp.rect(cx - wd / 2 - 4, cy - 6 * scale, cx + wd / 2 + 4, cy + 1.5 * scale, base, r=3 * scale)

    def lit(t: Sprite) -> None:      # luz de cima/esquerda (sol à esquerda)
        for x, y, r in puffs:
            t.ellipse(x - r * 0.18, y - r * 0.22, r * 0.86, r * 0.72, "#ffffff")
        for x, y, r in puffs[: len(puffs) // 2 + 1]:
            t.ellipse(x - r * 0.3, y - r * 0.35, r * 0.45, r * 0.35, "#fffdf6")

    sp.clip(lit)
    sp.clip(lambda t: t.rect(cx - wd / 2 - 8, cy - 2 * scale, cx + wd / 2 + 8, cy + 3 * scale, "#bfd3e4", a=150))
    im = sp.im.filter(ImageFilter.GaussianBlur(0.9 * PPU))     # borda macia, mas ainda desenhada
    out = Image.new("RGBA", sky.size, (0, 0, 0, 0))
    out.alpha_composite(im.resize((round(im.width / 2), round(im.height / 2)), Image.LANCZOS),
                        (round((sp.x - X0) * PPU), round((sp.y - Y0) * PPU)))
    return out


CLOUDS = [(40, 70, 150, 1.0), (330, 18, 110, 0.85), (700, 95, 190, 1.1), (1040, 40, 120, 0.9),
          (1380, 120, 170, 1.0), (1700, 60, 140, 0.95), (-180, 150, 120, 0.8), (900, 205, 90, 0.6),
          (1560, 220, 80, 0.55), (180, 230, 70, 0.5)]
for i, (cx, cy, wd, sc) in enumerate(CLOUDS):
    layer = cloud(cx, cy, wd, 10 + i, sc)
    if cy > 180:  # nuvens baixas/distantes: mais esmaecidas na névoa
        layer.putalpha(layer.getchannel("A").point(lambda v: int(v * 0.7)))
    sky.alpha_composite(layer)

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / "out" / "rio_sky_src.png"
out.parent.mkdir(parents=True, exist_ok=True)
sky.convert("RGB").save(out, optimize=True)
print(f"rio/sky {sky.width}x{sky.height} -> {out}")
