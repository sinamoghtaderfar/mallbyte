(()=>{
 const root=document.documentElement;
 if(root.dataset.appearance==='system'){
  const mq=matchMedia('(prefers-color-scheme: dark)');const sync=()=>root.dataset.theme=mq.matches?'dark':'light';sync();mq.addEventListener('change',sync)
 }
 const script=document.createElement('script');script.src='../10_Prototypes/data.js';document.head.append(script);
 function open(key){if(parent!==window)parent.postMessage({mb:key},'*');else location.href='../10_Prototypes/index.html#frame='+key}
 function map(url){
 const [p,q]=url.split('?'),plain=p.replace(/^\/(en|de|fa|tr)(?=\/|$)/,'')||'/';
 const frames=window.mallbyteAtlas?.frames||[],exact=frames.find(f=>!f.base&&f.path===plain)||frames.find(f=>!f.base&&f.route.includes('[')&&!f.route.includes('...')&&new RegExp('^'+f.route.replace(/\[[^\]]+\]/g,'[^/]+')+'$').test(plain));
 if(plain==='/products'&&q)return q.includes('category=')?'products--category':'products--search';
 if(!exact)return 'not-found';
 return frames.find(f=>f.base===exact.key&&f.loc===root.lang&&f.mode===root.dataset.appearance&&f.width===innerWidth&&!f.action&&!f.path.includes('?'))?.key||exact.key
 }
 document.querySelectorAll('a[data-route]').forEach(a=>{let href=a.dataset.route;if(href.startsWith('#')){a.href=href;return}
 a.href='../10_Prototypes/index.html';a.onclick=e=>{e.preventDefault();open(map(href))}});
 document.addEventListener('submit',e=>{e.preventDefault();const page=location.pathname.split('/').pop();if(page.startsWith('auth'))open('auth--code');else if(e.target.querySelector('input[type=search],input[name=search]'))open('products--search');else if(page.startsWith('checkout'))open('orders-detail-payment--pending')});
 document.addEventListener('change',e=>{const s=e.target;if(s.tagName!=='SELECT')return;
 const vals=Array.from(s.options).map(o=>o.value).join(',');
 if(vals==='en,fa,de,tr'||vals==='light,dark,system'){
 const loc=vals.startsWith('en')?s.value:root.lang,mode=vals.startsWith('light')?s.value:root.dataset.appearance;
 const f=window.mallbyteAtlas?.frames.find(f=>(f.base||f.key)==='products'&&f.loc===loc&&f.mode===mode&&f.width===1440&&!f.action&&!f.path.includes('?'));if(f)open(f.key)
 }else if(s.id==='catalog-sort')open('products--sort');else if(s.name==='category')open('products--category')});
 document.addEventListener('click',e=>{const el=e.target.closest('button');if(!el||el.disabled)return;const label=(el.getAttribute('aria-label')||el.innerText).trim().toLowerCase();
 if(el.matches('[aria-controls="mobile-site-nav"]')){open(el.getAttribute('aria-expanded')==='true'?(root.lang==='fa'?'products--fa-375':'products--375'):'products--menu-'+root.lang);return}
 if(/open menu|open navigation|menü öffnen|menüyü aç|باز کردن منو/.test(label))open('products--menu-'+root.lang);
 else if(/^add to cart/.test(label))open('cart');else if(/^(filters|filter products)$/.test(label))open('products--filters');else if(/add to wishlist/.test(label))open('wishlist');else if(label==='try again')open('products')
 })
})();