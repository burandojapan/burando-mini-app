/* Small on-device nearest-neighbour model. Only aggregate reports are requested;
   questions, order tokens, receipt images and contact details never go to a model API. */
(() => {
  'use strict';
  const desk=window.AdminWorkspace;
  if (!desk) return;
  const examples={
    tasks:['nima qilish kerak','qaysi ishni avval qilay','bugungi vazifalar','nimadan boshlay','muhim ishlar','план на сегодня','что проверить'],
    checks:['cheklar','cheklarni ko‘rsat','nechta chek keldi','cheklar navbati','qaysi cheklar tekshiruvda','avans cheki','tekshirilmagan cheklar','проверить чеки','чеки на проверке'],
    awaiting:['kim to‘lamagan','to‘lov kutilmoqda','to‘lanmaganlar','to‘lov kutayotganlar','avans kutilmoqda','qarzdorlar','кто не оплатил','без оплаты'],
    balance:['qoldiq','qolgan 50 foiz','ikkinchi to‘lov kimdan kerak','qoldiq to‘lov','o‘zbekistonga kelganlar','остаток оплаты','вторая оплата'],
    shipping:['yuklar qayerda','jo‘natish kerak','yo‘ldagi buyurtmalar','yetkazish','yuborilganlar','jo‘natmalar','qaysi yuklar yo‘lda','доставка','посылки в пути'],
    sales:['bugungi savdo','savdo qancha','tushum','savdo hisoboti','nechta buyurtma bor','nechta zakaz tushdi','buyurtmalar soni','bugun nechta buyurtma','qancha sotdik','daromad qancha','sotuvlar','сколько заказов','продажи за сегодня','выручка'],
    popular:['top mahsulotlar','eng ko‘p ko‘rilganlar','mashhur mahsulotlar','qaysi modelga qiziqish katta','top tovarlar','ko‘p ko‘rilgan mahsulotlar','популярные товары','топ просмотров'],
    traffic:['tashriflar','qancha odam kirdi','savatga qo‘shishlar','kirishlar','instagramdan necha kishi','trafik','посещения','добавили в корзину'],
    reply:['mijozga nima yozay','mijozga javob','javob tayyorla','ответ клиенту','сообщение клиенту']
  };
  const plain=s=>s.toLowerCase().replace(/[‘’ʻʼ`'´]/gu,'').replace(/[^a-zа-яё0-9]+/giu,' ').trim();
  function terms(s) {
    const list=new Set();
    for(const word of plain(s).split(' ').filter(w=>w.length>1)){
      list.add(':'+word);
      const padded=' '+word+' ';
      for(let i=0;i<padded.length-2;i++)list.add(padded.slice(i,i+3));
    }
    return [...list];
  }
  const corpus=Object.entries(examples).flatMap(([intent,texts])=>texts.map(text=>({intent,features:terms(text)})));
  const freq=new Map();
  for(const x of corpus)for(const f of x.features)freq.set(f,1+(freq.get(f)||0));
  function vector(features) {
    const weights=new Map(features.map(f=>[f,1+Math.log((1+corpus.length)/(1+(freq.get(f)||0)))]));
    const norm=Math.hypot(...weights.values())||1;
    return new Map([...weights].map(([f,w])=>[f,w/norm]));
  }
  for(const sample of corpus)sample.vector=vector(sample.features);
  function intentOf(q){
    const query=vector(terms(q.replace(/bugun(gi)?|hafta(lik)?|oylik|сегодня|недел\S*|месяц|\d+ kun/giu,'')));
    const scores=corpus.map(x=>[x.intent,[...x.vector].reduce((n,[f,w])=>n+w*(query.get(f)||0),0)])
      .sort((a,b)=>b[1]-a[1]);
    if(scores[0][1]<0.23)return '';
    const votes={};
    for(const [intent,score] of scores.slice(0,3))votes[intent]=(votes[intent]||0)+score**3;
    return Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0];
  }
  const card=document.createElement('section');
  card.id='deskAi';card.className='card';
  card.innerHTML='<h2><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 3Q10 12 1 12Q10 12 10 21Q10 12 19 12Q10 12 10 3ZM19 1V8M15.5 4.5H22.5"/></svg> AI yordamchi</h2>'+
    '<form><input id="deskQuestion" type="search" maxlength="180" autocomplete="off" placeholder="Savol yoki BR-… kodi" aria-label="Yordamchiga savol"><button id="deskAsk" type="submit" aria-label="So‘rash">↑</button></form>'+
    '<div class="desk-samples"><button type="button">Cheklar</button><button type="button">Bugungi savdo</button><button type="button">Qoldiq</button><button type="button">Top mahsulotlar</button></div>'+
    '<div id="deskAnswer" role="status" aria-live="polite" hidden></div>';
  $('adminMetrics').after(card);
  const input=$('deskQuestion'),answer=$('deskAnswer');
  let version=0;
  function show(text,links=[]) {
    answer.hidden=false;answer.replaceChildren();
    const p=document.createElement('p');p.textContent=text;answer.append(p);
    for(const [label,action] of links){
      const b=document.createElement('button');b.type='button';b.textContent=label;
      b.onclick=action;answer.append(b);
    }
  }
  const codeButton=o=>[o.order_code,()=>desk.openOrder(o.order_code)];
  const choose=(list,filter=null)=>[
    ...list.slice(0,4).map(codeButton),
    ...(filter && list.length?[['Navbatni ochish',()=>desk.openQueue(filter)]]:[])
  ];
  const sum=n=>Number(n).toLocaleString('uz-UZ')+' so‘m';
  const state=o=>({
    cancelled:'Buyurtma bekor qilingan.',delivered:'Buyurtma yetkazilgan.'
  }[o.order_status]||{
    receipt_submitted:'Chek olindi. To‘lov tasdiqlanishini kuting. Qayta to‘lamang.',
    under_review:'Chek tekshirilmoqda. Qayta to‘lamang.',
    paid:'To‘lov to‘liq tasdiqlangan.',
    deposit_paid:'Oldindan 50% to‘lov tasdiqlangan. Qoldiq O‘zbekistonga kelganda to‘lanadi.',
    rejected:'Chek rad etilgan. Sababini buyurtmada tekshiring.'
  }[o.payment_status]|| (o.payment_phase==='balance'?'Qolgan to‘lov kutilmoqda.':'To‘lov kutilmoqda.'));
  const phase=o=>o.payment_plan==='split_50' ? (o.payment_phase==='balance'?o.balance_uzs:o.deposit_uzs) : o.total_uzs;
  async function ask(value) {
    const question=value.trim(), run=++version;
    if(!adminKey||!question)return;
    input.value=question;
    const q=plain(question), code=question.match(/\bBR-[a-z\d_-]{1,57}\b/i)?.[0].toUpperCase();
    const intent=intentOf(question);
    if(/tasdiqla|rad et|o(chir|.chir)|bekor qil|подтверди|отмени|удали|опубликуй|отправь/i.test(q))
      return show('Yordamchi faqat ma’lumot ko‘rsatadi. To‘lovni tasdiqlashdan oldin bankdagi tushumni tekshiring.');
    if(/foyda|прибыл|расход|xarajat|marja/.test(q))
      return show('Sof foyda uchun tannarx va xarajatlar kerak. «Bugungi savdo» orqali to‘liq to‘langan buyurtmalar summasini ko‘ring.');
    if(code||intent==='reply'){
      if(!code)return show('Buyurtma kodini kiriting. «Mijozga javob» deb yozib, BR-… kodini qo‘shsangiz, matn tayyorlayman.');
      const o=orders.find(x=>x.order_code===code);
      if(!o)return show('Kod topilmadi. Buyurtmalarni yangilang va to‘liq kodni tekshiring.');
      const msg=state(o);
      if(/javob|yoz|ответ|сообщени/.test(q)){
        const draft='Assalomu alaykum! BURANDO · '+code+'. '+msg;
        return show(draft,[['Matnni nusxalash',async()=>{try{await navigator.clipboard.writeText(draft);toast('Nusxalandi');}catch{toast('Matnni belgilab, nusxa oling.');}}],codeButton(o)]);
      }
      return show(code+' · '+msg+(!['cancelled','delivered'].includes(o.order_status)&&o.payment_status!=='paid'&&phase(o)!=null?' Shu bosqich summasi '+sum(phase(o))+'.':''),[codeButton(o)]);
    }
    if(['sales','popular','traffic'].includes(intent)){
      const requested=q.match(/(?:^| )(\d+) (?:kun|дн)/u);
      if(requested && !['1','7','30'].includes(requested[1]))return show('Hisobot bugun, oxirgi 7 yoki 30 kun uchun mavjud.');
      if(/kecha|вчера|last year|yil|ertaga|завтра/.test(q))return show('Hisobot uchun bugun, oxirgi 7 yoki 30 kunni tanlang.');
      const days=/30|oylik|bir oy|месяц/.test(q)?30:/hafta|7 kun|7 дн|недел/.test(q)?7:1;
      const when=(days===1?'Bugun':'Oxirgi '+days+' kun')+' · Toshkent vaqti';
      show('Hisobotni tekshiryapman…');
      try{
        const d=await api('/api/admin/shop-report?days='+days);
        if(run!==version||!adminKey)return;
        if(!Array.isArray(d?.counts)||d.orders==null)throw Error();
        if(intent==='popular'){
          const top=(d.popular||[]).slice(0,4).map(r=>{
            const p=products.find(item=>item.code===r.sku);
            return (p?.name||r.sku)+' · '+r.views+' marta ko‘rildi, '+r.baskets+' marta savatga qo‘shildi';
          });
          return show(when+'\n'+(top.join('\n')||'Hali mahsulot ko‘rishlar qayd etilmagan.'));
        }
        if(intent==='traffic'){
          const count=(kind,src)=>d.counts.filter(r=>r.kind===kind&&(!src||r.source===src)).reduce((n,r)=>n+Number(r.n),0);
          return show(when+'\n'+count('visit')+' ta kirish, shundan Instagram orqali '+count('visit','instagram')+', Telegram orqali '+count('visit','telegram')+'. Savatga qo‘shishlar '+count('basket')+' ta. Bir odam bir necha marta kirishi mumkin.');
        }
        return show(when+'\n'+d.orders+' ta buyurtma. Avans to‘langan '+d.deposits+' ta, to‘liq to‘langan '+d.paid+' ta. To‘liq to‘langanlar jami $'+Number(d.paid_usd).toFixed(2)+'.\nBuyurtma yaratilgan sana bo‘yicha. Test, admin va bekor qilingan buyurtmalar chiqarilgan.');
      }catch{if(run===version)show('Hisobot yuklanmadi. Ulanishni tekshirib, qayta so‘rang.');}
      return;
    }
    if(!desk.isReady())return show('Buyurtmalar yuklanishini kuting. Zarur bo‘lsa panelni yangilang.');
    const live=orders.filter(o=>!['cancelled','delivered'].includes(o.order_status));
    const check=live.filter(o=>['receipt_submitted','under_review'].includes(o.payment_status));
    const awaiting=live.filter(o=>['pending','awaiting_payment'].includes(o.payment_status));
    const balance=awaiting.filter(o=>o.payment_plan==='split_50'&&o.payment_phase==='balance');
    const sent=live.filter(o=>['shipped_japan','in_transit','out_for_delivery'].includes(o.order_status));
    if(intent==='checks')return show(check.length?check.length+' ta chek tekshiruv kutmoqda. Tasdiqlashdan oldin bankdagi tushum bilan solishtiring.':'Tekshiriladigan chek yo‘q.',choose(check,'attention'));
    if(intent==='awaiting')return show('To‘lov kutilayotgan '+awaiting.length+' ta buyurtma bor. Shundan '+balance.length+' tasi ikkinchi to‘lov.',choose(awaiting,'awaiting_payment'));
    if(intent==='balance')return show(balance.length?balance.length+' ta buyurtmada ikkinchi to‘lov kutilmoqda. Jami '+sum(balance.reduce((n,o)=>n+Number(o.balance_uzs),0))+'.':'Hozir ikkinchi to‘lov kutilayotgan buyurtma yo‘q.',choose(balance));
    if(intent==='shipping')return show('Yo‘lda yoki mahalliy yetkazishda '+sent.length+' ta buyurtma bor.',choose(sent));
    if(intent==='tasks')return show('Tekshiriladigan cheklar '+check.length+' ta. To‘lov kutilmoqda '+awaiting.length+' ta. Yo‘lda '+sent.length+' ta.',choose(check.length?check:awaiting));
    show('Cheklar, yo‘ldagi yuklar, qoldiq, savdo yoki eng ko‘p ko‘rilgan mahsulotlar haqida so‘rang. Masalan, «7 kunlik savdo qancha?»');
  }
  card.querySelector('form').onsubmit=e=>{e.preventDefault();ask(input.value);};
  card.querySelectorAll('.desk-samples button').forEach(b=>b.onclick=()=>ask(b.textContent));
  function clear(){version++;answer.replaceChildren();answer.hidden=true;}
  input.oninput=clear;
  document.addEventListener('burando:logout',()=>{clear();input.value='';});
})();
