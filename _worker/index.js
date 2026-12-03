// Jack's line: POST /api/jack on rossgoodwin.com.
// Emails the prompt from rossgoodwin.com/jack/ through Mailgun, which already handles
// mail for rossgoodwin.com. Adapted from a contact form Ross runs elsewhere. Keeps nothing.
//
// Secrets, never in this repo (`wrangler secret put NAME`):
//   MAILGUN_KEY  a Mailgun sending key for rossgoodwin.com
//   JACK_TO      where the prompts go
const SENDER = "jack@rossgoodwin.com";   // rossgoodwin.com is verified in Mailgun
const TAG = "[Jack Line]";               // filter on this
const LIMIT = 5000;

async function send(env, prompt) {
  const preview = prompt.replace(/\s+/g, " ").slice(0, 50);
  const body = new FormData();
  body.set("from", `Jack's Line <${SENDER}>`);
  body.set("to", env.JACK_TO);
  body.set("subject", `${TAG} ${preview}${prompt.length > 50 ? "…" : ""}`);
  body.set("text", `${prompt}\n\n—\nSent from rossgoodwin.com/jack/, ${new Date().toUTCString()}.`);
  const api = env.MAILGUN_API || "https://api.mailgun.net";
  const r = await fetch(`${api}/v3/${env.MAILGUN_DOMAIN}/messages`, {
    method: "POST",
    headers: { Authorization: "Basic " + btoa("api:" + env.MAILGUN_KEY) },
    body,
  });
  if (!r.ok) throw new Error(`Mailgun ${r.status}: ${(await r.text()).slice(0, 200)}`);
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
  if (!env.JACK_TO || !env.MAILGUN_KEY) return reply(request, false, "Not set up.");
  try {
    await send(env, prompt);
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
