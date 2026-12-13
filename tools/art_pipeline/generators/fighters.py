# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Quadros HD dos lutadores (p1 "Brasa" e p2 "Maré") para `art_pipeline.py fighter`.

Cada quadro é desenhado em unidades de mundo com os pés na origem, olhando para a direita, e todos os
quadros usam a mesma tela (--align canvas). Assim, pulo, agachamento e queda ficam alinhados com as
hurtboxes/hitboxes do motor (src/engine/collision.ts e moves.ts).
O corpo é um esqueleto 2D com IK de dois ossos. Cada peça tem sombreamento em 3 tons (luz de cima e da
esquerda, como nos cenários) e contorno próprio. O desenho é feito a 8 px/unidade e reduzido para 2 px/unidade.

  uv run tools/art_pipeline/generators/fighters.py [p1 p2]

Em seguida (o gerador imprime a altura exata para manter scale = 0.5):
  uv run tools/art_pipeline/art_pipeline.py fighter p1 tools/art_pipeline/out/fighters/p1 --align canvas --keep-size --height <h> --fps ...
"""
from __future__ import annotations

import math
import shutil
import statistics
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, str(Path(__file__).parent))
from _illus import INK, rgb, shade  # noqa: E402

SS, PPU = 8, 2                                  # supersample e resolução final (px por unidade)
X0, Y0, X1, Y1 = -118, -184, 138, 8             # tela de todos os quadros (mundo, pés na origem)
CW, CH = (X1 - X0) * SS, (Y1 - Y0) * SS
OUT = Path(__file__).resolve().parent.parent / "out" / "fighters"
AWAY = (0.55, 0.83)                              # direção oposta à luz (sombra embaixo/à direita)

# rampas [luz, base, sombra], iguais a src/render/palette.ts
PAL = {
    "p1": dict(skin=("#f6c8a0", "#e0a070", "#a8683e"), top=("#ff6e4e", "#e0402e", "#98221a"),
               pants=("#3cc46a", "#1c8e44", "#0e5428"), band=("#fff07a", "#ffd23a", "#c08e12"),
               glove=("#fff07a", "#ffd23a", "#c08e12"), shoe=("#ffffff", "#dcd8d0", "#948e84"),
               hair=("#5a3418", "#2a1608", "#160a04"), sole="#e0402e", stripe="#ffd23a"),
    "p2": dict(skin=("#b47a52", "#8a5636", "#56321e"), top=("#64b0ff", "#2a7ee8", "#174592"),
               pants=("#ffb84a", "#f28a12", "#a4520a"), band=("#86f4a4", "#3ddc6a", "#1a8a40"),
               glove=("#ffffff", "#dcd8d0", "#948e84"), shoe=("#4a5490", "#262e5c", "#121630"),
               hair=("#3a2418", "#140a06", "#080402"), sole="#f4f0e8", stripe="#ffffff"),
}

THIGH, SHIN, UPPER, FORE = 38.0, 37.0, 30.0, 27.0


# ---------------------------------------------------------------- vetores
def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[0], a[1] - b[1])
def mul(a, k): return (a[0] * k, a[1] * k)
def ln(a): return math.hypot(a[0], a[1])
def unit(a):
    d = ln(a) or 1.0
    return (a[0] / d, a[1] / d)
def rot(a, ang): return (a[0] * math.cos(ang) - a[1] * math.sin(ang), a[0] * math.sin(ang) + a[1] * math.cos(ang))
def lerp(a, b, t):
    if isinstance(a, tuple):
        return tuple(lerp(x, y, t) for x, y in zip(a, b))
    if isinstance(a, (int, float)) and isinstance(b, (int, float)) and not isinstance(a, bool):
        return a + (b - a) * t
    return a if t < 0.5 else b


def ik(root, target, l1, l2, bend):
    """Junta do meio (cotovelo/joelho) e ponta final; `bend` +1/-1 escolhe o lado da dobra."""
    d = sub(target, root)
    dist = max(abs(l1 - l2) + 1e-3, min(ln(d), l1 + l2 - 1e-3))
    u = unit(d)
    a = math.acos(max(-1.0, min(1.0, (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist))))
    mid = add(root, mul(rot(u, bend * a), l1))
    return mid, add(root, mul(u, dist))


def catmull(pts, n=6):
    """Curva fechada suave pelos pontos (contornos orgânicos)."""
    out, k = [], len(pts)
    for i in range(k):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[(i + 1) % k], pts[(i + 2) % k]
        for j in range(n):
            t = j / n
            t2, t3 = t * t, t * t * t
            out.append(tuple(0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2
                                   + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3) for c in (0, 1)))
    return out


def capsule(a, b, r0, r1, rm=None, n=10):
    """Contorno de membro afunilado de a até b (raios r0 -> r1, `rm` = músculo no meio)."""
    u = unit(sub(b, a))
    nrm = (-u[1], u[0])
    L = ln(sub(b, a))
    rm = rm if rm is not None else (r0 + r1) / 2
    left, right = [], []
    for i in range(n + 1):
        t = i / n
        r = (1 - t) ** 2 * r0 + 2 * t * (1 - t) * rm + t * t * r1 if rm else r0 + (r1 - r0) * t
        c = add(a, mul(u, L * t))
        left.append(add(c, mul(nrm, r)))
        right.append(sub(c, mul(nrm, r)))
    cap_b = [add(b, rot(mul(nrm, r1), -math.pi * j / 8)) for j in range(1, 8)]
    cap_a = [add(a, rot(mul(nrm, -r0), -math.pi * j / 8)) for j in range(1, 8)]
    return left + cap_b + right[::-1] + cap_a


def fwd(up):
    n = (-up[1], up[0])
    return (-n[0], -n[1]) if n[0] < -1e-6 else n


def ell(c, rx, ry, ang=0.0, n=28):
    return [add(c, rot((rx * math.cos(2 * math.pi * i / n), ry * math.sin(2 * math.pi * i / n)), ang)) for i in range(n)]


# ---------------------------------------------------------------- quadro
def px(p):
    return ((p[0] - X0) * SS, (p[1] - Y0) * SS)


def look(m, dx, dy):
    """B[y, x] = m[y + dy, x + dx] (fora da tela = False)."""
    h, w = m.shape
    out = np.zeros_like(m)
    ys0, ys1 = max(0, -dy), min(h, h - dy)
    xs0, xs1 = max(0, -dx), min(w, w - dx)
    if ys1 > ys0 and xs1 > xs0:
        out[ys0:ys1, xs0:xs1] = m[ys0 + dy:ys1 + dy, xs0 + dx:xs1 + dx]
    return out


class Pen:
    """Desenho de detalhes (rosto, cadarço, listras) em RGBA, em coordenadas de mundo."""

    def __init__(self, im: Image.Image):
        self.im, self.d = im, ImageDraw.Draw(im)

    def poly(self, pts, col, a=255):
        self.d.polygon([px(p) for p in pts], fill=rgb(col, a))

    def line(self, pts, col, w, a=255):
        self.d.line([px(p) for p in pts], fill=rgb(col, a), width=max(1, round(w * SS)), joint="curve")
        for q in (pts[0], pts[-1]):
            self.ellipse(q, w / 2, w / 2, col, a=a)

    def ellipse(self, c, rx, ry, col, ang=0.0, a=255):
        self.poly(ell(c, rx, ry, ang), col, a)


class Frame:
    def __init__(self):
        self.im = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))

    @staticmethod
    def _mask(shapes, grow=0.0):
        m = Image.new("L", (CW, CH), 0)
        d = ImageDraw.Draw(m)
        for pts in shapes:
            q = [px(p) for p in pts]
            d.polygon(q, fill=255)
            if grow > 0:
                d.line(q + [q[0]], fill=255, width=max(1, round(2 * grow * SS)), joint="curve")
        return np.asarray(m) > 127

    def part(self, shapes, ramp, *, ink=1.1, sh=3.0, hl=(1.2, 3.2), dark=0.0, clip=None, detail=None,
             ink_clip=None) -> np.ndarray:
        """Peça sólida: base + sombra (lado oposto à luz) + brilho, contorno e detalhes recortados nela."""
        M = self._mask(shapes)
        if clip is not None:
            M &= clip
        if not M.any():
            return M
        G = self._mask(shapes, ink) if ink > 0 else M
        if clip is not None:
            G = G & (ink_clip if ink_clip is not None else clip)
        ys, xs = np.nonzero(G)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        m, g = M[y0:y1, x0:x1], G[y0:y1, x0:x1]
        k = sh * SS
        shadow = m & ~look(m, round(AWAY[0] * k), round(AWAY[1] * k))
        h1, h2 = hl[0] * SS, hl[1] * SS
        high = m & look(m, -round(AWAY[0] * h1), -round(AWAY[1] * h1)) & ~look(m, -round(AWAY[0] * h2), -round(AWAY[1] * h2)) & ~shadow
        lite, base, dk = (shade(c, -dark) if dark else c for c in ramp)
        arr = np.zeros(m.shape + (4,), np.uint8)
        arr[g] = INK
        arr[m] = rgb(base)
        arr[shadow] = rgb(dk)
        arr[high] = rgb(lite)
        tile = Image.fromarray(arr, "RGBA")
        if detail is not None:
            over = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
            detail(Pen(over))
            over = over.crop((x0, y0, x1, y1))
            a = np.asarray(over.getchannel("A")).copy()
            a[~m] = 0
            over.putalpha(Image.fromarray(a))
            tile.alpha_composite(over)
        self.im.alpha_composite(tile, (int(x0), int(y0)))
        return M

    def final(self) -> Image.Image:
        size = ((X1 - X0) * PPU, (Y1 - Y0) * PPU)
        return self.im.convert("RGBa").resize(size, Image.LANCZOS).convert("RGBA")


# ---------------------------------------------------------------- personagem
BASE = dict(
    hip=(0, -68), sh=(3, -118), head=(5, -139), tilt=0.0, lean=0.0, twist=0.0,
    hf=(48, -118), ef=1, hr=(26, -136), er=1, rear_over=True, open_f=False, open_r=False,
    ff=(17, -6), kf=-1, fr=(-19, -6), kr=-1, ffa=0.0, fra=0.0, heel_r=0.0, heel_f=0.0,
    face="normal", tails=0.0, glow=0.0,
)


def P(**kw):
    p = dict(BASE)
    p.update(kw)
    return p


def mix(a, b, t):
    return {k: lerp(a[k], b[k], t) for k in a}


def shift_pose(p, dx=0.0, dy=0.0):
    q = dict(p)
    for k in ("hip", "sh", "head", "hf", "hr", "ff", "fr"):
        q[k] = add(p[k], (dx, dy))
    return q


def rotate_pose(p, ang, pivot):
    """Gira o corpo inteiro em volta de `pivot` (queda)."""
    q = dict(p)
    for k in ("hip", "sh", "head", "hf", "hr", "ff", "fr"):
        q[k] = add(pivot, rot(sub(p[k], pivot), ang))
    q["tilt"] = p["tilt"] + ang
    q["ffa"] = p["ffa"] + math.degrees(ang)
    q["fra"] = p["fra"] + math.degrees(ang)
    return q


class Body:
    def __init__(self, pal: dict, off=(0.0, 0.0)):
        self.c, self.off = pal, off

    # --- peças
    def leg(self, fr: Frame, hipj, foot, bend, fa, heel, dark, after=None):
        c = self.c
        knee, ank = ik(hipj, foot, THIGH, SHIN, bend)
        u = unit(sub(ank, knee))
        calf = add(add(knee, mul(u, 12)), mul((-u[1], u[0]), -2.5 * bend))   # panturrilha atrás da canela
        skin = [capsule(hipj, knee, 11, 8.2, 11.5), capsule(knee, ank, 8.2, 5.6, 8.6), ell(calf, 6.5, 9.5, math.atan2(u[1], u[0]) + math.pi / 2)]
        fr.part(skin, c["skin"], sh=3.2, dark=dark)
        self.shoe(fr, ank, fa, heel, dark)
        if after:
            after(knee)
        return knee, ank

    def shoe(self, fr: Frame, ank, fa, heel, dark):
        c = self.c
        a = math.radians(fa + heel)
        f = (math.cos(a), math.sin(a))
        n = (f[1], -f[0])                                       # "para cima" do pé
        def at(x, y):                                           # x ao longo do pé, y para cima
            return add(ank, add(mul(f, x), mul(n, y)))
        body = catmull([at(-7, -5), at(5, -6), at(15, -5.5), at(19, -3), at(18, 1.5), at(11, 4.5), at(4, 7), at(-4, 8.5), at(-8, 4)], 5)
        sole = [at(-8.2, -3), at(19.6, -3.2), at(19.6, -6.8), at(15, -7.4), at(-7.5, -7.4), at(-8.6, -5.5)]

        def lace(pen: Pen):
            for i in range(3):
                pen.line([at(3 + i * 3.4, 3.8 - i * 0.9), at(6 + i * 3.4, 1.2 - i * 0.9)], shade(c["shoe"][2], -0.2), 0.9)
            pen.line([at(-6, 1), at(13, -1.5)], c["stripe"] if c["stripe"] != c["shoe"][1] else c["sole"], 1.6)
        fr.part([body, sole], c["shoe"], sh=2.2, hl=(1.0, 2.6), dark=dark, detail=lace)
        fr.part([sole], (shade(c["sole"], 0.25), c["sole"], shade(c["sole"], -0.3)), ink=0.9, sh=1.2, dark=dark)

    def arm(self, fr: Frame, shj, hand, bend, opn, dark, punch=False):
        c = self.c
        elb, wr = ik(shj, hand, UPPER, FORE, bend)
        u = unit(sub(wr, elb))
        skin = [ell(shj, 10.5, 10.5), capsule(shj, elb, 9.4, 6.8, 10.2), capsule(elb, wr, 7.2, 5.8, 7.6)]

        def lines(pen: Pen):                                    # bíceps
            mid = lerp(shj, elb, 0.55)
            nn = (-unit(sub(elb, shj))[1], unit(sub(elb, shj))[0])
            pen.line([add(mid, mul(nn, 4.5 * bend)), add(lerp(shj, elb, 0.8), mul(nn, 3.0 * bend))], c["skin"][2], 0.9, a=150)
        fr.part(skin, c["skin"], sh=3.0, dark=dark, detail=lines)
        ang = math.atan2(u[1], u[0])
        if opn:                                                  # palma aberta (empurrão do especial)
            cen = add(wr, mul(u, 6))
            palm = [ell(cen, 6.0, 9.8, ang), capsule(add(cen, rot((-1, -8), ang)), add(cen, rot((3, -12.5), ang)), 2.8, 2.4)]
            cuff = capsule(sub(wr, mul(u, 3)), add(wr, mul(u, 1.5)), 6.8, 6.8, 7.0)
            fr.part(palm, c["skin"], sh=2.0, dark=dark)
            fr.part([cuff], c["glove"], sh=1.8, dark=dark)
            return
        cen = add(wr, mul(u, 7.5 if punch else 6.5))
        fist = [ell(cen, 9.2 if punch else 8.6, 8.2, ang), ell(add(cen, rot((-2, 3), ang)), 6, 6.5, ang)]
        cuff = capsule(sub(wr, mul(u, 3.5)), add(wr, mul(u, 1.0)), 6.9, 6.9, 7.1)

        def knuckles(pen: Pen):
            for j in (-3.5, 0, 3.5):
                pen.line([add(cen, rot((3.8, j), ang)), add(cen, rot((7.6, j * 1.1), ang))], c["glove"][2], 0.8, a=170)
            pen.line([add(cen, rot((-3, 4.5), ang)), add(cen, rot((2.5, 5.2), ang))], c["glove"][2], 1.0, a=200)  # polegar
        fr.part(fist, c["glove"], sh=2.6, dark=dark, detail=knuckles)
        fr.part([cuff], (shade(c["glove"][0], 0.3), c["glove"][0], c["glove"][1]), ink=1.0, sh=1.6, dark=dark)

    def torso(self, fr: Frame, hip, shc, lean):
        c = self.c
        up = unit(sub(shc, hip))
        n = fwd(up)
        L = ln(sub(shc, hip))
        def at(x, t):                                            # x para a frente, t ao longo da coluna
            return add(add(hip, mul(n, x)), mul(up, t))
        body = catmull([at(-16, 2), at(16, 2), at(17, 0.36 * L), at(21.5, 0.72 * L), at(19, 0.97 * L), at(9, L + 3.5),
                        at(-9, L + 4), at(-20, 0.93 * L), at(-21, 0.6 * L), at(-17, 0.3 * L)], 5)
        neck = capsule(at(1, L - 4), at(3, L + 12), 7.2, 6.6)
        tm = fr.part([neck], c["skin"], sh=2.6)
        M = fr.part([body], c["skin"], sh=5.0, hl=(1.4, 4.0))
        tank = catmull([at(-17.5, 1), at(17.5, 1), at(18, 0.36 * L), at(21, 0.66 * L), at(14.5, 0.78 * L), at(10, 0.97 * L),
                        at(6, L + 3), at(2, 0.86 * L), at(-4, 0.84 * L), at(-8, L + 3.5), at(-12, L + 2), at(-15, 0.82 * L),
                        at(-21, 0.6 * L), at(-17.5, 0.3 * L)], 5)

        def folds(pen: Pen):
            pen.line([at(-6, 0.3 * L), at(4, 0.22 * L), at(12, 0.3 * L)], c["top"][2], 1.0, a=150)
            pen.line([at(-9, 0.55 * L), at(1, 0.5 * L)], c["top"][2], 0.9, a=120)
            pen.line([at(-17, 4), at(17, 4)], c["top"][2], 1.6, a=170)
        fr.part([tank], c["top"], ink=1.0, sh=5.0, hl=(1.4, 4.5), clip=M, detail=folds)

        return M

    def shorts_rear(self, fr: Frame, hipr, kneer):
        fr.part([capsule(hipr, lerp(hipr, kneer, 0.6), 12.0, 10.5)], self.c["pants"], sh=3.5, dark=0.28)

    def shorts(self, fr: Frame, hip, shc, hipf, kneef):
        c = self.c
        up = unit(sub(shc, hip))
        n = fwd(up)
        def at(x, t):
            return add(add(hip, mul(n, x)), mul(up, t))
        pelvis = catmull([at(-18, 6), at(18, 6), at(19.5, -6), at(15, -15), at(-15, -15), at(-19.5, -6)], 4)
        legf = capsule(hipf, lerp(hipf, kneef, 0.62), 12.5, 11.0)

        def trim(pen: Pen):
            pen.line([at(-18, 3), at(18, 3)], c["pants"][2], 2.2, a=200)               # cós
            e0, e1 = lerp(hipf, kneef, 0.15), lerp(hipf, kneef, 0.6)
            nn = unit(sub(kneef, hipf))
            side = (-nn[1], nn[0])
            pen.line([add(e0, mul(side, -9)), add(e1, mul(side, -8.5))], c["stripe"], 2.0, a=230)   # listra lateral
        fr.part([pelvis, legf], c["pants"], sh=4.0, hl=(1.3, 3.8), detail=trim)

    def head(self, fr: Frame, hc, tilt, face, tails):
        c = self.c
        def at(x, y):
            return add(hc, rot((x * 1.12, y * 1.12), tilt))
        # pontas da bandana caindo atrás da cabeça
        w = math.sin(tails) * 2.2
        for k, (dy, L, fall) in enumerate(((-7, 15, 9), (-5, 12, 14))):
            root = at(-12, dy)
            mid = at(-12 - L * 0.55, dy + fall * 0.45 + w * 0.5)
            tip = at(-12 - L + w * 0.3, dy + fall + w)
            back = at(-12 - L * 0.5, dy + fall * 0.45 + 3.4 + w * 0.5)
            fr.part([catmull([root, mid, tip, back, at(-11, dy + 3.8)], 4)], c["band"], ink=1.0, sh=1.4, dark=0.12 * (1 - k))
        skull = catmull([at(-12, -2), at(-10, -11), at(-2, -15.5), at(7, -13.5), at(12, -6), at(13.2, 0), at(15.2, 4),
                         at(12.6, 6.2), at(11.5, 10.5), at(6, 15), at(-1, 15), at(-6, 11), at(-11, 6)], 5)

        def features(pen: Pen):
            pen.poly(catmull([at(-13, 4), at(-13, -6), at(-4, -10), at(-2, -6), at(-6, -1.5), at(-9, 4)], 4), c["hair"][1])
            pen.line([at(10, -6.5), at(4.5, -5.5)], c["hair"][1], 1.6)                             # costeleta/franja
            ex, ey = 8.2, -1.6
            if face == "hurt":
                pen.line([at(ex - 2.6, ey - 2.2), at(ex + 1.8, ey), at(ex - 2.6, ey + 1.6)], INK_HEX, 1.3)
                pen.line([at(7.2, 8.2), at(12.4, 7.8)], INK_HEX, 2.6)
                pen.ellipse(at(10.2, 8.6), 2.4, 2.0, "#5a1a1a", tilt)
            else:
                pen.ellipse(at(ex, ey), 2.9, 2.3, "#fbf6ee", tilt)
                pen.ellipse(at(ex + 1.1, ey + 0.2), 1.45, 1.75, "#1a1410", tilt)
                pen.ellipse(at(ex + 1.5, ey - 0.6), 0.5, 0.5, "#ffffff", tilt)
                pen.line([at(ex - 3.6, ey - 3.6 - (0.8 if face == "shout" else 0)), at(ex + 3.6, ey - 3.0)], c["hair"][1], 1.8)
                if face == "shout":
                    pen.poly([at(8.2, 7.2), at(13.2, 6.8), at(12.4, 10.6), at(9.2, 10.4)], "#5a1a1a")
                    pen.line([at(8.6, 7.4), at(12.8, 7.1)], "#ffffff", 0.9)
                else:
                    pen.line([at(8.6, 8.6), at(12.6, 8.2)], shade(c["skin"][2], -0.35), 1.1)
            pen.line([at(-1.5, -1.5), at(-0.5, 3.5), at(-2.8, 5.2)], c["skin"][2], 1.2)          # orelha
            pen.line([at(4.5, 11.5), at(9.5, 13.2)], c["skin"][2], 1.0, a=150)                  # queixo
        fr.part([skull], c["skin"], ink=1.1, sh=3.6, hl=(1.2, 3.4), detail=features)
        hair = catmull([at(-13.5, 2), at(-14.5, -7), at(-12, -14), at(-6, -18.5), at(-1, -17), at(3, -20), at(7, -16.5),
                        at(11.5, -17.5), at(12.5, -12), at(14, -8), at(4, -9), at(-6, -8), at(-10, -2)], 4)

        def strands(pen: Pen):
            for a0, a1 in (((-10, -12), (-3, -16)), ((-4, -15), (4, -17.5)), ((3, -14.5), (10, -15))):
                pen.line([at(*a0), at(*a1)], c["hair"][0], 1.1, a=210)
        fr.part([hair], c["hair"], ink=1.1, sh=2.0, hl=(0.8, 2.4), detail=strands)
        band = catmull([at(-13.2, -9.5), at(-2, -12.5), at(12.6, -9.2), at(13.6, -4.6), at(-1.5, -7.6), at(-13.4, -4.2)], 4)

        def knot(pen: Pen):
            pen.line([at(-2, -10.2), at(11, -7.2)], c["band"][0], 1.0, a=200)
        fr.part([band, ell(at(-12, -6.5), 3.6, 3.6)], c["band"], ink=1.0, sh=1.6, hl=(0.8, 2.2), detail=knot)

    # --- corpo inteiro
    def draw(self, p: dict) -> Image.Image:
        p = shift_pose(p, *self.off) if self.off != (0.0, 0.0) else p
        fr = Frame()
        hip, shc = p["hip"], p["sh"]
        up = unit(sub(shc, hip))
        n = fwd(up)
        tw = p["twist"]
        sh_f = add(add(shc, mul(n, 8 - 14 * tw)), mul(up, -4))
        sh_r = add(add(shc, mul(n, -10 + 22 * tw)), mul(up, -2 + 1 * tw))
        hip_f = add(add(hip, mul(n, 6)), mul(up, 1))
        hip_r = add(add(hip, mul(n, -6)), mul(up, 0))
        if not p["rear_over"]:
            self.arm(fr, sh_r, p["hr"], p["er"], p["open_r"], 0.22)
        # calcanhar levantado: o tornozelo sobe para a ponta do pé continuar onde estava
        lift = lambda foot, fa, heel: add(foot, (0, -19 * (math.sin(math.radians(fa + heel)) - math.sin(math.radians(fa)))))
        self.leg(fr, hip_r, lift(p["fr"], p["fra"], p["heel_r"]), p["kr"], p["fra"], p["heel_r"], 0.22,
                 after=lambda k: self.shorts_rear(fr, hip_r, k))
        kf, _ = self.leg(fr, hip_f, lift(p["ff"], p["ffa"], p["heel_f"]), p["kf"], p["ffa"], p["heel_f"], 0.0)
        self.shorts(fr, hip, shc, hip_f, kf)
        self.torso(fr, hip, shc, p["lean"])
        self.head(fr, p["head"], p["tilt"], p["face"], p["tails"])
        if p["rear_over"]:                                       # guarda: punho de trás na frente do queixo
            self.arm(fr, sh_r, p["hr"], p["er"], p["open_r"], 0.18, punch=tw > 0.5)
        if p["glow"] > 0:
            g = lerp(p["hf"], p["hr"], 0.5)
            ov = Image.new("RGBA", (CW, CH), (0, 0, 0, 0))
            pen = Pen(ov)
            for r, a in ((15, 50), (11, 90), (7, 160), (4, 230)):
                pen.ellipse(g, r * p["glow"], r * p["glow"], "#b8ecff" if r < 8 else "#4ab0ff", a=a)
            fr.im.alpha_composite(ov)
        self.arm(fr, sh_f, p["hf"], p["ef"], p["open_f"], 0.0, punch=tw < 0.5 and p["face"] == "shout")
        return fr.final()


INK_HEX = "#%02x%02x%02x" % INK[:3]

# ---------------------------------------------------------------- poses
IDLE = P()
CROUCH = P(hip=(-3, -38), sh=(7, -81), head=(10, -99), hf=(47, -86), hr=(27, -101), ff=(25, -6), kf=-1,
           fr=(-36, -8), kr=-1, fra=0, heel_r=35)
GUARD = P(hip=(-3, -68), sh=(-1, -118), head=(3, -139), hf=(30, -133), hr=(12, -121), ef=1, er=1,
          ff=(15, -6), fr=(-22, -6), face="normal")


def idle(i, n=4):
    b = [0, 1.2, 2, 1.2][i]
    return P(hip=(0, -68 + b * 0.5), sh=(3, -118 + b), head=(5, -139 + b), hf=(48, -118 + b * 1.2), hr=(26, -136 + b), tails=i * 1.6)


def walk(i, back=False, n=6):
    ph = 2 * math.pi * i / n
    s = -1 if back else 1
    lift_f = max(0.0, -s * math.sin(ph))
    lift_r = max(0.0, s * math.sin(ph))
    bob = -abs(math.cos(ph)) * 1.6
    base = GUARD if back else IDLE
    lean = -3 if back else 2
    return P(hip=(0, -68 + bob), sh=(3 + lean, -118 + bob), head=(5 + lean, -139 + bob),
             hf=add(base["hf"], (lean, bob)), hr=add(base["hr"], (lean, bob)),
             ff=(17 + 11 * math.cos(ph), -6 - 9 * lift_f), fr=(-19 + 11 * math.cos(ph + math.pi), -6 - 8 * lift_r),
             heel_f=12 * lift_f, heel_r=14 * lift_r, tails=ph)


def crouch(i):
    return mix(IDLE, CROUCH, [0.55, 1.0][i])


BLOCK = P(hip=(-4, -68), sh=(-3, -117), head=(1, -137), hf=(27, -137), hr=(11, -120), ef=1, er=1,
          ff=(15, -6), fr=(-23, -6), tilt=0.06)
CBLOCK = dict(CROUCH, sh=(4, -80), head=(7, -97), hf=(30, -101), hr=(15, -86), tilt=0.06)

JUMP0 = P(hip=(0, -70), sh=(3, -121), head=(5, -142), hf=(30, -132), hr=(12, -128), ff=(9, -8), fr=(-9, -7), kf=-1, kr=-1,
          ffa=25, fra=30)
JUMP1 = P(hip=(0, -66), sh=(4, -117), head=(6, -138), hf=(34, -122), hr=(16, -124), ff=(18, -24), fr=(-12, -14), kf=-1, kr=-1,
          ffa=20, fra=35)
JUMP2 = P(hip=(0, -64), sh=(5, -114), head=(7, -135), hf=(36, -118), hr=(18, -120), ff=(14, -32), fr=(-14, -20), kf=-1, kr=-1,
          ffa=15, fra=40)

HURT = P(hip=(-5, -67), sh=(-15, -114), head=(-17, -134), tilt=-0.35, hf=(8, -98), hr=(-30, -100), ef=1, er=1, rear_over=False,
         ff=(16, -6), fr=(-24, -6), face="hurt")
CHURT = dict(CROUCH, hip=(-4, -40), sh=(-6, -80), head=(-8, -97), tilt=-0.35, hf=(10, -62), hr=(-22, -64), rear_over=False, face="hurt")

LYING = P(hip=(8, -16), sh=(-44, -22), head=(-72, -19), tilt=-1.45, hf=(-14, -5), hr=(-64, -5), ef=1, er=1, rear_over=False,
          ff=(80, -8), fr=(74, -6), kf=-1, kr=-1, ffa=-80, fra=-75, face="hurt")


def knockdown(i):
    p = mix(HURT, P(hip=(-4, -66), sh=(-20, -112), head=(-24, -131), tilt=-0.5, hf=(-2, -128), hr=(-36, -118),
                    ff=(24, -16), fr=(-6, -12), kf=-1, kr=-1, rear_over=False, face="hurt", ffa=20, fra=20), min(1, i / 1.5))
    return rotate_pose(p, -[0.0, 0.28, 0.55, 0.8][i], (0, -60))


LYING = shift_pose(LYING, 0, -4)                     # costas e braços apoiados na linha do chão


def down(i):
    if i == 0:
        q = shift_pose(LYING, 0, -10)
        return rotate_pose(q, -0.12, (8, -16))
    return LYING if i == 1 else dict(LYING, head=add(LYING["head"], (-1, -0.5)), tilt=-1.5)


# golpes: rest -> wind -> strike -> rest, distribuídos pelo frame data (startup/active/recovery)
CROUCH_SHOUT = dict(CROUCH, face="shout")
MOVES = {
    "lp": (4, 3, 7, 4, IDLE, P(hf=(28, -122), sh=(1, -118), head=(3, -139)),
           P(hip=(2, -68), sh=(8, -117), head=(10, -138), hf=(72, -116), ef=1, hr=(22, -126), face="shout", ff=(19, -6))),
    "hp": (9, 4, 16, 6, IDLE, P(hip=(-3, -68), sh=(-3, -118), head=(-1, -139), hf=(28, -128), hr=(2, -118), twist=0.0),
           P(hip=(5, -67), sh=(14, -116), head=(16, -137), twist=1.0, hr=(88, -117), er=1, hf=(26, -112), ef=1, face="shout",
             ff=(24, -6), fr=(-22, -6), heel_r=25)),
    "lk": (5, 3, 9, 5, IDLE, P(hip=(0, -70), sh=(-3, -119), head=(-1, -140), ff=(24, -40), kf=-1, ffa=-10, fr=(-14, -6)),
           P(hip=(2, -71), sh=(-8, -118), head=(-7, -139), hf=(26, -122), hr=(8, -124), ff=(74, -72), kf=-1, ffa=-8,
             fr=(-12, -6), face="shout")),
    "hk": (11, 5, 19, 6, IDLE, P(hip=(4, -72), sh=(-6, -119), head=(-4, -140), ff=(30, -58), kf=-1, ffa=-20, fr=(-12, -6),
                                  hf=(22, -120), hr=(4, -124)),
           P(hip=(14, -74), sh=(-12, -112), head=(-13, -133), hf=(12, -118), hr=(-8, -126), ff=(90, -96), kf=-1, ffa=-22,
             fr=(-12, -6), face="shout", tilt=-0.15)),
    "clp": (4, 3, 8, 4, CROUCH, dict(CROUCH, hf=(30, -86)),
            dict(CROUCH, sh=(12, -79), head=(15, -97), hf=(68, -76), face="shout")),
    "chp": (8, 4, 16, 6, CROUCH, dict(CROUCH, sh=(4, -76), head=(7, -94), hf=(26, -62), ef=1),
            dict(CROUCH, hip=(0, -44), sh=(12, -90), head=(14, -111), hf=(36, -132), ef=1, face="shout", tilt=-0.1)),
    "clk": (5, 3, 9, 5, CROUCH, dict(CROUCH, ff=(30, -14), kf=-1),
            dict(CROUCH, sh=(2, -80), head=(4, -98), ff=(76, -10), kf=-1, ffa=0, face="shout")),
    "chk": (10, 4, 22, 6, CROUCH, dict(CROUCH, hip=(-4, -34), sh=(10, -72), head=(14, -90), ff=(24, -10), fr=(-42, -10)),
            dict(CROUCH, hip=(6, -30), sh=(22, -64), head=(28, -82), hf=(44, -46), hr=(12, -10), ff=(92, -9), kf=-1,
                 ffa=-6, fr=(-44, -11), face="shout")),
    "jl": (4, 10, 6, 3, JUMP1, dict(JUMP1, ff=(28, -36)),
           dict(JUMP1, sh=(0, -117), head=(2, -138), ff=(62, -64), kf=-1, ffa=-15, face="shout")),
    "jh": (7, 8, 8, 4, JUMP1, dict(JUMP1, ff=(24, -40), sh=(0, -117)),
           dict(JUMP1, hip=(4, -68), sh=(-8, -116), head=(-8, -137), ff=(82, -64), kf=-1, ffa=-12, fr=(-6, -30),
                hf=(22, -124), face="shout")),
    "special": (12, 2, 22, 6, IDLE,
                P(hip=(-5, -66), sh=(-10, -114), head=(-6, -135), hf=(-4, -84), hr=(-12, -90), ef=1, er=1, open_f=True,
                  open_r=True, rear_over=False, ff=(18, -6), fr=(-24, -6), glow=1.25),
                P(hip=(6, -67), sh=(16, -114), head=(18, -135), hf=(72, -100), hr=(66, -93), ef=1, er=1, open_f=True,
                  open_r=True, ff=(26, -6), fr=(-22, -6), heel_r=25, face="shout")),
}


def move_frames(name):
    """Quadros que pegam algum tick ativo mostram o golpe; antes, preparação; depois, volta à base."""
    st, ac, rc, n, rest, wind, strike = MOVES[name]
    total = st + ac + rc
    kind = []
    for i in range(n):
        ticks = [t for t in range(total + 1) if min(n - 1, t * n // total) == i]   # igual ao fighterSheet.ts
        kind.append("act" if any(st < t <= st + ac for t in ticks) else "pre" if max(ticks) <= st else "post")
    npre, npost = kind.count("pre"), kind.count("post")
    out, jp, jq = [], 0, 0
    for k in kind:
        if k == "pre":
            jp += 1
            out.append(mix(rest, wind, jp / npre))
        elif k == "act":
            out.append(strike)
        else:
            jq += 1
            out.append(mix(strike, rest, jq / (npost + 1)))
    return out


def anims():
    return {
        "idle": [idle(i) for i in range(4)],
        "walk": [walk(i) for i in range(6)],
        "walkBack": [walk(i, back=True) for i in range(6)],
        "jump": [JUMP0, JUMP1, JUMP2],
        "crouch": [crouch(0), crouch(1)],
        "block": [mix(IDLE, BLOCK, 0.6), BLOCK],
        "crouchBlock": [mix(CROUCH, CBLOCK, 0.6), CBLOCK],
        "hurt": [HURT, HURT, mix(HURT, IDLE, 0.45)],
        "crouchHurt": [CHURT, mix(CHURT, CROUCH, 0.45)],
        "knockdown": [knockdown(i) for i in range(4)],
        "down": [down(i) for i in range(3)],
        **{m: move_frames(m) for m in MOVES},
    }


FPS = "idle=6,walk=10,walkBack=10,jump=8,crouch=20,block=20,crouchBlock=20,hurt=10,crouchHurt=10,knockdown=8,down=8"


# ---------------------------------------------------------------- saída
def opaque_bbox(img, thr=16):
    return img.getchannel("A").point(lambda v: 255 if v > thr else 0).getbbox()


def foot_of(img):
    """Mesmo critério do art_pipeline.py (centro da faixa mais baixa, linha de base)."""
    bb = opaque_bbox(img)
    band = max(2, round((bb[3] - bb[1]) * 0.04))
    low = opaque_bbox(img.crop((0, bb[3] - band, img.width, bb[3])))
    return ((low[0] + low[2]) / 2 if low else (bb[0] + bb[2]) / 2), float(bb[3]), bb[1]


def build(slot: str) -> None:
    pal = PAL[slot]
    # 1) mede onde o art_pipeline vai pôr a âncora no idle e desloca tudo para ela cair na origem
    ox, oy = -X0 * PPU, -Y0 * PPU
    probe = [Body(pal).draw(p) for p in anims()["idle"]]
    feet = [foot_of(im) for im in probe]
    fx = statistics.median(f[0] for f in feet)
    fy = max(f[1] for f in feet)
    off = ((ox - fx) / PPU, (oy - fy) / PPU)
    body = Body(pal, off)
    root = OUT / slot
    shutil.rmtree(root, ignore_errors=True)
    heights = []
    for name, poses in anims().items():
        (root / name).mkdir(parents=True, exist_ok=True)
        for i, p in enumerate(poses):
            im = body.draw(p)
            im.save(root / name / f"{i + 1:02d}.png")
            if name == "idle":
                f = foot_of(im)
                heights.append(f[1] - f[2])
    h = statistics.median(heights) / PPU
    print(f"{slot}: {sum(len(v) for v in anims().values())} quadros em {root} (ajuste de âncora {off[0]:+.2f},{off[1]:+.2f})")
    print(f"  uv run tools/art_pipeline/art_pipeline.py fighter {slot} {root.relative_to(Path.cwd()) if root.is_relative_to(Path.cwd()) else root}"
          f" --align canvas --keep-size --height {h:.3f} --fps {FPS}")


if __name__ == "__main__":
    for s in (sys.argv[1:] or ["p1", "p2"]):
        build(s)
