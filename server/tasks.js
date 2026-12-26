// {y} = yutqazgan ismi, {g} = g'olib ismi.
// Topshiriqlar hammaga bir xil: jinsga qarab tanlanmaydi.
// Ismga faqat o'zgarmas qo'shimchalar (-ning, -ni) yoki ko'makchilar (uchun, bilan) qo'shing:
// "-ga" qo'shimchasi ismga qarab -ka/-qa bo'lib ketadi.
export const TASKS = [
  '{y}, {g} uchun choy damlab ber!',
  '{y}, uchta hayvon ovoziga taqlid qil. {g} topsin!',
  '{y}, eng kulgili selfingni yubor!',
  '{y}, 10 marta o‘tirib tur, {g} ovoz chiqarib sanasin!',
  '{y}, bir daqiqa robot bo‘lib gapir!',
  '{y}, {g} tanlagan qo‘shiqqa raqsga tush!',
  '{y}, bugungi idishlar senda!',
  '{y}, {g}ning yurishiga taqlid qil!',
  '{y}, sport sharhlovchisi bo‘lib o‘z mag‘lubiyatingni sharhla!',
  '{y}, bitta latifa ayt. {g} kulmasa, yana bittasini ayt!',
  '{y}, bir oyoqda 30 soniya tur!',
  '{y}, keyingi poygagacha {g}ni «Chempion» deb chaqir!',
  '{y}, {g} uchun shirinlik topib kel!',
  '{y}, «Oq choynakka ko‘k qopqoq» deb besh marta tez ayt!',
  '{y}, sevimli qo‘shig‘ingni faqat «miyov» deb kuyla!',
  '{y}, ertaga nonushta tayyorlash senda!',
  '{y}, ob-havo boshlovchisi bo‘lib, uydagi ob-havoni ayt!',
  '{y}, ko‘zingni yumib {g}ning rasmini chiz!',
  '{y}, ikki daqiqa faqat savol bilan gapir!',
  '{y}, {g} bilan tikilish o‘yinini o‘yna: birinchi kulgan yutqazadi!',
  '{y}, xonani besh daqiqa yig‘ishtir, {g} taymer qo‘ysin!',
  '{y}, sekin harakatda «marraga yetib kelish»ni ko‘rsat!',
  '{y}, oxirgi olgan rasmingni ko‘rsat va tarixini aytib ber!',
  '{y}, {g}ning mashhur gapini uning ovozida ayt!',
  '{y}, uch xil kulgini ko‘rsat: yovuz, uyatchan va qirolona!',
  '{y}, mashinangga uzr so‘rab nutq so‘zla!',
  '{y}, bugun choy va suv tashish senda!',
  '{y}, qo‘lingni ishlatmay burningning uchini tilingga tekkizishga urin!',
];

/** Navbatdagi topshiriq: hammasi chiqib bo'lmaguncha takrorlanmaydi. */
export function makeTaskPicker(rnd = Math.random) {
  let bag = [];
  return (loser, winner) => {
    if (!bag.length) bag = [...TASKS];
    const [text] = bag.splice(Math.floor(rnd() * bag.length), 1);
    return text.replace(/\{([yg])\}/g, (_, k) => (k === 'y' ? loser : winner));
  };
}
