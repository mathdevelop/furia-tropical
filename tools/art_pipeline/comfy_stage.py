# /// script
# requires-python = ">=3.10"
# dependencies = ["pillow>=10", "numpy>=1.26"]
# ///
"""Redesenha as camadas de cenário no ComfyUI (img2img em blocos), preservando encaixe e transparência.

Cada camada de art/stages/<cenário>/ é uma faixa larga (até 4404 px) com linhas de chão fixas e elementos
animados desenhados por código por cima. Por isso não geramos panoramas do zero: a camada atual entra como
imagem inicial, é processada em blocos sobrepostos (com emenda suave), volta ao tamanho original e recebe
de novo a máscara alfa original. Horizonte, piso e recortes ficam exatamente onde o jogo espera.

  uv run tools/art_pipeline/comfy_stage.py rio                 # todas as camadas do Rio
  uv run tools/art_pipeline/comfy_stage.py rio far --denoise 0.5

Originais ficam em comfy_raw/stages/<cenário>/_orig/ (fonte de toda nova rodada); o resultado vai para
comfy_raw/stages/<cenário>/<camada>.png. Importe com:
  uv run tools/art_pipeline/art_pipeline.py stage <cenário> <camada> <png> --fit exact
"""
from __future__ import annotations

import argparse
import io
import shutil
import sys
import time
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
from comfy_client import CKPT, Comfy, ComfyError, rel  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
ART = ROOT / "art" / "stages"
RAW = ROOT / "tools" / "art_pipeline" / "comfy_raw" / "stages"
EXTS = (".png", ".webp", ".jpg", ".jpeg")

STYLE = ("vibrant 2d fighting game background, anime style, cel shaded, clean lineart, flat colors, "
         "painted scenery, sharp details, high contrast, masterpiece, best quality")
NEGATIVE = ("lowres, worst quality, blurry, jpeg artifacts, text, watermark, signature, logo, letters, "
            "photo, realistic, 3d render, noise, grain, deformed, messy lines, close-up characters, "
            "swimmers, boats, animals, fish, debris, floating objects, random small objects, snow, snowy peak")
CONTROLNET = "controlnet-union-sdxl-1.0.safetensors"
# pré-processadores de contorno do comfyui_controlnet_aux (tipo "canny/lineart" do ControlNet Union)
PREPROCESSORS = {"lineart": ("LineArtPreprocessor", {"coarse": "disable"}),
                 "anime": ("AnimeLineArtPreprocessor", {}),
                 "canny": ("CannyEdgePreprocessor", {"low_threshold": 64, "high_threshold": 160})}
SCENES = {
    "rio": "Rio de Janeiro, Copacabana beach promenade, Dois Irmaos mountain, turquoise sea, sunny day",
    "saopaulo": "Sao Paulo downtown, Avenida Paulista skyscrapers, concrete viaduct, river, warm sunset sky",
    "brasilia": "Brasilia, Esplanada dos Ministerios, National Congress modernist architecture, wide sky, sunset",
    "paraiba": "Joao Pessoa, Tambau beach, Cabo Branco cliffs, coconut palm trees, tropical sea, sunny day",
}
LAYER_HINTS = {
    "sky": "sky only, soft gradient, stylized clouds, no buildings",
    "far": "distant mountains and sea horizon, soft atmospheric colors",
    "horizon": "distant skyline, soft atmospheric colors",
    "skylineFar": "distant skyscrapers, soft atmospheric colors",
    "skylineNear": "skyscrapers, windows, rooftops",
    "props": "street props, small background crowd",
    "ground": "ground floor, pavement pattern, sand",
    "road": "asphalt road, sidewalk",
    "river": "river water",
    "bridge": "concrete viaduct bridge",
    "congress": "modernist government buildings, twin towers and domes",
    "palace": "modernist palace with columns",
    "sea": "tropical sea water, waves",
    "sand": "beach sand",
    "barraca": "beach kiosk stall",
    "trunks": "coconut palm trees",
    "bunting": "festa junina colorful bunting flags",
}


def find_layer(folder: Path, layer: str) -> Path | None:
    return next((folder / f"{layer}{e}" for e in EXTS if (folder / f"{layer}{e}").exists()), None)


def originals(stage: str) -> Path:
    """Copia as camadas atuais para _orig/ na primeira rodada; depois _orig/ é sempre a fonte."""
    orig = RAW / stage / "_orig"
    if not orig.exists():
        src = ART / stage
        if not src.is_dir():
            sys.exit(f"ERRO: cenário não encontrado: {src}")
        orig.mkdir(parents=True)
        for f in src.iterdir():
            if f.suffix.lower() in EXTS:
                shutil.copy2(f, orig / f.name)
        print(f"originais copiados para {rel(orig)}")
    return orig


def bleed(img: Image.Image) -> Image.Image:
    """Preenche o transparente com as cores vizinhas (evita halo da cor de fundo nas bordas do recorte)."""
    a = np.asarray(img.getchannel("A"), np.float32) / 255
    rgb = np.asarray(img.convert("RGB"), np.float32)
    out = rgb * a[..., None]
    filled = a.copy()
    for r in (2, 4, 8, 16, 32, 64, 128):
        if filled.min() >= 0.999:
            break
        def blur(x: np.ndarray) -> np.ndarray:  # desfoque por pirâmide (o GaussianBlur não aceita float)
            h, w = x.shape
            small = Image.fromarray(x).resize((max(1, w // r), max(1, h // r)), Image.BOX)
            return np.asarray(small.resize((w, h), Image.BILINEAR), np.float32)
        wa = blur(a)
        pre = np.stack([blur(np.ascontiguousarray(rgb[..., c] * a)) for c in range(3)], -1)
        col = pre / np.maximum(wa, 1e-4)[..., None]
        take = (filled < 0.999) & (wa > 1e-3)
        out[take] = out[take] + col[take] * (1 - filled[take])[..., None]
        filled[take] = 1
    if filled.min() < 0.999:  # camada quase toda vazia: cinza médio no resto
        rest = filled < 0.999
        out[rest] = out[rest] + 128 * (1 - filled[rest])[..., None]
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB")


def spans(total: int, tile: int, overlap: int) -> list[int]:
    if total <= tile:
        return [0]
    n = int(np.ceil((total - overlap) / (tile - overlap)))
    step = (total - tile) / (n - 1)
    return [round(i * step) for i in range(n)]


def ramp(n: int, ov: int, first: bool, last: bool) -> np.ndarray:
    w = np.ones(n, np.float32)
    if ov > 0 and not first:
        w[:ov] = np.linspace(0.02, 1, ov)
    if ov > 0 and not last:
        w[-ov:] = np.linspace(1, 0.02, ov)
    return w


def graph(a: argparse.Namespace, name: str, prompt: str, res: int) -> dict:
    g = {
        "ckpt": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": a.ckpt}},
        "img": {"class_type": "LoadImage", "inputs": {"image": name}},
        "enc": {"class_type": "VAEEncode", "inputs": {"pixels": ["img", 0], "vae": ["ckpt", 2]}},
        "pos": {"class_type": "CLIPTextEncode", "inputs": {"text": prompt, "clip": ["ckpt", 1]}},
        "neg": {"class_type": "CLIPTextEncode", "inputs": {"text": a.negative, "clip": ["ckpt", 1]}},
        "ks": {"class_type": "KSampler", "inputs": {
            "model": ["ckpt", 0], "positive": ["pos", 0], "negative": ["neg", 0], "latent_image": ["enc", 0],
            "seed": a.seed, "steps": a.steps, "cfg": a.cfg, "sampler_name": a.sampler, "scheduler": a.scheduler,
            "denoise": a.denoise}},
        "dec": {"class_type": "VAEDecode", "inputs": {"samples": ["ks", 0], "vae": ["ckpt", 2]}},
        "save": {"class_type": "SaveImage", "inputs": {"images": ["dec", 0], "filename_prefix": "furia_stage"}},
    }
    if a.cn_strength > 0:  # contorno da camada original segura silhuetas, horizonte e piso com denoise alto
        node, extra = PREPROCESSORS[a.preprocessor]
        g["edges"] = {"class_type": node, "inputs": {"image": ["img", 0], "resolution": res, **extra}}
        g["cn_load"] = {"class_type": "ControlNetLoader", "inputs": {"control_net_name": a.controlnet}}
        g["cn"] = {"class_type": "SetUnionControlNetType",
                   "inputs": {"control_net": ["cn_load", 0], "type": "canny/lineart/anime_lineart/mlsd"}}
        g["apply"] = {"class_type": "ControlNetApplyAdvanced", "inputs": {
            "positive": ["pos", 0], "negative": ["neg", 0], "control_net": ["cn", 0], "image": ["edges", 0],
            "strength": a.cn_strength, "start_percent": 0.0, "end_percent": a.cn_end, "vae": ["ckpt", 2]}}
        g["ks"]["inputs"]["positive"] = ["apply", 0]
        g["ks"]["inputs"]["negative"] = ["apply", 1]
    return g


def run_tile(comfy: Comfy, a: argparse.Namespace, tile: Image.Image, tmp: Path, prompt: str) -> Image.Image:
    tmp.parent.mkdir(parents=True, exist_ok=True)
    tile.save(tmp)
    name = comfy.upload(tmp, tmp.name)
    res = max(512, min(tile.size) // 64 * 64)
    hist = comfy.wait(comfy.queue(graph(a, name, prompt, res)))
    img = hist["outputs"]["save"]["images"][0]
    return Image.open(io.BytesIO(comfy.download(img))).convert("RGB")


def process(comfy: Comfy, a: argparse.Namespace, stage: str, src: Path, out: Path) -> None:
    layer = src.stem
    orig = Image.open(src).convert("RGBA")
    W, H = orig.size
    alpha = orig.getchannel("A")
    # escala de trabalho: o SDXL rende melhor com ~768-1024 px de altura; faixas finas sobem até 4x
    k = min(4.0, max(1.0, a.work_h / H))
    sw, sh = round(W * k), round(H * k)
    base = bleed(orig).resize((sw, sh), Image.LANCZOS)
    # altura útil múltipla de 64 e no mínimo 512: completa replicando a borda de baixo
    th = min(sh, a.tile)
    ph = max(512, -(-th // 64) * 64)
    tw = a.tile
    xs, ys = spans(sw, tw, a.overlap), spans(sh, th, a.overlap)
    acc = np.zeros((sh, sw, 3), np.float32)
    wsum = np.zeros((sh, sw), np.float32)
    prompt = ", ".join(x for x in (STYLE, SCENES[stage], LAYER_HINTS.get(layer, ""), a.extra) if x)
    t0 = time.time()
    total = len(xs) * len(ys)
    for j, y in enumerate(ys):
        for i, x in enumerate(xs):
            cw, ch = min(tw, sw - x), min(th, sh - y)
            crop = base.crop((x, y, x + cw, y + ch))
            pw = max(512, -(-cw // 64) * 64)
            tile = Image.new("RGB", (pw, ph))
            tile.paste(crop, (0, 0))
            if ph > ch:  # replica a última linha / coluna para preencher o múltiplo de 64
                tile.paste(crop.crop((0, ch - 1, cw, ch)).resize((cw, ph - ch)), (0, ch))
            if pw > cw:
                tile.paste(tile.crop((cw - 1, 0, cw, ph)).resize((pw - cw, ph)), (cw, 0))
            res = run_tile(comfy, a, tile, RAW / stage / "_tiles" / f"{layer}_{j}_{i}.png", prompt)
            res = np.asarray(res.crop((0, 0, cw, ch)), np.float32)
            w = np.outer(ramp(ch, a.overlap if len(ys) > 1 else 0, j == 0, j == len(ys) - 1),
                         ramp(cw, a.overlap, i == 0, i == len(xs) - 1))
            acc[y:y + ch, x:x + cw] += res * w[..., None]
            wsum[y:y + ch, x:x + cw] += w
            print(f"  {stage}/{layer}: bloco {j * len(xs) + i + 1}/{total}", flush=True)
    img = Image.fromarray(np.clip(acc / np.maximum(wsum, 1e-6)[..., None], 0, 255).astype(np.uint8), "RGB")
    img = img.resize((W, H), Image.LANCZOS).convert("RGBA")
    img.putalpha(alpha)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    print(f"{stage}/{layer}: {W}x{H} em {total} blocos ({time.time() - t0:.0f}s) -> {rel(out)}")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("stage", choices=sorted(SCENES))
    ap.add_argument("layers", nargs="*", help="camadas (padrão: todas as do cenário)")
    ap.add_argument("--out", help="pasta de saída (padrão: comfy_raw/stages/<cenário>)")
    ap.add_argument("--denoise", type=float, default=0.72,
                    help="com o ControlNet de contorno, 0.70-0.75 redesenha sem perder o encaixe")
    ap.add_argument("--preprocessor", choices=sorted(PREPROCESSORS), default="lineart")
    ap.add_argument("--cn-strength", type=float, default=0.8, help="0 desliga o ControlNet")
    ap.add_argument("--cn-end", type=float, default=0.9)
    ap.add_argument("--controlnet", default=CONTROLNET)
    ap.add_argument("--steps", type=int, default=22)
    ap.add_argument("--cfg", type=float, default=6.0)
    ap.add_argument("--sampler", default="dpmpp_2m")
    ap.add_argument("--scheduler", default="karras")
    ap.add_argument("--seed", type=int, default=1234, help="a mesma seed em todos os blocos ajuda a emenda")
    ap.add_argument("--tile", type=int, default=1024, help="lado do bloco em px de trabalho")
    ap.add_argument("--overlap", type=int, default=256)
    ap.add_argument("--work-h", type=float, default=768, help="altura de trabalho mínima (faixas finas sobem)")
    ap.add_argument("--extra", help="termos somados ao prompt")
    ap.add_argument("--negative", default=NEGATIVE)
    ap.add_argument("--ckpt", default=CKPT)
    ap.add_argument("--url", default="http://127.0.0.1:8188")
    ap.add_argument("--timeout", type=float, default=900)
    a = ap.parse_args()
    orig = originals(a.stage)
    files = [find_layer(orig, l) for l in a.layers] if a.layers else \
        sorted(f for f in orig.iterdir() if f.suffix.lower() in EXTS)
    if None in files:
        sys.exit(f"ERRO: camada não encontrada em {rel(orig)}: {a.layers[files.index(None)]}")
    out_dir = Path(a.out) if a.out else RAW / a.stage
    comfy = Comfy(a.url, a.timeout)
    try:
        for f in files:
            process(comfy, a, a.stage, f, out_dir / f"{f.stem}.png")
    except ComfyError as e:
        sys.exit(f"ERRO: {e}")


if __name__ == "__main__":
    main()
