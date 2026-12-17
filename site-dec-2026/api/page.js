// GET /api/page?slug=privacy
// Returns a plain site page as safe HTML. Public, cached.
// Source: Notion > asifazad.com CMS > Frontend > asifazad.com, the row whose Slug matches and Public is ticked.
// The row's page body is the text. Child databases inside the row are skipped.
import { env, notion, queryAll, text, escapeHtml } from "../lib/core.js";

const cache = new Map();
const TTL = 600_000; // ten minutes

function safeHref(h) {
  if (!h) return null;
  if (/^(https?:|mailto:)/i.test(h) || h.startsWith("/") || h.startsWith("#")) return h;
  return null;
}

function rich(arr = []) {
  return arr.map((r) => {
    let s = escapeHtml(r.plain_text || "");
    const a = r.annotations || {};
    if (a.code) s = `<code>${s}</code>`;
    if (a.bold) s = `<strong>${s}</strong>`;
    if (a.italic) s = `<em>${s}</em>`;
    if (a.strikethrough) s = `<s>${s}</s>`;
    const href = safeHref(r.href);
    if (href) s = /^https?:/i.test(href) ? `<a href="${escapeHtml(href)}" target="_blank" rel="noopener">${s}</a>` : `<a href="${escapeHtml(href)}">${s}</a>`;
    return s;
  }).join("");
}

async function children(id) {
  const out = [];
  let cursor;
  do {
    const q = new URLSearchParams({ page_size: "100" });
    if (cursor) q.set("start_cursor", cursor);
    const res = await notion(`blocks/${id}/children?${q}`);
    out.push(...res.results);
    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);
  return out;
}

async function render(blocks) {
  let html = "", list = null;
  const close = () => { if (list) { html += `</${list}>`; list = null; } };
  for (const b of blocks) {
    const t = b.type, d = b[t] || {};
    const inner = rich(d.rich_text);
    const kids = b.has_children && (t === "bulleted_list_item" || t === "numbered_list_item" || t === "toggle") ? await render(await children(b.id)) : "";
    if (t === "bulleted_list_item" || t === "numbered_list_item") {
      const tag = t === "bulleted_list_item" ? "ul" : "ol";
      if (list !== tag) { close(); html += `<${tag}>`; list = tag; }
      html += `<li>${inner}${kids}</li>`;
      continue;
    }
    close();
    if (t === "paragraph") html += inner ? `<p>${inner}</p>` : "";
    else if (t === "heading_1" || t === "heading_2") html += `<h2>${inner}</h2>`;
    else if (t === "heading_3") html += `<h3>${inner}</h3>`;
    else if (t === "quote" || t === "callout") html += `<blockquote>${inner}</blockquote>`;
    else if (t === "divider") html += "<hr>";
    else if (t === "toggle") html += `<details><summary>${inner}</summary>${kids}</details>`;
    // other block types are skipped on purpose
  }
  close();
  return html;
}

export default async function handler(req, res) {
  const slug = String(req.query?.slug || "").toLowerCase();
  if (!/^[a-z0-9-]{1,60}$/.test(slug)) return res.status(400).json({ error: "Unknown page." });
  try {
    const hit = cache.get(slug);
    if (!hit || Date.now() - hit.at > TTL) {
      const rows = await queryAll(env("NOTION_PAGES_DB"), {
        and: [
          { property: "Slug", rich_text: { equals: slug } },
          { property: "Public", checkbox: { equals: true } },
        ],
      });
      if (!rows.length) return res.status(404).json({ error: "Not found." });
      const p = rows[0];
      const data = {
        title: text(p.properties["SEO title"]) || text(p.properties.Name),
        description: text(p.properties["Meta description"]),
        updated: p.last_edited_time,
        html: await render(await children(p.id)),
      };
      cache.set(slug, { at: Date.now(), data });
    }
    res.setHeader("Cache-Control", "public, s-maxage=600, stale-while-revalidate=86400");
    return res.status(200).json(cache.get(slug).data);
  } catch (err) {
    console.error("page", err.message);
    return res.status(502).json({ error: "Couldn’t load the page." });
  }
}
