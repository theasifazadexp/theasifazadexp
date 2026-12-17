// GET /api/space
// Returns Space content from Notion, only to readers with a valid space_pass cookie.
import { env, queryAll, readToken, text as notionText, select, url, num, firstFile } from "../lib/core.js";

// Draft text must never be sent to a visitor, even if they inspect the API.
const text = (property) => {
  const value = notionText(property);
  return /^DRAFT:/i.test(value.trimStart()) ? "" : value;
};

let cache = { at: 0, data: null };
const TTL = 120_000; // two minutes; Notion file links last an hour

const lines = (s) => s.split("\n").map((x) => x.trim()).filter(Boolean);

function shape(pages) {
  const rows = pages.map((p) => {
    const P = p.properties;
    const media = (url(P["Media URL"]) || firstFile(P.Media)?.url) ? `/api/media?id=${p.id}&field=media` : "";
    const video = (url(P["Video URL"]) || firstFile(P.Video)?.url) ? `/api/media?id=${p.id}&field=video` : "";
    return {
      section: select(P.Section), slug: text(P.Slug), title: text(P.Name), status: select(P.Status), date: text(P.Date),
      summary: text(P.Summary), a: text(P["Why or What it was"]), b: text(P["What it does or What I did"]),
      stands: text(P["Where it stands"]), lesson: text(P.Lesson), link: url(P.Link), linkLabel: text(P["Link label"]),
      media, video, gallery: text(P.Slug) === "onefold" ? (P.Media?.files || []).slice(0, 4).map((_, i) => `/api/media?id=${p.id}&field=gallery&index=${i}`) : [], order: num(P.Order),
    };
  }).sort((x, y) => x.order - y.order);
  const by = (s) => rows.filter((r) => r.section === s);

  const music = by("Hobbies").find((r) => r.slug === "music") || {};
  const room = by("Hobbies").find((r) => r.slug === "room") || {};
  const biz = by("Business")[0] || {};

  return {
    desk: by("Desk").slice(0, 3).map((r) => ({ title: r.title, date: r.date, summary: r.summary, slug: r.slug })),
    apps: by("Apps").map((r) => ({ slug: r.slug, title: r.title, status: r.status, date: r.date, summary: r.summary, why: r.a, does: lines(r.b), stands: r.stands, video: r.video, poster: r.media, gallery: r.gallery })),
    knowledge: by("Knowledge").map((r) => ({ slug: r.slug, title: r.title, example: r.summary, use: r.a, also: lines(r.b), link: r.link, linkLabel: r.linkLabel })),
    projects: by("Projects").map((r) => ({ slug: r.slug, title: r.title, date: r.date, status: r.status, what: r.a, did: r.b, now: r.stands, lesson: r.lesson, media: r.media, mediaAlt: r.summary, link: r.link, linkLabel: r.linkLabel })),
    business: { title: biz.title, date: biz.date, summary: biz.summary, what: biz.a, did: biz.b, now: biz.stands },
    hobbies: {
      music: { summary: music.summary, why: music.a },
      room: {
        summary: room.summary, date: room.date, status: room.status, why: room.a, lesson: room.lesson,
        photos: by("Hobbies").filter((r) => r.slug.startsWith("room-photo") && r.media).map((r) => ({ url: r.media, caption: r.summary, alt: r.summary })),
      },
    },
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  if (!readToken("pass", req.cookies?.space_pass)) return res.status(401).json({ error: "locked" });
  try {
    if (!cache.data || Date.now() - cache.at > TTL) {
      const pages = await queryAll(env("NOTION_SPACE_DB"), { property: "Visibility", select: { equals: "Public" } });
      cache = { at: Date.now(), data: shape(pages) };
    }
    return res.status(200).json(cache.data);
  } catch (err) {
    console.error("space", err.message);
    return res.status(502).json({ error: "Space couldn’t load. Try again in a minute." });
  }
}
