// Private stats page: /s/<STATS_KEY>  (data: /s/<STATS_KEY>/data, manifest: /s/<STATS_KEY>/manifest.json)
const SETUP = ["CREATE TABLE IF NOT EXISTS hits (day TEXT NOT NULL, path TEXT NOT NULL, ref TEXT NOT NULL, country TEXT NOT NULL, views INTEGER NOT NULL DEFAULT 0, visits INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, path, ref, country))",
  "CREATE TABLE IF NOT EXISTS uniq (day TEXT PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)",
  "CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day, h))",
  "CREATE TABLE IF NOT EXISTS salt (day TEXT PRIMARY KEY, s TEXT NOT NULL)"];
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
    return new Response('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="22" fill="#0b0d10"/><rect x="20" y="55" width="14" height="25" rx="3" fill="#7dd3fc"/><rect x="43" y="38" width="14" height="42" rx="3" fill="#7dd3fc"/><rect x="66" y="22" width="14" height="58" rx="3" fill="#7dd3fc"/></svg>', { headers: { "content-type": "image/svg+xml", ...nostore } });
  }
  if (sub === "data") {
    const db = env.STATS;
    if (!db) return Response.json({ error: "no database" }, { headers: nostore });
    await db.batch(SETUP.map((x) => db.prepare(x)));
    const d = (n) => new Date(Date.now() - n * 864e5).toISOString().slice(0, 10);
    const q = (sql, ...a) => db.prepare(sql).bind(...a).all().then((r) => r.results);
    const tot = async (from) => (await q("SELECT COALESCE(SUM(views),0) v, COALESCE(SUM(visits),0) s FROM hits WHERE day >= ?1", from))[0];
    const uq = async (from) => (await q("SELECT COALESCE(SUM(n),0) u FROM uniq WHERE day >= ?1", from))[0].u;
    const out = {
      today: await tot(d(0)), d7: await tot(d(6)), d30: await tot(d(29)),
      u0: await uq(d(0)), u7: await uq(d(6)), u30: await uq(d(29)),
      udaily: await q("SELECT day, n FROM uniq WHERE day >= ?1 ORDER BY day", d(29)),
      daily: await q("SELECT day, SUM(views) v, SUM(visits) s FROM hits WHERE day >= ?1 GROUP BY day ORDER BY day", d(29)),
      pages: await q("SELECT path k, SUM(views) v FROM hits WHERE day >= ?1 GROUP BY path ORDER BY v DESC LIMIT 10", d(29)),
      refs: await q("SELECT ref k, SUM(visits) v FROM hits WHERE day >= ?1 GROUP BY ref HAVING v > 0 ORDER BY v DESC LIMIT 10", d(29)),
      countries: await q("SELECT country k, SUM(visits) v FROM hits WHERE day >= ?1 GROUP BY country HAVING v > 0 ORDER BY v DESC LIMIT 10", d(29)),
      rows: await q("SELECT day d, path p, ref r, country c, views v, visits s FROM hits WHERE day >= ?1 ORDER BY day", d(29)),
      ustart: (await q("SELECT MIN(day) m FROM uniq"))[0].m,
      from: d(29), to: d(0),
    };
    return Response.json(out, { headers: nostore });
  }
  if (sub) return nf();
  return new Response(PAGE.replaceAll("__BASE__", base), { headers: { "content-type": "text/html; charset=utf-8", ...nostore } });
}
const PAGE = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><title>Site stats</title>
<link rel="manifest" href="__BASE__/manifest.json"><link rel="icon" href="__BASE__/icon.svg"><link rel="apple-touch-icon" href="__BASE__/icon.svg">
<meta name="theme-color" content="#13151a"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Site stats">
<style>
:root{color-scheme:dark;--bg:#13151a;--card:#181b21;--line:#262a31;--t:#e6e6e6;--m:#9aa1ab;--a:#ffcb05}
*,*::before,*::after{box-sizing:border-box;animation:none!important;transition:none!important;scroll-behavior:auto!important}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--t);font:18px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:calc(28px + env(safe-area-inset-top)) 22px calc(36px + env(safe-area-inset-bottom));max-width:640px;margin-inline:auto}
#head{font-size:28px;line-height:1.3;font-weight:600;margin:0;min-height:2.6em}
#week{margin:14px 0 0;min-height:3.2em;color:var(--t)}
#week span{display:block;white-space:nowrap}
#vis{margin:8px 0 0;color:var(--m);font-size:16px;min-height:1.6em}
#upd{margin:10px 0 0;color:var(--m);font-size:15px;min-height:1.6em}
details{margin:34px 0 0;border-top:1px solid var(--line)}
summary{list-style:none;cursor:pointer;padding:18px 0;font-weight:600;display:flex;align-items:center;gap:12px}
summary::-webkit-details-marker{display:none}
summary::before{content:"";width:0;height:0;border-left:7px solid var(--a);border-top:6px solid transparent;border-bottom:6px solid transparent}
details[open] summary::before{border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid var(--a);border-bottom:0}
summary:focus-visible,button:focus-visible{outline:2px solid var(--a);outline-offset:3px;border-radius:6px}
section{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:18px;margin:0 0 18px}
h2{font-size:16px;font-weight:600;color:var(--m);margin:0 0 14px}
.bars{display:flex;align-items:flex-end;gap:3px;height:110px}
.bars div{flex:1;background:var(--a);opacity:.7;border-radius:2px 2px 0 0;min-height:2px}
.bars{cursor:pointer}
.bars div.on{background:var(--t);opacity:1}
.pick{display:flex;align-items:center;justify-content:space-between;gap:10px}
.pick button{width:52px;height:52px;flex:none;background:var(--bg);border:1px solid var(--line);color:var(--t);border-radius:12px;font:inherit;cursor:pointer}
.pick button:disabled{color:var(--line);cursor:default}
#dday{font-weight:600;text-align:center}
#dn{margin:16px 0 0}
#dn span{display:block}
#dn span+span{color:var(--m);font-size:16px}
h3{font-size:16px;font-weight:600;color:var(--m);margin:22px 0 4px}
.axis{display:flex;justify-content:space-between;color:var(--m);font-size:15px;margin-top:8px}
.rows{min-height:calc(5 * 2.6em)}
.row{display:flex;justify-content:space-between;gap:14px;height:2.6em;align-items:center;border-top:1px solid var(--line)}
.row:first-child{border-top:0}
.row span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.row span:last-child{font-variant-numeric:tabular-nums}
.none{color:var(--m)}
#rf{display:block;width:100%;margin:26px 0 0;background:var(--card);border:1px solid var(--line);color:var(--t);border-radius:12px;padding:14px;font:inherit;cursor:pointer}
</style></head><body>
<h1 id="head">Loading today's count.</h1>
<p id="week">&nbsp;</p>
<p id="vis">&nbsp;</p>
<p id="upd">&nbsp;</p>
<details id="det"><summary>Details</summary>
<section><h2>Visits per day, last 30 days</h2><div class="bars" id="bars"></div><div class="axis"><span>30 days ago</span><span>Today</span></div></section>
<section><h2>One day</h2><div class="pick"><button type="button" id="dp" aria-label="Day before">&#8592;</button><span id="dday" aria-live="polite">&nbsp;</span><button type="button" id="dx" aria-label="Day after">&#8594;</button></div>
<p id="dn"><span>&nbsp;</span><span>&nbsp;</span></p>
<h3>Where they came from</h3><div id="dr"></div><h3>Countries</h3><div id="dc"></div><h3>Pages they opened</h3><div id="dg"></div></section>
<section><h2>Where people came from</h2><div class="rows" id="refs"><div class="row none"><span>None yet</span></div></div></section>
<section><h2>Countries</h2><div class="rows" id="countries"><div class="row none"><span>None yet</span></div></div></section>
<section><h2>Top pages</h2><div class="rows" id="pages"><div class="row none"><span>None yet</span></div></div></section>
</details>
<button id="rf" type="button">Refresh</button>
<script>
const $=id=>document.getElementById(id);
const det=$('det');
try{if(localStorage.getItem('statsDetails')==='1')det.open=true}catch(e){}
det.addEventListener('toggle',()=>{try{localStorage.setItem('statsDetails',det.open?'1':'0')}catch(e){}});
const rn=(()=>{try{return new Intl.DisplayNames(['en'],{type:'region'})}catch(e){return null}})();
const esc=s=>String(s).replace(/[<>&"]/g,'');
const ppl=n=>n===1?'1 unique user':n+' unique users';
function list(el,rows,f){rows=(rows||[]).slice(0,5);el.innerHTML=rows.length?rows.map(r=>'<div class="row"><span>'+esc(f?f(r.k):r.k)+'</span><span>'+r.v+'</span></div>').join(''):'<div class="row none"><span>None yet</span></div>'}
const NC=k=>(rn&&k!=='??'?rn.of(k):'Unknown'),NR=k=>k==='(direct)'?'Direct or app link':k;
let S=null,sel=null;
function group(day,key,val){const m={};S.rows.forEach(x=>{if(x.d===day&&x[val])m[x[key]]=(m[x[key]]||0)+x[val]});return Object.keys(m).map(k=>({k:k,v:m[k]})).sort((a,b)=>b.v-a.v)}
function part(id,key,val,f){
 const most=Math.max(1,...S.days.map(x=>Math.min(8,group(x,key,val).length)));
 let g=group(sel,key,val);
 if(g.length>8)g=g.slice(0,7).concat({k:'',o:1,v:g.slice(7).reduce((a,x)=>a+x.v,0)});
 $(id).style.minHeight=(most*2.6)+'em';
 $(id).innerHTML=g.length?g.map(x=>'<div class="row"><span>'+(x.o?'Others':esc(f?f(x.k):x.k))+'</span><span>'+x.v+'</span></div>').join(''):'<div class="row none"><span>None</span></div>'}
function showDay(){
 const i=S.days.indexOf(sel),name=new Date(sel+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
 $('dday').textContent=i===29?'Today, '+name.split(', ')[1]:name;
 $('dp').disabled=i<=0;$('dx').disabled=i>=29;
 const v=S.vis[sel]||0,known=S.us&&sel>=S.us;
 $('dn').innerHTML='<span>'+(known?ppl(S.un[sel]||0):'Unique users: not counted on this day')+'</span><span>'+(v===1?'1 visit':v+' visits')+'</span>';
 part('dr','r','s',NR);part('dc','c','s',NC);part('dg','p','v');
 [].forEach.call($('bars').children,(b,j)=>b.classList.toggle('on',j===i))}
function step(n){if(!S)return;const i=S.days.indexOf(sel)+n;if(i>=0&&i<30){sel=S.days[i];showDay()}}
$('dp').addEventListener('click',()=>step(-1));
$('dx').addEventListener('click',()=>step(1));
$('bars').addEventListener('click',e=>{if(!S)return;const b=$('bars').getBoundingClientRect();sel=S.days[Math.max(0,Math.min(29,Math.floor((e.clientX-b.left)/b.width*30)))];showDay()});
let busy=false;
async function load(){
 if(busy)return;busy=true;
 try{const d=await (await fetch('__BASE__/data',{cache:'no-store'})).json();
 if(d.error){$('upd').textContent='Not connected to the database yet.';busy=false;return}
 const days=[];for(let i=29;i>=0;i--){days.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10))}
 const vis={};(d.daily||[]).forEach(r=>vis[r.day]=r.s);
 const un={};(d.udaily||[]).forEach(r=>un[r.day]=r.n);
 const us=d.ustart||null;
 const people=x=>(us&&x>=us)?(un[x]||0):(vis[x]||0);
 const sum=n=>days.slice(30-n).reduce((a,x)=>a+people(x),0);
 const t=people(days[29]);
 $('head').textContent=t?'Today: '+ppl(t)+' visited your site.':'No visitors yet today.';
 $('week').innerHTML='<span>This week: '+ppl(sum(7))+'</span><span>Last 30 days: '+ppl(sum(30))+'</span>';
 $('vis').textContent='Total visits today: '+(vis[days[29]]||0);
 const mx=Math.max(1,...days.map(x=>vis[x]||0));
 $('bars').innerHTML=days.map(x=>'<div title="'+x+': '+(vis[x]||0)+'" style="height:'+((vis[x]||0)/mx*100)+'%"></div>').join('');
 list($('refs'),d.refs,NR);
 list($('countries'),d.countries,NC);
 list($('pages'),d.pages);
 S={days:days,vis:vis,un:un,us:us,rows:d.rows||[]};
 if(!sel||days.indexOf(sel)<0)sel=days.slice().reverse().find(x=>vis[x])||days[29];
 showDay();
 $('upd').textContent='Last updated '+new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});
 }catch(e){$('upd').textContent='Could not load. Tap Refresh to try again.'}
 busy=false}
$('rf').addEventListener('click',load);
try{localStorage.setItem('nostat','1')}catch(e){}
load();
</script></body></html>`;
