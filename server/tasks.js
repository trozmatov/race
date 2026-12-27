// Shartlar: yengil va orta oddiy poygadan keyin, ogir faqat kubokni yutqazganga. Har biri: [matn, soniya]. 0 soniya = taymersiz, "va'da" sharti.
// {y} = yutqazgan ismi, {g} = g'olib ismi.
// Ismga faqat o'zgarmas qo'shimchalar (-ning, -ni) yoki ko'makchilar (uchun, bilan) qo'shing:
// "-ga" qo'shimchasi ismga qarab -ka/-qa bo'lib ketadi.
// Yengil va o'rta shartlar yonma-yon ham, telefon orqali ham bajariladigan bo'lsin.
const RAW = {
  yengil: [
    ['{y}, eng kulgili selfingni ko‘rsat yoki yubor!', 30],
    ['{y}, uchta hayvon ovozini chiqar. {g} topsin!', 30],
    ['{y}, «Oq choynakka ko‘k qopqoq» deb besh marta tez ayt!', 20],
    ['{y}, uch xil kulgini ko‘rsat: yovuz, uyatchan va qirolona!', 20],
    ['{y}, {g}ning mashhur gapini uning ovozida ayt!', 20],
    ['{y}, mashinangdan uzr so‘rab nutq so‘zla!', 30],
    ['{y}, oxirgi olgan rasmingni ko‘rsat va tarixini aytib ber!', 45],
    ['{y}, robot bo‘lib gapir: bugun nima qilding?', 30],
    ['{y}, 30 soniya kulmay tur. {g} kuldirishga urinsin!', 30],
    ['{y}, motor ovozini chiqarib, uch marta vites almashtir!', 15],
    ['{y}, {g}ni uchta sifat bilan maqta, uchalasi bir harfdan boshlansin!', 30],
    ['{y}, bitta latifa ayt!', 45],
  ],
  orta: [
    ['{y}, sport sharhlovchisi bo‘lib o‘z mag‘lubiyatingni sharhla!', 45],
    ['{y}, 10 marta o‘tirib tur, {g} ovoz chiqarib sanasin!', 40],
    ['{y}, bir oyoqda 30 soniya tur!', 30],
    ['{y}, sevimli qo‘shig‘ingni faqat «miyov» deb kuyla!', 30],
    ['{y}, {g} tanlagan qo‘shiqqa raqsga tush!', 45],
    ['{y}, ob-havo boshlovchisi bo‘lib, uydagi ob-havoni ayt!', 45],
    ['{y}, ko‘zingni yumib {g}ning rasmini chiz va ko‘rsat!', 60],
    ['{y}, bir daqiqa faqat savol bilan gapir!', 60],
    ['{y}, sekin harakatda «marraga yetib kelish»ni ko‘rsat!', 30],
    ['{y}, {g} haqida to‘rt qator she’r to‘qi va ifodali o‘qi!', 90],
    ['{y}, uydagi eng g‘alati buyumni top va uni televizorda sotgandek maqta!', 60],
    ['{y}, 30 soniya «ha» va «yo‘q» demay {g}ning savollariga javob ber!', 30],
  ],
  ogir: [
    ['{y}, bugungi idishlar senda!', 0],
    ['{y}, bir kun davomida telefoningda {g}ning rasmi tursin!', 0],
    ['{y}, {g}ni maqtab, uch gaplik xabar yoz va yubor!', 120],
    ['{y}, ertaga nonushta tayyorlash senda!', 0],
    ['{y}, {g} uchun shirinlik senda!', 0],
    ['{y}, bugun kechgacha {g}ni «Chempion» deb chaqir!', 0],
    ['{y}, keyingi filmni {g} tanlaydi, sen indamay ko‘rasan!', 0],
    ['{y}, bugun choy tashish senda!', 0],
    ['{y}, xonangni uch daqiqa yig‘ishtir!', 180],
    ['{y}, 30 soniya planka tushib tur!', 30],
    ['{y}, 20 marta o‘tirib tur, {g} ovoz chiqarib sanasin!', 75],
    ['{y}, {g} uchun tantanali gimn to‘qi va tik turib kuyla!', 90],
    ['{y}, bir daqiqa to‘xtamay raqsga tush, musiqani {g} tanlaydi!', 60],
    ['{y}, «Men nega yutqazdim» mavzusida bir daqiqalik ma’ruza o‘qi!', 60],
  ],
};

export const TASKS = Object.fromEntries(Object.entries(RAW).map(([level, list]) => [
  level, list.map(([text, sec]) => ({ text, sec, level })),
]));

/** Kubok yutqazilsa og'ir, aks holda farqqa qarab. gapMs null = yutqazgan marraga yetmagan. */
export function levelOf(gapMs, cup = false) {
  if (cup) return 'ogir';
  return gapMs !== null && gapMs < 1000 ? 'yengil' : 'orta';
}

/** Uchta karta tarqatadi. use() qilingan shart, hammasi chiqib bo'lmaguncha qaytmaydi. */
export class Deck {
  #used = new Set();

  deal(level, rnd = Math.random) {
    let left = TASKS[level].filter((t) => !this.#used.has(t));
    if (left.length < 3) {
      TASKS[level].forEach((t) => this.#used.delete(t));
      left = [...TASKS[level]];
    }
    return Array.from({ length: 3 }, () => left.splice(Math.floor(rnd() * left.length), 1)[0]);
  }

  use(task) {
    this.#used.add(task);
  }
}

export const fillNames = (text, loser, winner) => text.replace(/\{([yg])\}/g, (_, k) => (k === 'y' ? loser : winner));
