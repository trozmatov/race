const $ = (id) => document.getElementById(id);

/**
 * Boshqaruv: pastki paneldagi tugmalar, yo'lning chap/o'ng yarmini bosish yoki klaviatura
 * (← → burilish; ↑ yoki probel: nitro, bosib turiladi). Tozalash funksiyasini qaytaradi.
 */
export function listenControls(surface, { onSteer, onNitro }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });

  listen(surface, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    onSteer(e.clientX < window.innerWidth / 2 ? -1 : 1);
  });

  const hold = (el, press, release) => {
    const up = () => {
      el.classList.remove('down');
      release?.();
    };
    listen(el, 'pointerdown', (e) => {
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId); // barmoq tugmadan sirg'alib chiqsa ham ushlab turadi
      el.classList.add('down');
      press();
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(el, type, up);
    up();
  };
  hold($('pad-left'), () => onSteer(-1));
  hold($('pad-right'), () => onSteer(1));
  hold($('pad-nitro'), () => onNitro(true), () => onNitro(false));

  const STEER = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const NITRO = new Set(['ArrowUp', 'KeyW', 'Space']);
  listen(window, 'keydown', (e) => {
    if (!STEER[e.code] && !NITRO.has(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (STEER[e.code]) onSteer(STEER[e.code]);
    else onNitro(true);
  });
  listen(window, 'keyup', (e) => { if (NITRO.has(e.code)) onNitro(false); });
  listen(window, 'blur', () => onNitro(false));
  return () => abort.abort();
}

/** Sahifa siljishi, kattalashishi va uzoq bosish menyusini o'chiradi. */
export function lockPage() {
  const stop = (e) => e.preventDefault();
  for (const type of ['gesturestart', 'gesturechange', 'dblclick']) {
    document.addEventListener(type, stop, { passive: false });
  }
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('input, .code')) e.preventDefault();
  });
  // Eski iOS'da touch-action yetarli emas: o'yin paytida siljishni to'liq to'xtatamiz.
  document.addEventListener('touchmove', (e) => {
    if (document.body.dataset.screen === 'race' || e.touches.length > 1) e.preventDefault();
  }, { passive: false });
}
