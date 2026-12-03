// GET /api/sync  (Vercel Cron, daily)
// Copies photos, videos and Sage files from Notion to Vercel Blob, then writes the stable link back to Notion.
// Notion's own file links expire after about an hour; Blob links don't.
import { put } from "@vercel/blob";
import { env, notion, queryAll, firstFile, url } from "../lib/core.js";

async function mirror(pageId, fileProp, urlProp, folder, props) {
  const f = firstFile(props[fileProp]);
  if (!f || url(props[urlProp])) return 0; // nothing to copy, or already copied
  const res = await fetch(f.url);
  if (!res.ok) throw new Error(`Download failed for ${pageId}: ${res.status}`);
  const safe = (f.name || "file").replace(/[^A-Za-z0-9._-]+/g, "-").slice(-80);
  const blob = await put(`${folder}/${pageId}/${safe}`, Buffer.from(await res.arrayBuffer()), {
    access: "private",
    addRandomSuffix: true,
    contentType: res.headers.get("content-type") || undefined,
  });
  await notion(`pages/${pageId}`, "PATCH", { properties: { [urlProp]: { url: blob.url } } });
  return 1;
}

export default async function handler(req, res) {
  if (req.headers.authorization !== `Bearer ${env("CRON_SECRET")}`) return res.status(401).json({ error: "Not allowed." });
  let copied = 0;
  const failed = [];
  try {
    for (const p of await queryAll(env("NOTION_SPACE_DB"), { property: "Visibility", select: { equals: "Public" } })) {
      for (const [f, u] of [["Media", "Media URL"], ["Video", "Video URL"]]) {
        try { copied += await mirror(p.id, f, u, "space", p.properties); } catch (e) { failed.push(e.message); }
      }
    }
    for (const p of await queryAll(env("NOTION_SAGE_DB"))) {
      try { copied += await mirror(p.id, "File", "File URL", "sage", p.properties); } catch (e) { failed.push(e.message); }
    }
    return res.status(200).json({ ok: true, copied, failed });
  } catch (err) {
    console.error("sync", err.message);
    return res.status(500).json({ ok: false, error: err.message, copied, failed });
  }
}
