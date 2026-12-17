// Shared helpers for the Space API. All secrets come from Vercel environment variables.
import crypto from "node:crypto";

const NOTION_VERSION = "2022-06-28";

export const env = (name, fallback) => {
  const v = process.env[name];
  if (v === undefined || v === "") {
    if (fallback !== undefined) return fallback;
    throw new Error(`Missing environment variable ${name}`);
  }
  return v;
};

/* ---------- Notion ---------- */
export async function notion(path, method = "GET", body) {
  const res = await fetch(`https://api.notion.com/v1/${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${env("NOTION_TOKEN")}`,
      "Notion-Version": NOTION_VERSION,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Notion ${method} ${path} failed: ${res.status} ${json.code || ""}`);
  return json;
}

export async function queryAll(databaseId, filter, sorts) {
  const out = [];
  let cursor;
  do {
    const page = await notion(`databases/${databaseId}/query`, "POST", {
      filter, sorts, start_cursor: cursor, page_size: 100,
    });
    out.push(...page.results);
    cursor = page.has_more ? page.next_cursor : undefined;
  } while (cursor);
  return out;
}

/* property readers */
export const text = (p) => {
  if (!p) return "";
  const arr = p.title || p.rich_text || [];
  return arr.map((t) => t.plain_text).join("").trim();
};
export const select = (p) => (p && p.select ? p.select.name : "");
export const url = (p) => (p && p.url) || "";
export const num = (p) => (p && typeof p.number === "number" ? p.number : 999);
export const firstFile = (p) => {
  const f = p && p.files && p.files[0];
  if (!f) return null;
  return { name: f.name, url: f.type === "external" ? f.external.url : f.file.url };
};

/* ---------- tokens (HMAC, no database needed) ---------- */
const b64u = (buf) => Buffer.from(buf).toString("base64url");
function sign(kind, payload) {
  return crypto.createHmac("sha256", env("SPACE_SECRET")).update(`${kind}.${payload}`).digest("base64url");
}
export function makeToken(kind, email, ttlSeconds) {
  const payload = b64u(JSON.stringify({ e: email, x: Math.floor(Date.now() / 1000) + ttlSeconds }));
  return `${payload}.${sign(kind, payload)}`;
}
export function readToken(kind, token) {
  if (typeof token !== "string" || token.length > 2000 || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  const expected = sign(kind, payload);
  const a = Buffer.from(sig || ""), b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!data.e || !data.x || data.x < Math.floor(Date.now() / 1000)) return null;
    return data;
  } catch {
    return null;
  }
}

/* ---------- validation ---------- */
export function cleanEmail(v) {
  const e = String(v || "").trim().toLowerCase();
  if (e.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return null;
  return e;
}
export const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- audience rows ---------- */
export async function findAudience(email) {
  const rows = await queryAll(env("NOTION_AUDIENCE_DB"), { property: "Email", title: { equals: email } });
  return rows[0] || null;
}

/* ---------- Substack (unofficial endpoint, may stop working) ---------- */
export async function addToSubstack(email) {
  const pub = env("SUBSTACK_PUBLICATION", "");
  if (!pub) return false;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 6000);
  try {
    const res = await fetch(`https://${pub}.substack.com/api/v1/free?nojs=true`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ email, source: "asifazad.com/space" }).toString(),
      signal: ctrl.signal,
    });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}
