"""Texturas em numpy para camadas de cenário (céu, chão, água) e saída padronizada dos geradores.

`Field(x0, y0, w, h, s)` cria a grade de coordenadas de mundo (X, Y) com `s` px/unidade e um buffer RGBA.
Também traz o `hash` do jogo (src/stages/common/pixel.ts) para reproduzir posições procedurais.
"""
from __future__ import annotations

import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image

OUT = Path(__file__).resolve().parents[1] / "out"


def js_hash(n: float) -> float:
    """Mesmo hash determinístico do jogo: fract(sin(n*127.1+311.7)*43758.5453)."""
    s = math.sin(n * 127.1 + 311.7) * 43758.5453
    return s - math.floor(s)


def js_round(v: float) -> int:
    return math.floor(v + 0.5)


def hexc(h: str) -> np.ndarray:
    return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], np.float32)


class Field:
    def __init__(self, x0: float, y0: float, w: float, h: float, s: int = 4):
        self.x0, self.y0, self.w, self.h, self.s = x0, y0, w, h, s
        self.W, self.H = round(w * s), round(h * s)
        xs = (np.arange(self.W, dtype=np.float32) + 0.5) / s + x0
        ys = (np.arange(self.H, dtype=np.float32) + 0.5) / s + y0
        self.X, self.Y = np.meshgrid(xs, ys)
        self.rgb = np.zeros((self.H, self.W, 3), np.float32)
        self.a = np.zeros((self.H, self.W), np.float32)

    def ramp(self, v, stops):
        p = [a for a, _ in stops]
        c = np.stack([hexc(b) for _, b in stops])
        return np.stack([np.interp(v, p, c[:, k]) for k in range(3)], -1).astype(np.float32)

    def vnoise(self, sx: float, sy: float, seed: int, X=None, Y=None):
        X = self.X if X is None else X
        Y = self.Y if Y is None else Y
        u, v = (X - self.x0 + 100) / sx, (Y - self.y0 + 100) / sy
        iu, iv = np.floor(u).astype(np.int64), np.floor(v).astype(np.int64)
        fu, fv = u - iu, v - iv
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
        g = np.random.default_rng(seed).random((int(iv.max()) + 2, int(iu.max()) + 2), dtype=np.float32)
        a, b, c, d = g[iv, iu], g[iv, iu + 1], g[iv + 1, iu], g[iv + 1, iu + 1]
        return (a + (b - a) * fu) * (1 - fv) + (c + (d - c) * fu) * fv

    def fbm(self, sx: float, sy: float, seed: int, oct: int = 4):
        t, amp, norm = 0, 1.0, 0.0
        for o in range(oct):
            t = t + self.vnoise(sx / 2 ** o, sy / 2 ** o, seed + o) * amp
            norm += amp
            amp *= 0.5
        return t / norm

    @staticmethod
    def hash2(a, b):
        return np.modf(np.abs(np.sin(a * 12.9898 + b * 78.233) * 43758.5453))[0].astype(np.float32)

    def fill(self, mask, col) -> None:
        self.rgb[mask] = col[mask] if np.ndim(col) == 3 else col
        self.a[mask] = 1

    def over(self, mask_alpha, col) -> None:
        """Compõe uma cor (ou imagem) com alfa 0..1 por cima do buffer."""
        m = np.clip(mask_alpha, 0, 1).astype(np.float32)
        c = col if np.ndim(col) == 3 else np.broadcast_to(np.asarray(col, np.float32), self.rgb.shape)
        na = m + self.a * (1 - m)
        safe = np.where(na > 0, na, 1)
        self.rgb = (c * m[..., None] + self.rgb * (self.a * (1 - m))[..., None]) / safe[..., None]
        self.a = na

    def image(self) -> Image.Image:
        return Image.fromarray(np.dstack([np.clip(self.rgb, 0, 255), np.clip(self.a, 0, 1)[..., None] * 255]).astype(np.uint8), "RGBA")


def out_path(name: str) -> Path:
    OUT.mkdir(parents=True, exist_ok=True)
    return OUT / f"{name}_src.png"


def wanted(layer: str) -> bool:
    """Sem argumentos gera todas as camadas; com argumentos, só as citadas (ex.: `saopaulo.py road props`)."""
    args = [a for a in sys.argv[1:] if not a.startswith("-")]
    return not args or layer in args
