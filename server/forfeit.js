import { TASK_MAX } from '../shared/constants.js';
import { fillNames, levelOf } from './tasks.js';

const MAX_GAMBLES = 2; // ketma-ket "ikki karra yoki hech narsa"
const MAX_REDOS = 2; // g'olib bitta shartni shuncha marta qaytartira oladi
const CUSTOM_SEC = 60;

/**
 * Bitta poygadan keyingi shart. Bosqichlar:
 *   pick   g'olib karta ochadi yoki o'zi yozadi
 *   offer  yutqazgan boshlaydi yoki tavakkal qilib revansh so'raydi
 *   asked  g'olib revanshga javob beradi
 *   doing  taymer ketyapti, g'olib tasdiqlaydi yoki qaytartiradi
 *   done   tugadi (outcome: done | forgiven | cancelled)
 */
export class Forfeit {
  constructor({ winner, loser, gapMs, deck, stake, cup = false, voided = false }) {
    this.winner = winner;
    this.loser = loser;
    this.deck = deck;
    this.cup = cup; // kubok sharti: undan tavakkal qilib qutulib bo'lmaydi
    this.voided = voided; // tavakkal o'zini oqladi: eski shart bekor bo'lgan
    this.level = levelOf(gapMs, cup);
    this.cards = deck.deal(this.level);
    this.tasks = stake ? [...stake.tasks] : []; // oldingi poygadan qolgan shartlar
    this.gambles = stake?.gambles ?? 0;
    this.at = 0;
    this.redos = 0;
    this.stage = 'pick';
    this.writing = false;
    this.endAt = null;
    this.outcome = null;
  }

  get open() {
    return this.stage !== 'done';
  }

  get canGamble() {
    return !this.cup && this.stage === 'offer' && this.at === 0 && this.redos === 0 && !this.refused && this.gambles < MAX_GAMBLES;
  }

  /** Tavakkal poygasida sobiq yutqazgan yutdi. */
  cancel() {
    this.#finish('cancelled');
  }

  /** Tavakkal poygasi g'olibsiz tugadi: shart ham, tavakkal ham joyida qoladi. */
  resume() {
    this.stage = 'offer';
    this.gambles--;
  }

  /** O'yinchi harakati. Navbati bo'lmasa e'tiborsiz. Qaytadi: false | true | 'race' */
  act(player, data) {
    const handler = (player === this.winner ? WINNER : LOSER)[this.stage]?.[String(data?.do)];
    return handler ? handler(this, data) ?? true : false;
  }

  add(text, sec, level) {
    this.tasks.push({ text, sec, level });
    this.stage = 'offer';
    this.writing = false;
  }

  next() {
    this.endAt = null;
    this.redos = 0;
    this.at++;
    if (this.at < this.tasks.length) this.stage = 'offer';
    else this.#finish('done');
  }

  forgive() {
    this.#finish('forgiven');
  }

  #finish(outcome) {
    this.stage = 'done';
    this.outcome = outcome;
    this.endAt = null;
  }

  view() {
    return {
      winnerId: this.winner.id, loserId: this.loser.id, level: this.level, stage: this.stage,
      cup: this.cup, voided: this.voided,
      tasks: this.tasks, at: this.at, writing: this.writing, endAt: this.endAt, outcome: this.outcome,
      canGamble: this.canGamble, refused: Boolean(this.refused), redo: this.redos > 0, canRedo: this.redos < MAX_REDOS,
    };
  }
}

const forgive = (f) => f.forgive();

const WINNER = {
  pick: {
    card(f, { card }) {
      const task = Number.isInteger(card) ? f.cards[card] : null;
      if (!task) return false;
      f.deck.use(task);
      f.add(fillNames(task.text, f.loser.name, f.winner.name), task.sec, task.level);
    },
    writing(f, { on }) { f.writing = on === true; },
    custom(f, { text }) {
      const clean = String(text ?? '').replace(/[\p{C}<>]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (!clean) return false;
      f.add([...clean].slice(0, TASK_MAX).join(''), CUSTOM_SEC, 'maxsus');
    },
    forgive,
  },
  offer: { forgive },
  asked: {
    accept(f) {
      f.gambles++;
      return 'race';
    },
    refuse(f) {
      f.refused = true;
      f.stage = 'offer';
    },
    forgive,
  },
  doing: {
    approve(f) { f.next(); },
    redo(f) {
      if (f.redos >= MAX_REDOS) return false;
      f.redos++;
      f.endAt = null;
      f.stage = 'offer';
    },
    forgive,
  },
};

const LOSER = {
  offer: {
    start(f) {
      const { sec } = f.tasks[f.at];
      f.stage = 'doing';
      f.endAt = sec ? Date.now() + sec * 1000 : null;
    },
    gamble(f) {
      if (!f.canGamble) return false;
      f.stage = 'asked';
    },
  },
};
