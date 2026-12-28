/* Checkout confirms the frozen server quote before creating an order. */
(() => {
  const cartItems = () => cartData().map(x => ({id:x.id, qty:x.qty, price:x.price, size:x.size||'', color:x.color||''}));
  const key = items => JSON.stringify(items.map(x=>[x.id,x.qty,x.price,x.size||'',x.color||'']).sort());
  let plan, quote, quotedCart, generation=0;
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
  V7.choosePayment = function(){
    plan=null;quote=null;generation++;
    bindPromo();
    document.querySelector('#confirmOrder').disabled=true;
    document.querySelector('#splitQuote').replaceChildren();
    const picker=document.querySelector('#planPicker');
    picker.querySelector('legend').textContent=this.text('Hozir qancha to‘laysiz?', 'Сколько оплатите сейчас?');
    const buttons=picker.querySelectorAll('[data-plan]');
    for(const b of buttons){
      b.setAttribute('aria-pressed','false');
      b.querySelector('span').textContent=b.dataset.plan==='full'
        ? this.text('To‘liq to‘lov','Вся сумма')
        : this.text('Qolgani yetib kelganda','Остаток по прибытии');
      b.onclick=()=>{
        plan=b.dataset.plan;
        for(const option of buttons)option.setAttribute('aria-pressed',String(option===b));
        return this.loadSplitQuote();
      };
    }
  };
  V7.ensureSplitQuote = async function(items, total) {
    if (!quote || quote.payment_plan!==plan || (quote.promo_code||'')!==code() || quotedCart!==key(items) || quote.expires_at*1000<=Date.now()) {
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
    if(!plan){root.textContent=this.text('Avval to‘lov turini tanlang.','Сначала выберите способ оплаты.');return;}
    root.textContent=this.text('Summa hisoblanmoqda…','Рассчитываем сумму…');
    try {
      if(code()&&!/^[A-Z0-9_-]{4,32}$/.test(code()))throw Error(this.text('Promokodni tekshiring','Проверьте промокод'));
      const result=await this.request('/api/checkout/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items,payment_plan:plan,...(code()?{promo_code:code()}:{}),total:items.reduce((s,x)=>s+x.qty*x.price,0)})});
      if (current!==generation) return;
      if(key(items)!==key(cartItems())) throw Error(this.text('Savat o‘zgardi. Hisobni yangilang.','Корзина изменилась. Обновите расчёт.'));
      if((result.promo_code||'')!==code()) throw Error(this.text('Promokod qo‘llanmadi','Промокод не применён'));
      if(result.payment_plan!==plan)throw Error(this.text('To‘lov turini tasdiqlab bo‘lmadi. Qayta urinib ko‘ring.','Не удалось подтвердить вариант оплаты. Повторите попытку.'));
      const full=plan==='full';
      quote=result; quotedCart=key(items);
      const t=(uz,ru)=>this.text(uz,ru);
      root.innerHTML=`<p>${t('Buyurtma jami','Итого')} · ${esc(money(result.total_usd))} · ${esc(moneyUzs(result.total_uzs))}</p>
        <h3>${t('Hozir to‘laysiz','К оплате сейчас')} · ${full?'100%':'50%'}</h3>
        <strong class="plan-now">${esc(moneyUzs(full?result.total_uzs:result.deposit_uzs))}</strong>
        <p>${full?t('Mahsulot uchun qoldiq qolmaydi.','Остатка за товар не будет.'):t('O‘zbekistonga kelganda','По прибытии в Узбекистан')+' · '+esc(moneyUzs(result.balance_uzs))}</p>
        <small>1 USD = ${esc(moneyUzs(result.exchange_rate))} · ${esc(result.exchange_source)} · ${esc(result.exchange_date)}</small>
        <p>${t('Kurs buyurtma uchun saqlanadi. Hisob 15 daqiqa amal qiladi. O‘zbekistongacha yetkazish narxga kiradi. Mahalliy yetkazish alohida.','Курс фиксируется в заказе. Расчёт действует 15 минут. Доставка до Узбекистана включена, по стране оплачивается отдельно.')}</p>
        <label class="split-consent"><input id="splitConsent" type="checkbox" required> <span>${full?t('100% to‘lashga roziman.','Согласен на оплату 100%.'):t('50% hozir, qolganini O‘zbekistonga kelganda to‘layman.','Оплачу 50% сейчас, остальное по прибытии в Узбекистан.')} ${t('O‘lchamni tekshirdim. Buyurtma asosida keltirilgan mahsulot o‘lchami mos kelmasa, almashtirilmasligini tushundim.','Размер проверен. Понимаю, что обмен товара под заказ из-за неподходящего размера не предусмотрен.')}</span></label>
        <button id="refreshSplitQuote" type="button">${t('Hisobni yangilash','Обновить расчёт')}</button>`;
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
