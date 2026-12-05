// POST /api/book
// Receives a booking request from the site and forwards it to FORM_ENDPOINT,
// for example a Formspree form URL (emails you each request) or a Google Apps Script
// web app URL (adds a row to a Google Sheet). Set FORM_ENDPOINT in Cloudflare Pages settings.

const clean = (v, n = 300) => String(v ?? "").slice(0, n);

export async function onRequestPost({ request, env }) {
  if (!env.FORM_ENDPOINT) return new Response("Booking inbox not set up", { status: 503 });
  let r;
  try {
    r = await request.json();
  } catch {
    return new Response("Bad request", { status: 400 });
  }
  if (!r?.name || !r?.phone || !Array.isArray(r?.items) || !r.items.length)
    return new Response("Missing details", { status: 400 });

  const payload = {
    _subject: `Rental request ${clean(r.ref, 40)}: ${clean(r.name, 80)}, ${clean(r.start, 10)} to ${clean(r.end, 10)}`,
    reference: clean(r.ref, 40),
    name: clean(r.name, 120),
    phone: clean(r.phone, 40),
    email: clean(r.email, 120),
    start: clean(r.start, 10),
    end: clean(r.end, 10),
    days: Number(r.days) || 1,
    equipment: r.items.map((x) => `${clean(x.name, 80)}${x.qty > 1 ? " x" + Number(x.qty) : ""}`).join("; "),
    delivery: r.mode === "del" ? `${clean(r.addr)}, ${clean(r.city, 80)} ${clean(r.zip, 10)} (${Number(r.miles) || 0} mi each way)` : "Customer hauls",
    estimate: Number(r.total) || 0,
    notes: clean(r.notes, 1000),
    summary: clean(r.summary, 4000),
  };

  const res = await fetch(env.FORM_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(payload),
  });
  return new Response(res.ok ? "OK" : "Could not send", { status: res.ok ? 200 : 502 });
}
