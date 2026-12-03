// GET /api/latest?src=youtube|blog|podcast|features
// The homepage's "Watch, read, listen" tabs and the Features list call this.
// It reads the public feeds, keeps only what the page shows, and caches the result.
// If a feed can't be read, it answers with an error and the page shows its saved picks instead.

const FEEDS = {
  youtube: () => `https://www.youtube.com/feeds/videos.xml?channel_id=${process.env.YOUTUBE_CHANNEL_ID || "UCKo7B_oGws8vtP2TWs4DXLw"}`,
  features: () => `https://www.youtube.com/feeds/videos.xml?playlist_id=${process.env.FEATURES_PLAYLIST_ID || "PLJcvzJB3sqWbshtMQvgz0TLXkmifLubih"}`,
  blog: () => `https://${process.env.SUBSTACK_PUBLICATION || "digitalsage"}.substack.com/feed`,
  podcast: () => process.env.PODCAST_RSS || "https://anchor.fm/s/a43e694/podcast/rss",
};
const LIMIT = { youtube: 4, blog: 4, podcast: 4, features: 50 };
const TTL = 10 * 60 * 1000; // ten minutes in this function's memory; the CDN adds its own cache
const cache = new Map();

// ---- tiny XML helpers (feeds are simple, so no parser dependency) ----
const decode = (s = "") =>
  s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .trim();
const esc = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const blocks = (xml, tag) => [...xml.matchAll(new RegExp(`<${esc(tag)}[\\s>][\\s\\S]*?</${esc(tag)}>`, "g"))].map((m) => m[0]);
const text = (xml, tag) => {
  const m = xml.match(new RegExp(`<${esc(tag)}(?:\\s[^>]*)?>([\\s\\S]*?)</${esc(tag)}>`));
  return m ? decode(m[1]) : "";
};
const attr = (xml, tag, name, where = "") => {
  for (const m of xml.matchAll(new RegExp(`<${esc(tag)}\\s[^>]*>`, "g"))) {
    if (where && !m[0].includes(where)) continue;
    const a = m[0].match(new RegExp(`\\s${esc(name)}=["']([^"']*)["']`));
    if (a) return decode(a[1]);
  }
  return "";
};
const web = (u) => (/^https?:\/\//i.test(u || "") ? u : ""); // only http(s) links reach the page
const iso = (d) => { const t = new Date(d); return isNaN(t) ? "" : t.toISOString(); };
const clock = (d = "") => {
  if (/^\d+$/.test(d)) { const s = +d; return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((n) => String(n).padStart(2, "0")).join(":"); }
  return /^\d{1,2}(:\d{2}){1,2}$/.test(d) ? d : "";
};

// ---- one reader per feed ----
function youtube(xml) {
  return blocks(xml, "entry").map((e) => {
    const id = text(e, "yt:videoId");
    if (!/^[\w-]{11}$/.test(id)) return null;
    return {
      id,
      title: text(e, "title"),
      url: web(attr(e, "link", "href", 'rel="alternate"')) || `https://youtu.be/${id}`,
      date: iso(text(e, "published")),
      image: web(attr(e, "media:thumbnail", "url")),
    };
  }).filter(Boolean);
}

function podcast(xml) {
  const show = web(attr(xml.split("<item")[0], "itunes:image", "href"));
  return blocks(xml, "item").map((i) => ({
    title: text(i, "title"),
    url: web(text(i, "link")),
    date: iso(text(i, "pubDate")),
    duration: clock(text(i, "itunes:duration")),
    audio: web(attr(i, "enclosure", "url")),
    image: web(attr(i, "itunes:image", "href")) || show,
  })).filter((i) => i.title && (i.url || i.audio));
}

function blog(xml) {
  return blocks(xml, "item").map((i) => {
    const body = text(i, "content:encoded") || text(i, "description");
    const img = attr(i, "enclosure", "url", "image") || (body.match(/<img[^>]+src=["']([^"']+)/i) || [])[1] || "";
    return { title: text(i, "title"), url: web(text(i, "link")), date: iso(text(i, "pubDate")), image: web(img) };
  }).filter((i) => i.title && i.url);
}

const READ = { youtube, features: youtube, podcast, blog };

export default async function handler(req, res) {
  const src = String(req.query?.src || "");
  if (!FEEDS[src]) return res.status(400).json({ error: "Unknown source." });
  try {
    let hit = cache.get(src);
    if (!hit || Date.now() - hit.at > TTL) {
      const r = await fetch(FEEDS[src](), {
        headers: { accept: "application/rss+xml, application/atom+xml, application/xml, text/xml", "user-agent": "asifazad.com feed reader" },
        signal: AbortSignal.timeout(6000),
      });
      if (!r.ok) throw new Error(`${src} feed answered ${r.status}`);
      const items = READ[src](await r.text()).slice(0, LIMIT[src]);
      if (!items.length) throw new Error(`${src} feed had no items`);
      hit = { at: Date.now(), data: { items, fetchedAt: new Date().toISOString() } };
      cache.set(src, hit);
    }
    res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=86400");
    return res.status(200).json(hit.data);
  } catch (err) {
    console.error("latest", err.message);
    const stale = cache.get(src); // an older copy beats the saved picks
    if (stale) { res.setHeader("Cache-Control", "public, s-maxage=60"); return res.status(200).json(stale.data); }
    return res.status(502).json({ error: "Feed unavailable." });
  }
}
