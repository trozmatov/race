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

const STICK = 46; // px: joystik shuncha surilsa, to'la tezlik
/**
 * "Bo'yoq jangi" boshqaruvi: ekranning istalgan joyini bosib surish = yurish, OTISH tugmasi (bosib tursa ham bo'ladi).
 * Klaviatura: strelkalar yoki WASD, probel. Holat input = { x, y, fire, stick } ga yoziladi.
 */
export function listenDuel(surface, input, { onReact, onFire }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });
  let finger = null;
  const keys = new Set();

  listen(surface, 'pointerdown', (e) => {
    if (finger !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    finger = e.pointerId;
    surface.setPointerCapture?.(finger);
    input.stick = { x: e.clientX, y: e.clientY };
  });
  listen(surface, 'pointermove', (e) => {
    if (e.pointerId !== finger) return;
    const dx = e.clientX - input.stick.x, dy = e.clientY - input.stick.y;
    const len = Math.hypot(dx, dy);
    const k = len < 6 ? 0 : 1 / Math.max(STICK * 0.6, len); // ozgina titrash hisobga olinmaydi
    input.x = dx * k;
    input.y = dy * k;
    if (len > STICK * 1.4) { // joystik barmoqqa ergashadi: yo'nalishni tez almashtirsa bo'ladi
      input.stick.x = e.clientX - dx * (STICK * 1.4 / len);
      input.stick.y = e.clientY - dy * (STICK * 1.4 / len);
    }
  });
  const drop = (e) => {
    if (e && e.pointerId !== finger) return;
    finger = null;
    input.stick = null;
    input.x = input.y = 0;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(surface, type, drop);

  const fire = $('pad-fire');
  const shoot = (on) => {
    input.fire = on;
    fire.classList.toggle('down', on);
    if (on) onFire();
  };
  listen(fire, 'pointerdown', (e) => {
    e.preventDefault();
    fire.setPointerCapture?.(e.pointerId);
    shoot(true);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(fire, type, () => shoot(false));
  $('reactions').querySelectorAll('button').forEach((b, i) => listen(b, 'pointerdown', (e) => {
    e.preventDefault();
    onReact(i);
  }));

  const DIRS = {
    ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0], ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1],
  };
  const walk = () => {
    input.x = Math.sign([...keys].reduce((n, k) => n + DIRS[k][0], 0));
    input.y = Math.sign([...keys].reduce((n, k) => n + DIRS[k][1], 0));
  };
  listen(window, 'keydown', (e) => {
    if (/^Digit[1-4]$/.test(e.code) && !e.repeat) onReact(Number(e.code[5]) - 1);
    if (!DIRS[e.code] && e.code !== 'Space') return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') return shoot(true);
    keys.add(e.code);
    walk();
  });
  listen(window, 'keyup', (e) => {
    if (e.code === 'Space') shoot(false);
    if (keys.delete(e.code)) walk();
  });
  listen(window, 'blur', () => {
    keys.clear();
    shoot(false);
    drop();
  });
  shoot(false);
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
    if (['race', 'duel'].includes(document.body.dataset.screen) || e.touches.length > 1) e.preventDefault();
  }, { passive: false });
}
