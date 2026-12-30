// Customer-side helpers. No identity, measurements or pictures leave this browser.
(() => {
 'use strict';
 const q=s=>document.querySelector(s),tr=(uz,ru)=>lang==='ru'?ru:uz;
 const node=(tag,txt,cls)=>{const e=document.createElement(tag);e.textContent=txt||'';if(cls)e.className=cls;return e};
 function action(label,fn){const b=node('button',label,'c36-btn');b.type='button';b.onclick=fn;return b}
 function read(k){try{return JSON.parse(localStorage.getItem('b36_'+k))||{}}catch{return {}}}
 function write(k,v){try{localStorage.setItem('b36_'+k,JSON.stringify(v))}catch{}}
 const watch=read('watch');
 const scope=p=>[p.brand,p.uniqlo?.who||Stylist.gender(p)||'?',sizeSystem(p),p.category].join('|');
 function alerts(){
   const root=q('#c36News');root.replaceChildren();
   const changed=[];
   for(const id of Object.keys(watch))if(!V7.favorites.has(id))delete watch[id];
   for(const p of products){
     if(!V7.favorites.has(p.id)||!(+p.price>0))continue;
     if(+watch[p.id]>+p.price)changed.push(p);
     else watch[p.id]=+p.price;
   }
   write('watch',watch);
   if(changed.length){
     const box=node('details',null,'c36-box');
     box.append(node('summary',tr('Sevimlilarda narx tushdi','Избранное подешевело')+' · '+changed.length));
     for(const p of changed)box.append(action(title(p)+' · $'+watch[p.id]+' → $'+p.price,()=>openProduct(p.id)));
     box.append(action(tr('Ko‘rdim','Просмотрено'),()=>{for(const p of changed)watch[p.id]=+p.price;alerts()}));
     root.append(box);
   }
   const rows=cartData();
   if(rows.length){
     const box=node('div',null,'c36-box c36-row'),p=rows[0],pic=node('img');
     pic.src=p.image;pic.alt='';pic.loading='lazy';
     const line=node('div'),sum=rows.reduce((n,x)=>n+x.qty*x.price,0);
     line.append(node('b',tr('Savatda','В корзине')+' · '+money(sum)),node('small',title(p)+(rows.length>1?' +'+(rows.length-1):'')));
     box.append(pic,line,action(tr('Davom etish','Продолжить'),openCart));root.append(box)
   }
   root.hidden=!root.childElementCount;
 }
 const news=node('section');news.id='c36News';news.hidden=true;q('#discover').before(news);
 const originalCart=renderCart;
 renderCart=function(){originalCart();alerts()};
 const oldFav=V7.toggleFavorite;
 V7.toggleFavorite=function(id){oldFav.call(this,id);alerts();if(this.favorites.has(id))showToast(tr('Narx tushsa, keyingi kirishda shu yerda ko‘rasiz.','Снижение цены увидите здесь при следующем входе.'))};
 const origDetail=renderProductDetail;
 renderProductDetail=function(){
   origDetail();const p=detailProduct;if(!p)return;
   q('#c36Fit')?.remove();
   const pane=q('#sizeGuide .b-fit');
   if(!pane||singleSize(p))return;
   const strip=node('div',null,'c36-size');strip.id='c36Fit';
   strip.append(action(tr('O‘lchamni topish','Подобрать размер'),()=>{
     pane.scrollIntoView({block:'center'});pane.querySelector('input')?.focus({preventScroll:true})
   }));
   const remembered=read('sizes')[scope(p)];
   if(remembered&&p.sizes.includes(remembered)&&p.brand){
     strip.append(action(tr('Avvalgi','Прошлый')+' · '+localSize(remembered),()=>{
       if(p!==detailProduct)return;
       selectSize(remembered);
       showToast(detailSize===remembered?tr('Tanlandi. Rangni tekshiring.','Выбрано. Проверьте цвет.'):tr('Bu rangda mavjud emas','Нет в этом цвете'))
     }))
   }
   q('#sizeOptions').before(strip);
 };
 const oldAdd=addDetailToCart;
 addDetailToCart=function(){
   const p=detailProduct,size=detailSize,before=JSON.stringify(cart);
   const ret=oldAdd.apply(this,arguments);
   if(p?.brand&&size&&before!==JSON.stringify(cart)&&!singleSize(p)){
     const prefs=read('sizes');prefs[scope(p)]=size;write('sizes',prefs)
   }
   return ret
 };
 const states=['awaiting_payment','received','preparing_japan','shipped_japan','in_transit','arrived_uz','out_for_delivery','delivered'];
 const originalOrders36=renderOrders;
 renderOrders=function(list){
   originalOrders36(list);
   const root=q('#ordersList');
   const refresh=action(tr('Holatni yangilash','Обновить статус'),()=>{refresh.disabled=true;openOrders()});
   root.prepend(refresh);
   // Preview only: count accessible completed orders, never apply credits to checkout.
   const paid=new Set(list.filter(o=>o.payment_status==='paid'&&o.order_status==='delivered'&&o.order_code).map(o=>o.order_code));
   if(paid.size){
     const club=node('details',null,'c36-box');
     club.append(node('summary',tr('Bonus va VIP · sinov','Бонусы и VIP · демо')));
     club.append(node('p',tr('To‘liq to‘langan va yetkazilgan buyurtmalar','Оплаченные и доставленные заказы')+' · '+paid.size));
     club.append(node('b',tr('Sinov ballari','Пробные баллы')+' · '+paid.size+(paid.size>=5?' · VIP':'')));
     club.append(node('p',tr('Bu yerda ko‘ringan har bir yakunlangan buyurtmaga 1 sinov balli. VIP chegarasi 5 ball. Ballar to‘lov va chegirmaga ishlatilmaydi.','За каждый завершённый заказ в списке начисляется 1 демонстрационный балл. VIP от 5 баллов. Эти баллы не дают скидку и не используются для оплаты.')));
     root.prepend(club)
   }
   root.querySelectorAll('.order-card').forEach((card,i)=>{
     const order=list[i],idx=states.indexOf(order.order_status);
     const old=card.querySelector('.order-progress');if(!old)return;
     if(idx<0){old.remove();return}
     const progress=node('details',null,'c36-track');
     progress.append(node('summary',tr('Buyurtma yo‘li','Путь заказа')+' · '+(idx+1)+' / '+states.length));
     states.forEach((s,j)=>{
       const line=node('div',T[lang].statuses[s],j===idx?'current':j<idx?'complete':'later');
       if(j===idx)line.setAttribute('aria-current','step');
       progress.append(line)
     });
     old.replaceWith(progress)
   });
 };
})();