"""Céus ilustrados (degradê, sol, nuvens, estrelas) a 2 px/unidade, para processar com `stage ... --res 1`."""
from __future__ import annotations

import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

from _illus import Sprite, rgb
from _tex import hexc

PPU = 2


def gradient(x0, y0, ww, hh, stops, sun=None, glow="#fff6e0", seed=1):
    W, H = ww * PPU, hh * PPU
    ys = (np.arange(H) + 0.5) / PPU + y0
    cols = np.stack([hexc(c) for _, c in stops])
    grad = np.stack([np.interp(ys, [p for p, _ in stops], cols[:, k]) for k in range(3)], -1)
    img = np.repeat(grad[:, None, :], W, axis=1).astype(np.float32)
    if sun:
        sx, sy, r, core = sun
        xs = (np.arange(W) + 0.5) / PPU + x0
        X, Y = np.meshgrid(xs, ys)
        d = np.hypot(X - sx, (Y - sy) * 1.1)
        g = np.exp(-(d / (r * 9.5)) ** 2) * 0.55 + np.exp(-(d / (r * 3)) ** 2) * 0.5
        img += (hexc(glow) - img) * np.clip(g, 0, 1)[..., None]
        disc = np.clip((r - d) / 1.2, 0, 1)
        img += (hexc(core) - img) * disc[..., None]
    img += np.random.default_rng(seed).uniform(-1.2, 1.2, img.shape[:2])[..., None]
    return Image.fromarray(np.clip(img, 0, 255).astype(np.uint8), "RGB").convert("RGBA")


def stars(sky: Image.Image, x0, y0, ww, y_max, n, seed=3):
    """Estrelas suaves, mais densas e fortes no alto do céu."""
    rnd = random.Random(seed)
    sp = Sprite(x0, y0, ww, y_max - y0, s=PPU * 2)
    for _ in range(n):
        x, y = rnd.uniform(x0, x0 + ww), y0 + (y_max - y0) * rnd.random() ** 1.6
        k = 1 - (y - y0) / (y_max - y0)
        r = rnd.choice([0.35, 0.45, 0.6, 0.9]) * (0.7 + 0.5 * k)
        a = int(255 * min(1, 0.35 + 0.8 * k) * rnd.uniform(0.5, 1))
        col = rnd.choice(["#ffffff", "#e8e0ff", "#ffeccc"])
        sp.ellipse(x, y, r, r, col, a)
        if r > 0.8:
            sp.line([(x - r * 3, y), (x + r * 3, y)], col, 0.18, a // 2).line([(x, y - r * 3), (x, y + r * 3)], col, 0.18, a // 2)
    paste(sky, sp, x0, y0)


def paste(sky: Image.Image, sp: Sprite, x0, y0, blur=0.0):
    im = sp.im.filter(ImageFilter.GaussianBlur(blur * PPU)) if blur else sp.im
    im = im.resize((round(im.width / 2), round(im.height / 2)), Image.LANCZOS)
    sky.alpha_composite(im, (round((sp.x - x0) * PPU), round((sp.y - y0) * PPU)))


def cumulus(sky, x0, y0, cx, cy, wd, seed, scale=1.0, pal=("#d5e4f0", "#ffffff", "#fffdf6", "#bfd3e4"), alpha=1.0, light=-1):
    """Cúmulo ilustrado: bolhas com luz de um lado (`light` -1 = esquerda) e base achatada."""
    base, lit, hi, under = pal
    rnd = random.Random(seed)
    n = max(4, int(wd / 14))
    puffs = []
    for i in range(n):
        t = i / (n - 1)
        r = (10 + 19 * max(0.0, 1 - abs(t - 0.45) * 1.7) + rnd.uniform(-2, 3)) * scale
        puffs.append((cx - wd / 2 + wd * t + rnd.uniform(-3, 3), cy - r * 0.55 + rnd.uniform(-2, 1), r))
    pad = 30 * scale
    sp = Sprite(cx - wd / 2 - pad, cy - 56 * scale, wd + 2 * pad, 68 * scale, s=PPU * 2)
    for x, y, r in puffs:
        sp.ellipse(x, y, r, r * 0.92, base)
    sp.rect(cx - wd / 2 - 4, cy - 6 * scale, cx + wd / 2 + 4, cy + 1.5 * scale, base, r=3 * scale)
    sp.clip(lambda t: [t.ellipse(x + light * r * 0.18, y - r * 0.22, r * 0.86, r * 0.72, lit) for x, y, r in puffs])
    side = puffs[: len(puffs) // 2 + 1] if light < 0 else puffs[len(puffs) // 2:]
    sp.clip(lambda t: [t.ellipse(x + light * r * 0.3, y - r * 0.35, r * 0.45, r * 0.35, hi) for x, y, r in side])
    sp.clip(lambda t: t.rect(cx - wd / 2 - 8, cy - 2 * scale, cx + wd / 2 + 8, cy + 3 * scale, under, a=150))
    if alpha < 1:
        sp.im.putalpha(sp.im.getchannel("A").point(lambda v: int(v * alpha)))
    paste(sky, sp, x0, y0, blur=0.45)


def streak(sky, x0, y0, cx, cy, wd, th, col, lit, seed, alpha=0.85):
    """Nuvem estratificada (entardecer): faixa alongada com borda inferior iluminada."""
    rnd = random.Random(seed)
    sp = Sprite(cx - wd / 2 - 20, cy - th * 3, wd + 40, th * 6, s=PPU * 2)
    pts_top, pts_bot = [], []
    n = 14
    for i in range(n + 1):
        t = i / n
        x = cx - wd / 2 + wd * t
        k = np.sin(np.pi * t) ** 0.7
        pts_top.append((x, cy - th * k * rnd.uniform(0.7, 1.2)))
        pts_bot.append((x, cy + th * 0.45 * k))
    sp.poly(pts_top + pts_bot[::-1], col, int(255 * alpha))
    sp.clip(lambda t: t.poly([(p[0], p[1] - th * 0.35) for p in pts_bot] + pts_bot[::-1], lit, int(255 * alpha)))
    paste(sky, sp, x0, y0, blur=0.6)


def save_sky(sky: Image.Image, out: Path) -> None:
    sky.convert("RGB").save(out, optimize=True)
    print(f"{out.name}: {sky.width}x{sky.height}")
