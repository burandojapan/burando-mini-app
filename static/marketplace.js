/* Familiar shopping hierarchy, with real catalog data and existing checkout. */
(() => {
  const $=s=>document.querySelector(s);
  const text=(uz,ru)=>document.documentElement.lang==='ru'?ru:uz;
  const plural = new Intl.PluralRules('ru');
  const ruCount = (n,one,few,many) => n+' '+({one,few}[plural.select(n)] || many);
  $('.brand').onclick=e=>{e.preventDefault();$('#bottomNav [data-page="home"]').click();};
  function promotion(){document.body.classList.toggle('has-promotion',!$('#v7Banner').hidden);}
  new MutationObserver(promotion).observe($('#v7Banner'),{attributes:true,attributeFilter:['hidden']});promotion();
  function reset(){
    $('#closeSearchPanel').click();
    for(const id of ['brandFilter','sizeFilter','minPrice','maxPrice'])$('#'+id).value='';
    $('#favoritesFilter').classList.remove('selected');$('#sortProducts').value='new';setCat('All');
  }
  let rotation, cursor=0;
  function rotate(cards){
    clearInterval(rotation);
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || activeCategory!=='All' ||
      $('#sortProducts').value!=='personal'||$('#search').value||$('#favoritesFilter').classList.contains('selected')||
      ['brandFilter','sizeFilter','minPrice','maxPrice','uqWho','uqWhat'].some(k=>$('#'+k).value))return;
    const slides=cards.map(card=>{
      const p=products.find(x=>x.id===card.dataset.productId);
      return {p,card,img:card.querySelector('.product-image-wrap>img'),urls:[...new Set([p?.image,...(p?.images||[])].filter(Boolean))],i:0};
    }).filter(s=>s.urls.length>1||s.p?.supplier);
    if(!slides.length)return;
    rotation=setInterval(async()=>{
      if(document.hidden||document.querySelector('.modal.open')||document.body.style.overflow==='hidden')return;
      const visible=slides.filter(s=>{
        const r=s.img.getBoundingClientRect();
        return r.bottom>100&&r.top<innerHeight-70&&!s.card.matches(':hover,:focus-within');
      });
      if(!visible.length)return;
      const slide=visible[cursor++%visible.length];
      if(slide.urls.length<2 && !slide.checked){
        slide.checked=true;
        await refreshOfficialPhotos(slide.p);
        slide.urls=[...new Set([slide.p.image,...slide.p.images].filter(Boolean))];
      }
      if(slide.urls.length<2||!slide.img.isConnected)return;
      const next=new Image();
      next.onload=()=>{if(slide.img.isConnected && !document.querySelector('.modal.open')){
        slide.img.src=next.src;slide.card.dataset.preview=next.getAttribute('src');
      }};
      next.src=slide.urls[++slide.i%slide.urls.length];
    },4200);
  }
  const render=renderProducts;
  renderProducts=function(){
    render();
    syncBrandNav();
    $('#favoriteCount').textContent=V7.favorites.size;
    $('#favoriteCount').hidden=!V7.favorites.size;
    const cards=[...document.querySelectorAll('#products .product-card')];
    $('#catalogCount').textContent=text(`${catalogResultCount} ta mahsulot`,ruCount(catalogResultCount,'товар','товара','товаров'));
    for(const card of cards){
      const p=products.find(p=>p.id===card.dataset.productId);if(!p)continue;
      card.classList.toggle('tall-photo',!!p.uniqlo || p.brand==='GU' || p.brand==='Nike');
      const img=card.querySelector('.product-image-wrap>img');img.decoding='async';
      card.querySelector('.v7-favorite')?.setAttribute('aria-pressed',String(V7.favorites.has(p.id)));
    }
    rotate(cards);
    if(!cards.length){const button=document.createElement('button');button.className='catalog-reset';button.textContent=text('Barcha mahsulotlarni ko‘rish','Показать все товары');button.onclick=reset;$('#products .empty').append(button);}
  };
  const detail=renderProductDetail;
  renderProductDetail=function(){
    detail();if(!detailProduct)return;
    $('.detail-sale-info')?.remove();$('.market-note')?.remove();
    if(detailProduct.is_sale&&detailProduct.discount_percent){const sale=document.createElement('div');sale.className='detail-sale-info';const original=document.createElement('del');original.textContent=money(detailProduct.original_price);sale.append(original,document.createTextNode('−'+detailProduct.discount_percent+'%'));$('#detailPrice').after(sale);}
    window.BurandoShop?.detail();
  };
})();
