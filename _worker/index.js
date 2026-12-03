// Jack's line: POST /api/jack on rossgoodwin.com.
// Emails the prompt from rossgoodwin.com/jack/ through Cloudflare Email Routing (the JACK binding).
// Adapted from a contact form Ross runs elsewhere. Keeps nothing; there is no spreadsheet.
//
// The destination address is never in this repo: set it as the JACK_TO secret
// (`wrangler secret put JACK_TO`). It must be a verified destination in Email Routing.
import { EmailMessage } from "cloudflare:email";

const SENDER = "jack@rossgoodwin.com";   // must be on the Email Routing domain
const TAG = "[Jack Line]";               // filter on this
const LIMIT = 5000;

function b64(text) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
}

function buildEmail(prompt, to) {
  const when = new Date().toUTCString();
  const preview = prompt.replace(/\s+/g, " ").slice(0, 50);
  const subject = `${TAG} ${preview}${prompt.length > 50 ? "…" : ""}`;
  const body = [prompt, "", "—", `Sent from rossgoodwin.com/jack/, ${when}.`].join("\r\n");
  const headers = [
    `From: Jack's Line <${SENDER}>`,
    `To: <${to}>`,
    `Subject: =?UTF-8?B?${b64(subject)}?=`,
    `Date: ${when}`,
    `Message-ID: <${crypto.randomUUID()}@rossgoodwin.com>`,
    "MIME-Version: 1.0",
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
  ];
  return headers.join("\r\n") + "\r\n\r\n" + b64(body).replace(/.{1,76}/g, "$&\r\n");
}

function reply(request, ok, note) {
  if ((request.headers.get("Accept") || "").includes("application/json")) {
    return Response.json({ ok, note }, { status: ok ? 200 : 400, headers: { "Cache-Control": "no-store" } });
  }
  // Without JavaScript the form posts normally; send the visitor back to the page.
  const to = new URL("/jack/", request.url);
  to.searchParams.set(ok ? "sent" : "error", "1");
  return Response.redirect(to.toString(), 303);
}

async function jack(request, env) {
  if (request.method !== "POST") return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
  let form;
  try { form = await request.formData(); } catch { return reply(request, false, "Couldn't read the form."); }
  if ((form.get("website") || "").toString().trim()) return reply(request, true);   // honeypot
  const prompt = (form.get("prompt") || "").toString().trim();
  if (!prompt) return reply(request, false, "Empty prompt.");
  if (prompt.length > LIMIT) return reply(request, false, "Too long.");
  if (!env.JACK_TO) return reply(request, false, "No destination set.");
  try {
    await env.JACK.send(new EmailMessage(SENDER, env.JACK_TO, buildEmail(prompt, env.JACK_TO)));
  } catch (err) {
    console.log("jack send failed", String(err));
    return reply(request, false, "Send failed.");
  }
  return reply(request, true);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/jack") return jack(request, env);
    return fetch(request);   // anything else on the route passes through to GitHub Pages
  },
};
