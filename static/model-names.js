// Display-only titles for the confirmed model. A later admin rename always wins.
const modelNames = {
 "BD-000319": [
  "UNIQLO Fleece Button-Up Pullover",
  "Tugmali flis pulover",
  "Флисовый пуловер на кнопках",
  "487929"
 ],
 "BD-000320": [
  "UNIQLO Fleece Jacket",
  "Flis kurtka",
  "Флисовая куртка",
  "469956"
 ],
 "BD-000321": [
  "UNIQLO Soufflé Yarn Crew Neck Sweater",
  "Dumaloq yoqali sviter",
  "Джемпер с круглым вырезом",
  "486080"
 ],
 "BD-000322": [
  "UNIQLO Soufflé Yarn Polo Sweater",
  "Polo yoqali sviter",
  "Свитер поло",
  "487939"
 ],
 "BD-000323": [
  "UNIQLO Lamb Crew Neck Sweater",
  "Qo‘zi junidan dumaloq yoqali sviter",
  "Джемпер из шерсти ягнёнка",
  "486071"
 ],
 "BD-000324": [
  "UNIQLO Broadcloth Stripe Shirt",
  "Yo‘l-yo‘l ko‘ylak",
  "Рубашка в полоску",
  "486590"
 ],
 "BD-000325": [
  "UNIQLO Checked Button-Down Shirt – Navy",
  "To‘q ko‘k katakli ko‘ylak",
  "Тёмно-синяя рубашка в клетку",
  "486588"
 ],
 "BD-000326": [
  "UNIQLO Checked Button-Down Shirt – Green",
  "Yashil katakli ko‘ylak",
  "Зелёная рубашка в клетку",
  "486587"
 ],
 "BD-000327": [
  "UNIQLO Checked Button-Down Shirt – Wine",
  "Bordo katakli ko‘ylak",
  "Бордовая рубашка в клетку",
  "486586"
 ],
 "BD-000328": [
  "UNIQLO EZY Barrel Jeans",
  "EZY Barrel jinsi",
  "Джинсы EZY Barrel",
  "488630"
 ],
 "BD-000329": [
  "UNIQLO Brushed Jersey Wide Pants",
  "Ichki tomoni tukli keng shim",
  "Широкие брюки с начёсом",
  "479284"
 ],
 "BD-000334": [
  "UNIQLO Warm Fleece Sweatpants",
  "Issiq sport shimi",
  "Утеплённые спортивные брюки",
  "486107"
 ],
 "BD-000335": [
  "UNIQLO Warm Fleece Sweatpants – Long",
  "Uzun issiq sport shimi",
  "Утеплённые брюки удлинённого кроя",
  "486108"
 ],
 "BD-000336": [
  "UNIQLO Windproof Fleece Full-Zip Hoodie",
  "Kapyushonli flis kurtka",
  "Ветрозащитная куртка из флиса",
  "486116"
 ],
 "BD-000337": [
  "UNIQLO Boa Fleece Blouson – Navy & Beige",
  "Tukli flis kurtka",
  "Куртка из объёмного флиса",
  "488747"
 ],
 "BD-000338": [
  "UNIQLO Boa Fleece Blouson – Red & Brown",
  "Tukli flis kurtka",
  "Куртка из фактурного флиса",
  "489487"
 ],
 "BD-000339": [
  "UNIQLO Merino Turtleneck Sweater",
  "Baland yoqali merinos sviteri",
  "Свитер из мериноса с высоким воротом",
  "486066"
 ],
 "BD-000340": [
  "UNIQLO Flannel Ombre Check Shirt",
  "Katakli flanel ko‘ylak",
  "Фланелевая рубашка в клетку омбре",
  "486597"
 ],
 "BD-000341": [
  "UNIQLO Flannel Overcheck Shirt – Green",
  "Yashil flanel ko‘ylak",
  "Зелёная фланелевая рубашка",
  "486598"
 ],
 "BD-000342": [
  "UNIQLO Flannel Overcheck Shirt – Natural",
  "Och tusli flanel ko‘ylak",
  "Светлая фланелевая рубашка",
  "486594"
 ],
 "BD-000343": [
  "UNIQLO Pleated Culottes",
  "Taxlamali keng kalta shim",
  "Кюлоты со складками",
  "489190"
 ],
 "BD-000344": [
  "UNIQLO Warm Easy Pants – Short",
  "Issiq shim, qisqaroq pocha",
  "Утеплённые брюки укороченной длины",
  "487263"
 ],
 "BD-000345": [
  "UNIQLO Warm Easy Pants – Long",
  "Issiq shim, uzun pocha",
  "Утеплённые брюки увеличенной длины",
  "487262"
 ],
 "BD-000346": [
  "UNIQLO Warm Stretch Pants – Long",
  "Cho‘ziluvchan issiq shim",
  "Тёплые брюки стрейч удлинённого кроя",
  "487266"
 ],
 "BD-000347": [
  "UNIQLO Warm Smart Pants – Glen Check",
  "Mayda katakli issiq shim",
  "Тёплые брюки в клетку гленчек",
  "487242"
 ],
 "BD-000348": [
  "UNIQLO Seamless Down Parka",
  "Choksiz uslubdagi parka",
  "Пуховая парка Seamless Down",
  "486176"
 ],
 "BD-000349": [
  "UNIQLO Hybrid Down Parka",
  "Hybrid Down parka",
  "Парка Hybrid Down",
  "478277"
 ],
 "BD-000350": [
  "UNIQLO Light Down Volume Jacket",
  "Yengil, hajmli kurtka",
  "Лёгкий объёмный пуховик",
  "486177"
 ],
 "BD-000351": [
  "UNIQLO HEATTECH Soft Pile Socks",
  "HEATTECH yumshoq paypoq",
  "Мягкие носки HEATTECH",
  "462244"
 ],
 "BD-000352": [
  "UNIQLO HEATTECH Half Socks",
  "HEATTECH kalta paypoq",
  "Укороченные носки HEATTECH",
  "462236"
 ],
 "BD-000353": [
  "UNIQLO Sheer Rib Turtleneck T-Shirt",
  "Yupqa baland yoqali kofta",
  "Тонкая водолазка в рубчик",
  "488991"
 ],
 "BD-000354": [
  "UNIQLO Boa Fleece Relaxed Cardigan",
  "Tukli flis kardigan",
  "Свободный кардиган из флиса",
  "488302"
 ],
 "BD-000355": [
  "UNIQLO Soufflé Yarn Relaxed Cardigan",
  "Erkin bichimli kardigan",
  "Свободный кардиган Soufflé Yarn",
  "485340"
 ],
 "BD-000356": [
  "UNIQLO Merino Blend Henley Sweater",
  "Tugmali merinos sviteri",
  "Джемпер хенли с мериносом",
  "488210"
 ],
 "BD-000357": [
  "UNIQLO Merino Blend Henley Sweater – Dark",
  "To‘q rangli merinos sviteri",
  "Тёмный джемпер хенли с мериносом",
  "491086"
 ],
 "BD-000358": [
  "UNIQLO Soufflé Yarn Crew Neck Sweater – Women",
  "Soufflé Yarn ayollar sviteri",
  "Женский джемпер Soufflé Yarn",
  "485310"
 ],
 "BD-000359": [
  "UNIQLO Lamb Crew Neck Sweater – Women",
  "Qo‘zi junidan ayollar sviteri",
  "Женский джемпер из шерсти ягнёнка",
  "489923"
 ],
 "BD-000361": [
  "UNIQLO Lamb High Neck Relaxed Sweater",
  "Baland yoqali keng sviter",
  "Свободный свитер с высоким воротом",
  "488540"
 ],
 "BD-000362": [
  "UNIQLO Merino Peplum Cardigan",
  "Bel qismi burmali kardigan",
  "Кардиган из мериноса с баской",
  "489100"
 ],
 "BD-000363": [
  "UNIQLO Denim Blouse",
  "Jinsi matoli bluzka",
  "Джинсовая блузка",
  "488206"
 ],
 "BD-000364": [
  "UNIQLO Corduroy Barrel Leg Pants",
  "Velvet Barrel shim",
  "Вельветовые брюки Barrel",
  "488202"
 ],
 "BD-000365": [
  "UNIQLO Lamb Colour Block Sweater",
  "Ikki tusli jun sviter",
  "Джемпер с цветовыми блоками",
  "488543"
 ],
 "BD-000366": [
  "UNIQLO Ultra Stretch Skinny Jeans",
  "Tor bichimli elastik jinsi",
  "Облегающие джинсы Ultra Stretch",
  "487977"
 ],
 "BD-000367": [
  "UNIQLO HEATTECH Ultra Stretch Leggings Pants",
  "HEATTECH elastik shim",
  "Легинсы HEATTECH Ultra Stretch",
  "487194"
 ],
 "BD-000368": [
  "UNIQLO Girls Corduroy Mini Skort",
  "Qizlar uchun velvet yubka-shim",
  "Вельветовая юбка-шорты для девочек",
  "488234"
 ],
 "BD-000369": [
  "UNIQLO U Mock Neck T-Shirt",
  "U yarim baland yoqali futbolka",
  "U Футболка с воротником-стойкой",
  "488605"
 ],
 "BD-000370": [
  "UNIQLO U Turtleneck Long T-Shirt",
  "U baland yoqali kofta",
  "U Лонгслив с высоким воротом",
  "488228"
 ],
 "BD-000371": [
  "UNIQLO U Brushed Full-Zip Blouson",
  "U zamokli kalta kurtka",
  "U Куртка на молнии",
  "488599"
 ],
 "BD-000372": [
  "UNIQLO U Double Face Crew Neck Sweater",
  "U ikki qatlamli sviter",
  "U Джемпер Double Face",
  "488758"
 ],
 "BD-000373": [
  "UNIQLO U 3D Mock Neck Sweater",
  "U 3D tik yoqali sviter",
  "U 3D Свитер со стойкой",
  "486082"
 ],
 "BD-000374": [
  "UNIQLO U Lamb V-Neck Cardigan",
  "U V yoqali jun kardigan",
  "U Кардиган с V-образным вырезом",
  "488760"
 ],
 "BD-000375": [
  "UNIQLO U Brushed Cotton Shirt",
  "U yumshoq paxta ko‘ylak",
  "U Хлопковая рубашка с начёсом",
  "486610"
 ],
 "BD-000376": [
  "UNIQLO U Drape Shirt",
  "U erkin tushadigan ko‘ylak",
  "U Рубашка из струящейся ткани",
  "488801"
 ],
 "BD-000377": [
  "UNIQLO Barrel Chinos",
  "Barrel chino shim",
  "Брюки чинос Barrel",
  "487214"
 ],
 "BD-000378": [
  "UNIQLO U Easy Wide Pants",
  "U keng shim",
  "U Свободные брюки",
  "487270"
 ],
 "BD-000379": [
  "UNIQLO U Brushed Jersey Wide Pants",
  "U keng trikotaj shim",
  "U Широкие трикотажные брюки",
  "487257"
 ],
 "BD-000380": [
  "UNIQLO Brushed Jersey Wide Pants – Long",
  "Uzun pochali keng trikotaj shim",
  "Удлинённые трикотажные брюки",
  "491303"
 ],
 "BD-000381": [
  "UNIQLO Fleece Short Jacket",
  "Kalta flis kurtka",
  "Короткая флисовая куртка",
  "488222"
 ],
 "BD-000382": [
  "UNIQLO U Lamb Stand Collar Cardigan",
  "U tik yoqali kardigan",
  "U Кардиган с воротником-стойкой",
  "488191"
 ],
 "BD-000383": [
  "UNIQLO Lamb Crew Neck Sweater – Women",
  "Dumaloq yoqali jun sviter",
  "Джемпер с круглым вырезом",
  "488187"
 ],
 "BD-000386": [
  "UNIQLO Windproof Stand Blouson",
  "Tik yoqali shamolpo‘sh",
  "Ветровка с воротником-стойкой",
  "486167"
 ],
 "BD-000387": [
  "UNIQLO Short Blouson",
  "Kalta uniseks kurtka",
  "Короткая куртка унисекс",
  "486821"
 ]
};
