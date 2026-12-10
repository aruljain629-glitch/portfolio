// Counts one page view. Stores no IP address and nothing that identifies a visitor.
const SITE = "aruljain.pages.dev";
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
  } catch (e) {}
  return new Response(null, { status: 204 });
}
