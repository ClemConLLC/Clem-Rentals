# Clem Rentals website

Equipment rental site for Clem Rentals, 11957 Blue Gray Trail, Brandywine, WV 26802.
Static page plus two Cloudflare Pages Functions:

- `functions/api/distance.js`: driving miles from the yard to a customer's address. It uses the
  free US Census geocoder plus OpenRouteService (if `ORS_KEY` is set) or the public OSRM router.
  If the lookup fails, the page falls back to its built-in ZIP code estimate.
- `functions/api/book.js`: forwards booking requests to `FORM_ENDPOINT` (Formspree or a Google
  Apps Script URL). If it isn't set, customers get a request summary to copy and text in.

## Deploy on Cloudflare Pages

1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick this repo.
2. Framework preset: **None**. Build command: *(leave empty)*. Build output directory: `/`.
3. Settings → Variables and secrets (Production):
   - `FORM_ENDPOINT`: your Formspree form URL, e.g. `https://formspree.io/f/xxxxxxx`
   - `GOOGLE_MAPS_KEY` (optional, most accurate): Google Cloud key with the Routes API enabled.
     Used first when set; the free lookup takes over if Google can't route an address.
   - `ORS_KEY` (optional): free key from openrouteservice.org, used when Google isn't set up
4. Deploy. To use your own domain, go to Custom domains → add `rentals.clemconstructionllc.com`.

## Editing

- **Prices and items:** the `I=[ ... ]` list in `index.html`: id, name, category, spec, day rate, qty, icon.
  Weekly is 3× day and 4-week is 7.5× day, rounded to $5.
- **Item photos:** add `images/<id>.jpg` (for example `images/kx161.jpg`). It replaces the illustration automatically.
- **Delivery rate:** `RATE=5` in `index.html`.
