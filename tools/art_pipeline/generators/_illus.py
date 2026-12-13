"""Desenho vetorial simples para os geradores (traço ilustrado limpo, em coordenadas de mundo).

`Sprite` é uma tela local (x, y, w, h em unidades de mundo) com supersample `s` px/unidade:
formas preenchidas, sombreamento recortado pela própria silhueta (`clip`) e contorno externo (`ink`).
Ao final, `Art.put(sprite)` compõe na camada e `Art.save()` reduz para 2 px/unidade com antisserrilhado.
"""
from __future__ import annotations

import math
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

INK = (24, 20, 34, 255)
FONT_PATHS = ("C:/Windows/Fonts/arialbd.ttf", "C:/Windows/Fonts/segoeuib.ttf", "DejaVuSans-Bold.ttf")


def rgb(h: str, a: int = 255) -> tuple[int, int, int, int]:
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), a)


def shade(h: str, k: float) -> str:
    """k > 0 clareia (rumo ao branco), k < 0 escurece."""
    r, g, b, _ = rgb(h)
    f = (lambda c: c + (255 - c) * k) if k > 0 else (lambda c: c * (1 + k))
    return "#%02x%02x%02x" % tuple(max(0, min(255, round(f(c)))) for c in (r, g, b))


class Sprite:
    def __init__(self, x: float, y: float, w: float, h: float, s: int = 4):
        self.x, self.y, self.s = x, y, s
        self.im = Image.new("RGBA", (max(1, round(w * s)), max(1, round(h * s))), (0, 0, 0, 0))
        self.d = ImageDraw.Draw(self.im)

    def p(self, x: float, y: float) -> tuple[float, float]:
        return ((x - self.x) * self.s, (y - self.y) * self.s)

    def poly(self, pts, fill: str, a: int = 255) -> "Sprite":
        self.d.polygon([self.p(*q) for q in pts], fill=rgb(fill, a))
        return self

    def ellipse(self, cx, cy, rx, ry, fill: str, a: int = 255) -> "Sprite":
        (x0, y0), (x1, y1) = self.p(cx - rx, cy - ry), self.p(cx + rx, cy + ry)
        self.d.ellipse([x0, y0, x1, y1], fill=rgb(fill, a))
        return self

    def rect(self, x0, y0, x1, y1, fill: str, r: float = 0, a: int = 255) -> "Sprite":
        (px0, py0), (px1, py1) = self.p(x0, y0), self.p(x1, y1)
        self.d.rounded_rectangle([px0, py0, px1, py1], radius=r * self.s, fill=rgb(fill, a))
        return self

    def line(self, pts, color: str, w: float, a: int = 255) -> "Sprite":
        self.d.line([self.p(*q) for q in pts], fill=rgb(color, a), width=max(1, round(w * self.s)), joint="curve")
        for q in (pts[0], pts[-1]):  # pontas arredondadas
            self.ellipse(q[0], q[1], w / 2, w / 2, color, a)
        return self

    def arc(self, cx, cy, rx, ry, a0, a1, color: str, w: float) -> "Sprite":
        (x0, y0), (x1, y1) = self.p(cx - rx, cy - ry), self.p(cx + rx, cy + ry)
        self.d.arc([x0, y0, x1, y1], a0, a1, fill=rgb(color), width=max(1, round(w * self.s)))
        return self

    def text(self, x, y, msg: str, size: float, color: str) -> "Sprite":
        from PIL import ImageFont
        font = None
        for fp in FONT_PATHS:
            try:
                font = ImageFont.truetype(fp, round(size * self.s))
                break
            except OSError:
                continue
        self.d.text(self.p(x, y), msg, fill=rgb(color), font=font or ImageFont.load_default(), anchor="mm")
        return self

    def clip(self, fn) -> "Sprite":
        """Desenha `fn(tmp)` só onde este sprite já tem pixels (sombras/luzes que não vazam da forma)."""
        tmp = Sprite(self.x, self.y, 0, 0, self.s)
        tmp.im = Image.new("RGBA", self.im.size, (0, 0, 0, 0))
        tmp.d = ImageDraw.Draw(tmp.im)
        fn(tmp)
        a = Image.composite(tmp.im.getchannel("A"), Image.new("L", self.im.size, 0), self.im.getchannel("A").point(lambda v: 255 if v > 8 else 0))
        tmp.im.putalpha(a)
        self.im.alpha_composite(tmp.im)
        return self

    def ink(self, w: float = 0.6, color=INK) -> "Sprite":
        """Contorno externo uniforme em volta da silhueta inteira."""
        k = max(3, round(w * self.s) * 2 + 1)
        mask = self.im.getchannel("A").point(lambda v: 255 if v > 60 else 0)
        grown = mask.filter(ImageFilter.MaxFilter(k if k % 2 else k + 1))
        under = Image.new("RGBA", self.im.size, color)
        under.putalpha(grown)
        under.alpha_composite(self.im)
        self.im = under
        self.d = ImageDraw.Draw(self.im)
        return self


class Art:
    """Camada inteira (retângulo de mundo da camada) em supersample."""

    def __init__(self, x0: float, y0: float, w: float, h: float, s: int = 4):
        self.x0, self.y0, self.w, self.h, self.s = x0, y0, w, h, s
        self.im = Image.new("RGBA", (round(w * s), round(h * s)), (0, 0, 0, 0))

    def sprite(self, x, y, w, h) -> Sprite:
        return Sprite(x, y, w, h, self.s)

    def put(self, sp: Sprite) -> None:
        self.im.alpha_composite(sp.im, (round((sp.x - self.x0) * self.s), round((sp.y - self.y0) * self.s)))

    def soft_shadow(self, cx: float, cy: float, rx: float, ry: float, a: int = 70, blur: float = 1.2) -> None:
        sp = self.sprite(cx - rx - 3 * blur, cy - ry - 3 * blur, 2 * rx + 6 * blur, 2 * ry + 6 * blur)
        sp.ellipse(cx, cy, rx, ry, "#1a1426", a)
        sp.im = sp.im.filter(ImageFilter.GaussianBlur(blur * self.s))
        self.put(sp)

    def save(self, out: Path, final_ppu: float = 2.0) -> Image.Image:
        size = (round(self.w * final_ppu), round(self.h * final_ppu))
        img = self.im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")
        out.parent.mkdir(parents=True, exist_ok=True)
        img.save(out, optimize=True)
        print(f"{out.name}: {img.width}x{img.height}")
        return img


def arc_pts(cx, cy, rx, ry, a0, a1, n=24):
    """Pontos de um arco de elipse (graus, 0 = direita, sentido horário na tela)."""
    return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
