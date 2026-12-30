// Counts visits without cookies, IP addresses or names.
// - hits / uniq: daily totals. A unique visitor is a hash of (daily random salt + IP + browser), deleted when the day ends,
//   so a visitor cannot be followed from one day to the next.
// - visits: one anonymous line per visit (time, city, country, network name, device type, link used, time on page, projects seen).
//   Lines are deleted after 90 days.
// Days start at midnight in Detroit.
const SITE = "aruljain.pages.dev";
const PROJECTS = ["tesla", "pack", "vehicle", "team", "knee", "crash", "chip", "sei", "soh", "jacket", "startergen", "diw", "hydrogen"];
// Networks of cloud servers. Link checkers and bots run there; people almost never do.
const CLOUD = /amazon|\baws\b|google (cloud|llc)|microsoft|digitalocean|\bovh|hetzner|linode|oracle|alibaba|tencent|vultr|constant company|contabo|scaleway|huawei cloud|proofpoint|mimecast|barracuda/i;
const dayIn = (ms) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Detroit", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(ms));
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
    db.prepare("DELETE FROM visits WHERE day < ?1").bind(dayIn(Date.now() - 90 * 864e5)),
  ]);
  row = await db.prepare("SELECT s FROM salt WHERE day = ?1").bind(day).first();
  return row ? row.s : s;
}
export async function onRequestPost({ request, env }) {
  const done = () => new Response(null, { status: 204 });
  const db = env.STATS;
  if (!db) return done();
  try {
    const ua = request.headers.get("user-agent") || "";
    if (/bot|crawl|spider|preview|headless|lighthouse/i.test(ua)) return done();
    let b = {};
    try { b = (await request.json()) || {}; } catch (e) {}
    const id = /^[a-f0-9]{24}$/.test(b.i) ? b.i : "";
    if (b.e) { // the visitor left the page: save how long it was on screen and what was seen
      if (!id) return done();
      const secs = Math.max(0, Math.min(3600, Math.round(Number(b.t) || 0)));
      const seen = PROJECTS.filter((x) => Array.isArray(b.k) && b.k.includes(x)).join(",");
      await db.prepare("UPDATE visits SET secs = MAX(secs, ?2), seen = CASE WHEN LENGTH(?3) > LENGTH(seen) THEN ?3 ELSE seen END, resume = MAX(resume, ?4) WHERE id = ?1 AND ts > ?5")
        .bind(id, secs, seen, b.c ? 1 : 0, Date.now() - 864e5).run();
      return done();
    }
    const path = String(b.p || "/").split("?")[0].slice(0, 80) || "/";
    const tag = String(b.s || "").toLowerCase().replace(/[^a-z0-9._-]/g, "").slice(0, 40);
    let ref = "";
    try { if (b.r) ref = new URL(b.r).hostname.replace(/^www\./, "").slice(0, 80); } catch (e) {}
    const visit = ref === SITE ? 0 : 1; // a new visit starts when the visitor comes from outside the site
    if (ref === SITE) ref = "";
    const src = tag && visit ? "link:" + tag : ref || "(direct)";
    const cf = request.cf || {};
    const country = (cf.country || "??").slice(0, 2);
    const net = String(cf.asOrganization || "").slice(0, 60);
    const auto = CLOUD.test(net) ? 1 : 0;
    const dev = /iphone/i.test(ua) ? "iPhone" : /ipad/i.test(ua) ? "iPad" : /android/i.test(ua) ? (/mobile/i.test(ua) ? "Android phone" : "Android tablet")
      : /windows/i.test(ua) ? "Windows computer" : /cros/i.test(ua) ? "Chromebook" : /macintosh/i.test(ua) ? "Mac" : /linux/i.test(ua) ? "Linux computer" : "Other device";
    const city = String(cf.city || "").slice(0, 60);
    const region = country === "US" || country === "CA" ? String(cf.regionCode || "").slice(0, 3) : "";
    const now = Date.now(), day = dayIn(now);
    if (visit && id) {
      try {
        await db.prepare("INSERT OR IGNORE INTO visits (id, ts, day, src, country, net, auto, dev, resume, city, region) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11 WHERE (SELECT COUNT(*) FROM visits WHERE day = ?3) < 1000")
          .bind(id, now, day, src, country, net, auto, dev, /resume/i.test(path) ? 1 : 0, city, region).run();
      } catch (e) {}
    }
    if (auto) return done(); // listed, but not counted as a person
    await db.prepare(
      "INSERT INTO hits (day, path, ref, country, views, visits) VALUES (?1, ?2, ?3, ?4, 1, ?5) " +
      "ON CONFLICT (day, path, ref, country) DO UPDATE SET views = views + 1, visits = visits + ?5"
    ).bind(day, path, src, country, visit).run();
    const ip = request.headers.get("cf-connecting-ip") || "";
    const h = await sha((await saltFor(db, day)) + "|" + ip + "|" + ua + "|" + SITE);
    const r = await db.prepare("INSERT OR IGNORE INTO seen (day, h) VALUES (?1, ?2)").bind(day, h).run();
    if (r.meta && r.meta.changes) {
      await db.prepare("INSERT INTO uniq (day, n) VALUES (?1, 1) ON CONFLICT (day) DO UPDATE SET n = n + 1").bind(day).run();
    }
  } catch (e) {}
  return done();
}
