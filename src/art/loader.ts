/**
 * Arte externa opcional, lida da pasta `art/` na raiz do projeto.
 *
 * O Vite resolve o glob em tempo de build: só entram no bundle os arquivos que existem, já com o
 * prefixo `base` (/furia-tropical/) e hash no nome. Por isso nunca há requisição para arquivo
 * ausente (sem 404), e sem nenhum arquivo o jogo usa 100% o desenho procedural.
 */
// art/v2_refs/ guarda referências de geração (IP-Adapter) e não entra no jogo
const URLS = import.meta.glob<string>(['/art/**/*.{png,webp,jpg,jpeg}', '!/art/v2_refs/**'], { eager: true, query: '?url', import: 'default' });
const JSONS = import.meta.glob<unknown>('/art/**/*.json', { eager: true, import: 'default' });

const keyOf = (path: string): string => path.replace(/^\/art\//, '');

const images = new Map<string, HTMLImageElement>();
const jsons = new Map<string, unknown>(Object.entries(JSONS).map(([p, v]) => [keyOf(p), v]));
let started = false;
let loaded = 0;
let failed = 0;

/** Começa a baixar/decodificar tudo em segundo plano. Não bloqueia: até ficar pronta, cada peça usa o fallback. */
export function preloadArt(): void {
  if (started) return;
  started = true;
  for (const [path, url] of Object.entries(URLS)) {
    const key = keyOf(path);
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    img.decode().then(
      () => { images.set(key, img); loaded++; },
      () => { failed++; console.warn(`[arte] não foi possível decodificar art/${key}; usando o desenho procedural.`); },
    );
  }
}

/** Imagem pronta para desenhar (caminho relativo a `art/`, ex.: `stages/rio/far.png`), ou null. */
export function artImage(key: string): HTMLImageElement | null {
  return images.get(key) ?? null;
}

/** Primeira imagem pronta entre as extensões aceitas para `base` (sem extensão). */
export function artImageAny(base: string): HTMLImageElement | null {
  return images.get(`${base}.png`) ?? images.get(`${base}.webp`) ?? images.get(`${base}.jpg`) ?? images.get(`${base}.jpeg`) ?? null;
}

/** JSON já embutido no bundle (ex.: `fighters/p1/sheet.json`), ou undefined. */
export function artJson(key: string): unknown {
  return jsons.get(key);
}

export function artProgress(): { loaded: number; failed: number; total: number } {
  return { loaded, failed, total: Object.keys(URLS).length };
}
