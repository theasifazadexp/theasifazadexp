// GET /api/verify?t=<token>
// Confirms the email, adds it to Substack (best effort), sets the Space cookie, then opens Space.
import { notion, readToken, makeToken, findAudience, addToSubstack } from "../lib/core.js";

const PASS_DAYS = 180;

export default async function handler(req, res) {
  const data = readToken("link", req.query?.t);
  if (!data) { res.statusCode = 302; res.setHeader("Location", "/space#expired"); return res.end(); }
  const email = data.e;

  try {
    const row = await findAudience(email);
    if (row) {
      const props = { Status: { select: { name: "Confirmed" } }, "Confirmed on": { date: { start: new Date().toISOString() } } };
      const sub = row.properties.Substack?.select?.name;
      if (sub !== "Sent" && sub !== "Imported") {
        const ok = await addToSubstack(email);
        props.Substack = { select: { name: ok ? "Sent" : "Failed" } };
      }
      await notion(`pages/${row.id}`, "PATCH", { properties: props });
    }
  } catch (err) {
    console.error("verify", err.message); // still let the reader in; the weekly CSV catches anything missed
  }

  const pass = makeToken("pass", email, PASS_DAYS * 24 * 3600);
  res.setHeader("Set-Cookie", `space_pass=${pass}; Path=/; Max-Age=${PASS_DAYS * 24 * 3600}; HttpOnly; Secure; SameSite=Lax`);
  res.setHeader("Cache-Control", "no-store");
  res.statusCode = 302;
  res.setHeader("Location", "/space#welcome");
  return res.end();
}
