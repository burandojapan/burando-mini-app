/* In-browser, bilingual intent classification. Never uploads chat text or measurements. */
(() => {
  'use strict';
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[ʻʼ‘’'‛\x60]/g,'').replace(/ё/g,'е').replace(/(\d),(\d)/g,'$1.$2').trim();
  const words=s=>norm(s).match(/[\p{L}\d]+/gu)||[];
  const tokens=s=>words(s).flatMap(w=>{
    const z=' '+w+' ';
    return [w,...Array.from({length:Math.max(z.length-2,0)},(_,i)=>z.slice(i,i+3))];
  });
  // Multinomial Naive Bayes over words and character trigrams. Keep commerce
  // constraints deterministic, independent of intent confidence.
  const examples={
    shipping:['qachon keladi yetkazish yetkazib berish qancha muddat necha kun','yetkazib berish narxi pochta dostavka qachon olaman','когда приедет сколько дней ждать сроки доставки из японии','доставка в узбекистан сколько стоит привезти посылку'],
    payment:['qanday tolayman oldindan tolov pul otkazish avans chek','tolash tartibi qancha foiz depozit','как оплатить заказ предоплата сколько процентов чек','оплата когда платить остальное'],
    refund:['pulni qaytarish yaponiyada qolmasa mahsulot tugasa qaytarish tartibi','razmer mos kelmasa almashtirish qaytarib bersa boladimi','обмен возврат денег размер не подошел','если нет в наличии можно ли вернуть деньги'],
    deals:['chegirma aksiya promokod hafta taklifi arzonlashgan','скидка скидки распродажа акции предложение недели промокод'],
    fit:['oyogim uzunligi oyoq uzunligi nechi razmer qanday olcham mos keladi','boyim vaznim razmerni tanlash yordam','как подобрать размер какая длина стопы рост вес','какой размер подойдет таблица размеров'],
    shop:['menga kerak oq krossovka arzon qora kiyim dolar topib ber mos variant','sotib olish razmer oq oyoq kiyim kurtka narxi qanchadan','нужны белые кроссовки размер черные куртка ищу до долларов','покажи подбери обувь цены хочу купить товар'],
    support:['operator admin bilan gaplashish boglanish buyurtmam qayerda','мой заказ статус связаться с оператором админ поддержка']
  };
  const vocabulary=new Set(), model=Object.entries(examples).map(([intent,texts])=>{
    const counts=new Map(), features=texts.flatMap(tokens);
    for(const token of features){counts.set(token,(counts.get(token)||0)+1);vocabulary.add(token);}
    return {intent,counts,n:features.length};
  });
  function intent(s){
    const x=tokens(s).filter(t=>vocabulary.has(t));
    if(x.length<3)return '';
    const ranked=model.map(m=>[m.intent,x.reduce((a,t)=>a+Math.log(((m.counts.get(t)||0)+0.4)/(m.n+0.4*vocabulary.size)),0)]).sort((a,b)=>b[1]-a[1]);
    return ranked[0][1]-ranked[1][1]>1.4?ranked[0][0]:'';
  }
  const shoeTables={
    // On Japan (JP label), Onitsuka Tiger (CM column), adidas and Nike (foot length).
    onM:[[25,25.5,26,26.5,27,27.5,28,28.5,29,29.5,30,30.5,31,32,33],[40,40.5,41,42,42.5,43,44,44.5,45,46,47,47.5,48,49,50]],
    onW:[[22,22.5,23,23.5,24,24.5,25,25.5,26,26.5,27,27.5,28,29],[36,36.5,37,37.5,38,38.5,39,40,40.5,41,42,42.5,43,44]],
    tigerM:[[22.5,23,23.5,24,24.5,25,25.25,25.5,26,26.5,27,27.5,28,28.25,28.5,29,29.5,30,30.5,30.75,31],[36,37,37.5,38,39,39.5,40,40.5,41.5,42,42.5,43.5,44,44.5,45,46,46.5,47,48,48.5,49]],
    tigerW:[[21.5,22,22.5,22.75,23,23.5,24,24.5,25,25.5,25.75,26,26.5,27,27.5,28,28.5,28.75,29,29.5,30],[34.5,35,35.5,36,37,37.5,38,39,39.5,40,40.5,41.5,42,42.5,43.5,44,44.5,45,46,46.5,47]],
    adidas:[[22.1,22.5,22.9,23.3,23.8,24.2,24.6,25,25.5,25.9,26.3,26.7,27.1,27.6,28,28.4,28.8,29.3,29.7,30.1],['36','36 2/3','37 1/3','38','38 2/3','39 1/3','40','40 2/3','41 1/3','42','42 2/3','43 1/3','44','44 2/3','45 1/3','46','46 2/3','47 1/3','48','48 2/3']],
    nike:[[8.5,8.6875,8.8125,9,9.1875,9.3125,9.5,9.6875,9.8125,10,10.1875,10.3125,10.5,10.6875,10.8125,11,11.1875,11.3125,11.5,11.6875,11.8125,12].map(n=>Math.round(n*25.4)/10),[35.5,36,36.5,37.5,38,38.5,39,40,40.5,41,42,42.5,43,44,44.5,45,45.5,46,47,47.5,48,48.5]]
  };
  function series(brand,sex){
    const x=norm(brand);
    if(/onitsuka|onitsuka tiger|оницука|онитсука/.test(x))return 'tiger'+sex;
    if(/oncloud|^on\b|^cloud/.test(x))return 'on'+sex;
    return /adidas/.test(x)?'adidas':/nike/.test(x)?'nike':'';
  }
  function shoe(brand,sex,cm){
    const t=shoeTables[series(brand,sex)];if(!t||!Number.isFinite(cm)||cm<t[0][0])return null;
    const i=t[0].findIndex(n=>n>=cm);
    return i<0?null:{eu:String(t[1][i]),cm:String(t[0][i])};
  }
  const measures={
    chestM:[[78,84],[80,88],[88,96],[96,104],[104,112],[112,120],[120,128],[128,136]],
    chestW:[[74,80],[77,83],[80,86],[86,92],[92,98],[98,104]],
    waistM:[[66,72],[68,76],[76,84],[84,92],[92,100],[100,108],[108,116],[116,124]],
    waistW:[[57,63],[60,66],[63,69],[69,75],[75,81],[81,87],[87,93]]
  };
  function clothes(sex,part,value){
    return (measures[part+sex]||[]).map(([min,max],i)=>({min,max,size:['XS','S','M','L','XL','XXL','3XL','4XL'][i]})).filter(x=>value>=x.min&&value<=x.max);
  }
  const palette={
    white:/\b(?:oq(?:i|ini|dan)?|white|sutrang)\b|бел(?:ы|о|а|у|ая)/,black:/\b(?:qora(?:si|sini|dan)?|black)\b|черн/,red:/\b(?:qizil|red)\b|красн/,
    beige:/\b(?:bej|beige)\b|беж/,blue:/\b(?:kok|blue|havorang|navy)\b|син(?:и|я)|голуб/,green:/\b(?:yashil|green)\b|зелен/,
    grey:/\b(?:kulrang|gray|grey)\b|сер(?:ы|а|у|о)/,brown:/\b(?:jigarrang|brown)\b|коричн/,pink:/\b(?:pushti|pink)\b|розов/
  };
  const kinds={
    shoes:/kros+ov|kras+ov|oyoq\s*kiy|keds?|tufli|sneaker|кросс|обув|кед[ыа]|туфл/,
    jacket:/kurtka|kurtke|park[aи]|куртк|пуховик|парк[аиу]|jacket|blouson/,
    pants:/shim\b|ishton|джинс|брюк|штан|jean|pants|chinos|culotte/,
    sweater:/sviter|jemper|свитер|джемпер|sweater|pullover|пуловер/,
    shirt:/koylak|рубаш|shirt|futbolka|футболк/,
    care:/kosmetik|косметик|makiyaj|макияж|пудр|pudra|тушь|tush\b|krem|крем|lab uchun|помад|консилер|консиллер|konsiler|румяна|маскар/,
    clothes:/kiyim|одежд/,socks:/paypoq|носк|socks/
  };
  const category=(s)=>Object.keys(kinds).find(k=>kinds[k].test(s));
  const brandOf=s=>/\bgu\b/.test(s)?'gu':/asics|asiks|асикс/.test(s)?'asics':/salomon|saloman|саломон/.test(s)?'salomon':/new\s*balance|нью баланс/.test(s)?'new balance':/\bugg\b|угги/.test(s)?'ugg':/birkenstock|биркеншток/.test(s)?'birkenstock':/onitsuka|onitska|onits+uka|оницука|онитсука|mexico|мексико/.test(s)?'onitsuka tiger':
    /uniqlo|uniklo|юникло/.test(s)?'uniqlo':/nike|найк/.test(s)?'nike':/adidas|адидас/.test(s)?'adidas':
    /canmake|канмейк/.test(s)?'canmake':/\bon\b|oncloud|cloud|клауд|он раннинг/.test(s)?'on':'';
  const gender=p=>/ayol|женск|women|\bwoman\b/i.test([p.title_uz,p.desc_uz,p.desc_ru].join(' '))?'W':/erkak|мужск|\bmen\b/i.test([p.title_uz,p.desc_uz,p.desc_ru].join(' '))?'M':'';
  function parse(message,prev={},all=[]){
    const s=norm(message);let kind=category(s),brand=brandOf(s),color=Object.keys(palette).find(c=>palette[c].test(s));
    const sizeMatch=s.match(/(?:eu|jp|размер[а-я]*|razmer[i]?|olcham[i]?)\s*[-:]?\s*(\d{2}(?:\.5)?)(?!\d)/u)||s.match(/(?:^|[^\d.])(\d{2}(?:\.5)?)\s*[- ]?\s*(?:razmer|olcham|разм|eu\b|jp\b)/u)||s.match(/^(\d{2}(?:\.5)?)$/);
    let size=sizeMatch?.[1]||s.match(/\b(?:xs|s|m|l|xl|xxl|[234]xl)\b/)?.[0]?.toUpperCase();
    let max=s.match(/(?:до\s*|gacha\s*|byudjet\w*\s*|бюджет\s*|\$\s*)(\d{1,5}(?:\.\d\d?)?)/u)?.[1]||
      s.match(/(\d{1,5}(?:\.\d\d?)?)\s*(?:\$|doll?ar|usd|долл|gacha)/)?.[1];
    const sex=/ayol|qizlar|женск|для женщин/.test(s)?'W':/erkak|мужск|для мужчин/.test(s)?'M':'';
    const code=s.match(/\bbd-?\d+\b/)?.[0]?.replace(/^bd-?/,'bd-');
    const titles=all.map(p=>norm(p.name||p.title_uz).replace(/^(?:onitsuka tiger|on running|on|uniqlo|nike|adidas|canmake) /,'')).filter(t=>t.length>=4).sort((a,b)=>b.length-a.length);
    const model=titles.find(t=>s.includes(t))||s.match(/cloud[a-z]+|air max(?: \d+)?|mexico 66|samba|gazelle|heattech|hybrid down|seamless|fleece|merino|dentigre|mexico|cloudmonster|mascara|powder|concealer|tint syrup/)?.[0];
    if(!kind&&brand==='canmake')kind='care';
    const newKind=kind&&prev.kind&&kind!==prev.kind,ctx=(code||newKind||brand&&prev.brand&&brand!==prev.brand)?{}:{...prev};
    if(/boshidan|заново|сброс|tozala/.test(s))return {intent:'reset',ctx:{}};
    if(/har qanday rang|rang farqi yoq|любой цвет/.test(s))delete ctx.color;
    if(/cheklovsiz|без бюджета|без ограничений/.test(s))delete ctx.max;
    for(const [k,v] of Object.entries({kind,brand,color,size,max,sex,code,model}))if(v!=null&&v!=='')ctx[k]=v;
    if(/\d\s*(?:ming|mln|млн|тыс|som|сум)/.test(s))return {intent:'currency',ctx:prev};
    let route=intent(s);
    if(/qaytar|qolmasa|almashtir|mos kelmasa|возврат|верну|обмен|не подош/.test(s))route='refund';
    else if(/yetkaz|dostav|достав|necha kun|сколько дней|qachon kel/.test(s))route='shipping';
    else if(/tolov|tolash|tolay|оплат|предоплат|avans/.test(s))route='payment';
    else if(/aksiya|promokod|chegirma|акци[ия]|скидк|промокод/.test(s))route='deals';
    else if(/qan[ad]ay razmer|qaysi razmer|olchamni tan|какой размер|размер подобрать|sm\b|см\b|стоп[ыа]|boyim/.test(s))route='fit';
    else if(code||color||kind||brand||size||max||sex||model||/hamma|любой цвет|har qanday rang|cheklovsiz|без бюджета/.test(s))route='shop';
    else if(/admin|operator|оператор|статус|buyurtmam/.test(s))route='support';
    else if(route==='shop')route='';
    return {intent:route,ctx:route==='shop'?ctx:prev};
  }
  function match(p,ctx,ask=false){
    const name=norm(p.name||p.title_uz),full=norm([p.brand,name].join(' '));
    const brand=brandOf(full)|| (p.category==='oncloud'?'on':'');
    if(ctx.brand&&brand!==ctx.brand||ctx.code&&norm(p.id)!==ctx.code||ctx.model&&!name.includes(ctx.model))return false;
    if(ctx.kind==='shoes'?!['oncloud','shoes'].includes(p.category):ctx.kind==='care'?p.category!=='beauty':
      ctx.kind==='clothes'?!['clothing','clothes'].includes(p.category):ctx.kind&&!kinds[ctx.kind].test(name))return false;
    if(ask)return true;
    if(ctx.max!==undefined&&(!Number.isFinite(+p.price)||+p.price>+ctx.max))return false;
    if(ctx.color&&!(p.colors_uz||[]).some(c=>palette[ctx.color].test(norm(c))))return false;
    const sex=gender(p);
    if(ctx.sex&&sex&&sex!==ctx.sex)return false;
    if(ctx.size){
      const sizes=(p.sizes||[]).map(String);
      if(p.category==='oncloud'&&Number(ctx.size)>=34){
        const fits=(sex?[sex]:ctx.sex?[ctx.sex]:['M','W']).map(g=>shoeTables['on'+g]).map(([cm,eu])=>cm[eu.indexOf(Number(ctx.size))]);
        if(!fits.every(n=>n&&sizes.includes(String(n))))return false;
      }else if(!sizes.includes(ctx.size))return false;
    }
    return true;
  }
  // Rank model names by normalized character n-gram similarity. Only use
  // this as a suggestion, never as an exact inventory or price match.
  const modelTerms=new WeakMap();
  function closeNames(s,items){
    const parts=words(s).filter(w=>w.length>=3&&w.length<=40).slice(0,8);
    if(!parts.length)return [];
    const grams=w=>new Set(tokens(w));
    const keys=parts.map(grams);
    const hits=[];
    for(const p of items){
      let entries=modelTerms.get(p);
      if(!entries){
        entries=words(p.title_uz).filter(w=>w.length>=3).map(grams);
        modelTerms.set(p,entries);
      }
      const score=keys.reduce((sum,key)=>{
        let best=0;
        for(const e of entries){
          let common=0;
          for(const v of e)if(key.has(v))common++;
          best=Math.max(best,2*common/(e.size+key.size))
        }
        return sum+best;
      },0)/keys.length;
      if(score>=.45)hits.push([score,p])
    }
    return hits.sort((a,b)=>b[0]-a[0]).slice(0,4).map(x=>x[1])
  }
  const api={intent,parse,match,closeNames,shoe,clothes,gender,series,norm,shoeTables};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else window.Stylist=api;
})();