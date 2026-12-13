/**
 * Aviso para celular/tablet: o jogo é feito para teclado. Overlay DOM (fora do canvas),
 * exibido só em aparelhos móveis. Notebooks touch têm ponteiro fino (touchpad/mouse),
 * então não caem na regra. Teste: `?mobile=1` força o aviso, `?mobile=0` o desliga.
 */
const GAME_URL = 'https://math.dev.br/furia-tropical/';
const DISMISS_KEY = 'furia.mobileDismissed';

export function isMobileDevice(): boolean {
  const force = new URLSearchParams(location.search).get('mobile');
  if (force === '1') return true;
  if (force === '0') return false;
  const nav = navigator as Navigator & { userAgentData?: { mobile?: boolean } };
  if (nav.userAgentData?.mobile) return true;
  if (/Android.+Mobile|iPhone|iPod|Windows Phone|IEMobile|Opera Mini|Mobile Safari/i.test(nav.userAgent)) return true;
  // Tablets (iPadOS se apresenta como Mac): só toque, nenhum ponteiro fino disponível.
  const mq = (q: string): boolean => window.matchMedia?.(q).matches ?? false;
  return mq('(pointer: coarse)') && !mq('(any-pointer: fine)') && navigator.maxTouchPoints > 0;
}

const CSS = `
.ft-mobile{position:fixed;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;padding:20px;
  background:linear-gradient(#0b3d1e,#1d6b3a 55%,#0a1f4d);font-family:"Segoe UI",system-ui,sans-serif;color:#d8f0e0;
  text-align:center;overflow:auto}
.ft-mobile .box{max-width:420px;width:100%;padding:24px 20px;background:#0a1a12e6;border:4px solid #ffd23a;
  box-shadow:0 0 0 4px #140a18,8px 8px 0 #140a18;image-rendering:pixelated}
.ft-mobile h1{margin:0 0 4px;font-size:40px;line-height:1;font-weight:900;color:#ffd23a;
  text-shadow:3px 3px 0 #140a18,-2px -2px 0 #140a18,2px -2px 0 #140a18,-2px 2px 0 #140a18}
.ft-mobile h1 span{display:block;color:#3ddc6a}
.ft-mobile .kbd{font-size:34px;margin:14px 0 6px}
.ft-mobile p{font-size:17px;line-height:1.45;margin:10px 0 16px}
.ft-mobile p b{color:#fff}
.ft-mobile .link{display:block;padding:10px;margin:0 0 12px;background:#140a18;border:2px solid #3aa8ff;
  color:#7cc8ff;font:600 clamp(12px,3.5vw,15px)/1.3 ui-monospace,Consolas,monospace;overflow-wrap:anywhere;user-select:all}
.ft-mobile button{font:800 17px "Segoe UI",system-ui,sans-serif;cursor:pointer;border:0}
.ft-mobile .copy{width:100%;padding:14px;background:#ffd23a;color:#140a18;box-shadow:4px 4px 0 #140a18}
.ft-mobile .copy:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #140a18}
.ft-mobile .skip{margin-top:16px;padding:6px 10px;background:none;color:#9fb8a8;font-size:14px;font-weight:600;
  text-decoration:underline}
`;

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* sem suporte */ }
    ta.remove();
    return ok;
  }
}

/** Mostra o aviso em aparelhos móveis (uma vez por sessão, se a pessoa escolher continuar). */
export function showMobileNotice(): void {
  if (!isMobileDevice()) return;
  try { if (sessionStorage.getItem(DISMISS_KEY) === '1') return; } catch { /* sem storage */ }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  const root = document.createElement('div');
  root.className = 'ft-mobile';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-labelledby', 'ft-mobile-title');
  root.innerHTML = `
    <div class="box">
      <h1 id="ft-mobile-title">FÚRIA<span>TROPICAL</span></h1>
      <div class="kbd" aria-hidden="true">⌨️🥊</div>
      <p><b>Fúria Tropical foi feito para jogar no teclado!</b> Abra este link no seu computador (Desktop ou Notebook) para lutar.</p>
      <span class="link">${GAME_URL}</span>
      <button type="button" class="copy">Copiar link</button>
      <button type="button" class="skip">Continuar mesmo assim</button>
    </div>`;
  document.body.appendChild(root);

  const copy = root.querySelector<HTMLButtonElement>('.copy');
  const skip = root.querySelector<HTMLButtonElement>('.skip');
  copy?.addEventListener('click', () => {
    void copyText(GAME_URL).then((ok) => {
      copy.textContent = ok ? 'Link copiado! ✓' : 'Selecione o link acima e copie';
      if (ok) setTimeout(() => { copy.textContent = 'Copiar link'; }, 2500);
    });
  });
  skip?.addEventListener('click', () => {
    try { sessionStorage.setItem(DISMISS_KEY, '1'); } catch { /* sem storage */ }
    root.remove();
    style.remove();
  });
  copy?.focus();
}
