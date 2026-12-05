// GET /api/distance?address=123 Main St, Franklin WV 26807
// Finds the driving distance in miles from the Clem Rentals yard to an address.
// 1. US Census Bureau geocoder turns the address into coordinates (free, no key).
// 2. Driving route: OpenRouteService if ORS_KEY is set, otherwise the public OSRM server (free, no key).

const YARD_ADDRESS = "11957 Blue Gray Trail, Brandywine, WV 26802";
const YARD_FALLBACK = { lat: 38.6357, lon: -79.2096 }; // Brandywine ZIP center, used only if the yard can't be geocoded
let yardCache = null;

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" },
  });

async function geocode(address) {
  const url =
    "https://geocoding.geo.census.gov/geocoder/locations/onelineaddress?benchmark=Public_AR_Current&format=json&address=" +
    encodeURIComponent(address);
  const res = await fetch(url, { headers: { "User-Agent": "ClemRentals/1.0 (clemconstructionllc.com)", Accept: "application/json" } });
  if (!res.ok) throw new Error("geocoder HTTP " + res.status);
  const data = await res.json();
  const m = data?.result?.addressMatches?.[0];
  if (!m) return null;
  return { lat: m.coordinates.y, lon: m.coordinates.x, match: m.matchedAddress };
}

async function yard(env) {
  if (env.YARD_LAT && env.YARD_LON) return { lat: Number(env.YARD_LAT), lon: Number(env.YARD_LON) };
  if (!yardCache) yardCache = (await geocode(YARD_ADDRESS).catch(() => null)) || YARD_FALLBACK;
  return yardCache;
}

async function driveMeters(a, b, env) {
  if (env.ORS_KEY) {
    const res = await fetch("https://api.openrouteservice.org/v2/directions/driving-car", {
      method: "POST",
      headers: { Authorization: env.ORS_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({ coordinates: [[a.lon, a.lat], [b.lon, b.lat]] }),
    });
    if (res.ok) {
      const d = await res.json();
      const m = d?.routes?.[0]?.summary?.distance;
      if (m) return m;
    }
  }
  const res = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${a.lon},${a.lat};${b.lon},${b.lat}?overview=false`,
    { headers: { "User-Agent": "ClemRentals/1.0 (clemconstructionllc.com)" } }
  );
  if (!res.ok) throw new Error("router HTTP " + res.status);
  const d = await res.json();
  return d?.routes?.[0]?.distance ?? null;
}

// Google Routes API: exact driving miles straight from the two addresses (needs GOOGLE_MAPS_KEY).
async function googleRoute(address, env) {
  const res = await fetch("https://routes.googleapis.com/directions/v2:computeRoutes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Goog-Api-Key": env.GOOGLE_MAPS_KEY,
      "X-Goog-FieldMask": "routes.distanceMeters",
    },
    body: JSON.stringify({
      origin: { address: env.YARD_ADDRESS || YARD_ADDRESS },
      destination: { address },
      travelMode: "DRIVE",
      units: "IMPERIAL",
    }),
  });
  if (!res.ok) return null;
  const d = await res.json();
  return d?.routes?.[0]?.distanceMeters ?? null;
}

export async function onRequestGet({ request, env }) {
  const address = (new URL(request.url).searchParams.get("address") || "").trim().slice(0, 200);
  if (address.length < 8) return json({ error: "Enter a street address and ZIP." }, 400);
  if (env.GOOGLE_MAPS_KEY) {
    const meters = await googleRoute(address, env).catch(() => null);
    if (meters) return json({ miles: Math.round((meters / 1609.344) * 10) / 10, match: address, source: "google" });
    // fall through to the free lookup if Google can't route it
  }
  try {
    const to = await geocode(address);
    if (!to) return json({ error: "Address not found." }, 404);
    const from = await yard(env);
    const meters = await driveMeters(from, to, env);
    if (!meters) return json({ error: "No driving route found." }, 404);
    return json({ miles: Math.round((meters / 1609.344) * 10) / 10, match: to.match });
  } catch (e) {
    return json({ error: "Distance lookup is unavailable right now.", detail: String(e && e.message || e).slice(0, 200) }, 502);
  }
}
