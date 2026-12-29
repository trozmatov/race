# 🏁 Gazni bos!

Ikki kishilik real vaqtdagi onlayn poyga. Yutqazgan hazil shart bajaradi.

- **Frontend:** Vite, oddiy JavaScript, HTML5 Canvas (rasm va ovozlar kod bilan yaratiladi)
- **Backend:** Node.js, Express, Socket.io. Baza yo‘q, xonalar xotirada
- Bitta servis: server tayyor frontendni ham o‘zi tarqatadi

## Kompyuterda ishga tushirish

Node.js 20.19 yoki yangiroq kerak.

```bash
npm install
npm run dev      # http://localhost:5173, kod o‘zgarsa o‘zi yangilanadi
```

Tayyor versiya (Railway’dagi kabi):

```bash
npm run build
npm start        # http://localhost:3000
npm test         # qoidalar va server testlari
```

3000-port band bo‘lsa: `PORT=3100 npm run dev`.
Ikki kishi bo‘lib sinash uchun ikkita alohida oyna oching.

Telefonda sinash (bir Wi-Fi): `npm run build`, keyin `npm run telefon` va u ko‘rsatgan **https** manzil. Giroskop faqat https’da ishlaydi; sertifikat shu kompyuterda yasalgani uchun telefon bir marta ogohlantiradi. Railway’da https tayyor.

## Qoidalar

Yo‘lda to‘siq yo‘q: ikki mashina marraga kim birinchi yetishini hal qiladi.

| | |
|---|---|
| Burish | telefonni rul kabi qiyshaytiring. Datchik bo‘lmasa yoki o‘chirilsa: ◀ ▶, yo‘lning chap/o‘ng yarmi yoki ← → |
| GAZ | ushlab tursangiz tezlashadi (↑). Tormoz va uzatmalar yo‘q |
| Burilish | ichki tomoni (yashil strelkalar) 8% tezroq, tashqi tomoni shuncha sekin. Ichkaridan chiqsangiz, turtki va nitro olasiz |
| Nitro | burilish va ⚡ dan yig‘iladi. Har bosish (probel) bitta zarba, bakka 3 ta sig‘adi |
| ⚡ | zarbaning uchdan birini beradi |
| Havo oqimi | raqibning orqasidan yursangiz, tezlashasiz va nitro to‘ladi |
| Zo‘r start | «KETDIK!» chiqqach 0,35 soniya ichida GAZ bosing. Erta bossangiz, imkoniyat ketadi |

**Kompyuter bilan poyga:** raqib yutsangiz kuchayadi, yutqazsangiz yengillashadi.

### Mashinalar

| | Kuchli tomoni | Zaif tomoni |
|---|---|---|
| Sport | hammasi o‘rtacha | – |
| Matiz | burilishda tezroq yuradi | to‘g‘ri yo‘lda biroz sekin |
| Drift | burilishdan otilib chiqadi | nitrosi qisqaroq |
| Muskul | nitrosi uzunroq | burilishdan sekinroq chiqadi |
| Yuk mashinasi | raqib orqasida juda tez | sekin jo‘naydi |

Sonlari `shared/cars.js` da. O‘zgartirsangiz, `npm test` ularning tengligini tekshiradi. Mashinani xonada va poygalar orasida almashtirish mumkin.

### Kubok, unvon va hazillar

- **Kubok:** kim avval 3 marta yutsa, kubok uniki. Keyin hisob noldan boshlanadi.
- **Turtish:** yonma-yon mashinalar bir-birini itaradi. Turtayotgan va og‘irroq mashina kamroq suriladi (`mass`, `shared/cars.js`).
- **Sirli quti:** 🍉 po‘choq (orqaga tashlanadi, bosgan raqib sirg‘aladi), 🛡️ qalqon (9 soniya, bitta po‘choqdan saqlaydi), 🧲 magnit (oldindagi raqibga tortadi). Orqada qolganga magnit ko‘proq chiqadi. Kompyuterda E yoki Enter.
- **Tramplin:** uchgan zahoti bursangiz, mashina to‘la aylanadi va nitro oladi; kech bursangiz, sekinlashadi. Sonlari `shared/constants.js` da (`TOUCH`, `RAMP`).
- **Unvonlar:** har poygadan keyin ikkalasiga haydashiga qarab hazil unvon beriladi.
- **Reaksiyalar:** poyga paytida 😂 😱 👋 🐢 (kompyuterda 1–4) raqibning ekranida ham chiqadi.
- **Foto-finish:** farq 0,4 soniyadan kam bo‘lsa, marra sekin ko‘rsatiladi.
- **Manzaralar:** Tungi shahar, Qizilqum, Qorli dovon, Samarqand navbat bilan almashadi.
- **Natija rasmi:** «Rasmini ulashish» telefonda ulashish oynasini ochadi, kompyuterda faylni saqlaydi.
- **Vibratsiya:** Android’da toza burilish, sirpanish, nitro, raqib reaksiyasi va marrada. iPhone brauzerlari buni qo‘llamaydi.

### Bo‘yoq jangi

Xonada **🎨 Bo‘yoq jangi** (katta xarita) yoki **⚡ Tezkor jang** (kichik maydon) tanlansa, poyga o‘rniga qonsiz otishma boshlanadi. Hisob, kubok va shartlar poyga bilan umumiy.

- Birinchi shaxs ko‘rinishi, telefon tik holatda. Ekranning chap tomoni: yurish, ko‘z raqib tomonga o‘zi buriladi. O‘ng tomonni surish: atrofga o‘zingiz qaraysiz, qo‘yib yuborsangiz 0,7 soniyadan keyin yana raqibga buriladi.
- **OTISH**ni bosib tursangiz ketma-ket otadi, ushlab sursangiz buriladi ham. Nishon sariq bo‘lsa, shar raqibga to‘g‘rilanadi.
- Kompyuterda: WASD va ↑↓ yurish, ←→ yoki sichqonchani surish burilish, probel otish.
- **Katta xaritalar:** Qasr, Omborxona, Tungi shahar va Qorli maydon, xonada (yoki robot bilan jangdan oldin) tanlanadi yoki navbat bilan almashadi. Qoidalari `shared/duel.js` (`BIG.maps`), ko‘rinishi `client/src/duelworld.js` (`LOOKS`). 9 tegish, 2,5 daqiqa. Har o‘yinchida 3 jon (`LIVES`). Shar 110 birlikdan uzoqqa uchmaydi. Joni tugagan o‘yinchi raqibdan eng uzoq joydan davom etadi.
- **Qasr:** ikki hovli, ustunli zal, olti xona va garaj (`client/src/mansion.js`). Devor qaysi xonaga qarasa, o‘sha xonaning rangini oladi. Divan, stol, deraza, favvora va yengil mashina pastak: ustidan otsa bo‘ladi, yurib o‘tib bo‘lmaydi.
- **Mini-xarita:** raqib faqat ko‘ringanda yoki otganda chiqadi.
- **Sovg‘a:** jang boshidan o‘rta chiziqda qo‘l soati (Cartier Panthère) turadi. Tekkan o‘yinchi uni olib qochadi, jami 20 soniya saqlasa, hisobdan qat’i nazar yutadi. Joni tugasa, soat o‘sha yerga tushadi, yig‘ilgan soniyalari saqlanadi. Rasmi olgan o‘yinchiga ko‘rinadi: `client/src/watchart.js` (`GIFT_*`, `shared/duel.js`).
- **Bonuslar:** markazda qalqon (bitta sharni qaytaradi) va uch tomonga otish (5 marta) navbat bilan chiqadi.
- **Tezkor jang:** raqibga **5 marta** bo‘yoq tekkizgan yutadi. 75 soniyada tugamasa, oldindagi yutadi; teng bo‘lsa, birinchi tekkizgan.
- 4 ta shar bor, vaqt bilan to‘ladi. Qutilar 3 zarbada sinadi, devor sinmaydi.
- Tegishni server hal qiladi (`shared/duel.js`). Robot bilan o‘ynaganda xuddi shu kod brauzerda ishlaydi.

### Kamon

**🏹 Kamon**: ikki kamonchi ikki qal’a minorasida bir-biriga so‘rg‘ichli o‘q otadi. Hisob, kubok, shart va uzuk umumiy.

- Bitta barmoq: maydonni bosib tursangiz, kamonchi turib kamonni tortadi, sursangiz nishonga oladi, qo‘yib yuborsangiz otadi. Bosilmaganda devor ortida yashirinadi va unga o‘q tegmaydi. ◀ ▶ boshqa ochiq joyga yuguradi.
- Kompyuterda: sichqonchani bosib surish yoki probel (tortish) va ←→↑↓ (nishon), A va D yugurish.
- Halqa to‘lguncha tortilsa, o‘q nishon markaziga boradi, chala tortilgani pastga tushadi. 2,6 soniyadan ko‘p ushlansa, qo‘l titraydi.
- Shamol har 9 soniyada o‘zgaradi va o‘qni yonga suradi. Yo‘nalishi tepadagi belgi va bayroqlarda ko‘rinadi.
- Gavda 1, bosh 2, uchib o‘tgan shar 1 ochko. 10 ochko yoki 90 soniya; teng bo‘lsa, birinchi tekkizgan yutadi. Tekkan o‘yinchi 1 soniya tura olmaydi.
- Qoidalar va hakam `shared/archery.js` da: serverda ham, robot bilan o‘yinda ham shu kod ishlaydi.

### Grafika

Uchala o‘yin bitta 3D chizuvchida (`client/src/stage.js`, WebGL2): bitta quyosh, yumshoq soya, tuman, kod bilan chizilgan teksturalar. Tashqi rasm va kutubxona yo‘q.

- Darajasi Avto, Past, O‘rta yoki Yuqori: xonada va natija ekranida tanlanadi. Avto telefonda O‘rta, kompyuterda Yuqoridan boshlaydi va sekinlashsa, o‘zi pasaytiradi.
- Barcha ranglar, yorug‘lik, kamera, effekt va darajalar `client/src/grafika.js` da.
- Qurilmada “harakatni kamaytirish” yoqilgan bo‘lsa, silkinish va tebranish o‘chadi.

### Uzuk

Natija ekranida **💍 Uzuk berish** bosilsa, raqibga quticha boradi (xohlasa, 60 belgigacha so‘z bilan). U ochib, **Qabul qilaman** yoki **Hozir emas** deb javob beradi, unga qadar yangi o‘yin boshlanmaydi. Har kim har o‘yindan keyin bir marta bera oladi. Qabul qilingan uzuk oluvchi xonadan chiqquncha saqlanadi: ismi yonida, jangda qo‘lida va natija rasmida ko‘rinadi. Yozilgan so‘z rasmga tushmaydi. Robot bilan o‘yinda yo‘q.

### Shart

| Natija | Shart |
|---|---|
| Farq 1 soniyadan kam | yengil |
| Farq ko‘proq yoki marraga yetmagan | o‘rtacha |
| Kubok yutqazildi | og‘ir, tavakkal qilib bo‘lmaydi |

1. G‘olib uchta yopiq kartadan birini ochadi yoki shartni o‘zi yozadi.
2. Yutqazgan **Boshladim** ni bosadi (taymer ketadi) yoki **Ikki karra yoki hech narsa** deb revansh so‘raydi: yutsa shart bekor, yutqazsa yana bitta qo‘shiladi. Ketma-ket ko‘pi bilan 2 marta, g‘olib rad etishi mumkin.
3. G‘olib **Bajarildi** yoki **Qayta** (ko‘pi bilan 2 marta) ni bosadi. Istalgan payt **Kechirdim** desa ham bo‘ladi.

Shart hal bo‘lmaguncha oddiy yangi poyga boshlanmaydi.

## Fayllar

```
shared/            server va brauzer uchun umumiy
  constants.js     tezlik, masofa, vaqtlar, ranglar (balans shu yerda)
  track.js         seed bo‘yicha burilishlar va ⚡
  car.js           mashina fizikasi: gaz, rul, burilish, nitro, havo oqimi
  cars.js          mashinalar va ularning xususiyatlari
  bot.js           kompyuter haydovchi
  duel.js          bo‘yoq jangi qoidalari va hakami
  duelbot.js       jangdagi robot
  archery.js       kamon qoidalari, o‘q uchishi va hakami
  archerybot.js    kamonchi robot
  path.js          xaritada yo‘l topish (robot va ko‘zni eshikka burish)
  titles.js        hazil unvonlar
server/
  index.js         ishga tushirish (PORT, 0.0.0.0)
  app.js           Express va Socket.io hodisalari
  room.js          xona, sanoq, g‘olib, hisob, qayta ulanish
  forfeit.js       shart bosqichlari: karta, tavakkal, taymer, tasdiq
  tasks.js         shartlar ro‘yxati (yangisini shu yerga qo‘shing)
client/
  index.html
  src/main.js      ekranlar va tarmoqni bog‘laydi
  src/tilt.js      telefonni qiyshaytirib burish (giroskop)
  src/ui.js        kirish, xona, natija ekranlari
  src/forfeit.js   natija ekranidagi shart bloki
  src/ring.js      uzuk berish oynasi
  src/ringart.js   uzuk, quticha va qo‘l rasmlari
  src/race.js      bitta poyga
  src/duelgame.js  bitta bo‘yoq jangi
  src/bout.js      jang va kamonning umumiy qismi: ismlar, vaqt, reaksiyalar
  src/archergame.js  bitta kamon o‘yini
  src/archerview.js  kamon sahnasi, kamera va ekrandagi belgilar
  src/archerworld.js minoralar, o‘rmon, o‘t, tepaliklar
  src/archerman.js   kamonchi, kamon va o‘q
  src/archerfx.js    zarralar va ball yozuvlari
  src/duelview.js  jangni o‘yinchi ko‘zi bilan chizish
  src/human.js     raqibning odam qiyofasi
  src/watch.js     sovg‘a soat (3D)
  src/watchart.js  soatning katta rasmi
  src/mansion.js   Qasr xaritasining ko‘rinishi
  src/duelworld.js qolgan jang xaritalari, quti va bonuslar
  src/build.js     xarita quruvchi: devor, quti, chiroq
  src/grafika.js   uchala o‘yinning ranglari, yorug‘ligi va grafika darajalari
  src/stage.js     3D chizuvchi: shaderlar, soyalar, shakllar (WebGL2)
  src/textures.js  kod bilan chizilgan teksturalar
  src/sparks.js    zarralar
  src/raceview.js  poyga kamerasi va effektlari
  src/raceworld.js to‘rt manzara: shahar, cho‘l, Samarqand, qor
  src/racecars.js  5 ta hajmli mashina
  src/peer.js      sherik harakatini silliqlash (interpolatsiya)
  src/render.js    poyga ekrani (WebGL2 bo‘lmasa, tepadan ko‘rinish)
  src/scenery.js   tepadan ko‘rinish manzaralari
  src/replay.js    foto-finish
  src/share.js     ulashiladigan natija rasmi
  src/cars.js      mashina shakllari
  src/draw.js      mashina, avatar, ⚡ rasmlari
  src/effects.js   uchqun, konfetti
  src/hud.js, audio.js, haptics.js, input.js, net.js, style.css
test/              avtomatik testlar
```

## Qanday sinxronlanadi

- Server `seed` va boshlanish vaqtini yuboradi. Brauzerlar soatini server bilan moslaydi, shuning uchun sanoq ikkalasida birga tugaydi.
- Har o‘yinchi holatini sekundiga 15 marta yuboradi. Server uni tekshirib (imkonsiz tezlik rad etiladi) sherigiga uzatadi.
- G‘olib xabar kelish tartibi bilan emas, marra vaqti bilan aniqlanadi. Birinchi yetib kelgandan keyin ikkinchisi 30 soniya kutiladi.
- **Poyga paytida** uzilgan o‘yinchi 15 soniya kutiladi. **Xona va natija ekranida** 5 daqiqa: telefonda havola yoki selfi yuborish uchun boshqa ilovaga o‘tganda xona yopilib qolmasin.
- Vaqtlar `server/room.js` dagi `DEFAULT_TIMING` da.

## Railway’ga joylash

### 1. GitHub

Kod [github.com/trozmatov/race](https://github.com/trozmatov/race) da. O‘zgartirishdan keyin yuklash:

```bash
git add .
git commit -m "Nima o‘zgargani"
git push
```

### 2. Railway’da servis ochish

1. [railway.com/new](https://railway.com/new) ga kiring.
2. **Deploy from GitHub repo** ni bosing. Birinchi marta bo‘lsa, GitHub’ni ulang va shu repoga ruxsat bering.
3. `race` reposini tanlang va **Deploy** ni bosing.
4. Buyruqlar `railway.json` da tayyor, hech narsa sozlash shart emas. `PORT` ni ham qo‘shmang, uni Railway beradi.
5. **View logs** da `Gazni bos! http://localhost:...` chiqsa, server ishlayapti.

### 3. Public domen olish

1. Servisni bosing → **Settings** → **Networking** → **Public Networking**.
2. **Generate Domain** ni bosing. Portni Railway o‘zi topadi; so‘rasa, logdagi portni tanlang.
3. `https://….up.railway.app` manzilini telefonda oching, xona yarating va havolani sherigingizga yuboring.

### Muhim

- **Replicas 1 ta bo‘lsin.** Xonalar bitta server xotirasida: ikki nusxada o‘yinchilar bir-birini topa olmaydi.
- Yangi versiya joylanganda yoki server qayta ishga tushganda ochiq xonalar yo‘qoladi.
- Keyin `git push` qilsangiz, Railway yangi versiyani o‘zi joylaydi.

| Muammo | Yechim |
|---|---|
| “Application failed to respond” | **Networking** dagi port logdagi portga tengmi, tekshiring |
| “Frontend yig‘ilmagan” | build logini oching: `npm run build` xato bergan |
| Havola ochiladi, xona topilmaydi | server yangilangan: yangi xona oching |
