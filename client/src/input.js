const $ = (id) => document.getElementById(id);

/**
 * Boshqaruv: pastki paneldagi tugmalar, yo'lning chap/o'ng yarmi yoki klaviatura
 * (← → burilish, ushlab turilsa drift; ↑ gaz; probel: nitro). Tozalash funksiyasini qaytaradi.
 * Reaksiyalar: chapdagi tugmalar yoki 1-4 raqamlari.
 * onSteer(-1 | 1) bosilganda, onSteer(0) qo'yib yuborilganda chaqiriladi.
 */
export function listenControls(surface, { onSteer, onGas, onNitro, onReact }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });

  listen(surface, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    onSteer(e.clientX < window.innerWidth / 2 ? -1 : 1);
  });
  for (const type of ['pointerup', 'pointercancel']) listen(surface, type, () => onSteer(0));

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
  hold($('pad-left'), () => onSteer(-1), () => onSteer(0));
  hold($('pad-right'), () => onSteer(1), () => onSteer(0));
  hold($('pad-gas'), onGas);
  hold($('pad-nitro'), onNitro);
  $('reactions').querySelectorAll('button').forEach((b, i) => hold(b, () => onReact(i)));

  const STEER = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const GAS = new Set(['ArrowUp', 'KeyW']);
  let steerKey = null;
  listen(window, 'keydown', (e) => {
    if (/^Digit[1-4]$/.test(e.code) && !e.repeat) onReact(Number(e.code[5]) - 1);
    if (!STEER[e.code] && !GAS.has(e.code) && e.code !== 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    if (STEER[e.code]) {
      steerKey = e.code;
      onSteer(STEER[e.code]);
    } else if (GAS.has(e.code)) onGas();
    else onNitro();
  });
  listen(window, 'keyup', (e) => {
    if (e.code === steerKey) onSteer(0);
  });
  listen(window, 'blur', () => onSteer(0));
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
