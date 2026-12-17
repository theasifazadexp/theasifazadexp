import { get } from "@vercel/blob";
import { Readable } from "node:stream";
import { env, queryAll, readToken, url, firstFile } from "../lib/core.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!readToken("pass", req.cookies?.space_pass)) return res.status(401).end();
  const { id, field } = req.query || {};
  if (typeof id !== "string" || !/^[0-9a-f-]{32,36}$/i.test(id) || !["media", "video"].includes(field)) return res.status(400).end();
  try {
    const pages = await queryAll(env("NOTION_SPACE_DB"), { property: "Visibility", select: { equals: "Public" } });
    const page = pages.find(p => p.id === id);
    if (!page) return res.status(404).end();
    const props = page.properties;
    const stored = url(props[field === "media" ? "Media URL" : "Video URL"]);
    if (stored && /^https:\/\/[^/]+\.private\.blob\.vercel-storage\.com\//i.test(stored)) {
      const result = await get(stored, { access: "private", token: env("BLOB_READ_WRITE_TOKEN") });
      if (!result || result.statusCode !== 200 || !result.stream) return res.status(404).end();
      res.setHeader("Content-Type", result.blob.contentType || "application/octet-stream");
      return Readable.fromWeb(result.stream).pipe(res);
    }
    const original = firstFile(props[field === "media" ? "Media" : "Video"]);
    if (!original?.url || !/^https:\/\//i.test(original.url)) return res.status(404).end();
    return res.redirect(302, original.url);
  } catch (error) {
    console.error("media", error.message);
    return res.status(502).end();
  }
}
