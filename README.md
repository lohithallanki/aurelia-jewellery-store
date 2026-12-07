# AURELIA Jewellery Store

Responsive Flask + SQLite jewellery storefront with 44 seeded products (11 each in Earrings, Necklaces, Rings, and Bracelets), search, sorting, cart, wishlist, customer accounts, orders, and four visual themes.

## Run locally (Windows)

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
py -m pip install -r requirements.txt
py app.py
```

Open http://127.0.0.1:5000.

## Deploy on Vercel

1. Import this repository into Vercel with the repository root as the Root Directory.
2. Leave Build Command and Output Directory on automatic/default detection for Flask.
3. Add an environment variable named `SECRET_KEY` with a long random value in Vercel Project Settings → Environment Variables.
4. Deploy the `main` branch.

The Flask app is exposed from the root `app.py`. Static assets are mirrored in `public/static/` for Vercel's static asset CDN; the local `static/` folder remains for Flask development.

## Important database note

On Vercel, the app uses `/tmp/aurelia.db` because the deployment bundle is not a persistent writable disk. The 44 catalogue products are seeded automatically, but accounts, orders, newsletter signups, and admin changes stored in that SQLite file are temporary and may disappear between function instances or deployments. Before accepting real customer orders, connect a persistent database (for example, Vercel Postgres/Neon) and migrate the SQLite data model.

## Catalogue

- Earrings: 11 products
- Necklaces: 11 products
- Rings: 11 products
- Bracelets: 11 products

## Security

Do not commit `.secret_key`, `.env`, customer data, or a production SQLite database. Change the demo admin password before using the store publicly.
