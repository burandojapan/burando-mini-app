# BURANDO · Mini App savdo vositalari

Do‘kon bosh sahifasida AI sotuvchi, Yaponiya katalogi, Aksiyalar va Ishonch mavjud. Instagram yoki Telegramdan biror bo‘limni bevosita ochish uchun do‘kon manziliga `?shop=seller`, `?shop=collection`, `?shop=fit`, `?shop=offers` yoki `?shop=trust` qo‘shiladi.

## Mahsulotni sotuvga chiqarish

1. Admin panelidagi «Mini App · Savdo vositalari» orqali «Yaponiya katalogi»ni oching. 20 ta On, 30 ta Onitsuka Tiger, 10 ta Nike, 10 ta adidas va 20 ta CANMAKE bor. Bu alohida so‘rov katalogidir. Modellar savatga qo‘shilmaydi. Mijoz yozmoqchi bo‘lsa, Telegramda model va manbasi bilan xabar loyihasi ochiladi.
2. Manba havolasini ochib aynan tanlangan rang, razmer, mavjudlik, soliq va amaldagi narxni tekshiring. Narxlar 20.12.2026 kuni ko‘rilgan ro‘yxat va mahsulot sahifalaridagi yo‘naltiruvchi qiymatlar. Variantga qarab farq qilishi mumkin. On uchun JP razmerlar o‘sha paytda sahifada qolgan variantlardan olingan. Yangilanish avtomatik emas.
3. Oyoq kiyim uchun joriy yen narxini kiriting. «CBU kursini olish» tugmasi USD va JPYning bir xil sanaga tegishli rasmiy kurslaridan foydalanadi. Taklif narxi JPY / USDJPY + 50 USD. Kosmetika uchun yakuniy USD narxini belgilang.
4. «Tahrirlashga o‘tkazish» bosilganda yopiq mahsulot kartasi ochiladi. Foto, ikki tildagi tavsif, ranglar, mavjud razmer va USD narxini tekshiring. Rasm yuklanmasa, nashr qilishga ruxsat berilgan o‘z rasmingizni yuklang. Ma’lumotlar to‘g‘ri bo‘lsa, faol holatni tanlang va saqlang. Nomni saqlab qolsangiz, model so‘rov ro‘yxatidan yo‘qoladi.

## O‘lcham va maslahat

Katalog yordamchisi o‘zbek va rus tillarida so‘z va uch harfli bo‘laklar asosidagi Naive Bayes klassifikatori va aniq filtrlar bilan ishlaydi. Savol, o‘lchov va suhbat tarixi brauzer xotirasida vaqtincha turadi. Tashqi modelga yuborilmaydi. Admin bilan yozishmani mijoz alohida o‘zi ochadi.

Oyoq kiyimda JP yoki CM yorlig‘i oyoqning haqiqiy uzunligidan farq qilishi mumkin. O‘lchamni mijoz o‘zi tasdiqlaydi. Kiyimda ko‘krak yoki bel aylanasi asosiy o‘lchov. Bo‘y va vaznning o‘zi yetarli emas. Bolalar o‘lchamlariga kattalar jadvali qo‘llanmaydi.

- [On erkaklar](https://www.on.com/en-jp/products/cloud-6-m-3mf1007/mens/black-black-shoes-3MF10071043) va [On ayollar](https://www.on.com/en-jp/products/cloud-6-3wf1006/womens/black-black-shoes-3WF10061043)
- [Onitsuka Tiger](https://www.onitsukatiger.com/gb/en-gb/size-guide), [Nike](https://www.nike.com/jp/size-fit/mens-footwear), [adidas](https://support.dtb.adidas.com/static-content/size-charts/en_US/footwear/size-shoes.html)
- [UNIQLO Japan](https://faq.uniqlo.com/articles/FAQ/100004162) bo‘yicha o‘lchovni tekshiring. Model sahifasi umumiy jadvaldan ustun.

## Video, aksiya va ishonch

- «Mahsulot videosi va suratlari»da model va mavzuni tanlang. MP4, JPEG, PNG yoki WebP faylini tanlab ko‘ring. Kadrdagi yuz, telefon, chek va posilka yorlig‘ini tekshiring. Nashrni tasdiqlagach fayl ommaviy saqlash joyiga joylanadi. Kartadan chiqarish faylni ommaviy saqlash joyidan o‘chirmaydi.
- «Hafta tanlovi» avtomatik almashadi. Admin qo‘lda modelni tanlasa, u yana avtomatik rejim yoqilguncha qoladi. Hafta tanlovi chegirmani anglatmaydi. Haqiqiy chegirmani mahsulot muharriridan belgilang. Narx tushishi yangi o‘zgarishdan boshlab 14 kun ko‘rinadi.
- Promokod bitta mahsulotning har bir donasiga yakuniy USD narxini belgilaydi. Sana va vaqt Toshkent bo‘yicha. Kod avval o‘chiq saqlanadi. Faollashtirilgan kodni mijoz buyurtma oynasida kiritadi. Muddati, savat va narx serverda takror tekshiriladi. Amaldagi narx bilan qo‘sh chegirma yo‘q. 50/50 summasi yakuniy narxdan hisoblanadi. Avtomatik to‘lov ulanmagan.
- «Ishonch»da shaxsiy ma’lumotlarsiz to‘liq to‘langan, yetkazilgan buyurtmalarning umumiy soni va tegishli mahsulotlari chiqadi. Sharhlar faqat xaridor roziligi va admin tekshiruvidan so‘ng ko‘rinadi. Qaytarish tartibi ikki tilda tasdiqlanguncha admin bilan buyurtma kodi bo‘yicha bog‘lanish ko‘rsatmasi beriladi.

## Tekshirish

- `node --test cloudflare-live/tests/*.test.mjs tests/*.test.mjs`
- `python -m unittest discover -s tests -p test_boutique.py`
- `python -m unittest discover -s tests -p test_shop_insights.py`

`20261220112000_boutique.sql` migratsiyasi backenddan avval qo‘llanadi. Eski mijozlar promokodsiz buyurtma bera oladi. Server yangilangach Pages arxivini yangilang. Orqaga qaytishda avval Pages’ning oldingi versiyasini, keyin backendning oldingi versiyasini tiklang. Kiritilgan ma’lumotlarni saqlab qolish uchun yangi jadvallarni o‘chirmang.
