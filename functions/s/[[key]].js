// Private stats page: /s/<STATS_KEY>  (data: /s/<STATS_KEY>/data, manifest: /s/<STATS_KEY>/manifest.json)
const SETUP = ["CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, path TEXT NOT NULL, ref TEXT NOT NULL, country TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path, ref, country))",
  "CREATE TABLE IF NOT EXISTS uniq (day TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day, h))",
  "CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, s TEXT NOT NULL)",
  "CREATE TABLE IF NOT EXISTS visits (id TEXT PRIMARY KEY, ts INTEGER NOT NULL, day TEXT NOT NULL, src TEXT NOT NULL, country TEXT NOT NULL, net TEXT NOT NULL DEFAULT '', auto INTEGER NOT NULL DEFAULT 0, dev TEXT NOT NULL DEFAULT '', secs INTEGER NOT NULL DEFAULT 0, seen TEXT NOT NULL DEFAULT '', resume INTEGER NOT NULL DEFAULT 0, city TEXT NOT NULL DEFAULT '', region TEXT NOT NULL DEFAULT '')",
  "CREATE INDEX IF NOT EXISTS visits_day ON visits (day)"];
const TODAY = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
function nf() { return new Response("Not found", { status: 404, headers: { "content-type": "text/plain" } }); }
export async function onRequestGet({ params, env }) {
  const parts = params.key || [];
  if (!env.STATS_KEY || parts[0] !== env.STATS_KEY) return nf();
  const base = "/s/" + env.STATS_KEY;
  const sub = parts[1] || "";
  const nostore = { "cache-control": "no-store", "x-robots-tag": "noindex" };
  if (sub === "manifest.json") {
    return Response.json({ name: "Arul site stats", short_name: "Site stats", start_url: base, scope: base, display: "standalone", background_color: "#13151a", theme_color: "#13151a", icons: [{ src: base + "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] }, { headers: nostore });
  }
  if (sub === "icon.svg") {
    return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#13151a"/><rect x="20" y="55" width="14" height="25" rx="3" fill="#ffcb05"/><rect x="43" y="38" width="14" height="42" rx="3" fill="#ffcb05"/><rect x="66" y="22" width="14" height="58" rx="3" fill="#ffcb05"/></svg>', { headers: { "content-type": "image/svg+xml", ...nostore } });
  }
  if (sub === "data") {
    const db = env.STATS;
    if (!db) return Response.json({ error: "no database" }, { headers: nostore });
    await db.batch(SETUP.map((x) => db.prepare(x)));
    const today = TODAY();
    const d = (n) => new Date(Date.parse(today + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
    const q = (sql, ...a) => db.prepare(sql).bind(...a).all().then((r) => r.results);
    const out = {
      days: Array.from({ length: 30 }, (_, i) => d(29 - i)),
      uniq: await q("SELECT day d, n FROM uniq WHERE day >= ?1", d(29)),
      ustart: (await q("SELECT MIN(day) m FROM uniq"))[0].m,
      rows: await q("SELECT day d, ref r, country c, SUM(visits) s FROM hits WHERE day >= ?1 GROUP BY day, ref, country HAVING s > 0", d(29)),
      visits: await q("SELECT ts, day d, src r, country c, net, auto, dev, secs, seen, resume, city, region FROM visits WHERE day >= ?1 ORDER BY ts DESC LIMIT 2000", d(29)),
      vstart: (await q("SELECT MIN(day) m FROM visits"))[0].m,
    };
    return Response.json(out, { headers: nostore });
  }
  if (sub) return nf();
  return new Response(PAGE.replaceAll("__BASE__", base), { headers: { "content-type": "text/html; charset=utf-8", ...nostore } });
}
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Site stats</title>
<link rel="manifest" href="__BASE__/manifest.json"><link rel="icon" href="__BASE__/icon.svg"><link rel="apple-touch-icon" href="__BASE__/icon.svg">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..700&display=optional">
<meta name="theme-color" content="#13151a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Site stats">
<style>
:root{color-scheme:dark;--bg:#13151a;--raise:#1a1e26;--line:#2a2f39;--t:#ecebe6;--m:#a3aab5;--maize:#ffcb05;--blue:#5f82b8}
*,*::before,*::after{box-sizing:border-box;animation:none!important;transition:none!important;scroll-behavior:auto!important}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--t);font:400 18px/1.5 Archivo,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:calc(20px + env(safe-area-inset-top)) 20px calc(40px + env(safe-area-inset-bottom));max-width:600px;margin-inline:auto}
button{font:inherit;color:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
button:focus-visible,summary:focus-visible{outline:2px solid var(--maize);outline-offset:3px}
.top{display:flex;align-items:center;justify-content:space-between;gap:12px;color:var(--m);font-size:16px}
#rf{background:none;border:1px solid var(--line);border-radius:99px;min-height:46px;padding:0 20px;color:var(--t)}
#head{font-size:clamp(24px,8.1vw,34px);line-height:1.2;white-space:nowrap;font-weight:650;font-stretch:112%;letter-spacing:-.01em;margin:30px 0 0}
.two{display:grid;grid-template-columns:1fr 1fr;margin:18px 0 0;padding:0}
.two div+div{border-left:1px solid var(--line);padding-left:20px}
.two dt{color:var(--m);font-size:16px}
.two dd{margin:0;font-size:29px;line-height:1.25;font-weight:600;font-stretch:112%;font-variant-numeric:tabular-nums}
.chart{margin:34px 0 0}
#dots{display:block;width:100%;height:auto;cursor:pointer}
#dots .c{fill:var(--blue)}#dots .z{fill:var(--line)}
#dots .on .c{fill:var(--maize)}#dots .on .z{fill:var(--maize)}
.axis{display:flex;justify-content:space-between;gap:10px;color:var(--m);font-size:16px;margin-top:4px}
.pick{display:grid;grid-template-columns:54px 1fr 54px;align-items:center;margin:18px 0 0;background:var(--raise);border-radius:18px;padding:8px}
.pick button{width:54px;height:54px;background:none;border:0;border-radius:12px;display:grid;place-items:center}
.pick svg{width:24px;height:24px;fill:none;stroke:var(--maize);stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.pick button:disabled{cursor:default}.pick button:disabled svg{stroke:var(--line)}
.pick p{margin:0;text-align:center;line-height:1.35}
.pick b{display:block;font-weight:600;font-size:19px}
.pick span{color:var(--m);font-size:16px}
details{margin:26px 0 0;border-top:1px solid var(--line)}
summary{list-style:none;cursor:pointer;min-height:62px;font-weight:600;font-size:19px;display:flex;align-items:center;justify-content:space-between}
summary::-webkit-details-marker{display:none}
summary::after{content:"Show";font-weight:400;font-size:16px;color:var(--maize)}
details[open] summary::after{content:"Hide"}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:var(--raise);border-radius:14px;padding:4px}
.tabs button{border:0;background:none;border-radius:10px;min-height:48px;padding:0 6px;color:var(--m)}
.tabs button[aria-selected=true]{background:var(--maize);color:#14161a;font-weight:600}
h2{font-size:19px;font-weight:600;margin:32px 0 6px}
.row{display:flex;justify-content:space-between;align-items:center;gap:14px;height:48px;position:relative}
.row::before,.row::after{content:"";position:absolute;left:0;bottom:2px;height:3px;border-radius:2px;background:var(--line);width:100%}
.row::after{background:var(--blue);width:var(--w)}
.row span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row span:last-child{font-variant-numeric:tabular-nums;font-weight:600}
.none{color:var(--m);margin:0;padding:9px 0}
ol{list-style:none;margin:0;padding:0}
li{display:grid;grid-template-columns:84px 1fr;gap:0 10px;padding:14px 0;border-bottom:1px solid var(--line)}
li time{color:var(--m);font-size:16px;line-height:1.65;font-variant-numeric:tabular-nums;white-space:nowrap}
li b{display:block;font-weight:600}
li p{margin:2px 0 0;color:var(--m);font-size:16px;overflow-wrap:anywhere}
li p.did{color:var(--t)}
li.auto b{font-weight:400;color:var(--m)}
.note.time{margin:0;min-height:0}.note.time:empty{display:none}
.note{color:var(--m);font-size:16px;margin:18px 0 0;min-height:1.5em}
</style></head><body>
<div class="top"><span id="upd">Loading</span><button id="rf" type="button">Refresh</button></div>
<h1 id="head">Loading</h1>
<dl class="two"><div><dt>This week</dt><dd id="w7">&nbsp;</dd></div><div><dt>Last 30 days</dt><dd id="w30">&nbsp;</dd></div></dl>
<div class="chart"><svg id="dots" viewBox="0 0 300 146" role="img" aria-label="Unique users per day, last 30 days"></svg>
<div class="axis"><span id="a0">&nbsp;</span><span id="akey">&nbsp;</span><span>Today</span></div></div>
<div class="pick"><button type="button" id="dp" aria-label="Day before"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><p aria-live="polite"><b id="dday">&nbsp;</b><span id="dn">&nbsp;</span></p><button type="button" id="dx" aria-label="Day after"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
<details id="det"><summary>Details</summary>
<div class="tabs" role="tablist"><button type="button" role="tab" id="t1" aria-controls="v1" aria-selected="true">This day</button><button type="button" role="tab" id="t2" aria-controls="v2" aria-selected="false">Last 30 days</button></div>
<div id="v1" role="tabpanel" aria-labelledby="t1"><h2>Where they came from</h2><div id="dr"></div><h2>Countries</h2><div id="dc"></div><h2>Each visit</h2><p class="note time" id="dt"></p><ol id="dv"></ol></div>
<div id="v2" role="tabpanel" aria-labelledby="t2" hidden><h2>Where they came from</h2><div id="mr"></div><h2>Time spent</h2><div id="mt"></div><h2>Projects they looked at</h2><div id="mp"></div><h2>Cities</h2><div id="ml"></div><h2>Networks</h2><div id="mn"></div><h2>Devices</h2><div id="mv"></div><h2>Countries</h2><div id="mc"></div><p class="note" id="mauto"></p></div>
</details>
<script>
const $=id=>document.getElementById(id),NS='http://www.w3.org/2000/svg',TZ='America/Detroit';
const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}};
if(store('statsDetails')==='1')$('det').open=true;
$('det').addEventListener('toggle',()=>store('statsDetails',$('det').open?'1':'0'));
store('nostat','1');
const rn=(()=>{try{return new Intl.DisplayNames(['en'],{type:'region'})}catch(e){return null}})();
const country=k=>{try{return rn&&/^[A-Z]{2}$/.test(k)&&k!=='XX'?rn.of(k):k==='T1'?'Tor network':'Unknown country'}catch(e){return 'Unknown country'}};
const SRC={'?':'Link not known','link:application':'Your application resume','link:linkedin':'Your LinkedIn resume','link:resume':'Your printed resume','(direct)':'Direct link','linkedin.com':'LinkedIn','com.linkedin.android':'LinkedIn app','com.google.android.gm':'Gmail app','mail.google.com':'Gmail','github.com':'GitHub','google.com':'Google search','bing.com':'Bing search','search.brave.com':'Brave search','duckduckgo.com':'DuckDuckGo'};
const source=k=>SRC[k]||(k.indexOf('link:')===0?'Link: '+k.slice(5):k);
const PROJ={tesla:'Tesla internship',pack:'Battery pack',vehicle:'Brakes and drive train',team:'Sponsors and team',knee:'Prosthetic knee',crash:'Driver restraint crash study',chip:'Chip cooling',sei:'Relay charging',soh:'Battery health',jacket:'Cooling jacket',startergen:'Starter-generator cooling',diw:'Battery electrode printing',hydrogen:'Hydrogen tank'};
const net=n=>/^space exploration tech/i.test(n)?'SpaceX':n.replace(/[ ,]+(corporation|corp|limited|ltd|inc|llc|gmbh)[.]?$/i,'');
const ppl=n=>n===1?'1 unique user':n+' unique users';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const nice=(d,o)=>new Date(d+'T12:00:00Z').toLocaleDateString('en-US',Object.assign({timeZone:'UTC'},o));
const tally=(rows,key,val)=>{const m=new Map();rows.forEach(x=>{const k=key(x);if(k)m.set(k,(m.get(k)||0)+(val?x[val]:1))});return [...m].map(([k,v])=>({k,v})).sort((a,b)=>b.v-a.v)};
const MAXR=6;
function rows(id,list,empty){
 if(list.length>MAXR)list=list.slice(0,MAXR-1).concat({k:'Others',v:list.slice(MAXR-1).reduce((a,x)=>a+x.v,0)});
 const top=Math.max(1,...list.map(x=>x.v)),box=$(id);
 box.replaceChildren(...(list.length?list.map(x=>{const r=el('div',undefined,'row');r.style.setProperty('--w',x.v/top*100+'%');r.append(el('span',x.k),el('span',x.v));return r}):[el('p',empty||'None',"none")]))}
let S=null,sel=null;
const people=d=>S.ustart&&d>=S.ustart?(S.un[d]||0):(S.vis[d]||0);
const dayRows=d=>S.rows.filter(x=>x.d===d);
const long=s=>s<60?s+(s===1?' second':' seconds'):s>=3600?'over an hour':Math.floor(s/60)+' min'+(s<600&&s%60?' '+s%60+' s':'');
const stay=s=>s<1?'':'Stayed '+long(s);
const place=v=>v.city?v.city+', '+(v.region||country(v.c)):country(v.c);
const typical=l=>{const a=l.map(x=>x.secs).filter(x=>x>0).sort((x,y)=>x-y);return a.length?a[Math.floor((a.length-1)/2)]:0};
const BINS=[['Under 10 seconds',1,10],['10 to 60 seconds',10,60],['1 to 3 minutes',60,180],['Over 3 minutes',180,1e9]];
function drawDots(){
 const top=Math.max(1,...S.days.map(people)),per=Math.ceil(top/14),svg=$('dots');
 svg.replaceChildren(...S.days.map((d,i)=>{const g=document.createElementNS(NS,'g');g.dataset.d=d;const n=Math.ceil(people(d)/per);
  if(!n){const z=document.createElementNS(NS,'rect');z.setAttribute('x',i*10+2);z.setAttribute('y',139);z.setAttribute('width',6);z.setAttribute('height',2);z.setAttribute('class','z');g.append(z)}
  for(let j=0;j<n;j++){const c=document.createElementNS(NS,'circle');c.setAttribute('cx',i*10+5);c.setAttribute('cy',138-j*10);c.setAttribute('r',4);c.setAttribute('class','c');g.append(c)}
  return g}));
 $('a0').textContent=nice(S.days[0],{month:'short',day:'numeric'});
 $('akey').textContent=per===1?'1 dot is 1 person':'1 dot is '+per+' people'}
function line(v){
 const li=el('li',undefined,v.auto?'auto':''),t=el('time',new Date(v.ts).toLocaleTimeString('en-US',{timeZone:TZ,hour:'numeric',minute:'2-digit'})),dd=new Date(v.ts).toLocaleDateString('en-CA',{timeZone:TZ}),box=el('div');
 box.append(el('b',v.auto?'Probably automatic, not counted':source(v.r)));
 if(dd!==v.d){t.append(document.createElement('br'),nice(dd,{weekday:'short',month:'short',day:'numeric'}).replace(/^[^ ]+ /,''))}
 [v.c||v.city?place(v):'',[net(v.net),v.auto?'':v.dev].filter(Boolean).join(', ')].forEach(x=>x&&box.append(el('p',x)));
 if(!v.auto){const seen=v.seen.split(',').map(k=>PROJ[k]).filter(Boolean),did=[stay(v.secs),seen.length?'Looked at: '+seen.join(', '):'',v.resume?'Opened your resume':''].filter(Boolean);if(did.length)box.append(el('p',did.join('. ')+'.','did'))}
 li.append(t,box);return li}
function showDay(){
 const i=S.days.indexOf(sel),v=S.vis[sel]||0,today=i===29,short=nice(sel,{month:'short',day:'numeric'});
 $('dday').textContent=today?'Today, '+short:nice(sel,{weekday:'long',month:'short',day:'numeric'});
 $('dn').textContent=(S.ustart&&sel>=S.ustart?ppl(S.un[sel]||0)+', ':'')+(v===1?'1 visit':v+' visits');
 $('t1').textContent=today?'Today':nice(sel,{weekday:'short',month:'short',day:'numeric'});
 $('dp').disabled=i<=0;$('dx').disabled=today;
 [].forEach.call($('dots').children,g=>g.classList.toggle('on',g.dataset.d===sel));
 const r=dayRows(sel);
 rows('dr',tally(r,x=>source(x.r),'s'));rows('dc',tally(r,x=>country(x.c),'s'));
 const vs=S.visits.filter(x=>x.d===sel),ty=typical(vs.filter(x=>!x.auto));
 $('dt').textContent=ty?'Typical time spent: '+long(ty):sel<S.vfrom&&vs.length?'City, device and time spent were not saved before '+nice(S.vfrom,{month:'long',day:'numeric'})+'.':'';
 $('dv').replaceChildren(...(vs.length?vs.map(line):[el('p',sel<S.vstart&&S.vis[sel]?'The times of these visits were not saved.':i===29?'No visits yet. Each new visit will show its city, device and time spent here.':'None','none')]))}
function showMonth(){
 const real=S.visits.filter(x=>!x.auto),a=S.visits.length-real.length;
 rows('mr',tally(S.rows,x=>source(x.r),'s'));rows('mc',tally(S.rows,x=>country(x.c),'s'));
 const seen=[];real.forEach(x=>x.seen.split(',').forEach(k=>PROJ[k]&&seen.push({k:PROJ[k]})));
 rows('mp',tally(seen,x=>x.k),'None yet');rows('mn',tally(real,x=>net(x.net)),'None yet');
 rows('ml',tally(real,x=>x.city?place(x):''),'None yet');rows('mv',tally(real,x=>x.dev),'None yet');
 const timed=real.filter(x=>x.secs>0);rows('mt',timed.length?BINS.map(b=>({k:b[0],v:timed.filter(x=>x.secs>=b[1]&&x.secs<b[2]).length})):[],'None yet');
 $('mauto').textContent='Automatic visits, not counted: '+a}
const step=n=>{if(!S)return;const i=S.days.indexOf(sel)+n;if(i>=0&&i<30){sel=S.days[i];showDay()}};
$('dp').addEventListener('click',()=>step(-1));$('dx').addEventListener('click',()=>step(1));
$('dots').addEventListener('click',e=>{if(!S)return;const b=$('dots').getBoundingClientRect();sel=S.days[Math.max(0,Math.min(29,Math.floor((e.clientX-b.left)/b.width*30)))];showDay()});
const tab=n=>{$('t1').setAttribute('aria-selected',n===1);$('t2').setAttribute('aria-selected',n===2);$('v1').hidden=n!==1;$('v2').hidden=n!==2};
$('t1').addEventListener('click',()=>tab(1));$('t2').addEventListener('click',()=>tab(2));
let busy=false;
async function load(){
 if(busy)return;busy=true;
 try{const d=await (await fetch('__BASE__/data',{cache:'no-store'})).json();
 if(d.error)throw 0;
 const un={},vis={};d.uniq.forEach(r=>un[r.d]=r.n);d.rows.forEach(r=>vis[r.d]=(vis[r.d]||0)+r.s);
 S=Object.assign(d,{un,vis,vfrom:'2026-12-30'});
 const last=S.days[29],t=people(last),sum=n=>S.days.slice(30-n).reduce((a,x)=>a+people(x),0);
 $('head').textContent=t?ppl(t)+' today':'No visitors yet today';
 $('w7').textContent=sum(7);$('w30').textContent=sum(30);
 if(!sel||S.days.indexOf(sel)<0)sel=S.days.slice().reverse().find(x=>vis[x])||last;
 drawDots();showDay();showMonth();
 $('upd').textContent='Updated '+new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 }catch(e){$('upd').textContent='Could not load. Tap Refresh.'}
 busy=false}
$('rf').addEventListener('click',load);
load();
</script></body></html>`;
