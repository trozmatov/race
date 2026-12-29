const $ = (id) => document.getElementById(id);

/**
 * Boshqaruv: pastki paneldagi tugmalar, yo'lning chap/o'ng yarmi yoki klaviatura
 * (← → yo'lak; ↑ gaz: ushlab turiladi; probel: nitro; E yoki Enter: qutidagi narsa). Tozalash funksiyasini qaytaradi.
 * Reaksiyalar: chapdagi tugmalar yoki 1-4 raqamlari.
 * onSteer va onTap (yo'lga bosish): -1 | 1; onGas(true) bosilganda, (false) qo'yib yuborilganda chaqiriladi.
 */
export function listenControls(surface, { onSteer, onTap, onGas, onNitro, onItem, onReact }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });

  listen(surface, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    onTap(e.clientX < window.innerWidth / 2 ? -1 : 1);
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
  hold($('pad-gas'), () => onGas(true), () => onGas(false));
  hold($('pad-nitro'), onNitro);
  hold($('pad-item'), onItem);
  $('reactions').querySelectorAll('button').forEach((b, i) => hold(b, () => onReact(i)));

  const STEER = { ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 };
  const PEDALS = { ArrowUp: onGas, KeyW: onGas };
  listen(window, 'keydown', (e) => {
    if (/^Digit[1-4]$/.test(e.code) && !e.repeat) onReact(Number(e.code[5]) - 1);
    if (!STEER[e.code] && !PEDALS[e.code] && !['Space', 'KeyE', 'Enter'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (STEER[e.code]) onSteer(STEER[e.code]);
    else if (PEDALS[e.code]) PEDALS[e.code](true);
    else if (e.code !== 'Space') onItem();
    else onNitro();
  });
  listen(window, 'keyup', (e) => PEDALS[e.code]?.(false));
  listen(window, 'blur', () => onGas(false));
  return () => abort.abort();
}

const LOOK_SLACK = 10; // px: bosganda barmoq shuncha qimirlasa, burilish emas
const STICK = 46; // px: joystik shuncha surilsa, to'la tezlik
/**
 * "Bo'yoq jangi" boshqaruvi: ekranning chap yarmi yurish joystiki, OTISH otadi, ko'z raqibga o'zi buriladi (duelgame.js).
 * O'ng yarmini surish: atrofga o'zi qarash, input.looking shu paytda true.
 * OTISH tugmasini ushlab surish ham buradi: bitta barmoq bilan nishonga olib otsa bo'ladi.
 * Klaviatura: WASD va ↑↓ yurish, ←→ burilish, probel otish; sichqonchani bosib surish: burilish.
 * Holat input = { x, y, turn, fire, stick } ga yoziladi, burilish onLook(piksel) ga.
 */
export function listenDuel(surface, input, { onLook, onReact, onFire }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });
  let walker = null; // joystikdagi barmoq
  const looks = new Map(); // burayotgan barmoqlar: id -> { x: oxirgi x, on: surish boshlandimi }

  const look = (e) => {
    const last = looks.get(e.pointerId);
    if (!last || (!last.on && Math.abs(e.clientX - last.x) < LOOK_SLACK)) return;
    if (last.on) onLook(e.clientX - last.x);
    last.on = input.looking = true;
    last.x = e.clientX;
  };
  const unlook = (id) => {
    looks.delete(id);
    input.looking = [...looks.values()].some((l) => l.on);
  };

  listen(surface, 'pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    surface.setPointerCapture?.(e.pointerId);
    if (walker === null && e.pointerType !== 'mouse' && e.clientX < window.innerWidth / 2) {
      walker = e.pointerId;
      input.stick = { x: e.clientX, y: e.clientY };
    } else looks.set(e.pointerId, { x: e.clientX, on: false });
  });
  listen(surface, 'pointermove', (e) => {
    if (e.pointerId !== walker) return look(e);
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
    if (e) unlook(e.pointerId);
    else {
      looks.clear();
      input.looking = false;
    }
    if (e && e.pointerId !== walker) return;
    walker = null;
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
    looks.set(e.pointerId, { x: e.clientX, on: false });
    shoot(true);
  });
  listen(fire, 'pointermove', look);
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    listen(fire, type, (e) => {
      unlook(e.pointerId);
      shoot(false);
    });
  }
  $('reactions').querySelectorAll('button').forEach((b, i) => listen(b, 'pointerdown', (e) => {
    e.preventDefault();
    onReact(i);
  }));

  // [yon, oldinga, burilish]
  const KEYS = {
    KeyA: [-1, 0, 0], KeyD: [1, 0, 0], KeyW: [0, -1, 0], KeyS: [0, 1, 0],
    ArrowUp: [0, -1, 0], ArrowDown: [0, 1, 0], ArrowLeft: [0, 0, -1], ArrowRight: [0, 0, 1],
  };
  const keys = new Set();
  const walk = () => {
    [input.x, input.y, input.turn] = [0, 1, 2].map((i) => Math.sign([...keys].reduce((n, k) => n + KEYS[k][i], 0)));
  };
  listen(window, 'keydown', (e) => {
    if (/^Digit[1-4]$/.test(e.code) && !e.repeat) onReact(Number(e.code[5]) - 1);
    if (!KEYS[e.code] && e.code !== 'Space') return;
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
    walk();
    shoot(false);
    drop();
  });
  shoot(false);
  return () => abort.abort();
}

/**
 * Kamon boshqaruvi: maydonni bosib turish tortadi, surish nishonga oladi, qo'yib yuborish otadi. ◀ ▶ boshqa joyga yuguradi.
 * Klaviatura: probel tortish, ←→↑↓ nishon, A va D yugurish. nudge = { x, y }: bosib turilgan yo'nalish tugmalari.
 */
export function listenArcher(surface, nudge, { onPress, onDrag, onRelease, onCancel, onRun, onReact }) {
  const abort = new AbortController();
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: abort.signal, passive: false });
  let finger = null;
  listen(surface, 'pointerdown', (e) => {
    if (finger || (e.pointerType === 'mouse' && e.button !== 0)) return;
    e.preventDefault();
    surface.setPointerCapture?.(e.pointerId);
    finger = { id: e.pointerId, x: e.clientX, y: e.clientY };
    onPress();
  });
  listen(surface, 'pointermove', (e) => {
    if (e.pointerId !== finger?.id) return;
    onDrag(e.clientX - finger.x, e.clientY - finger.y);
    finger.x = e.clientX;
    finger.y = e.clientY;
  });
  const lift = (done) => (e) => {
    if (e.pointerId !== finger?.id) return;
    finger = null;
    done();
  };
  listen(surface, 'pointerup', lift(onRelease));
  for (const type of ['pointercancel', 'lostpointercapture']) listen(surface, type, lift(onCancel));

  for (const [id, way] of [['archer-left', -1], ['archer-right', 1]]) {
    listen($(id), 'pointerdown', (e) => {
      e.preventDefault();
      $(id).classList.add('down');
      onRun(way);
    });
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) listen($(id), type, () => $(id).classList.remove('down'));
  }
  $('reactions').querySelectorAll('button').forEach((b, i) => listen(b, 'pointerdown', (e) => {
    e.preventDefault();
    onReact(i);
  }));

  const KEYS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const keys = new Set();
  const turn = () => {
    [nudge.x, nudge.y] = [0, 1].map((i) => [...keys].reduce((n, k) => n + KEYS[k][i], 0));
  };
  let space = false;
  listen(window, 'keydown', (e) => {
    if (/^Digit[1-4]$/.test(e.code) && !e.repeat) onReact(Number(e.code[5]) - 1);
    if (!KEYS[e.code] && !['Space', 'KeyA', 'KeyD'].includes(e.code)) return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.code === 'Space') {
      space = true;
      onPress();
    } else if (KEYS[e.code]) {
      keys.add(e.code);
      turn();
    } else onRun(e.code === 'KeyA' ? -1 : 1);
  });
  listen(window, 'keyup', (e) => {
    if (e.code === 'Space' && space) {
      space = false;
      onRelease();
    }
    if (keys.delete(e.code)) turn();
  });
  listen(window, 'blur', () => {
    keys.clear();
    turn();
    space = false;
    finger = null;
    onCancel();
  });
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
