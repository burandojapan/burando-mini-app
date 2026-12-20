/* Checkout confirms the frozen server quote before creating an order. */
(() => {
  const cartItems = () => cartData().map(x => ({id:x.id, qty:x.qty, price:x.price, size:x.size||'', color:x.color||''}));
  const key = items => JSON.stringify(items.map(x=>[x.id,x.qty,x.price,x.size||'',x.color||'']).sort());
  let quote, quotedCart, generation=0;
  const code=()=>document.querySelector('#promoCode')?.value?.trim().toUpperCase()||'';
  function bindPromo(){
    const input=document.querySelector('#promoCode'),apply=document.querySelector('#applyPromo');
    if(!input?.setAttribute||!apply)return;
    input.placeholder=V7.text('Promokod (ixtiyoriy)','Промокод (необязательно)');
    input.setAttribute('aria-label',input.placeholder);
    apply.textContent=V7.text('Qo‘llash','Применить');
    input.oninput=()=>{
      generation++;quote=null;
      document.querySelector('#confirmOrder').disabled=true;
      document.querySelector('#splitQuote').textContent=V7.text('Hisobni yangilash uchun «Qo‘llash»ni bosing.','Нажмите «Применить» для пересчёта.');
      if(!code()) V7.loadSplitQuote();
    };
    apply.onclick=()=>V7.loadSplitQuote();
    input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply.click();}};
  }
  V7.ensureSplitQuote = async function(items, total) {
    if (!quote || (quote.promo_code||'')!==code() || quotedCart!==key(items) || quote.expires_at*1000<=Date.now()) {
      await this.loadSplitQuote();
      throw Error(this.text('Hisob yangilandi. Summalarni tekshirib, yana tasdiqlang.','Расчёт обновлён. Проверьте суммы и подтвердите снова.'));
    }
    if (Math.round(Number(quote.subtotal_usd??quote.total_usd)*100)!==Math.round(Number(total)*100)) throw Error(this.text('Savat o‘zgardi','Корзина изменилась'));
    return quote;
  };
  V7.loadSplitQuote = async function() {
    const root=document.querySelector('#splitQuote'), button=document.querySelector('#confirmOrder');
    const current=++generation, items=cartItems();
    bindPromo();
    button.disabled=true; quote=null;
    root.textContent=this.text('Kurs va 50/50 summalar hisoblanmoqda…','Рассчитываем курс и платежи 50/50…');
    try {
      if(code()&&!/^[A-Z0-9_-]{4,32}$/.test(code()))throw Error(this.text('Promokodni tekshiring','Проверьте промокод'));
      const result=await this.request('/api/checkout/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,...(code()?{promo_code:code()}:{}),total:items.reduce((s,x)=>s+x.qty*x.price,0)})});
      if (current!==generation) return;
      if(key(items)!==key(cartItems())) throw Error(this.text('Savat o‘zgardi. Hisobni yangilang.','Корзина изменилась. Обновите расчёт.'));
      if((result.promo_code||'')!==code()) throw Error(this.text('Promokod qo‘llanmadi','Промокод не применён'));
      quote=result; quotedCart=key(items);
      root.innerHTML=`<h3>${this.text('50/50 to‘lov','Оплата 50/50')}</h3><p>${this.text('Buyurtma jami','Всего')}: <b>${esc(money(result.total_usd))} · ${esc(moneyUzs(result.total_uzs))}</b></p><p>${this.text('Hozir 50% oldindan','Сейчас предоплата 50%')}: <strong>${esc(moneyUzs(result.deposit_uzs))}</strong></p><p>${this.text('O‘zbekistonga kelganda qolgan 50%','Остальные 50% после прибытия в Узбекистан')}: <b>${esc(moneyUzs(result.balance_uzs))}</b></p><small>1 USD = ${esc(moneyUzs(result.exchange_rate))} · CBU · ${esc(result.exchange_date)}</small><p>${this.text('O‘zbekistongacha yetkazish narxga kiradi. Mahalliy yetkazish alohida. Kurs buyurtma uchun saqlanadi. Hisob 15 daqiqa amal qiladi.','Доставка до Узбекистана включена. Доставка по Узбекистану оплачивается отдельно. Курс фиксируется в заказе. Расчёт действует 15 минут.')}</p><label class="split-consent"><input id="splitConsent" type="checkbox" required> <span>${this.text('50% hozir, qolgan 50% O‘zbekistonga kelganda to‘lashga roziman. O‘lchamni tekshirdim. Buyurtma asosida keltirilgan mahsulot o‘lchami mos kelmasa, almashtirilmasligini tushundim.','Соглашаюсь оплатить 50% сейчас, остальные 50% после прибытия в Узбекистан. Размер проверен. Понимаю, что обмен товара под заказ из-за неподходящего размера не предусмотрен.')}</span></label><button id="refreshSplitQuote" type="button">↻ ${this.text('Hisobni yangilash','Обновить расчёт')}</button>`;
      if(result.promo_code){
        const rebate=document.createElement('p');rebate.className='promo-saving';
        rebate.textContent=result.promo_code+' · '+this.text('Tejaysiz','Экономия')+' '+money(result.discount_usd);
        root.prepend(rebate);
      }
      root.querySelector('#refreshSplitQuote').onclick=()=>this.loadSplitQuote();
      button.disabled=false;
    } catch(e) {
      if(current!==generation)return;
      window.BurandoShop?.event('quote_error');
      root.textContent=e.message;
      const retry=document.createElement('button');retry.type='button';retry.textContent=this.text('Qayta hisoblash','Повторить расчёт');retry.onclick=()=>this.loadSplitQuote();root.append(retry);
    }
  };
})();
