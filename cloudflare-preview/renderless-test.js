// A separate test origin; never open identity or payment forms.
(() => {
  const unsupported = '#checkoutBtn,#ordersBtn,#openImageSearch,[data-page="orders"]';
  const message = () => (document.documentElement.lang === 'ru'
    ? 'Это тест каталога и корзины. Заказы, фото-поиск и оплата пока отключены.'
    : 'Bu katalog va savat sinovi. Buyurtma, rasm orqali qidiruv va to‘lov hozircha o‘chirilgan.');
  function notify() {
    if(typeof showToast==='function') showToast(message());
    else document.querySelector('#renderlessTestNotice').textContent=message();
  }
  document.addEventListener('click',e=>{
    if(e.target.closest?.(unsupported)) {e.preventDefault();e.stopImmediatePropagation();notify();}
  },true);
  document.addEventListener('submit',e=>{
    if(e.target.id==='checkoutForm'){e.preventDefault();e.stopImmediatePropagation();notify();}
  },true);
})();
