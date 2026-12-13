# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10"]
# ///
"""Pipeline offline de arte do Fúria Tropical: gera arquivos prontos para `art/`.

Comandos:
  layers                         lista as camadas de cenário e seus tamanhos
  template <stage> <layer>       PNG-guia transparente com horizonte/chão/arena marcados
  stage <stage> <layer> <img>    ajusta uma imagem para art/stages/<stage>/<layer>.<ext>
  fighter <slot> <pasta>         monta art/fighters/<slot>/sheet.png + sheet.json a partir de quadros avulsos
  check                          valida tudo o que está em art/

Contratos espelhados de art/README.md e src/render/fighterSheet.ts.
"""
from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from pathlib import Path

try:
    from PIL import Image, ImageDraw
except ImportError:  # pragma: no cover
    sys.exit("Pillow não está instalado. Use `uv run tools/art_pipeline/art_pipeline.py ...` ou `pip install pillow`.")

ROOT = Path(__file__).resolve().parents[2]
EXTS = (".png", ".webp", ".jpg", ".jpeg")
FLOOR_Y = 460
ARENA = (0, 1600)
STANDING_HEIGHT = 165  # unidades de mundo de um lutador em pé (procedural mede ~162)

# chave -> (x, y, w, h) em unidades de mundo (src/stages/*/index.ts via bindStageArt)
LAYERS: dict[str, tuple[int, int, int, int]] = {
    "rio/sky": (-300, -702, 2202, 1035), "rio/far": (-300, 150, 2202, 249),
    "rio/props": (-300, 291, 2202, 156), "rio/ground": (-300, 381, 2202, 267),
    "saopaulo/sky": (-300, -702, 2202, 1047), "saopaulo/skylineFar": (-300, 93, 2202, 261),
    "saopaulo/skylineNear": (-300, 120, 2202, 231), "saopaulo/river": (-300, 333, 2202, 48),
    "saopaulo/bridge": (-300, 78, 2202, 306), "saopaulo/road": (-300, 366, 2202, 282),
    "saopaulo/props": (-300, 219, 2202, 267),
    "brasilia/sky": (-300, -702, 2202, 1095), "brasilia/horizon": (-300, 222, 2202, 177),
    "brasilia/congress": (-300, 99, 2202, 303), "brasilia/ground": (-300, 378, 2202, 270),
    "brasilia/palace": (0, 318, 510, 123),
    "paraiba/sky": (-300, -702, 2202, 1002), "paraiba/sea": (-300, 267, 2202, 126),
    "paraiba/sand": (-300, 387, 2202, 261), "paraiba/barraca": (246, 297, 168, 135),
    "paraiba/trunks": (-300, 99, 2202, 330), "paraiba/bunting": (-300, 135, 2202, 297),
}
# linhas de encaixe (y de mundo) de cada cenário: src/stages/<stage>/paint.ts
GUIDES: dict[str, dict[str, int]] = {
    "rio": {"horizonte": 330, "areia": 390, "calçadão": 429},
    "saopaulo": {"rio": 339, "pista": 375, "calçada": 435},
    "brasilia": {"gramado": 384, "praça": 423},
    "paraiba": {"mar": 300, "areia": 390},
}

ANIMS = ["idle", "walk", "walkBack", "jump", "crouch", "block", "crouchBlock", "hurt", "crouchHurt",
         "knockdown", "down", "lp", "hp", "lk", "hk", "clp", "chp", "clk", "chk", "jl", "jh", "special", "super"]
ANIM_BY_LOWER = {a.lower(): a for a in ANIMS}
DEFAULT_FPS = {"idle": 8, "walk": 12, "walkBack": 12}
SLOTS = ("p1", "p2", "shared")
MAX_SIDE = 16384


def fail(msg: str) -> None:
    sys.exit(f"ERRO: {msg}")


def warn(msg: str) -> None:
    print(f"AVISO: {msg}")


def natural_key(p: Path) -> list:
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r"(\d+)", p.stem)]


def layer_key(stage: str, layer: str) -> str:
    key = f"{stage}/{layer}"
    if key not in LAYERS:
        options = ", ".join(k.split("/")[1] for k in LAYERS if k.startswith(stage + "/")) or "nenhuma (cenário inválido)"
        fail(f"camada '{key}' não existe. Camadas de '{stage}': {options}")
    return key


def save_image(img: Image.Image, base: Path, fmt: str, quality: int) -> Path:
    """Grava em base.<fmt> e apaga variantes com outra extensão (o jogo prefere .png e ignoraria a nova)."""
    base.parent.mkdir(parents=True, exist_ok=True)
    out = base.with_suffix("." + fmt)
    for ext in EXTS:
        old = base.with_suffix(ext)
        if old != out and old.exists():
            old.unlink()
            print(f"removido {old.relative_to(ROOT) if old.is_relative_to(ROOT) else old} (substituído por .{fmt})")
    if fmt == "png":
        img.save(out, optimize=True)
    elif fmt == "webp":
        img.save(out, quality=quality, method=6, alpha_quality=100)
    else:
        img.convert("RGB").save(out, quality=quality, optimize=True)
    return out


# ---------------------------------------------------------------- cenários

def cmd_layers(_: argparse.Namespace) -> None:
    print(f"{'chave':24} {'origem (x,y)':>14} {'mundo w x h':>12} {'2x (px)':>12}")
    for k, (x, y, w, h) in LAYERS.items():
        print(f"{k:24} {f'{x},{y}':>14} {f'{w}x{h}':>12} {f'{w*2}x{h*2}':>12}")


def guide_rows(key: str, res: float) -> dict[str, float]:
    """Linhas de encaixe que caem dentro da camada, em pixels da imagem final."""
    x, y, w, h = LAYERS[key]
    lines = dict(GUIDES.get(key.split("/")[0], {}), chão=FLOOR_Y)
    return {n: (v - y) * res for n, v in lines.items() if y <= v <= y + h}


def cmd_template(a: argparse.Namespace) -> None:
    key = layer_key(a.stage, a.layer)
    x, y, w, h = LAYERS[key]
    W, H = round(w * a.res), round(h * a.res)
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rectangle([0, 0, W - 1, H - 1], outline=(255, 255, 255, 200), width=2)
    for name, py in guide_rows(key, a.res).items():
        d.line([0, py, W, py], fill=(255, 40, 40, 230), width=2)
        d.text((8, max(0, py - 14)), f"{name} (y={round(py)}px)", fill=(255, 40, 40, 255))
    for ax in ARENA:  # limites da arena (em parallax 1; camadas com parallax deslizam em relação a eles)
        px = (ax - x) * a.res
        if 0 <= px <= W:
            d.line([px, 0, px, H], fill=(40, 160, 255, 200), width=2)
            d.text((px + 6, 6), f"arena x={ax}", fill=(40, 160, 255, 255))
    out = Path(a.out or f"template_{a.stage}_{a.layer}.png")
    img.save(out)
    print(f"guia {W}x{H} gravado em {out}")


def fit_image(src: Image.Image, W: int, H: int, fit: str, valign: str, halign: str, resample: int) -> Image.Image:
    sw, sh = src.size
    if fit == "stretch":
        return src.resize((W, H), resample)
    if fit == "exact":
        drift = abs((sw / sh) / (W / H) - 1)
        if drift > 0.015:
            fail(f"proporção da imagem ({sw}x{sh}) difere {drift:.1%} da camada ({W}x{H}). "
                 "Use --fit width (encaixa pela largura, alinhando embaixo), cover, contain ou stretch.")
        return src.resize((W, H), resample)
    k = {"width": W / sw, "cover": max(W / sw, H / sh), "contain": min(W / sw, H / sh)}[fit]
    scaled = src.resize((max(1, round(sw * k)), max(1, round(sh * k))), resample)
    out = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ox = {"left": 0, "center": (W - scaled.width) // 2, "right": W - scaled.width}[halign]
    oy = {"top": 0, "center": (H - scaled.height) // 2, "bottom": H - scaled.height}[valign]
    out.paste(scaled, (ox, oy), scaled)
    return out


def cmd_stage(a: argparse.Namespace) -> None:
    key = layer_key(a.stage, a.layer)
    _, _, w, h = LAYERS[key]
    W, H = round(w * a.res), round(h * a.res)
    if max(W, H) > MAX_SIDE:
        fail(f"{W}x{H} passa de {MAX_SIDE}px; use --res menor.")
    src = Image.open(a.image).convert("RGBA")
    resample = Image.NEAREST if a.pixel_art else Image.LANCZOS
    img = fit_image(src, W, H, a.fit, a.valign, a.halign, resample)
    is_sky = key.endswith("/sky")
    if is_sky:
        img = img.convert("RGB").convert("RGBA")  # céu é fundo: opaco
    elif img.getchannel("A").getextrema()[0] == 255:
        warn(f"{key} não tem nenhum pixel transparente: vai cobrir tudo o que fica atrás dela (céu/camadas anteriores).")
    fmt = a.format or ("webp" if is_sky else "png")
    out = save_image(img, ROOT / a.art_root / "stages" / key, fmt, a.quality)
    print(f"{key}: {src.width}x{src.height} -> {W}x{H} ({a.fit}) em {out}")
    for name, py in guide_rows(key, a.res).items():
        print(f"  linha '{name}' deve estar em y={round(py)}px na imagem final")


# ---------------------------------------------------------------- lutadores

def find_frames(folder: Path) -> dict[str, list[Path]]:
    """Subpastas por animação (idle/001.png) ou arquivos soltos (idle_01.png, lp-2.png)."""
    found: dict[str, list[Path]] = {}
    unknown: list[str] = []
    for p in sorted(folder.iterdir()):
        if p.is_dir():
            anim = ANIM_BY_LOWER.get(p.name.lower())
            files = sorted((f for f in p.iterdir() if f.suffix.lower() in EXTS), key=natural_key)
            if anim and files:
                found.setdefault(anim, []).extend(files)
            elif not anim:
                unknown.append(p.name + "/")
        elif p.suffix.lower() in EXTS:
            m = re.match(r"^(.*?)[ _\-]?(\d+)?$", p.stem)
            anim = ANIM_BY_LOWER.get(m.group(1).lower()) if m else None
            if anim:
                found.setdefault(anim, []).append(p)
            else:
                unknown.append(p.name)
    for anim in found:
        found[anim].sort(key=natural_key)
    if unknown:
        warn("ignorados (nome não é animação do jogo): " + ", ".join(unknown[:12]) + (" ..." if len(unknown) > 12 else ""))
    return {a: found[a] for a in ANIMS if a in found}


class BgRemover:
    """rembg (GPU CUDA se o onnxruntime-gpu oferecer, senão CPU); sem rembg, recorta a cor dos cantos."""

    def __init__(self, force_cpu: bool, model: str, tolerance: int):
        self.tolerance = tolerance
        self.session = None
        self.remove = None
        try:
            from rembg import new_session, remove  # type: ignore
        except ImportError:
            warn("rembg não está instalado: o fundo será removido pela COR DOS CANTOS (funciona com fundo liso/chroma key). "
                 "Para recorte por IA: `uv run --with rembg tools/art_pipeline/art_pipeline.py ...` "
                 "(ou --with \"rembg[gpu]\" para CUDA). Veja tools/art_pipeline/README.md.")
            return
        providers = ["CPUExecutionProvider"]
        try:
            import onnxruntime as ort  # type: ignore
            if not force_cpu and "CUDAExecutionProvider" in ort.get_available_providers():
                providers = ["CUDAExecutionProvider", "CPUExecutionProvider"]
        except ImportError:
            pass
        try:
            self.session = new_session(model, providers=providers)
        except Exception as e:  # CUDA presente mas quebrado (driver/cuDNN): cai para CPU
            if providers[0] != "CPUExecutionProvider":
                warn(f"GPU indisponível para o rembg ({e.__class__.__name__}); usando CPU.")
            self.session = new_session(model, providers=["CPUExecutionProvider"])
        self.remove = remove
        print(f"rembg: modelo {model} em {'GPU (CUDA)' if providers[0].startswith('CUDA') else 'CPU'}")

    def __call__(self, img: Image.Image) -> Image.Image:
        if self.remove:
            return self.remove(img, session=self.session).convert("RGBA")
        return corner_key(img, self.tolerance)


def corner_key(img: Image.Image, tol: int) -> Image.Image:
    """Torna transparente a cor predominante dos 4 cantos (com tolerância), só se o quadro ainda for opaco."""
    img = img.convert("RGBA")
    if img.getchannel("A").getextrema()[0] < 255:
        return img
    w, h = img.size
    corners = [img.getpixel(p)[:3] for p in ((0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1))]
    key = max(set(corners), key=corners.count)
    px = img.load()
    for yy in range(h):
        for xx in range(w):
            r, g, b, _ = px[xx, yy]
            if abs(r - key[0]) <= tol and abs(g - key[1]) <= tol and abs(b - key[2]) <= tol:
                px[xx, yy] = (0, 0, 0, 0)
    return img


def opaque_bbox(img: Image.Image, thr: int = 16):
    return img.getchannel("A").point(lambda v: 255 if v > thr else 0).getbbox()


def foot_of(img: Image.Image) -> tuple[float, float] | None:
    """Centro horizontal da faixa mais baixa de pixels opacos e a linha de base."""
    bb = opaque_bbox(img)
    if not bb:
        return None
    band = max(2, round((bb[3] - bb[1]) * 0.04))
    low = opaque_bbox(img.crop((0, bb[3] - band, img.width, bb[3])))
    cx = (low[0] + low[2]) / 2 if low else (bb[0] + bb[2]) / 2
    return cx, float(bb[3])


def cmd_fighter(a: argparse.Namespace) -> None:
    if a.slot not in SLOTS:
        fail(f"slot deve ser um de {', '.join(SLOTS)}")
    folder = Path(a.frames)
    if not folder.is_dir():
        fail(f"pasta de quadros não encontrada: {folder}")
    groups = find_frames(folder)
    if not groups:
        fail("nenhum quadro reconhecido. Use subpastas idle/, walk/, lp/... ou arquivos idle_01.png, lp_02.png...")
    remover = BgRemover(a.cpu, a.model, a.tolerance) if a.remove_bg else None

    frames: dict[str, list[Image.Image]] = {}
    for anim, paths in groups.items():
        imgs = []
        for p in paths:
            im = Image.open(p).convert("RGBA")
            if remover:
                im = remover(im)
            if not opaque_bbox(im):
                fail(f"{p} ficou totalmente transparente (fundo removido demais? ajuste --tolerance).")
            imgs.append(im)
        frames[anim] = imgs

    # alinhamento: 'canvas' = todos os quadros exportados na mesma tela (pés no mesmo lugar); 'auto' = pés de cada quadro
    sizes = {im.size for imgs in frames.values() for im in imgs}
    align = a.align if a.align != "detect" else ("canvas" if len(sizes) == 1 else "auto")
    ref = frames.get("idle") or next(iter(frames.values()))
    ref_feet = [foot_of(im) for im in ref]
    if align == "canvas":
        fx = statistics.median(f[0] for f in ref_feet)
        fy = max(f[1] for f in ref_feet)  # linha do chão = base dos pés em pé (pulos/quedas desenhados no lugar)
        feet = {anim: [(fx, fy)] * len(imgs) for anim, imgs in frames.items()}
    else:
        feet = {anim: [foot_of(im) for im in imgs] for anim, imgs in frames.items()}

    # escala: altura do lutador em pé (quadros de idle) -> STANDING_HEIGHT unidades de mundo
    heights = [ff[1] - opaque_bbox(im)[1] for im, ff in zip(ref, ref_feet)]
    src_h = statistics.median(heights)
    if "idle" not in frames:
        warn(f"sem quadros de 'idle': altura de referência estimada por '{next(iter(frames))}'. Confira --height.")
    if a.keep_size:
        k, scale = 1.0, a.height / src_h
    else:
        k, scale = (a.height * a.ppu) / src_h, 1 / a.ppu
    resample = Image.NEAREST if a.pixel_art else Image.LANCZOS

    placed: dict[str, list[tuple[Image.Image, float, float]]] = {}
    left = right = up = down = 0.0
    for anim, imgs in frames.items():
        row = []
        for im, (fx, fy) in zip(imgs, feet[anim]):
            if k != 1:
                im = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), resample)
                fx, fy = fx * k, fy * k
            bb = opaque_bbox(im)
            im = im.crop(bb)
            fx, fy = fx - bb[0], fy - bb[1]
            left, right = max(left, fx), max(right, im.width - fx)
            up, down = max(up, fy), max(down, im.height - fy)
            row.append((im, fx, fy))
        placed[anim] = row

    pad = a.pad
    fw, fh = int(left + right) + 2 * pad + 1, int(up + down) + 2 * pad + 1
    ax, ay = int(left) + pad, int(up) + pad
    cols = max(len(r) for r in placed.values())
    sheet_w, sheet_h = fw * cols, fh * len(placed)
    if max(sheet_w, sheet_h) > MAX_SIDE:
        fail(f"sheet {sheet_w}x{sheet_h} passa de {MAX_SIDE}px: use --ppu menor (ex.: 1.5).")
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (0, 0, 0, 0))
    meta = {"image": "sheet.png", "frameWidth": fw, "frameHeight": fh, "anchorX": ax, "anchorY": ay,
            "scale": round(scale, 5), "facing": a.facing, "smoothing": not a.pixel_art, "animations": {}}
    fps = dict(DEFAULT_FPS)
    for item in filter(None, (a.fps or "").split(",")):
        name, _, val = item.partition("=")
        if ANIM_BY_LOWER.get(name.strip().lower()) is None or not val.strip().replace(".", "", 1).isdigit():
            fail(f"--fps inválido: '{item}' (formato idle=8,walk=12)")
        fps[ANIM_BY_LOWER[name.strip().lower()]] = float(val) if "." in val else int(val)
    for row_i, (anim, row) in enumerate(placed.items()):
        for col, (im, fx, fy) in enumerate(row):
            sheet.paste(im, (col * fw + round(ax - fx), row_i * fh + round(ay - fy)), im)
        entry = {"row": row_i, "frames": len(row)}
        if anim in fps:
            entry["fps"] = fps[anim]
        meta["animations"][anim] = entry

    out_dir = ROOT / a.art_root / "fighters" / a.slot
    out_dir.mkdir(parents=True, exist_ok=True)
    img_out = save_image(sheet, out_dir / "sheet", a.format, a.quality)
    meta["image"] = img_out.name
    (out_dir / "sheet.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    missing = [n for n in ANIMS if n not in placed]
    print(f"{a.slot}: {sum(len(r) for r in placed.values())} quadros em {len(placed)} animações, "
          f"quadro {fw}x{fh}, âncora ({ax},{ay}), scale {meta['scale']} ({align}) -> {out_dir}")
    print(f"  altura em pé: {src_h:.0f}px na origem -> {src_h * k:.0f}px no sheet = {src_h * k * scale:.0f} unidades")
    if missing:
        print("  sem arte (usam o procedural): " + ", ".join(missing))


# ---------------------------------------------------------------- validação

def cmd_check(a: argparse.Namespace) -> None:
    art = ROOT / a.art_root
    errors = 0

    def err(msg: str) -> None:
        nonlocal errors
        errors += 1
        print(f"ERRO: {msg}")

    stages = art / "stages"
    for f in sorted(stages.rglob("*")) if stages.exists() else []:
        if not f.is_file():
            continue
        key = f.relative_to(stages).with_suffix("").as_posix()
        if f.suffix.lower() not in EXTS:
            continue
        if key not in LAYERS:
            err(f"stages/{f.relative_to(stages).as_posix()}: camada desconhecida (o jogo ignora)")
            continue
        _, _, w, h = LAYERS[key]
        with Image.open(f) as im:
            drift = abs((im.width / im.height) / (w / h) - 1)
            res = im.width / w
            status = "ok" if drift <= 0.015 else f"PROPORÇÃO errada ({drift:.1%})"
            if drift > 0.015:
                errors += 1
            print(f"stages/{key}{f.suffix}: {im.width}x{im.height} = {res:.2f}x  {status}")
            if res < 1:
                warn(f"{key} abaixo de 1x: vai ficar borrada em Full HD")
        twins = [e for e in EXTS if e != f.suffix.lower() and f.with_suffix(e).exists()]
        if twins:
            warn(f"{key} existe em mais de um formato ({f.suffix}, {', '.join(twins)}); o jogo usa .png > .webp > .jpg")

    for slot_dir in sorted((art / "fighters").iterdir()) if (art / "fighters").exists() else []:
        if not slot_dir.is_dir():
            continue
        tag = f"fighters/{slot_dir.name}"
        if slot_dir.name not in SLOTS:
            err(f"{tag}: pasta desconhecida (use p1, p2 ou shared)")
            continue
        meta_file = slot_dir / "sheet.json"
        if not meta_file.exists():
            err(f"{tag}: falta sheet.json")
            continue
        try:
            meta = json.loads(meta_file.read_text(encoding="utf-8"))
        except json.JSONDecodeError as e:
            err(f"{tag}/sheet.json inválido: {e} (isso também quebra o build)")
            continue
        need = ("frameWidth", "frameHeight", "anchorX", "anchorY", "animations")
        if any(not isinstance(meta.get(k), (int, float, dict)) for k in need):
            err(f"{tag}/sheet.json precisa de {', '.join(need)}")
            continue
        img_file = slot_dir / meta.get("image", "sheet.png")
        if not img_file.exists():
            err(f"{tag}: imagem {img_file.name} não encontrada")
            continue
        with Image.open(img_file) as im:
            W, H = im.size
        fw, fh = meta["frameWidth"], meta["frameHeight"]
        for name, an in meta["animations"].items():
            if name not in ANIMS:
                err(f"{tag}: animação '{name}' não existe no jogo (válidas: {', '.join(ANIMS)})")
            elif (an.get("row", -1) + 1) * fh > H or an.get("frames", 0) * fw > W or an.get("frames", 0) < 1:
                err(f"{tag}: animação '{name}' sai dos limites de {img_file.name} ({W}x{H})")
        s = meta.get("scale", 0.5)
        print(f"{tag}: {len(meta['animations'])} animações, quadro {fw}x{fh}, âncora ({meta['anchorX']},{meta['anchorY']}), "
              f"scale {s} (lutador de ~{STANDING_HEIGHT / s:.0f}px de altura esperado)")

    print("tudo certo" if errors == 0 else f"{errors} problema(s)")
    sys.exit(1 if errors else 0)


def main() -> None:
    for stream in (sys.stdout, sys.stderr):  # console do Windows já é Unicode; em pipe (Git Bash, logs) força UTF-8
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace", **({} if stream.isatty() else {"encoding": "utf-8"}))
    ap = argparse.ArgumentParser(description="Gera arte pronta para art/ do Fúria Tropical.")
    ap.add_argument("--art-root", default="art", help="pasta de saída relativa à raiz do projeto (padrão: art)")
    sub = ap.add_subparsers(dest="cmd", required=True)

    sub.add_parser("layers", help="lista camadas e tamanhos").set_defaults(fn=cmd_layers)

    t = sub.add_parser("template", help="PNG-guia de uma camada")
    t.add_argument("stage"); t.add_argument("layer")
    t.add_argument("--res", type=float, default=2.0)
    t.add_argument("--out")
    t.set_defaults(fn=cmd_template)

    s = sub.add_parser("stage", help="ajusta imagem para uma camada de cenário")
    s.add_argument("stage"); s.add_argument("layer"); s.add_argument("image")
    s.add_argument("--res", type=float, default=2.0, help="pixels por unidade de mundo (2 = Full HD, 3 = 4K)")
    s.add_argument("--fit", choices=["exact", "width", "cover", "contain", "stretch"], default="exact",
                   help="exact (padrão) exige a mesma proporção; width encaixa pela largura")
    s.add_argument("--valign", choices=["top", "center", "bottom"], default="bottom")
    s.add_argument("--halign", choices=["left", "center", "right"], default="center")
    s.add_argument("--format", choices=["png", "webp", "jpg"], help="padrão: webp para céu, png para o resto")
    s.add_argument("--quality", type=int, default=90)
    s.add_argument("--pixel-art", action="store_true", help="redimensiona sem suavizar (vizinho mais próximo)")
    s.set_defaults(fn=cmd_stage)

    f = sub.add_parser("fighter", help="monta sheet.png + sheet.json de um lutador")
    f.add_argument("slot", help="p1, p2 ou shared"); f.add_argument("frames", help="pasta com os quadros")
    f.add_argument("--remove-bg", action="store_true", help="remove o fundo (rembg se instalado; senão cor dos cantos)")
    f.add_argument("--cpu", action="store_true", help="força o rembg na CPU")
    f.add_argument("--model", default="isnet-anime", help="modelo do rembg (isnet-anime, u2net, isnet-general-use...)")
    f.add_argument("--tolerance", type=int, default=24, help="tolerância do recorte pela cor dos cantos")
    f.add_argument("--align", choices=["detect", "canvas", "auto"], default="detect",
                   help="canvas: quadros na mesma tela; auto: alinha pelos pés de cada quadro")
    f.add_argument("--height", type=float, default=STANDING_HEIGHT, help="altura em pé em unidades de mundo")
    f.add_argument("--ppu", type=float, default=2.0, help="pixels do sheet por unidade (2 -> scale 0.5)")
    f.add_argument("--keep-size", action="store_true", help="não redimensiona; calcula o scale pela altura")
    f.add_argument("--facing", choices=["right", "left"], default="right")
    f.add_argument("--fps", help="ex.: idle=8,walk=12 (golpes sem fps sincronizam com o frame data)")
    f.add_argument("--pad", type=int, default=4)
    f.add_argument("--pixel-art", action="store_true", help="sem suavização (NEAREST e smoothing:false)")
    f.add_argument("--format", choices=["png", "webp"], default="png", help="webp reduz bem o tamanho de sheets grandes")
    f.add_argument("--quality", type=int, default=92)
    f.set_defaults(fn=cmd_fighter)

    sub.add_parser("check", help="valida a pasta art/").set_defaults(fn=cmd_check)

    args = ap.parse_args()
    args.fn(args)


if __name__ == "__main__":
    main()
