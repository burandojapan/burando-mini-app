// Copy the existing customer UI only. The admin interface and server files are never published.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname,'..');
const out = path.join(__dirname,'dist');
const source = path.join(root,'static');
fs.rmSync(out,{recursive:true,force:true});
fs.mkdirSync(path.join(out,'static'),{recursive:true});
const files = ['style.css','v7.css','marketplace.css','app.js','v7.js','storefront-ui.js','catalog-tools.js','image-search.js','marketplace.js','uniqlo.js'];
for (const name of files) fs.copyFileSync(path.join(source,name),path.join(out,'static',name));
let html = fs.readFileSync(path.join(source,'index.html'),'utf8');
function replaceOnce(before,after) {
  if (!html.includes(before)) throw Error('Unexpected storefront template: '+before);
  html = html.replace(before,after);
}
replaceOnce('<title>BURANDO — Japan Store</title>','<title>BURANDO — TEST</title><meta name="robots" content="noindex,nofollow"><link rel="stylesheet" href="/static/renderless-test.css">');
replaceOnce('<body>','<body class="renderless-test">');
replaceOnce('</header>','</header><aside id="renderlessTestNotice" class="renderless-test-notice" role="note">TEST — katalog va savat. Haqiqiy buyurtma va to‘lov yo‘q. / ТЕСТ — каталог и корзина. Без реальных заказов и оплаты.</aside>');
replaceOnce('<script src="/static/entry-link.js?v=1"></script>','');
replaceOnce('<link rel="stylesheet" href="/static/telegram-link.css?v=7.18">','');
replaceOnce('<script src="/static/telegram-link.js?v=7.18"></script>','');
replaceOnce('<script src="/static/split-payments.js?v=7.18"></script>','');
replaceOnce('</body>','<script src="/static/renderless-test.js"></script>\n</body>');
// Keep the SDK and storefront scripts in order and let the browser paint the shell first.
html = html.replaceAll('<script src=', '<script defer src=');
fs.writeFileSync(path.join(out,'index.html'),html);
for (const name of ['renderless-test.css','renderless-test.js']) fs.copyFileSync(path.join(__dirname,name),path.join(out,'static',name));
fs.writeFileSync(path.join(out,'_headers'),'/*\n  X-Robots-Tag: noindex, nofollow\n  Referrer-Policy: no-referrer\n  X-Content-Type-Options: nosniff\n  Content-Security-Policy: default-src \'self\'; script-src \'self\' https://telegram.org; style-src \'self\' \'unsafe-inline\'; img-src \'self\' https: data: blob:; connect-src \'self\'; object-src \'none\'; base-uri \'none\'; form-action \'none\'\n');
fs.writeFileSync(path.join(out,'_routes.json'),JSON.stringify({version:1,include:['/api/*'],exclude:[]}));
console.log('Render-free staging storefront built at',out);
