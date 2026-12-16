# /// script
# requires-python = ">=3.10"
# dependencies = []
# ///
"""Gera um quadro de lutador no ComfyUI local a partir de um guia de `export-guides`, sem abrir a interface.

  uv run python tools/art_pipeline/comfy_client.py
  uv run python tools/art_pipeline/comfy_client.py --guide tools/art_pipeline/comfy_raw/guides/p1/color/lp_02.png \
      --out tools/art_pipeline/comfy_raw/fighters/p1/lp_02.png --seed 7

Grafo: guia -> DWPreprocessor (ou OpenposePreprocessor) -> ControlNet OpenPose (SDXL); IP-Adapter Plus com --ref
(padrão: o próprio guia) como referência de cores/roupa -> Illustrious XL a partir de latente vazio -> PNG em --out.
Com --denoise < 1 o guia vira o latente inicial (img2img): prende escala e posição, mas herda as proporções dele.
O IP-Adapter só entra se os modelos existirem.
Só a biblioteca padrão: upload em /upload/image, grafo em /prompt, espera em /history/{id}, download em /view.
"""
from __future__ import annotations

import argparse
import json
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import uuid
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
CKPT = "Illustrious-XL-v2.0.safetensors"
CONTROLNET = "OpenPoseXL2.safetensors"
IPADAPTER = "ip-adapter-plus_sdxl_vit-h.safetensors"
CLIP_VISION = "CLIP-ViT-H-14-laion2B-s32B-b79K.safetensors"

STYLE = ("masterpiece, best quality, clean anime fighting game sprite, solo, 1boy, facing right, "
         "side-three-quarter view, fighting stance, full body inside frame, head to toe, "
         "solid pure white background, no shadow on ground, isolated character, vibrant cel shading, "
         "detailed hair, sharp lineart")
LOOKS = {  # paletas de src/render/palette.ts; pesos seguram a identidade quando o IP-Adapter puxa o estilo
    "p1": "male, young man, (tan skin:1.2), short dark brown hair, (plain yellow bandana covering top of head:1.25), "
          "(red tank top:1.3), green shorts, yellow boxing gloves, white sneakers",
    "p2": "male, young man, (dark skin:1.2), short black hair, (bright vivid green bandana tied around head:1.5), "
          "green cloth covering forehead and top of head, (blue tank top:1.3), orange shorts, "
          "white boxing gloves with navy cuffs, (navy blue sneakers:1.3), white socks",
}
# negativos por lutador (desvios vistos no lote: bandana escura sumindo no cabelo, tênis azul-royal)
LOOK_NEG = {
    "p1": "",
    "p2": "bare head, uncovered hair, dark green bandana, black bandana, long hair, royal blue sneakers, bright blue shoes",
}
NEGATIVE = ("lowres, worst quality, bad anatomy, bad hands, extra arms, extra legs, extra fingers, missing limbs, "
            "multiple views, cropped, out of frame, text, watermark, signature, logo, blurry, jpeg artifacts, "
            "realistic, 3d, scenery, detailed background, ground shadow, contact shadow, drop shadow on floor, "
            "facing left, oversized, chibi, "
            "deformed face, overlapping glove on face, green background, 1girl, feminine, pink clothes, "
            "pink shirt, pale skin, patterned bandana, polka dots, thin headband, bare top of head")
# termos extras por animação (nome do guia: idle_01 -> idle): (positivo, negativo)
ANIM_HINTS = {
    "idle": ("both feet planted on the ground, stable fighting stance, low guard, "
             "full body with generous top and bottom margin, solid pure white background #FFFFFF",
             "running, mid-air kick, raised back leg, gray background, blue background, "
             "clipped at top, clipped at bottom"),
    "walk": ("walking forward in fighting stance, guard up, one step at a time, "
             "full body with generous top and bottom margin, solid pure white background #FFFFFF",
             "running, sprinting, mid-air, jumping, kick, gray background, blue background, "
             "clipped at top, clipped at bottom"),
}
_TAIL = "full body with generous top and bottom margin, solid pure white background #FFFFFF"
_NEG_TAIL = "gray background, blue background, clipped at top, clipped at bottom"
for _anim, (_pos, _neg) in {
    "walkBack": ("stepping backward cautiously in fighting stance, guard up", "running, sprinting, mid-air, jumping, kick"),
    "jump": ("jumping in the air, knees tucked, guard up", "standing, feet on ground"),
    "crouch": ("crouching low in fighting stance, knees bent, guard up", "standing upright, jumping"),
    "block": ("blocking, both forearms raised in front of face, defensive stance, both feet planted",
              "punching, kicking, jumping"),
    "crouchBlock": ("crouching block, low defensive stance, forearms raised, knees bent",
                    "standing upright, punching, jumping"),
    "hurt": ("getting hit, recoiling backward, pained expression, staggering", "punching, kicking, smiling"),
    "crouchHurt": ("crouching and getting hit, recoiling, pained expression", "standing upright, smiling"),
    "knockdown": ("knocked back, falling backward, losing balance, pained expression",
                  "standing upright, punching, smiling"),
    "down": ("lying on the ground knocked out, on his back, defeated", "standing, sitting, jumping"),
    "lp": ("quick jab punch with the front fist, arm extended forward", "kick, jumping"),
    "hp": ("powerful straight punch, arm fully extended forward, body rotating", "kick, jumping"),
    "lk": ("quick front kick at waist height, standing on one leg", "punch, jumping"),
    "hk": ("high roundhouse kick at head height, standing on one leg", "punch, jumping"),
    "clp": ("crouching jab punch, knees bent, arm extended forward", "standing upright, kick, jumping"),
    "chp": ("crouching uppercut, rising punch upward", "kick, jumping"),
    "clk": ("crouching low kick at ankle height, leg extended forward", "standing upright, punch, jumping"),
    "chk": ("crouching sweep kick, leg extended along the ground", "standing upright, punch, jumping"),
    "jl": ("jumping punch in mid-air, arm extended forward and down", "standing, feet on ground"),
    "jh": ("jumping kick in mid-air, leg extended forward", "standing, feet on ground"),
    "special": ("throwing an energy blast, both palms pushed forward, fireball pose", "kick, jumping"),
}.items():
    ANIM_HINTS[_anim] = (f"{_pos}, {_TAIL}", f"{_neg}, {_NEG_TAIL}")


class ComfyError(RuntimeError):
    pass


class Comfy:
    def __init__(self, url: str, timeout: float):
        self.url = url.rstrip("/")
        self.timeout = timeout
        self.client_id = uuid.uuid4().hex

    def _req(self, path: str, data: bytes | None = None, headers: dict | None = None) -> bytes:
        req = urllib.request.Request(self.url + path, data=data, headers=headers or {})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            raise ComfyError(f"{path}: HTTP {e.code}\n{e.read().decode('utf-8', 'replace')[:4000]}") from None
        except urllib.error.URLError as e:
            raise ComfyError(f"ComfyUI fora do ar em {self.url} ({e.reason})") from None

    def get_json(self, path: str):
        return json.loads(self._req(path))

    def options(self, info: dict, node: str, field: str) -> list[str]:
        spec = info.get(node, {}).get("input", {})
        spec = {**spec.get("required", {}), **spec.get("optional", {})}.get(field)
        if not spec:
            return []
        if isinstance(spec[0], list):
            return spec[0]
        return spec[1].get("options", []) if len(spec) > 1 and isinstance(spec[1], dict) else []

    def upload(self, path: Path, name: str) -> str:
        boundary = uuid.uuid4().hex
        parts = []
        for key, val in (("overwrite", "true"), ("type", "input")):
            parts.append(f'--{boundary}\r\nContent-Disposition: form-data; name="{key}"\r\n\r\n{val}\r\n'.encode())
        parts.append((f'--{boundary}\r\nContent-Disposition: form-data; name="image"; filename="{name}"\r\n'
                      "Content-Type: image/png\r\n\r\n").encode() + path.read_bytes() + b"\r\n")
        parts.append(f"--{boundary}--\r\n".encode())
        res = json.loads(self._req("/upload/image", b"".join(parts),
                                   {"Content-Type": f"multipart/form-data; boundary={boundary}"}))
        return f"{res['subfolder']}/{res['name']}" if res.get("subfolder") else res["name"]

    def queue(self, graph: dict) -> str:
        body = json.dumps({"prompt": graph, "client_id": self.client_id}).encode()
        res = json.loads(self._req("/prompt", body, {"Content-Type": "application/json"}))
        if res.get("node_errors"):
            raise ComfyError("erros nos nós:\n" + json.dumps(res["node_errors"], indent=2, ensure_ascii=False))
        return res["prompt_id"]

    def wait(self, prompt_id: str) -> dict:
        start, last = time.time(), ""
        while time.time() - start < self.timeout:
            hist = self.get_json(f"/history/{prompt_id}").get(prompt_id)
            if hist:
                status = hist.get("status", {})
                if status.get("status_str") == "error":
                    msgs = [m for m in status.get("messages", []) if m[0] == "execution_error"]
                    raise ComfyError("execução falhou:\n" + json.dumps(msgs, indent=2, ensure_ascii=False)[:4000])
                if status.get("completed", True):
                    return hist
            queue = self.get_json("/queue")
            pos = "rodando" if any(q[1] == prompt_id for q in queue.get("queue_running", [])) else \
                f"na fila ({len(queue.get('queue_pending', []))} pendentes)"
            if pos != last:
                print(f"  {pos}...", flush=True)
                last = pos
            time.sleep(1.0)
        raise ComfyError(f"tempo esgotado ({self.timeout:.0f}s) esperando {prompt_id}")

    def download(self, image: dict) -> bytes:
        q = urllib.parse.urlencode({"filename": image["filename"], "subfolder": image.get("subfolder", ""),
                                    "type": image.get("type", "output")})
        return self._req(f"/view?{q}")


def build_graph(a: argparse.Namespace, image_name: str, ref_name: str, width: int, height: int, use_ipa: bool,
                pre_node: str) -> dict:
    g: dict[str, dict] = {
        "ckpt": {"class_type": "CheckpointLoaderSimple", "inputs": {"ckpt_name": a.ckpt}},
        "guide": {"class_type": "LoadImage", "inputs": {"image": image_name}},
        "pose": {"class_type": pre_node,
                 "inputs": {"image": ["guide", 0], "detect_hand": "enable", "detect_body": "enable",
                            "detect_face": "enable", "resolution": max(width, height) // 64 * 64,
                            **({"bbox_detector": a.bbox_detector} if pre_node == "DWPreprocessor" else {})}},
        "cn": {"class_type": "ControlNetLoader", "inputs": {"control_net_name": a.controlnet}},
        "pos": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["ckpt", 1], "text": a.prompt}},
        "neg": {"class_type": "CLIPTextEncode", "inputs": {"clip": ["ckpt", 1], "text": a.negative}},
        "apply_cn": {"class_type": "ControlNetApplyAdvanced",
                     "inputs": {"positive": ["pos", 0], "negative": ["neg", 0], "control_net": ["cn", 0],
                                "image": ["pose", 0], "strength": a.cn_strength, "start_percent": 0.0,
                                "end_percent": a.cn_end, "vae": ["ckpt", 2]}},
        "latent": {"class_type": "VAEEncode", "inputs": {"pixels": ["guide", 0], "vae": ["ckpt", 2]}} if a.denoise < 1 else
                  {"class_type": "EmptyLatentImage", "inputs": {"width": width, "height": height, "batch_size": 1}},
        "decode": {"class_type": "VAEDecode", "inputs": {"samples": ["sample", 0], "vae": ["ckpt", 2]}},
    }
    add_cutout(g, a, ["decode", 0], "furia/frame")
    model = ["ckpt", 0]
    if use_ipa:
        g["ref"] = {"class_type": "LoadImage", "inputs": {"image": ref_name}}
        g["ipa_model"] = {"class_type": "IPAdapterModelLoader", "inputs": {"ipadapter_file": a.ipadapter}}
        g["clip_vision"] = {"class_type": "CLIPVisionLoader", "inputs": {"clip_name": a.clip_vision}}
        g["ipa"] = {"class_type": "IPAdapterAdvanced",
                    "inputs": {"model": ["ckpt", 0], "ipadapter": ["ipa_model", 0], "image": ["ref", 0],
                               "clip_vision": ["clip_vision", 0], "weight": a.ipa_weight, "weight_type": "linear",
                               "combine_embeds": "concat", "start_at": 0.0, "end_at": a.ipa_end,
                               "embeds_scaling": "V only"}}
        model = ["ipa", 0]
    g["sample"] = {"class_type": "KSampler",
                   "inputs": {"model": model, "seed": a.seed, "steps": a.steps, "cfg": a.cfg,
                              "sampler_name": a.sampler, "scheduler": a.scheduler, "positive": ["apply_cn", 0],
                              "negative": ["apply_cn", 1], "latent_image": ["latent", 0], "denoise": a.denoise}}
    return g


def add_cutout(g: dict, a: argparse.Namespace, image: list, prefix: str) -> None:
    """Recorte por IA (ComfyUI-RMBG) antes de salvar: PNG com alfa, inclusive vãos fechados como entre as pernas."""
    if a.rmbg.lower() != "none":
        g["cutout"] = {"class_type": "RMBG",
                       "inputs": {"image": image, "model": a.rmbg, "sensitivity": a.rmbg_sensitivity,
                                  "process_res": 1024, "mask_blur": 0, "mask_offset": 0, "invert_output": False,
                                  "refine_foreground": False, "background": "Alpha"}}
        image = ["cutout", 0]
    g["save"] = {"class_type": "SaveImage", "inputs": {"images": image, "filename_prefix": prefix}}


def png_size(path: Path) -> tuple[int, int]:
    head = path.read_bytes()[:24]
    if head[:8] != b"\x89PNG\r\n\x1a\n":
        raise ComfyError(f"{path} não é PNG")
    return int.from_bytes(head[16:20], "big"), int.from_bytes(head[20:24], "big")


def main() -> None:
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(errors="replace", **({} if stream.isatty() else {"encoding": "utf-8"}))
    ap = argparse.ArgumentParser(description="Gera um quadro de lutador no ComfyUI local a partir de um guia.")
    ap.add_argument("--guide", default="tools/art_pipeline/comfy_raw/guides/p1/color/idle_01.png")
    ap.add_argument("--out", help="padrão: comfy_raw/fighters/<slot>/<nome do guia>")
    ap.add_argument("--prompt", help="padrão: estilo de sprite + roupa do slot (p1/p2) detectado pelo caminho do guia")
    ap.add_argument("--negative", help="padrão: negativo geral + termos da animação do guia")
    ap.add_argument("--extra", help="termos somados ao prompt positivo (padrão ou --prompt)")
    ap.add_argument("--extra-negative", help="termos somados ao negativo")
    ap.add_argument("--seed", type=int, default=1234)
    ap.add_argument("--url", default="http://127.0.0.1:8188")
    ap.add_argument("--steps", type=int, default=28)
    ap.add_argument("--cfg", type=float, default=6.0)
    ap.add_argument("--sampler", default="euler_ancestral")
    ap.add_argument("--scheduler", default="normal")
    ap.add_argument("--denoise", type=float, default=1.0,
                    help="1 = geração limpa só com a pose; < 1 (ex.: 0.92) parte do guia para prender escala/posição")
    ap.add_argument("--preprocessor", choices=["dw", "openpose"], default="dw",
                    help="dw (DWPreprocessor, melhor em rosto e mãos) ou openpose")
    ap.add_argument("--bbox-detector", default="None",
                    help="detector de pessoa do DWPreprocessor; None (padrão) porque o yolox não acha personagens desenhados")
    ap.add_argument("--ref", help="imagem de referência do IP-Adapter (padrão: o próprio guia)")
    ap.add_argument("--cn-strength", type=float, default=0.9, help="força do ControlNet OpenPose")
    ap.add_argument("--cn-end", type=float, default=0.85, help="até que fração dos passos o ControlNet atua")
    ap.add_argument("--ipa-weight", type=float, default=0.4, help="peso do IP-Adapter (0 desliga)")
    ap.add_argument("--ipa-end", type=float, default=0.8, help="até que fração dos passos o IP-Adapter atua")
    ap.add_argument("--ckpt", default=CKPT)
    ap.add_argument("--controlnet", default=CONTROLNET)
    ap.add_argument("--ipadapter", default=IPADAPTER)
    ap.add_argument("--clip-vision", default=CLIP_VISION)
    ap.add_argument("--rmbg", default="BEN3",
                    help="modelo do nó RMBG (ComfyUI-RMBG) para sair com fundo transparente; BEN3 abre vãos fechados "
                         "(entre as pernas) sem furar olhos/luvas/tênis; none = fundo branco")
    ap.add_argument("--rmbg-sensitivity", type=float, default=1.0)
    ap.add_argument("--cutout", help="só recorta esta imagem com o RMBG (sem gerar) e grava em --out")
    ap.add_argument("--timeout", type=float, default=900, help="segundos de espera pela geração")
    a = ap.parse_args()
    if a.cutout:
        return cutout_only(a)

    guide = Path(a.guide)
    guide = guide if guide.is_absolute() else ROOT / guide
    if not guide.exists():
        sys.exit(f"guia não encontrado: {guide}\nRode antes: uv run tools/art_pipeline/art_pipeline.py export-guides")
    slot = next((p for p in guide.parts if p in LOOKS), "p1")
    out = Path(a.out) if a.out else ROOT / "tools/art_pipeline/comfy_raw/fighters" / slot / guide.name
    out = out if out.is_absolute() else ROOT / out
    anim = guide.stem.rsplit("_", 1)[0]
    hint_pos, hint_neg = ANIM_HINTS.get(anim, ("", ""))
    a.prompt = ", ".join(x for x in (a.prompt or ", ".join(x for x in (STYLE, LOOKS[slot], hint_pos) if x), a.extra) if x)
    a.negative = ", ".join(x for x in (a.negative or ", ".join(x for x in (NEGATIVE, LOOK_NEG.get(slot, ""), hint_neg) if x),
                                       a.extra_negative) if x)
    ref = Path(a.ref) if a.ref else guide
    ref = ref if ref.is_absolute() else ROOT / ref
    if not ref.exists():
        sys.exit(f"referência não encontrada: {ref}")
    width, height = png_size(guide)

    comfy = Comfy(a.url, a.timeout)
    try:
        info = comfy.get_json("/object_info")
        missing = [f"{node}: {val}" for node, field, val in (
            ("CheckpointLoaderSimple", "ckpt_name", a.ckpt), ("ControlNetLoader", "control_net_name", a.controlnet))
            if val not in comfy.options(info, node, field)]
        pre_node = {"dw": "DWPreprocessor", "openpose": "OpenposePreprocessor"}[a.preprocessor]
        if pre_node not in info:
            missing.append(f"nó {pre_node} (comfyui_controlnet_aux)")
        if a.rmbg.lower() != "none" and "RMBG" not in info:
            missing.append("nó RMBG (ComfyUI-RMBG); use --rmbg none para sair com fundo branco")
        if missing:
            raise ComfyError("faltando no ComfyUI: " + "; ".join(missing))
        use_ipa = a.ipa_weight > 0 and "IPAdapterAdvanced" in info \
            and a.ipadapter in comfy.options(info, "IPAdapterModelLoader", "ipadapter_file") \
            and a.clip_vision in comfy.options(info, "CLIPVisionLoader", "clip_name")
        print(f"{guide.relative_to(ROOT) if guide.is_relative_to(ROOT) else guide} ({width}x{height}), slot {slot}, "
              f"seed {a.seed}, denoise {a.denoise}, {pre_node}, "
              f"IP-Adapter {'ref ' + ref.name + f' ({a.ipa_weight})' if use_ipa else 'desligado'}, "
              f"recorte {a.rmbg}")
        name = comfy.upload(guide, f"furia_{slot}_{guide.stem}.png")
        ref_name = comfy.upload(ref, f"furia_{slot}_{guide.stem}_ref.png") if use_ipa and ref != guide else name
        prompt_id = comfy.queue(build_graph(a, name, ref_name, width, height, use_ipa, pre_node))
        print(f"  enviado: {prompt_id}")
        t0 = time.time()
        hist = comfy.wait(prompt_id)
        save_output(comfy, hist, out)
    except ComfyError as e:
        sys.exit(f"erro: {e}")
    print(f"pronto em {time.time() - t0:.0f}s: {rel(out)}")


def rel(p: Path) -> Path:
    return p.relative_to(ROOT) if p.is_relative_to(ROOT) else p


def save_output(comfy: Comfy, hist: dict, out: Path) -> None:
    images = [img for img in hist.get("outputs", {}).get("save", {}).get("images", []) if img.get("type") == "output"]
    if not images:
        raise ComfyError("a execução terminou sem imagem de saída")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(comfy.download(images[0]))


def cutout_only(a: argparse.Namespace) -> None:
    src = Path(a.cutout)
    src = src if src.is_absolute() else ROOT / src
    if not a.out:
        sys.exit("--cutout precisa de --out")
    if a.rmbg.lower() == "none":
        sys.exit("--cutout precisa de um modelo em --rmbg")
    out = Path(a.out)
    out = out if out.is_absolute() else ROOT / out
    comfy = Comfy(a.url, a.timeout)
    try:
        if "RMBG" not in comfy.get_json("/object_info"):
            raise ComfyError("nó RMBG não encontrado (ComfyUI-RMBG)")
        name = comfy.upload(src, f"furia_cutout_{src.stem}.png")
        g = {"src": {"class_type": "LoadImage", "inputs": {"image": name}}}
        add_cutout(g, a, ["src", 0], "furia/cutout")
        t0 = time.time()
        save_output(comfy, comfy.wait(comfy.queue(g)), out)
    except ComfyError as e:
        sys.exit(f"erro: {e}")
    print(f"recortado em {time.time() - t0:.0f}s ({a.rmbg}): {rel(out)}")


if __name__ == "__main__":
    main()
