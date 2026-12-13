"""Pessoas no traço ilustrado (plateia, banhistas, músicos), compartilhadas pelos geradores de cenário.

`person(art, x, base, h, seed, pose, look)` desenha de frente, pés em `base`, altura `h` em unidades de mundo.
Poses: stand, cheer, wave, clap, sit. `look` sobrescreve: skin, hair, top, bottom, hat (None/cap/straw),
long, swim, pants, suit (paletó escuro + gravata `tie`), shades.
"""
from __future__ import annotations

import math
import random

from _illus import Art, Sprite, shade

SHADE = "#1a1426"


def oval(sp: Sprite, cx: float, cy: float, a: float, b: float, ang: float, col: str, n: int = 20) -> None:
    """Elipse girada: `a` ao longo do ângulo `ang`, `b` na transversal."""
    ca, sa = math.cos(ang), math.sin(ang)
    sp.poly([(cx + a * math.cos(t) * ca - b * math.sin(t) * sa, cy + a * math.cos(t) * sa + b * math.sin(t) * ca)
             for t in (2 * math.pi * k / n for k in range(n))], col)


def hand(sp: Sprite, sx: float, sy: float, ex: float, ey: float, body_x: float, lw: float, skin: str, kind: str) -> None:
    """Mão compacta no fim do antebraço: pouco maior que o punho, levemente alongada na direção do braço
    (aplaudindo: apontada para cima), com contorno discreto igual ao do braço."""
    dx, dy = ex - sx, ey - sy
    ln = math.hypot(dx, dy) or 1
    ux, uy = dx / ln, dy / ln
    if kind == "clap":
        ux, uy = ux * 0.3, -0.95
        ln2 = math.hypot(ux, uy)
        ux, uy = ux / ln2, uy / ln2
    a, b = lw * 0.5, lw * 0.42
    cx, cy = ex + ux * lw * 0.16, ey + uy * lw * 0.16
    ang = math.atan2(uy, ux)
    oval(sp, cx, cy, a + lw * 0.1, b + lw * 0.1, ang, shade(skin, -0.3))
    oval(sp, cx, cy, a, b, ang, skin)


def right_shade(sp: Sprite, x0: float, x1: float, y0: float, y1: float, a: int = 60) -> None:
    """Luz vinda da esquerda: escurece o lado direito da forma inteira."""
    sp.clip(lambda t: t.poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)], SHADE, a))

SKINS = ["#f1c9a5", "#e0ad85", "#c98b5e", "#a8683c", "#7a4a2a", "#5a3620"]
HAIRS = ["#1a1410", "#3a2416", "#6a4a2a", "#c9a050", "#141414", "#5a2a14"]
CLOTH = ["#e03a3a", "#f0c020", "#2a9ad8", "#f8f8f8", "#3ac060", "#f07a30", "#7a4ad0", "#ff6f9a"]


def person(art: Art, x: float, base: float, h: float, seed: int, pose: str = "stand", look: dict | None = None) -> None:
    rnd = random.Random(seed)
    lk = {"skin": rnd.choice(SKINS), "hair": rnd.choice(HAIRS), "top": rnd.choice(CLOTH), "bottom": rnd.choice(["#2a4a8a", "#e8e0c8", "#1f6a4a", "#303040", "#d04a3a"]),
          "hat": rnd.choice([None, None, "cap", "straw", None]), "long": rnd.random() < 0.4, "swim": rnd.random() < 0.25, "pants": False,
          "suit": False, "tie": "#c0392b", "shades": False}
    lk.update(look or {})
    if lk["suit"]:
        lk.update(swim=False, pants=True, long=lk["long"] and False)
    sp = art.sprite(x - h * 0.55, base - h * 1.28, h * 1.1, h * 1.34)   # folga: mãos erguidas (~1,17h) e contorno
    hr = h * 0.105
    sit = pose == "sit"
    hip = base - (h * 0.3 if sit else h * 0.47)
    sho = hip - h * 0.31
    head_y = sho - hr * 1.05
    skin, top, bot = lk["skin"], lk["top"], lk["bottom"]
    lw = h * 0.085
    if lk["long"]:
        sp.poly([(x - hr * 1.05, head_y - hr * 0.2), (x + hr * 1.05, head_y - hr * 0.2), (x + hr * 1.2, head_y + hr * 1.9), (x - hr * 1.2, head_y + hr * 1.9)], lk["hair"])
    # pernas
    if sit:
        for s in (-1, 1):
            sp.line([(x + s * h * 0.07, hip), (x + s * h * 0.09, hip + h * 0.05)], bot if not lk["swim"] else skin, lw * 1.25)
            sp.line([(x + s * h * 0.09, hip + h * 0.06), (x + s * h * 0.1, base - lw * 0.4)], skin, lw)
            sp.ellipse(x + s * h * 0.11, base - lw * 0.3, lw * 0.75, lw * 0.4, "#3a2a20")
    else:
        for s in (-1, 1):
            sp.line([(x + s * h * 0.055, hip), (x + s * h * 0.075, base - lw * 0.45)], bot if lk["pants"] else skin, lw * (1.25 if lk["pants"] else 1))
            sp.ellipse(x + s * h * 0.085, base - lw * 0.35, lw * 0.8, lw * 0.42, rnd.choice(["#3a2a20", "#e8e0d0", "#2a6ac8"]))
        if not lk["swim"]:
            sp.poly([(x - h * 0.13, hip - h * 0.02), (x + h * 0.13, hip - h * 0.02), (x + h * 0.14, hip + h * 0.15), (x + h * 0.01, hip + h * 0.15), (x, hip + h * 0.06), (x - h * 0.01, hip + h * 0.15), (x - h * 0.14, hip + h * 0.15)], bot)
    if lk["swim"]:
        sp.poly([(x - h * 0.13, hip - h * 0.02), (x + h * 0.13, hip - h * 0.02), (x + h * 0.1, hip + h * 0.06), (x - h * 0.1, hip + h * 0.06)], top)
    # braços: (ombro x, ombro y, mão x, mão y) em frações de h; desenhados depois do tronco
    arms = {"stand": [(-0.2, 0.0, -0.23, 0.29), (0.2, 0.0, 0.23, 0.29)],
            "cheer": [(-0.2, 0.0, -0.3, -0.33), (0.2, 0.0, 0.31, -0.3)],
            "wave": [(-0.2, 0.0, -0.23, 0.29), (0.2, 0.0, 0.33, -0.28)],
            "clap": [(-0.2, 0.0, -0.03, 0.12), (0.2, 0.0, 0.03, 0.12)],
            "sit": [(-0.2, 0.0, -0.16, 0.24), (0.2, 0.0, 0.16, 0.24)]}[pose if pose in ("stand", "cheer", "wave", "clap", "sit") else "stand"]
    # tronco
    torso = [(x - h * 0.15, sho), (x + h * 0.15, sho), (x + h * 0.13, hip + h * 0.01), (x - h * 0.13, hip + h * 0.01)]
    if lk["swim"]:
        sp.poly(torso, skin)
        if lk["long"]:
            sp.poly([(x - h * 0.12, sho + h * 0.07), (x + h * 0.12, sho + h * 0.07), (x + h * 0.11, sho + h * 0.13), (x - h * 0.11, sho + h * 0.13)], top)
    else:
        sp.poly(torso, top)
        if lk["suit"]:
            sp.poly([(x - hr * 0.55, sho - 0.1), (x + hr * 0.55, sho - 0.1), (x + hr * 0.15, hip - h * 0.04), (x - hr * 0.15, hip - h * 0.04)], "#f4f4f0")
            sp.poly([(x - hr * 0.2, sho + hr * 0.2), (x + hr * 0.2, sho + hr * 0.2), (x + hr * 0.28, sho + h * 0.2), (x, sho + h * 0.24), (x - hr * 0.28, sho + h * 0.2)], lk["tie"])
            for s in (-1, 1):                                                                             # lapelas
                sp.poly([(x + s * hr * 0.55, sho - 0.1), (x + s * hr * 0.95, sho + h * 0.02), (x + s * hr * 0.2, sho + h * 0.2)], shade(top, 0.12))
        else:
            sp.poly([(x - hr * 0.5, sho - 0.1), (x + hr * 0.5, sho - 0.1), (x, sho + hr * 0.7)], skin)      # gola em V
    # braços por cima do tronco (palmas/gestos à frente do corpo ficam visíveis), ligados ombro -> mão
    for sx, sy, ex, ey in arms:
        sx0, sy0 = x + sx * h * 0.6, sho + sy * h + lw * 0.6
        ex0, ey0 = x + ex * h, sho + ey * h
        sp.line([(sx0, sy0), (ex0, ey0)], shade(skin, -0.3), lw * 1.15)                           # contorno do braço
        sp.line([(sx0, sy0), (ex0, ey0)], skin, lw * 0.9)
        if not lk["swim"]:                                                                            # manga
            sp.line([(sx0, sy0), (sx0 + (ex0 - sx0) * 0.3, sy0 + (ey0 - sy0) * 0.3)], top, lw * 1.2)
        kind = "clap" if pose == "clap" else "open" if ey < 0 else "rest"
        hand(sp, sx0, sy0, ex0, ey0, x, lw, skin, kind)
    # cabeça
    sp.rect(x - hr * 0.32, sho - hr * 0.45, x + hr * 0.32, sho + 0.2, skin)                                 # pescoço
    sp.ellipse(x, head_y, hr * 0.92, hr, skin)
    sp.ellipse(x, head_y - hr * 0.45, hr * 0.96, hr * 0.62, lk["hair"])                                    # cabelo
    sp.clip(lambda t: t.ellipse(x, head_y + hr * 0.35, hr * 0.8, hr * 0.72, skin))                         # rosto
    eye_y = head_y + hr * 0.12
    for s in (-1, 1):
        sp.ellipse(x + s * hr * 0.36, eye_y, hr * 0.11, hr * 0.15, "#1a1410")
        sp.line([(x + s * hr * 0.52, eye_y - hr * 0.3), (x + s * hr * 0.2, eye_y - hr * 0.34)], lk["hair"], hr * 0.09)  # sobrancelha
    if lk["shades"]:
        sp.rect(x - hr * 0.62, eye_y - hr * 0.2, x + hr * 0.62, eye_y + hr * 0.2, "#101418", r=hr * 0.12)
        sp.rect(x - hr * 0.5, eye_y - hr * 0.14, x - hr * 0.2, eye_y - hr * 0.04, "#5a6a80")
    if pose in ("cheer", "wave"):
        sp.ellipse(x, head_y + hr * 0.55, hr * 0.22, hr * 0.17, "#7a1e1e")                                 # boca aberta
    else:
        sp.arc(x, head_y + hr * 0.38, hr * 0.3, hr * 0.22, 20, 160, "#7a2a1e", hr * 0.09)                   # sorriso
    sp.ellipse(x - hr * 0.5, head_y + hr * 0.45, hr * 0.16, hr * 0.09, "#ff8a7a", 110)
    sp.ellipse(x + hr * 0.5, head_y + hr * 0.45, hr * 0.16, hr * 0.09, "#ff8a7a", 110)
    if lk["hat"] == "cap":
        c = rnd.choice(["#e03a3a", "#2a9ad8", "#f0c020", "#202020"])
        sp.ellipse(x, head_y - hr * 0.55, hr * 0.98, hr * 0.55, c)
        sp.poly([(x - hr * 0.2, head_y - hr * 0.32), (x + hr * 1.5, head_y - hr * 0.3), (x + hr * 1.4, head_y - hr * 0.12), (x - hr * 0.2, head_y - hr * 0.14)], shade(c, -0.25))
    elif lk["hat"] == "straw":
        sp.ellipse(x, head_y - hr * 0.42, hr * 1.7, hr * 0.32, "#e8c878")
        sp.ellipse(x, head_y - hr * 0.75, hr * 0.85, hr * 0.5, "#f0d488")
        sp.rect(x - hr * 0.85, head_y - hr * 0.62, x + hr * 0.85, head_y - hr * 0.42, "#c0392b")
    right_shade(sp, x + h * 0.04, x + h * 0.5, base - h * 1.2, base + 1, 55)
    sp.ink(0.45)
    art.soft_shadow(x + 1.5, base, h * 0.2, 1.1, a=70, blur=0.7)
    art.put(sp)
