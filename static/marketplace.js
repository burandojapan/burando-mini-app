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
      const body=card.querySelector('.product-info');
      if(p.brand){
        const brand=document.createElement('span');brand.className='product-brand';
        brand.textContent=p.brand;body.prepend(brand);
        const heading=body.querySelector('h3'), name=heading.textContent;
        const prefix=p.brand==='On' && /^On Running /i.test(name)?'On Running':p.brand;
        if(name.toLowerCase().startsWith(prefix.toLowerCase()+' ') && name.slice(prefix.length).trim())
          heading.textContent=name.slice(prefix.length).trim();
      }
      const variants=[];
      card.classList.toggle('tall-photo',!!p.uniqlo || p.brand==='Nike');
      if(p.is_sale){
        const until=document.createElement('small');until.className='price-end';
        until.textContent=dealLabel(p);body.querySelector('.product-price').after(until);
      }
      if(p.uniqlo?.who)variants.push(uqLabel(uqAudience[p.uniqlo.who]));
      if(p.uniqlo?.limited)variants.push(text('Ayrim variantlar','Отдельные варианты'));
      if(p.sizes?.length)variants.push(text(`${p.sizes.length} ta razmer`,ruCount(p.sizes.length,'размер','размера','размеров')));
      const colors=p['colors_'+document.documentElement.lang]||p.colors_uz||[];
      if(colors.length)variants.push(text(`${colors.length} ta rang`,ruCount(colors.length,'цвет','цвета','цветов')));
      if(p.supplier?.variants)variants.push('+'+p.supplier.variants+text(' ta boshqa rang',' др. цветов'));
      if(variants.length){const line=document.createElement('span');line.className='product-variants';line.textContent=variants.join(' · ');body.append(line);}
      card.querySelector('.add-btn').textContent=text('Ko‘rish','Подробнее')+' →';
      const img=card.querySelector('.product-image-wrap>img');img.decoding='async';
      card.querySelector('.v7-favorite')?.setAttribute('aria-pressed',String(V7.favorites.has(p.id)));
    }
    window.BurandoShop?.updatePrices();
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
