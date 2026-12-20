// POST /api/subscribe  { email, name, consent, website, source }
// Saves the signup to the Notion Audience database and emails a one-time link that unlocks Space.
import { env, notion, cleanEmail, escapeHtml, findAudience, makeToken } from "../lib/core.js";

const hits = new Map(); // best-effort throttle per warm instance
function throttled(ip) {
  const now = Date.now(), list = (hits.get(ip) || []).filter((t) => now - t < 60_000);
  list.push(now); hits.set(ip, list);
  return list.length > 5;
}

export default async function handler(req, res) {
  if (req.method !== "POST") { res.setHeader("Allow", "POST"); return res.status(405).json({ error: "Use POST." }); }
  const ip = String(req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
  if (throttled(ip)) return res.status(429).json({ error: "Too many tries. Wait a minute and try again." });

  const b = req.body || {};
  if (b.website) return res.status(200).json({ ok: true }); // honeypot: bots fill hidden fields
  const email = cleanEmail(b.email);
  if (!email) return res.status(400).json({ error: "That email doesn’t look right. Check it and try again." });
  if (b.consent !== true) return res.status(400).json({ error: "Tick the box to get Digital Sage. That’s what opens Space." });
  const name = String(b.name || "").trim().slice(0, 80);
  const source = b.source === "Homepage" ? "Homepage" : "Space";
  const today = new Date().toISOString();

  try {
    const row = await findAudience(email);
    if (!row) {
      await notion("pages", "POST", {
        parent: { database_id: env("NOTION_AUDIENCE_DB") },
        properties: {
          Email: { title: [{ text: { content: email } }] },
          Name: { rich_text: name ? [{ text: { content: name } }] : [] },
          Status: { select: { name: "Pending" } },
          Source: { select: { name: source } },
          Consent: { checkbox: true },
          "Signed up": { date: { start: today } },
          Substack: { select: { name: "Not sent" } },
        },
      });
    } else if (row.properties.Status?.select?.name === "Unsubscribed") {
      await notion(`pages/${row.id}`, "PATCH", {
        properties: { Status: { select: { name: "Pending" } }, Consent: { checkbox: true }, "Signed up": { date: { start: today } } },
      });
    }

    // Preview confirmation links must return to the preview, never production.
    const site = process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}` : env("SITE_URL", "https://asifazad.com");
    const link = `${site}/api/verify?t=${encodeURIComponent(makeToken("link", email, 24 * 3600))}`;
    const hello = name ? `Hi ${escapeHtml(name)},` : "Hi,";
    const html = `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.55;color:#141414;max-width:480px">
<p>${hello}</p>
<p>Here’s your key to Space: the corner of asifazad.com where I keep my apps, projects, templates and notes that aren’t ready for the feed yet.</p>
<p><a href="${link}" style="display:inline-block;background:#0055FF;color:#fff;text-decoration:none;padding:12px 18px;border-radius:999px;font-weight:600">Open Space</a></p>
<p>Open it on the device you want to use. The link works for 24 hours.</p>
<p>To receive Digital Sage by email, <a href="https://digitalsage.substack.com/subscribe">complete your subscription on Substack</a>.</p>
<p>Need help opening Space? Email <a href="mailto:help@asifazad.com?subject=Space%20access">help@asifazad.com</a>.</p>
<p>If you didn’t ask for this, ignore this email and nothing happens.</p>
<p>Asif</p></div>`;
    const textBody = `${name ? `Hi ${name},` : "Hi,"}\n\nHere’s your key to Space: ${link}\n\nOpen it on the device you want to use. The link works for 24 hours.\n\nTo receive Digital Sage by email, complete your subscription at https://digitalsage.substack.com/subscribe\n\nNeed help opening Space? Email help@asifazad.com.\n\nIf you didn’t ask for this, ignore this email.\n\nAsif`;

    const mail = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env("RESEND_API_KEY")}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: env("MAIL_FROM"), to: [email], subject: "Your key to Space", html, text: textBody }),
    });
    if (!mail.ok) throw new Error(`Resend failed: ${mail.status}`);

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("subscribe", err.message);
    return res.status(500).json({ error: "Something went wrong on my side. Try again in a minute." });
  }
}
