// API für die Zusagen zur Hochzeit von Annika & Kevin.
//   POST /rsvp   { name, attending: "yes" | "no", companions: ["Name", ...] }
//   GET  /rsvps       alle Rückmeldungen (Header "Authorization: Bearer <ADMIN_PASSWORD>")
//   DELETE /rsvps/:id Rückmeldung löschen (ebenfalls mit Passwort)
// Jede Rückmeldung wird in D1 gespeichert und per E-Mail (Brevo) an das Brautpaar geschickt.

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = (env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const headers = {
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
  if (allowed.includes(origin)) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

async function sendMail(env, name, attending, companions) {
  if (!env.BREVO_API_KEY || !env.NOTIFY_EMAIL || !env.MAIL_FROM) {
    console.log("E-Mail übersprungen: BREVO_API_KEY, NOTIFY_EMAIL oder MAIL_FROM fehlt");
    return;
  }
  const all = [name, ...companions];
  const subject = attending
    ? `💌 Zusage: ${all.join(", ")} (${all.length} ${all.length === 1 ? "Person" : "Personen"})`
    : `Absage von ${name}`;
  const html = `
    <div style="font-family:Georgia,serif;color:#4a3b3d;font-size:17px;line-height:1.5">
      <p style="font-size:22px;margin:0 0 8px">${attending ? "🥰" : "💐"} <strong>${escapeHtml(name)}</strong></p>
      <p style="margin:0">${attending ? "kommt zu eurer Hochzeit!" : "kann leider nicht kommen."}</p>
      ${companions.length ? `<p style="margin:12px 0 4px">Begleitung:</p><ul style="margin:0">${companions.map((c) => `<li>${escapeHtml(c)}</li>`).join("")}</ul>` : ""}
    </div>`;
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.BREVO_API_KEY, "Content-Type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: "Hochzeit Annika & Kevin", email: env.MAIL_FROM },
      to: env.NOTIFY_EMAIL.split(",").map((e) => ({ email: e.trim() })).filter((e) => e.email),
      subject,
      htmlContent: html,
    }),
  });
  if (!res.ok) console.error("Brevo-Fehler", res.status, await res.text());
}

async function handleRsvp(request, env, ctx, headers) {
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: "Ungültige Anfrage." }, 400, headers);
  }
  // Honeypot: Bots füllen das versteckte Feld aus. Wir tun so, als hätte alles geklappt.
  if (body.website) return json({ ok: true }, 200, headers);

  const name = String(body.name ?? "").replace(/\s+/g, " ").trim().slice(0, 150);
  if (name.length < 2) return json({ error: "Bitte gib deinen Namen an." }, 400, headers);
  if (body.attending !== "yes" && body.attending !== "no") {
    return json({ error: "Bitte sag uns, ob du kommst." }, 400, headers);
  }
  const attending = body.attending === "yes";
  const companions = attending && Array.isArray(body.companions)
    ? body.companions.map((c) => String(c ?? "").replace(/\s+/g, " ").trim().slice(0, 150)).filter((c) => c.length >= 2).slice(0, 15)
    : [];

  await env.DB.batch([
    env.DB.prepare("INSERT INTO rsvps (name, attending, party) VALUES (?, ?, NULL)").bind(name, attending ? 1 : 0),
    ...companions.map((c) =>
      env.DB.prepare("INSERT INTO rsvps (name, attending, party) VALUES (?, 1, ?)").bind(c, name)
    ),
  ]);
  ctx.waitUntil(sendMail(env, name, attending, companions).catch((e) => console.error("Mail fehlgeschlagen", e)));

  return json({ ok: true }, 200, headers);
}

async function safeEqual(a, b) {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest("SHA-256", enc.encode(a)),
    crypto.subtle.digest("SHA-256", enc.encode(b)),
  ]);
  const va = new Uint8Array(ha);
  const vb = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < va.length; i++) diff |= va[i] ^ vb[i];
  return diff === 0;
}

async function isAdmin(request, env) {
  const auth = request.headers.get("Authorization") || "";
  const given = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return Boolean(env.ADMIN_PASSWORD && given && (await safeEqual(given, env.ADMIN_PASSWORD)));
}

async function handleDelete(request, env, headers, id) {
  if (!(await isAdmin(request, env))) return json({ error: "Falsches Passwort." }, 401, headers);
  const { meta } = await env.DB.prepare("DELETE FROM rsvps WHERE id = ?").bind(id).run();
  return json({ ok: true, deleted: meta.changes || 0 }, 200, headers);
}

async function handleList(request, env, headers) {
  if (!(await isAdmin(request, env))) return json({ error: "Falsches Passwort." }, 401, headers);
  const { results } = await env.DB.prepare(
    "SELECT id, name, attending, party, created_at FROM rsvps ORDER BY created_at DESC, id DESC"
  ).all();
  return json({ rsvps: results.map((r) => ({ ...r, attending: Boolean(r.attending) })) }, 200, headers);
}

export default {
  async fetch(request, env, ctx) {
    const headers = corsHeaders(request, env);
    const { pathname } = new URL(request.url);

    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });

    try {
      if (pathname === "/rsvp" && request.method === "POST") return await handleRsvp(request, env, ctx, headers);
      if (pathname === "/rsvps" && request.method === "GET") return await handleList(request, env, headers);
      const del = pathname.match(/^\/rsvps\/(\d+)$/);
      if (del && request.method === "DELETE") return await handleDelete(request, env, headers, Number(del[1]));
      if (pathname === "/") return json({ ok: true, service: "hochzeit-rsvp" }, 200, headers);
      return json({ error: "Nicht gefunden." }, 404, headers);
    } catch (err) {
      console.error(err);
      return json({ error: "Da ist etwas schiefgelaufen. Bitte versuch es gleich nochmal." }, 500, headers);
    }
  },
};
