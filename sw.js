/* RoFR page without internet, in an ordinary browser (the ATR-DBMS app has its own saved copies and does not use this file).
   Kept on the device: this page with its forest boundaries, the login guard, fonts, the free Sentinel-2 colour map of the reserve
   (about 12 MB, zoom 9-14) and the Cartosat tiles that were viewed.
   Not kept: Google, Esri and street map tiles (their terms do not allow it) and the register (the page keeps that itself, locked). */
const CACHE='atr-rofr-2',TILES='atr-rofr-tiles-1',HERE=new URL('./',self.location).href,S2='https://atrdbms.github.io/atr-dbms/assets/s2/';
const GUARD='https://atrdbms.github.io/atr-dbms/assets/atr-guard.js',SURVEY='https://atrdbms.github.io/forest-area-database/survey/',FONT='https://fonts.googleapis.com/css2?family=Figtree:wght@400;600;800&display=swap';
/* Sentinel-2 tiles that exist: {zoom:{x:[first y,last y,...]}} */
const S2_TILES={"9":{"367":[232,232],"368":[231,232],"369":[231,232]},"10":{"735":[464,465],"736":[463,465],"737":[463,465],"738":[463,464]},"11":{"1470":[929,931],"1471":[929,931],"1472":[928,931],"1473":[927,931],"1474":[927,930],"1475":[927,928],"1476":[927,928]},"12":{"2940":[1860,1862],"2941":[1859,1863],"2942":[1859,1863],"2943":[1858,1863],"2944":[1857,1863],"2945":[1856,1862],"2946":[1856,1862],"2947":[1855,1861],"2948":[1855,1861],"2949":[1855,1861],"2950":[1855,1857],"2951":[1855,1856],"2952":[1855,1856]},"13":{"5880":[3721,3724],"5881":[3721,3725],"5882":[3720,3726],"5883":[3719,3726],"5884":[3719,3726],"5885":[3718,3726],"5886":[3717,3726],"5887":[3717,3727],"5888":[3714,3727],"5889":[3714,3726],"5890":[3713,3725],"5891":[3713,3725],"5892":[3713,3724],"5893":[3713,3722],"5894":[3713,3721],"5895":[3711,3722],"5896":[3711,3722],"5897":[3711,3722],"5898":[3711,3722],"5899":[3710,3716,3718,3721],"5900":[3710,3714],"5901":[3710,3713],"5902":[3710,3713],"5903":[3710,3713],"5904":[3711,3712]},"14":{"11760":[7443,7448],"11761":[7442,7449],"11762":[7442,7451],"11763":[7442,7451],"11764":[7442,7452],"11765":[7440,7452],"11766":[7439,7452],"11767":[7439,7452],"11768":[7439,7452],"11769":[7439,7451],"11770":[7437,7450],"11771":[7436,7452],"11772":[7435,7453],"11773":[7435,7453],"11774":[7434,7454],"11775":[7434,7454],"11776":[7433,7454],"11777":[7429,7453],"11778":[7428,7453],"11779":[7428,7452],"11780":[7428,7451],"11781":[7427,7450],"11782":[7427,7450],"11783":[7426,7450],"11784":[7426,7449],"11785":[7426,7445],"11786":[7426,7444],"11787":[7426,7444],"11788":[7426,7443],"11789":[7426,7443],"11790":[7424,7443],"11791":[7423,7444],"11792":[7423,7444],"11793":[7424,7444],"11794":[7424,7444],"11795":[7423,7444],"11796":[7423,7444],"11797":[7423,7444],"11798":[7422,7432,7437,7442],"11799":[7421,7429],"11800":[7421,7428],"11801":[7421,7428],"11802":[7421,7427],"11803":[7420,7427],"11804":[7420,7427],"11805":[7420,7427],"11806":[7420,7427],"11807":[7421,7427],"11808":[7423,7425]}};
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);
  await c.addAll([HERE,HERE+'telangana-rising.png',GUARD].map(u=>new Request(u,{cache:'no-cache'})));
  await c.add(FONT).catch(()=>{});await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('atr-rofr-')&&k!==CACHE&&k!==TILES)await caches.delete(k);await self.clients.claim()})()));
/* saved copy first: for files that never change */
async function savedFirst(req,name){const c=await caches.open(name),hit=await c.match(req.url);if(hit)return hit;
  const r=await fetch(req);if(r.ok)c.put(req.url,r.clone()).catch(()=>{});return r}
/* internet first, so that changes show at once; the saved copy when there is none, or no answer in 8 seconds */
async function netFirst(req,key,e){const c=await caches.open(CACHE);
  const net=fetch(req).then(r=>{if(r.ok&&!r.redirected)e.waitUntil(c.put(key,r.clone()).catch(()=>{}));return r});
  const hit=await c.match(key);if(!hit)return net;net.catch(()=>{});
  return Promise.race([net.catch(()=>hit),new Promise(ok=>setTimeout(()=>ok(hit),8000))])}
self.addEventListener('fetch',e=>{const q=e.request;if(q.method!=='GET')return;const u=q.url.split('#')[0],p=u.split('?')[0];
  if(p.startsWith(S2)||p.startsWith(HERE+'cartosat/'))return e.respondWith(savedFirst(q,TILES));
  if(u.startsWith('https://fonts.gstatic.com/'))return e.respondWith(savedFirst(q,CACHE));
  if(p===SURVEY+'survey.js'||p===SURVEY+'survey.json')return e.respondWith(netFirst(q,p,e));
  if(u===FONT)return e.respondWith(netFirst(q,FONT,e));
  if(p===HERE||p===HERE+'index.html')return e.respondWith(netFirst(q,HERE,e));
  if(p===GUARD||p===HERE+'telangana-rising.png')return e.respondWith(netFirst(q,p,e))});
let saving=null;
async function saveMap(){const c=await caches.open(TILES),have=new Set((await c.keys()).map(r=>r.url)),todo=[];
  for(const z in S2_TILES)for(const x in S2_TILES[z]){const y=S2_TILES[z][x];
    for(let i=0;i<y.length;i+=2)for(let k=y[i];k<=y[i+1];k++){const u=S2+z+'/'+x+'/'+k+'.webp';if(!have.has(u))todo.push(u)}}
  let fails=0;const work=async()=>{while(todo.length&&fails<10){const u=todo.shift();try{const r=await fetch(u);if(r.ok)await c.put(u,r);else fails++}catch(err){fails++}}};
  await Promise.all([work(),work(),work(),work(),work(),work()])}
self.addEventListener('message',e=>{if(e.data==='save-map')e.waitUntil(saving=saving||saveMap().catch(()=>{}).finally(()=>{saving=null}))});
