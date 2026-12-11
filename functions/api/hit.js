// Counts one page view and, once per day, one unique visitor.
// Stores no IP address. A unique visitor is a hash of (daily random salt + IP + browser),
// kept only for the current day. The salt and the hashes of earlier days are deleted,
// so a visitor cannot be followed from one day to the next. Only the daily count stays.
const SITE = "aruljain.pages.dev";
async function sha(s) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
async function saltFor(db, day) {
  let row = await db.prepare("SELECT s FROM salt WHERE day = ?1").bind(day).first();
  if (row) return row.s;
  const s = crypto.randomUUID() + crypto.randomUUID();
  await db.batch([
    db.prepare("INSERT OR IGNORE INTO salt (day, s) VALUES (?1, ?2)").bind(day, s),
    db.prepare("DELETE FROM salt WHERE day < ?1").bind(day),
    db.prepare("DELETE FROM seen WHERE day < ?1").bind(day),
  ]);
  row = await db.prepare("SELECT s FROM salt WHERE day = ?1").bind(day).first();
  return row ? row.s : s;
}
export async function onRequestPost({ request, env }) {
  const db = env.STATS;
  if (!db) return new Response(null, { status: 204 });
  try {
    const ua = request.headers.get("user-agent") || "";
    if (/bot|crawl|spider|preview|headless|lighthouse/i.test(ua)) return new Response(null, { status: 204 });
    let b = {};
    try { b = await request.json(); } catch (e) {}
    let path = String(b.p || "/").split("?")[0].slice(0, 80) || "/";
    let ref = "";
    try { if (b.r) ref = new URL(b.r).hostname.replace(/^www\./, "").slice(0, 80); } catch (e) {}
    const visit = ref === SITE ? 0 : 1; // a new visit starts when the visitor comes from outside the site
    if (ref === SITE) ref = "";
    const country = ((request.cf && request.cf.country) || "??").slice(0, 2);
    const day = new Date().toISOString().slice(0, 10);
    await db.prepare(
      "INSERT INTO hits (day, path, ref, country, views, visits) VALUES (?1, ?2, ?3, ?4, 1, ?5) " +
      "ON CONFLICT (day, path, ref, country) DO UPDATE SET views = views + 1, visits = visits + ?5"
    ).bind(day, path, ref || "(direct)", country, visit).run();
    try {
      const ip = request.headers.get("cf-connecting-ip") || "";
      const h = await sha((await saltFor(db, day)) + "|" + ip + "|" + ua + "|" + SITE);
      const r = await db.prepare("INSERT OR IGNORE INTO seen (day, h) VALUES (?1, ?2)").bind(day, h).run();
      if (r.meta && r.meta.changes) {
        await db.prepare("INSERT INTO uniq (day, n) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1").bind(day).run();
      }
    } catch (e) {}
  } catch (e) {}
  return new Response(null, { status: 204 });
}
