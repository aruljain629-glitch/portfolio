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
    return Response.json({ name: "Arul site stats", short_name: "Site stats", start_url: base, scope: base, display: "standalone", background_color: "#0b0d10", theme_color: "#0b0d10", icons: [{ src: base + "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" }] }, { headers: nostore });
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
<meta name="theme-color" content="#0b0d10"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Site stats">
<style>
:root{--bg:#0b0d10;--card:#14181d;--line:#232a31;--t:#e8ecf0;--m:#8b96a1;--a:#7dd3fc}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--t);font:15px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:calc(16px + env(safe-area-inset-top)) 16px 32px}
h1{font-size:20px;margin:0 0 2px}.sub{color:var(--m);font-size:13px;margin-bottom:16px}
.tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:14px}
.tile{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px}
.tile b{display:block;font-size:26px;line-height:1.1}.tile span{color:var(--m);font-size:12px}.tile i{font-style:normal;color:var(--m);font-size:12px;display:block}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:14px;margin-bottom:14px}
.card h2{font-size:14px;margin:0 0 10px;color:var(--m);font-weight:600}
.bars{display:flex;align-items:flex-end;gap:3px;height:90px}.bars div{flex:1;background:var(--a);border-radius:3px 3px 0 0;min-height:2px;opacity:.85}
.axis{display:flex;justify-content:space-between;color:var(--m);font-size:11px;margin-top:6px}
.row{display:flex;justify-content:space-between;gap:10px;padding:7px 0;border-top:1px solid var(--line)}.row:first-of-type{border-top:0}
.row span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.row span:last-child{color:var(--a);font-variant-numeric:tabular-nums}
.empty{color:var(--m);font-size:13px}button{background:none;border:1px solid var(--line);color:var(--t);border-radius:10px;padding:8px 14px;font:inherit}
</style></head><body>
<h1>aruljain.pages.dev</h1><div class="sub" id="sub">Loading…</div>
<div class="tiles"><div class="tile"><span>Today</span><b id="t0">–</b><i id="t0v"></i></div><div class="tile"><span>7 days</span><b id="t7">–</b><i id="t7v"></i></div><div class="tile"><span>30 days</span><b id="t30">–</b><i id="t30v"></i></div></div>
<div class="card"><h2>Visits per day, last 30 days</h2><div class="bars" id="bars"></div><div class="axis"><span id="a0"></span><span id="a1"></span></div></div>
<div class="card"><h2>Unique visitors per day, last 30 days</h2><div class="bars" id="ubars"></div><div class="axis"><span id="u0a"></span><span>today</span></div></div>
<div class="card"><h2>Where visitors came from</h2><div id="refs"></div></div>
<div class="card"><h2>Countries</h2><div id="countries"></div></div>
<div class="card"><h2>Top pages (views)</h2><div id="pages"></div></div>
<button onclick="load()">Refresh</button>
<script>
const $=id=>document.getElementById(id);
const rn=(()=>{try{return new Intl.DisplayNames(['en'],{type:'region'})}catch(e){return null}})();
function list(el,rows,f){el.innerHTML=rows.length?rows.map(r=>'<div class="row"><span>'+(f?f(r.k):r.k).replace(/[<&]/g,'')+'</span><span>'+r.v+'</span></div>').join(''):'<div class="empty">Nothing yet</div>'}
async function load(){
 $('sub').textContent='Loading…';
 try{const d=await (await fetch('__BASE__/data',{cache:'no-store'})).json();
 if(d.error){$('sub').textContent='Not connected to the database yet';return}
 $('t0').textContent=d.today.s;$('t7').textContent=d.d7.s;$('t30').textContent=d.d30.s;
 $('t0v').textContent=d.today.v+' views, '+d.u0+' unique';$('t7v').textContent=d.d7.v+' views, '+d.u7+' unique';$('t30v').textContent=d.d30.v+' views, '+d.u30+' unique';
 const m={};d.daily.forEach(r=>m[r.day]=r.s);const days=[];for(let i=29;i>=0;i--){days.push(new Date(Date.now()-i*864e5).toISOString().slice(0,10))}
 const mx=Math.max(1,...days.map(x=>m[x]||0));$('bars').innerHTML=days.map(x=>'<div title="'+x+': '+(m[x]||0)+'" style="height:'+((m[x]||0)/mx*100)+'%"></div>').join('');
 $('a0').textContent=days[0].slice(5);$('a1').textContent='today';
 const um={};(d.udaily||[]).forEach(r=>um[r.day]=r.n);const umx=Math.max(1,...days.map(x=>um[x]||0));$('ubars').innerHTML=days.map(x=>'<div title="'+x+': '+(um[x]||0)+'" style="height:'+((um[x]||0)/umx*100)+'%"></div>').join('');$('u0a').textContent=days[0].slice(5);
 list($('refs'),d.refs,k=>k==='(direct)'?'Direct or app link':k);
 list($('countries'),d.countries,k=>(rn&&k!=='??'?rn.of(k):k));list($('pages'),d.pages);
 $('sub').textContent='Visits count people arriving from outside the site. Unique visitors are counted once per day. Your own visits from this browser are not counted. Updated '+new Date().toLocaleTimeString([], {hour:'numeric',minute:'2-digit'});
 }catch(e){$('sub').textContent='Could not load. Pull down or tap Refresh.'}}
try{localStorage.setItem('nostat','1')}catch(e){}
load();
</script></body></html>`;
