/* V7 enhancements: use existing catalog/cart/detail components. */
const V7 = {
  settings: {},
  banners: [],
  bannerIndex: 0,
  bannerPaused: false,
  favorites: new Set(
    JSON.parse(localStorage.getItem("burando_favorites") || "[]"),
  ),
  orders: JSON.parse(localStorage.getItem("burando_order_access") || "[]"),
  text(uz, ru) {
    return lang === "ru" ? ru : uz;
  },
  status(s) {
    return (
      {
        pending: ["To‘lov kutilmoqda", "Ожидается оплата"],
        awaiting_payment: ["To‘lov kutilmoqda", "Ожидается оплата"],
        receipt_submitted: ["Chek yuborildi", "Чек отправлен"],
        under_review: ["Tekshirilmoqda", "На проверке"],
        deposit_paid: ["50% to‘landi · qolgan 50% O‘zbekistonga kelganda", "Оплачено 50% · остаток после прибытия в Узбекистан"],
        paid: ["To‘landi", "Оплачено"],
        rejected: ["Rad etildi", "Отклонено"],
      }[s]?.[lang === "ru" ? 1 : 0] || s
    );
  },
  async request(url, options = {}) {
    const r = await fetch(url, {
      ...options,
      cache: "no-store",
      signal: AbortSignal.timeout(["/api/settings", "/api/banners", "/api/boutique", "/api/reviews", "/api/checkout/quote"].includes(url) ? 95000 : 30000),
    });
    const data = await r.json();
    if (!r.ok)
      throw Error(
        typeof data.detail === "string"
          ? data.detail
          : this.text("So‘rovda xatolik", "Ошибка запроса"),
      );
    return data;
  },
  access(code) {
    return this.orders.find((o) => o.code === code);
  },
  remember(code, token) {
    this.orders = this.orders.filter((o) => o.code !== code);
    this.orders.unshift({ code, token });
    localStorage.setItem(
      "burando_order_access",
      JSON.stringify(this.orders.slice(0, 50)),
    );
  },
  toggleFavorite(id) {
    this.favorites.has(id) ? this.favorites.delete(id) : this.favorites.add(id);
    if(this.favorites.has(id)) window.BurandoShop?.event('favorite',id);
    localStorage.setItem(
      "burando_favorites",
      JSON.stringify([...this.favorites]),
    );
    renderProducts();
    if (detailProduct) renderProductDetail();
  },
  async share() {
    if (!detailProduct) return;
    const url = new URL(location.origin);
    url.searchParams.set("product", detailProduct.id);
    try {
      if (navigator.share)
        await navigator.share({ title: title(detailProduct), url: url.href });
      else {
        await navigator.clipboard.writeText(url.href);
        showToast(this.text("Havola nusxalandi", "Ссылка скопирована"));
      }
    } catch (e) {
      if (e.name !== "AbortError")
        showToast(
          this.text("Ulashish imkoni bo‘lmadi", "Не удалось поделиться"),
        );
    }
  },
  async pending(payload) {
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(JSON.stringify(payload)),
    );
    const fingerprint = Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
    let entry = JSON.parse(
      localStorage.getItem("burando_pending_checkout") || "null",
    );
    if (!entry || entry.fingerprint !== fingerprint) {
      const bytes = crypto.getRandomValues(new Uint8Array(32));
      entry = {
        fingerprint,
        idempotency_key: crypto.randomUUID(),
        lookup_token: Array.from(bytes, (b) =>
          b.toString(16).padStart(2, "0"),
        ).join(""),
      };
      localStorage.setItem("burando_pending_checkout", JSON.stringify(entry));
    }
    return entry;
  },
  closePayment() {
    this.paymentGeneration = (this.paymentGeneration || 0) + 1;
    this.paymentCleanup?.(); this.paymentCleanup = null;
    document.querySelector('#paymentModal').classList.remove('open');
    document.querySelector("#paymentBody").replaceChildren();
    this.paymentIsolation?.forEach(([el,was]) => el.inert = was); this.paymentIsolation = null;
    document.body.style.overflow = document.querySelector('.modal.open, .cart-drawer.open') ? 'hidden' : '';
    if (this.paymentReturnFocus?.isConnected && this.paymentReturnFocus.getClientRects().length) this.paymentReturnFocus.focus();
    else document.querySelector('#bottomNav [data-page="orders"]')?.focus();
  },
  async payment(code, freshOrder = null) {
    let access = this.access(code);
    if (!access && tg?.initData) {
      const token = Array.from(
        crypto.getRandomValues(new Uint8Array(32)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      try {
        await this.request(
          "/api/orders/" + encodeURIComponent(code) + "/access",
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              init_data: tg.initData,
              lookup_token: token,
            }),
          },
        );
        this.remember(code, token);
        access = this.access(code);
      } catch (e) {
        showToast(e.message);
        return;
      }
    }
    if (!access) return;
    const modal = document.querySelector("#paymentModal");
    const generation = this.paymentGeneration = (this.paymentGeneration || 0) + 1;
    this.paymentCleanup?.();
    this.paymentCleanup = null;
    if (!modal.classList.contains('open')) {
      this.paymentReturnFocus = document.activeElement;
      this.paymentIsolation = [...document.body.children].filter(el => el !== modal && !['SCRIPT','STYLE'].includes(el.tagName)).map(el => [el, el.inert]);
      this.paymentIsolation.forEach(([el]) => el.inert = true);
    }
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    const root = document.querySelector("#paymentBody");
    root.removeAttribute('aria-busy');
    root.textContent = this.text("Yuklanmoqda…", "Загрузка…");
    document.querySelector('#closePayment').focus({preventScroll:true});
    try {
      const o = freshOrder || await this.request("/api/orders/" + encodeURIComponent(code), {
        headers: { "X-Order-Token": access.token },
      });
      if (generation !== this.paymentGeneration) return;
      const details =
        this.settings["payment_details_" + lang] ||
        this.text(
          "To‘lov rekvizitlari hali sozlanmagan.",
          "Реквизиты пока не настроены.",
        );
      const t = (uz,ru) => this.text(uz,ru);
      const splitPlan = o.payment_plan === 'split_50', second = splitPlan && o.payment_phase === 'balance';
      const cancelled = o.order_status === 'cancelled', delivered = o.order_status === 'delivered';
      const submitted = o.payment_status === 'receipt_submitted', checking = submitted || o.payment_status === 'under_review';
      const waiting = o.payment_status === 'deposit_paid', paid = o.payment_status === 'paid';
      const rejected = o.payment_status === 'rejected';
      const closed = cancelled || delivered;
      const due = !closed && ['pending','awaiting_payment'].includes(o.payment_status);
      const editable = !closed && (due || submitted || rejected);
      const total = new Intl.NumberFormat(lang === 'ru' ? 'ru-RU' : 'en-US', {minimumFractionDigits:2, maximumFractionDigits:2}).format(Number(o.total));
      const stage = splitPlan ? (second ? o.balance_uzs : o.deposit_uzs) : o.total_uzs;
      const amount = value => value == null ? '—' : esc(moneyUzs(value));
      const amountLabel = cancelled ? t('Buyurtma bekor qilindi','Заказ отменён')
        : paid ? t('To‘liq to‘landi','Оплачено полностью')
        : waiting ? t('Oldindan to‘lov tasdiqlandi','Предоплата подтверждена')
        : checking ? t('Chek tekshiruvda','Чек на проверке')
        : rejected ? t('Chek rad etildi','Чек отклонён')
        : due ? (second ? t('Qolgan to‘lov','Остаток к оплате') : splitPlan ? t('Oldindan to‘lov','Предоплата') : t('To‘lov va chek','Оплата и чек'))
        : t('Buyurtma holati','Статус заказа');
      const caption = paid || cancelled ? t('Buyurtma jami','Сумма заказа') :
        splitPlan ? (second ? t('2/2 · Qolgan 50%','2/2 · Остальные 50%') : t('1/2 · Oldindan 50%','1/2 · Предоплата 50%')) : o.payment_plan==='full'?t('To‘liq to‘lov · 100%','Полная оплата · 100%'):t('To‘lov summasi','Сумма платежа');
      const guidance = cancelled ? t('Pul o‘tkazmang. To‘lov qilgan bo‘lsangiz, admin bilan bog‘laning.','Не переводите деньги. Если вы уже оплатили заказ, свяжитесь с администратором.')
        : paid ? t('To‘lov tasdiqlandi. Yetkazish holatini «Buyurtmalar» bo‘limida kuzating.','Оплата подтверждена. Следите за доставкой в разделе «Заказы».')
        : waiting ? t('Qolgan 50% ni buyurtma O‘zbekistonga yetib kelganda to‘laysiz.','Остальные 50% нужно оплатить после прибытия заказа в Узбекистан.')
        : checking ? t('Chekni oldik. Admin to‘lovni tekshiradi. Qayta to‘lamang.','Чек получен. Администратор проверит поступление денег. Не платите повторно.')
        : rejected ? t('Sababini tekshirib, to‘g‘ri chekni yuboring. Pul yechilgan bo‘lsa, qayta to‘lamang.','Проверьте причину и отправьте верный чек. Если деньги списаны, не платите повторно.')
        : due ? t('Quyidagi rekvizitlarga to‘lov qiling va chek rasmini yuboring.','Переведите деньги по реквизитам ниже и отправьте фото чека.')
        : t('Holatni «Buyurtmalar» bo‘limida tekshiring.','Проверьте статус в разделе «Заказы».');
      const current = paid || waiting ? 4 : checking ? 3 : rejected ? 2 : 1;
      const icon = path => '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
      const check = icon('M5 12l4 4L19 6');
      const stepLabels = [t('To‘lov','Оплата'), t('Chek','Чек'), t('Tasdiq','Проверка')];
      const phaseTotal = paid || cancelled ? o.total_uzs : stage;
      const ok = paid || waiting;
      const hasCopy = due && stage != null && Number(stage)>0;
      const title = t('Buyurtma','Заказ');
      const saved = this.settings["payment_details_" + lang];
      const sections = `
        <header class="payment-heading"><small>${title} · ${esc(o.order_code)}</small><h2 id="paymentTitle" aria-live="polite">${amountLabel}</h2></header>
        <ol class="payment-steps" ${closed && !paid || cancelled?'hidden':''}>${stepLabels.map((label,i)=>`<li class="${i+1<current?'done':''}" ${i+1===current?'aria-current="step"':''}><b>${i+1<current?check:i+1}</b><span>${label}</span></li>`).join('')}</ol>
        <section class="pay-focus ${splitPlan?'split-quote':''}" data-mode="${cancelled?'closed':ok?'ok':checking?'review':rejected?'fix':'due'}">
          <div class="pay-top"><h3>${caption}</h3><span class="v7-status" data-status="${escAttr(o.payment_status)}">${cancelled?'×':ok?check:checking?icon('M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2'):rejected?'!':icon('M3 7h18v12H3zM3 11h18M7 15h3')}</span></div>
          <div class="pay-now"><strong>${phaseTotal!=null?amount(phaseTotal):splitPlan?'—':esc(total)+' USD'}</strong>
          <button type="button" id="copyDue" ${hasCopy?'':'hidden'} aria-label="${t('Summani nusxalash','Скопировать сумму')}">${icon('M9 9h11v12H9zM5 15H3V3h11v2')}</button></div>
          <p class="payment-guidance">${guidance}</p>
          ${splitPlan && !second && !paid && !cancelled?`<div class="pay-later"><span>${t('O‘zbekistonga kelganda','По прибытии в Узбекистан')}</span><b>${amount(o.balance_uzs)}</b></div>`:''}
          <div id="firstReceipt"></div>
        </section>
        <details class="payment-total"><summary><span>${t('Buyurtma jami','Итого за заказ')}</span><strong class="v7-amount">${esc(total)} <small>USD</small></strong></summary>
          <div class="pay-breakdown">
          ${(o.items||[]).map(x=>`<div><span>${esc(x.title || x.product_code)} × ${esc(x.qty)}<small>${esc([x.size,x.color].filter(Boolean).join(' · '))}</small></span>${x.line_total!=null?`<b>${esc(money(x.line_total))}</b>`:''}</div>`).join('')}
          ${o.total_uzs!=null?`<div><span>${t('Jami so‘mda','Всего в сумах')}</span><strong class="payment-uzs">${amount(o.total_uzs)}</strong></div>`:''}
          ${splitPlan?`<div><span>${t('Oldindan 50%','Предоплата 50%')}</span><b>${o.deposit_paid_at?'✓ ':''}${amount(o.deposit_uzs)}</b></div><div><span>${t('Qolgan 50%','Остаток 50%')}</span><b>${o.balance_paid_at?'✓ ':''}${amount(o.balance_uzs)}</b></div><small>1 USD = ${amount(o.exchange_rate)} · ${esc(o.exchange_source || "CBU")} · ${esc(o.exchange_date)}<br>${t('Kurs buyurtma uchun saqlangan.','Курс зафиксирован при заказе.')}</small>`:''}
          </div>
        </details>
        <details class="payment-bank" ${due?'open':''} ${due || (rejected && !closed)?'':'hidden'}><summary>${t('To‘lov rekvizitlari','Реквизиты для оплаты')}</summary><pre class="v7-details"></pre><button id="copyPayment" type="button" ${saved?'':'hidden'}>${t('Rekvizitlarni nusxalash','Скопировать реквизиты')}</button></details>
        <section class="payment-receipt-section" ${editable||o.has_receipt||o.rejection_reason?'':'hidden'}>
          <h3 ${editable && !submitted?'':'hidden'}>${t('Chekni yuborish','Отправить чек')}</h3>
          <div id="savedReceipt"></div>
          <button id="replaceReceipt" type="button" aria-expanded="false" aria-controls="receiptPick" ${editable && submitted?'':'hidden'}>${t('Boshqa chek yuborish','Заменить чек')}</button>
          <div id="receiptPick" ${editable&&!submitted?'':'hidden'}>
            <div class="v7-upload" ${editable?'':'hidden'}>
              <label>${icon('M3 4h18v16H3zM3 17l5-5 3 3 4-5 6 7M8 8h1')}<b>${t('Galereya','Галерея')}</b><input id="receiptGallery" aria-label="${t('Galereyadan chek tanlash','Выбрать чек из галереи')}" type="file" accept="image/jpeg,image/png,image/webp"></label>
              <label>${icon('M3 7h5l2-3h4l2 3h5v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 0 1 8 0')}<b>${t('Kamera','Камера')}</b><input id="receiptCamera" aria-label="${t('Chekni suratga olish','Сфотографировать чек')}" type="file" accept="image/*" capture="environment"></label>
            </div>
            <p class="payment-file-help">JPG, PNG, WebP · ${t('5 MB gacha','до 5 МБ')}</p>
          </div>
          <div id="receiptPreview" hidden><img id="receiptPreviewImage" alt="${t('Tanlangan chek','Выбранный чек')}"><p id="receiptFileName"></p><div class="receipt-preview-actions"><button id="cancelReceipt" type="button">${t('Bekor qilish','Отменить')}</button><button id="sendReceipt" type="button">${t('Chekni yuborish','Отправить чек')}</button></div></div>
          <p id="receiptFeedback" role="status" aria-live="polite"></p>
        </section>
        <button id="refreshPayment" type="button">${icon('M4 10a8 8 0 1 1 2 8M4 4v6h6')}${t('Holatni yangilash','Обновить статус')}</button>
        <p id="payUpdate" role="status"></p>
        <details class="payment-access"><summary>${t('Buyurtma havolasini saqlash','Сохранить ссылку на заказ')}</summary><p>${t('Bu maxfiy havola. Uni olgan odam buyurtmaga kira oladi.','Это секретная ссылка. Её получатель получит доступ к заказу.')}</p><button id="copyOrderAccess" type="button">${t('Havolani nusxalash','Копировать ссылку')}</button></details>`;
      root.innerHTML = sections;
      root.scrollTop = 0;
      if (splitPlan) {
        const split = root.querySelector('#firstReceipt');
        if (o.deposit_paid_at && o.payment_phase==='balance') {
          const viewDeposit=document.createElement('button');viewDeposit.type='button';viewDeposit.textContent=this.text('Birinchi 50% chekini ko‘rish','Посмотреть чек первых 50%');
          viewDeposit.onclick=async()=>{
            viewDeposit.disabled=true;
            try {
              const response=await fetch('/api/orders/'+encodeURIComponent(code)+'/receipt?phase=deposit',{headers:{'X-Order-Token':access.token},cache:'no-store'});
              if(!response.ok)throw Error(this.text('Chek yuklanmadi','Не удалось загрузить чек'));
              const url=URL.createObjectURL(await response.blob()),image=document.createElement('img');image.src=url;image.alt=this.text('Oldindan to‘lov cheki','Чек предоплаты');image.className='payment-saved-image';image.onload=()=>URL.revokeObjectURL(url);
              if(generation===this.paymentGeneration){root.querySelector('#depositReceiptImage')?.remove();image.id='depositReceiptImage';split.append(image);}else URL.revokeObjectURL(url);
            }catch(e){showToast(e.message);}finally{viewDeposit.disabled=false;}
          };split.append(viewDeposit);
        }
      }
      document.querySelector('#closePayment').focus({preventScroll:true});
      root.querySelector(".v7-details").textContent = details;
      if (o.has_receipt) {
        const view = document.createElement("button");
        view.textContent = this.text(
          "Yuborilgan chekni ko‘rish",
          "Посмотреть отправленный чек",
        );
        view.onclick = async () => {
          view.disabled = true;
          try {
            const response = await fetch(
              "/api/orders/" + encodeURIComponent(code) + "/receipt",
              { headers: { "X-Order-Token": access.token }, cache: "no-store" },
            );
            if (!response.ok)
              throw Error(
                this.text("Chekni olib bo‘lmadi", "Не удалось загрузить чек"),
              );
            const url = URL.createObjectURL(await response.blob());
            const image = document.createElement("img");
            image.src = url;
            image.alt = this.text("To‘lov cheki", "Платёжный чек");
            image.className = 'payment-saved-image';
            image.onload = () => URL.revokeObjectURL(url);
            if (generation !== this.paymentGeneration) { URL.revokeObjectURL(url); return; }
            root.querySelector('#savedReceipt .payment-saved-image')?.remove();
            root.querySelector('#savedReceipt').append(image);
          } catch (e) {
            showToast(e.message);
          } finally {
            view.disabled = false;
          }
        };
        root.querySelector('#savedReceipt').append(view);
      }

      if (o.rejection_reason) {
        const reason = document.createElement("p");
        reason.className = 'payment-rejection';
        reason.textContent = o.rejection_reason;
        root.querySelector('.payment-receipt-section').prepend(reason);
      }
      const copy = async value => {
        try { await navigator.clipboard.writeText(value); showToast(this.text('Nusxalandi','Скопировано')); }
        catch { showToast(this.text('Nusxalab bo‘lmadi. Matnni belgilab nusxalang.','Не удалось скопировать. Выделите текст и скопируйте.')); }
      };
      const copyDue = root.querySelector("#copyDue");
      copyDue.onclick = () => { if (hasCopy) copy(String(Number(stage))); };
      const replace = root.querySelector('#replaceReceipt');
      const picker = root.querySelector('#receiptPick');
      replace.onclick = () => {
        picker.hidden = !picker.hidden;
        replace.setAttribute('aria-expanded',String(!picker.hidden));
      };
      root.querySelector("#copyPayment").onclick = () => copy(details);
      root.querySelector("#refreshPayment").onclick = () => this.payment(code);
      root.querySelector("#copyOrderAccess").onclick = () =>
        copy(
          location.origin +
            "/#order=" +
            encodeURIComponent(code) +
            "&token=" +
            encodeURIComponent(access.token),
        );
      const locked = !editable;
      let selectedFile, previewURL, uploading = false;
      const feedback = root.querySelector('#receiptFeedback');
      const clearPreview = () => {
        selectedFile = null;
        if (previewURL) URL.revokeObjectURL(previewURL);
        previewURL = null;
        if (!root.querySelector('#receiptPreview')) return;
        picker.hidden = !editable || (submitted && replace.getAttribute('aria-expanded') !== 'true');
        replace.hidden = !editable || !submitted;
        root.querySelector('#refreshPayment').disabled = false;
        root.querySelector('#receiptPreview').hidden = true;
        root.querySelector('#receiptPreviewImage').removeAttribute('src');
        root.querySelector('#sendReceipt').disabled = true;
        root.querySelectorAll('input[type=file]').forEach(x => x.value = '');
      };
      // Keep the current view and focus unless server-side state actually changes.
      let polling = false, pollTimer;
      const hint = root.querySelector('#payUpdate');
      const watching = !closed && (checking || waiting);
      const watchText = this.text('Holat avtomatik yangilanadi.', 'Статус обновится автоматически.');
      const checkStatus = async () => {
        if (document.hidden || uploading || selectedFile || polling || generation !== this.paymentGeneration) return;
        polling = true;
        try {
          const latest = await this.request('/api/orders/'+encodeURIComponent(code), { headers:{'X-Order-Token':access.token} });
          if (generation !== this.paymentGeneration || selectedFile || uploading) return;
          if (latest.order_code === o.order_code && ['order_status','payment_phase','payment_status','payment_version'].some(k=>latest[k]!==o[k])) {
            await this.payment(code,latest);
          } else hint.textContent=watchText;
        } catch {
          if (generation === this.paymentGeneration) hint.textContent=this.text('Aloqa uzildi. Yana tekshiramiz.','Нет связи. Проверим ещё раз.');
        } finally { polling = false; }
      };
      if (watching) {
        hint.textContent=watchText;
        pollTimer=setInterval(checkStatus,30000);
        document.addEventListener('visibilitychange',checkStatus);
      }
      this.paymentCleanup = () => {
        clearInterval(pollTimer);
        document.removeEventListener('visibilitychange',checkStatus);
        clearPreview();
      };
      root.querySelector('#cancelReceipt').onclick = () => { clearPreview(); feedback.textContent = ''; };
      root.querySelector('#sendReceipt').disabled = true;
      for (const input of root.querySelectorAll("input[type=file]")) {
        input.disabled = locked;
        input.onchange = () => {
          const f = input.files[0];
          if (!f) return;
          clearPreview(); feedback.textContent = '';
          if (
            f.size > 5 * 1024 * 1024 ||
            !["image/jpeg", "image/png", "image/webp"].includes(f.type)
          ) {
            feedback.textContent = this.text(
              "JPEG, PNG yoki WebP, 5 MB gacha. Kamera HEIC bersa JPEG formatiga o‘tkazing.",
              "JPEG, PNG или WebP до 5 МБ. Конвертируйте HEIC в JPEG.",
            );
            return;
          }
          selectedFile = f; previewURL = URL.createObjectURL(f);
          root.querySelector('#receiptPreviewImage').src = previewURL;
          root.querySelector('#receiptFileName').textContent = f.name;
          picker.hidden = true;
          replace.hidden = true;
          root.querySelector('#refreshPayment').disabled = true;
          root.querySelector('#receiptPreview').hidden = false;
          root.querySelector('#sendReceipt').scrollIntoView?.({block:'nearest'});
          root.querySelector('#sendReceipt').disabled = false;
        };
      }
      root.querySelector('#sendReceipt').onclick = async () => {
        if (!selectedFile || locked || uploading) return;
        uploading = true; root.setAttribute('aria-busy','true');
        root.querySelectorAll('input, #sendReceipt, #cancelReceipt, #refreshPayment').forEach(x => x.disabled = true);
        feedback.textContent = this.text('Chek yuborilmoqda…','Отправляем чек…');
        const form = new FormData(); form.append('file',selectedFile);
        try {
            await this.request(
              "/api/orders/" + encodeURIComponent(code) + "/receipt" + (o.payment_plan==='split_50'?'?phase='+o.payment_phase:''),
              {
                method: "POST",
                headers: { "X-Order-Token": access.token },
                body: form,
              },
            );
            if (generation === this.paymentGeneration) await this.payment(code);
        } catch (e) {
          if (generation === this.paymentGeneration) feedback.textContent = e.message;
        } finally {
          uploading = false;
          if (generation === this.paymentGeneration) {
            root.removeAttribute('aria-busy');
            root.querySelectorAll('input, #sendReceipt, #cancelReceipt').forEach(x => x.disabled = false);
          }
        }
      };
    } catch (e) {
      if (generation !== this.paymentGeneration) return;
      root.textContent = e.message;
      const retry = document.createElement("button");
      retry.textContent = this.text("Qayta urinish", "Повторить");
      retry.onclick = () => this.payment(code);
      root.append(retry);
    }
  },
  renderBanner() {
    const root = document.querySelector("#v7Banner");
    if (window.StorefrontBanners) {
      root.hidden = true;
      window.StorefrontBanners.admin(this.banners);
      return;
    }
    if (!this.banners.length) {
      root.hidden = true;
      return;
    }
    root.hidden = false;
    const b = this.banners[this.bannerIndex % this.banners.length];
    root.replaceChildren();
    const image = document.createElement("img");
    image.src = b.image;
    image.alt = b["title_" + lang] || "";
    root.append(image);
    const label = document.createElement("strong");
    label.textContent = b["title_" + lang] || "";
    root.append(label);
    if (b.link) {
      const a = document.createElement("a");
      a.href = b.link;
      a.textContent = this.text("Ko‘rish →", "Смотреть →");
      root.append(a);
    }
    const controls = document.createElement("div");
    controls.className = "v7-banner-controls";
    for (const [text, delta] of [
      ["‹", -1],
      ["›", 1],
    ]) {
      const btn = document.createElement("button");
      btn.textContent = text;
      btn.setAttribute(
        "aria-label",
        delta < 0
          ? this.text("Oldingi", "Предыдущий")
          : this.text("Keyingi", "Следующий"),
      );
      btn.onclick = () => {
        this.bannerPaused = true;
        this.bannerIndex =
          (this.bannerIndex + delta + this.banners.length) %
          this.banners.length;
        this.renderBanner();
      };
      controls.append(btn);
    }
    if (this.banners.length > 1) root.append(controls);
    root.onpointerdown = (e) => {
      this.bannerPaused = true;
      this.touchX = e.clientX;
    };
    root.onpointerup = (e) => {
      if (Math.abs(e.clientX - this.touchX) > 40) {
        this.bannerIndex =
          (this.bannerIndex +
            (e.clientX < this.touchX ? 1 : -1) +
            this.banners.length) %
          this.banners.length;
        this.renderBanner();
      }
    };
    root.onfocusin = () => (this.bannerPaused = true);
  },
  translateExtras() {
    document.documentElement.lang = lang;
    const favoriteButton = document.querySelector("#favoritesFilter");
    favoriteButton.title = this.text("Sevimlilar", "Избранное");
    favoriteButton.setAttribute("aria-label", favoriteButton.title);
    document.querySelector("#sortProducts").options[3].text=this.text("Siz uchun","Для вас");
    document.querySelector("#sortProducts").options[0].text = this.text(
      "Yangi kelganlar",
      "Новинки",
    );
    document.querySelector("#sortProducts").options[1].text = this.text(
      "Narx: arzonroq",
      "Цена: по возрастанию",
    );
    document.querySelector("#sortProducts").options[2].text = this.text(
      "Narx: qimmatroq",
      "Цена: по убыванию",
    );
    document.querySelector("#brandFilter").options[0].text = this.text(
      "Barcha brendlar",
      "Все бренды",
    );
    document.querySelector("#sizeFilter").options[0].text = this.text(
      "Barcha razmerlar",
      "Все размеры",
    );
    this.renderBanner();
  },
  async boot() {
    // The local catalog controls are usable even during a backend cold start.
    document.querySelector("#favoritesFilter").onclick = (e) => {
      e.currentTarget.classList.toggle("selected");
      renderProducts();
    };
    document.querySelector("#sortProducts").onchange = renderProducts;
    document.querySelector("#brandFilter").onchange = renderProducts;
    document.querySelector("#sizeFilter").onchange = renderProducts;
    document.querySelector("#minPrice").oninput = renderProducts;
    document.querySelector("#maxPrice").oninput = renderProducts;
    const results = await Promise.allSettled([
      this.request("/api/settings"),
      this.request("/api/banners"),
    ]);
    if (results[0].status === "fulfilled") this.settings = results[0].value;
    document.dispatchEvent(new Event('burando:settings'));
    if (results[1].status === "fulfilled") this.banners = results[1].value;
    const contacts = document.querySelector("#v7Contacts");
    for (const [key, label] of [
      ["telegram_url", "Telegram"],
      ["instagram_url", "Instagram"],
    ]) {
      const value = this.settings[key];
      if (!value) continue;
      const a = document.createElement("a");
      a.href = value;
      a.textContent = label;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      contacts.append(a);
      const iconLink = a.cloneNode(false);
      iconLink.setAttribute('aria-label', label);
      iconLink.title = label;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 24 24');
      svg.setAttribute('aria-hidden', 'true');
      const shapes = key === 'telegram_url'
        ? [['path', {d:'M21 3 3 10l7 3 3 7 8-17ZM10 13l6-6'}]]
        : [['rect', {x:'3',y:'3',width:'18',height:'18',rx:'5'}], ['circle', {cx:'12',cy:'12',r:'4'}], ['circle', {cx:'17.5',cy:'6.5',r:'.8',fill:'currentColor',stroke:'none'}]];
      for (const [tag, attributes] of shapes) {
        const shape = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [name, value] of Object.entries(attributes)) shape.setAttribute(name, value);
        svg.append(shape);
      }
      iconLink.append(svg);
      document.querySelector('#v7TopContacts').append(iconLink);
    }
    document.querySelector('.topbar').classList.toggle('has-social', !!document.querySelector('#v7TopContacts').children.length);
    this.renderBanner();
    if (!window.StorefrontBanners) setInterval(() => {
      if (
        !this.bannerPaused &&
        !document.hidden &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      ) {
        this.bannerIndex++;
        this.renderBanner();
      }
    }, 7000);
    const params = new URLSearchParams(location.hash.slice(1));
    if (params.get("order") && params.get("token")) {
      this.remember(params.get("order"), params.get("token"));
      history.replaceState(null, "", location.pathname + location.search);
      await this.payment(params.get("order"));
    }
  },
};
window.V7 = V7;
document.querySelector('#closePayment').addEventListener('click',()=>V7.closePayment());
document.querySelector('#paymentModal').addEventListener('click',e=>{if(e.target.id==='paymentModal')V7.closePayment();});
document.addEventListener('keydown',e=>{
  const modal=document.querySelector('#paymentModal');if(!modal.classList.contains('open'))return;
  if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();V7.closePayment();}
  if(e.key==='Tab'){
    const controls=[...modal.querySelectorAll('button,input,summary')].filter(el=>!el.disabled&&el.getClientRects().length);
    const first=controls[0]||document.querySelector('#closePayment'),last=controls.at(-1)||first;
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
  }
});
const originalRender = renderProducts;
renderProducts = function () {
  const old = products;
  const favorites = document
    .querySelector("#favoritesFilter")
    ?.classList.contains("selected");
  const brand = document.querySelector("#brandFilter")?.value;
  const size = document.querySelector("#sizeFilter")?.value;
  const min = document.querySelector("#minPrice")?.value;
  const max = document.querySelector("#maxPrice")?.value;
  products = old.filter(
    (p) =>
      (!favorites || V7.favorites.has(p.id)) &&
      (!brand || p.brand === brand) &&
      (!size || p.sizes?.includes(size)) &&
      (!min || p.price >= Number(min)) &&
      (!max || p.price <= Number(max)),
  );
  const sort = document.querySelector("#sortProducts")?.value;
  if (sort === "asc") products.sort((a, b) => a.price - b.price);
  if (sort === "desc") products.sort((a, b) => b.price - a.price);
  const category = activeCategory;
  if (category === "sale") {
    products = products.filter((p) => p.is_sale);
    activeCategory = "All";
  }
  originalRender();
  products = old;
  activeCategory = category;
  document.querySelectorAll(".product-card").forEach((card) => {
    const id = card.dataset.productId;
    const p = products.find((p) => p.id === id);
    if (!p) return;
    const fav = document.createElement("button");
    fav.className = "v7-favorite";
    fav.textContent = V7.favorites.has(id) ? "♥" : "♡";
    fav.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>';
    fav.setAttribute('aria-pressed',String(V7.favorites.has(id)));
    fav.setAttribute("aria-label", V7.text("Sevimlilarga", "В избранное"));
    fav.onclick = (e) => {
      e.stopPropagation();
      V7.toggleFavorite(id);
    };
    card.querySelector(".product-image-wrap").append(fav);
    if (p.is_sale) {
      const badge = document.createElement("span");
      badge.className = "v7-sale";
      badge.textContent = p.discount_percent ? "−" + p.discount_percent + "%" + (p.price_uzs!=null?' USD':'') : "SALE";
      card.querySelector(".product-image-wrap").append(badge);
      if(!p.discount_percent)return;
      const old = document.createElement("del");
      old.textContent = money(p.original_price);
      card.querySelector(".product-price").append(" ", old);
    }
  });
};
const originalCategories = buildCategories;
buildCategories = function () {
  originalCategories();
  if(!products.some(p=>p.is_sale)) return;
  const btn = document.createElement("button");
  btn.className = "category-btn " + (activeCategory === "sale" ? "active" : "");
  btn.textContent = "SALE";
  btn.onclick = () => setCat("sale");
  document.querySelector("#categories").append(btn);
};
const originalDetail = renderProductDetail;
renderProductDetail = function () {
  originalDetail();
  let actions = document.querySelector("#v7DetailActions");
  if (!actions) {
    actions = document.createElement("div");
    actions.id = "v7DetailActions";
    actions.className = "v7-actions";
    document.querySelector(".detail-content").append(actions);
  }
  actions.replaceChildren();
  for (const [label, fn] of [
    [V7.text("Ulashish ↗", "Поделиться ↗"), () => V7.share()],
    [
      V7.favorites.has(detailProduct.id) ? "♥" : "♡",
      () => V7.toggleFavorite(detailProduct.id),
    ],
  ]) {
    const b = document.createElement("button");
    b.type='button';
    const favorite = label === '♥' || label === '♡';
    b.className = favorite ? 'detail-favorite' : 'detail-share';
    b.setAttribute('aria-label',favorite?V7.text('Sevimlilarga','В избранное'):V7.text('Ulashish','Поделиться'));
    if(favorite) b.setAttribute('aria-pressed',String(V7.favorites.has(detailProduct.id)));
    b.innerHTML = favorite ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8Z"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V3m-4 4 4-4 4 4M5 12v8h14v-8"/></svg>';
    if(!favorite) b.append(document.createTextNode(V7.text('Ulashish','Поделиться')));
    b.onclick = fn;
    actions.append(b);
  }
};
const originalTranslate = translate;
translate = function () {
  originalTranslate();
  V7.translateExtras();
};
const originalOrders = renderOrders;
renderOrders = function (orders) {
  originalOrders(orders);
  if (tg?.initData && typeof tg.requestWriteAccess === 'function') {
    const panel = document.createElement('section');
    panel.className = 'v7-notice-panel';
    const notice = document.createElement('button');
    notice.className = 'v7-notice-optin';
    notice.type = 'button';
    const explanation = document.createElement('p');
    explanation.textContent = V7.text('Bot buyurtma va yetkazish holatini shaxsiy Telegram chattingizga yuborishi uchun ruxsat bering. Bu to‘lovni tasdiqlamaydi.', 'Разрешите боту писать о заказе и доставке в личный чат Telegram. Это не подтверждает оплату.');
    const status = document.createElement('p'); status.setAttribute('role','status');
    const granted = tg.initDataUnsafe?.user?.allows_write_to_pm === true;
    // This display hint grants no server-side identity or authorization.
    notice.textContent = granted ? V7.text('Telegram xabarlariga ruxsat berilgan ✓', 'Сообщения Telegram разрешены ✓') : V7.text('Telegram xabarlariga ruxsat berish', 'Разрешить уведомления в Telegram');
    notice.disabled = granted;
    notice.onclick = () => {
      notice.disabled = true;
      try {
        tg.requestWriteAccess(allowed => {
          notice.textContent = allowed ? V7.text('Telegram xabarlariga ruxsat berildi', 'Уведомления в Telegram разрешены') : V7.text('Botni ochib Start bosing va qayta urinib ko‘ring', 'Откройте бота, нажмите Start и повторите');
          notice.disabled = !!allowed;
          status.textContent = allowed ? V7.text('Ruxsat berildi. Do‘kon bildirishnomalari yoqilganida buyurtma holati botdan keladi. Holatni bu yerda ham ko‘rishingiz mumkin.', 'Разрешение получено. При включённых уведомлениях магазина бот будет сообщать о статусе заказа. Его также можно проверить здесь.') : V7.text('Ruxsat berilmadi. Buyurtmalaringizni shu bo‘limda kuzatishingiz mumkin.', 'Разрешение не получено. Вы можете следить за заказами в этом разделе.');
        });
      } catch (_) { notice.disabled = false; showToast(V7.text('Botni ochib Start bosing', 'Откройте бота и нажмите Start')); }
    };
    panel.append(explanation, notice, status);
    document.querySelector('#ordersList').prepend(panel);
  }
  document.querySelectorAll(".order-card").forEach((el, i) => {
    const o = orders[i];
    window.BurandoShop?.feedback(el,o);
    el.querySelector(".order-foot").textContent = V7.status(o.payment_status);
    if (V7.access(o.order_code) || tg?.initData) {
      const b = document.createElement("button");
      b.textContent = V7.text("To‘lov va chek", "Оплата и чек");
      b.onclick = () => V7.payment(o.order_code);
      el.append(b);
    }
  });
};
const telegramOrders = openOrders;
openOrders = async function () {
  if (tg?.initData) {
    await telegramOrders();
    return;
  }
  document.querySelector("#ordersModal").classList.add("open");
  document.body.style.overflow = "hidden";
  document.querySelector("#ordersList").textContent = V7.text(
    "Yuklanmoqda…",
    "Загрузка…",
  );
  const result = await Promise.allSettled(
    V7.orders.map((o) =>
      V7.request("/api/orders/" + encodeURIComponent(o.code), {
        headers: { "X-Order-Token": o.token },
      }),
    ),
  );
  renderOrders(
    result.filter((x) => x.status === "fulfilled").map((x) => x.value),
  );
  if (result.some((x) => x.status === "rejected")) {
    const p = document.createElement("p");
    p.textContent = V7.text(
      "Ayrim buyurtmalar yuklanmadi. Qayta urinib ko‘ring.",
      "Некоторые заказы не загрузились. Повторите попытку.",
    );
    document.querySelector("#ordersList").append(p);
  }
};
V7.boot();

let detailTouchX = 0;
document
  .querySelector("#detailMainImage")
  .addEventListener(
    "touchstart",
    (e) => (detailTouchX = e.changedTouches[0].clientX),
    { passive: true },
  );
document.querySelector("#detailMainImage").addEventListener(
  "touchend",
  (e) => {
    const delta = e.changedTouches[0].clientX - detailTouchX;
    if (Math.abs(delta) < 40 || !detailProduct) return;
    const thumbs = [...document.querySelectorAll(".detail-thumb")];
    const index = thumbs.findIndex((el) => el.classList.contains("active"));
    selectDetailImage(
      (index + (delta < 0 ? 1 : -1) + thumbs.length) % thumbs.length,
    );
  },
  { passive: true },
);
