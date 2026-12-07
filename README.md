# AURELIA Jewellery Store

A responsive, full-stack fine jewellery storefront built with Flask, SQLite, and vanilla JavaScript, featuring four switchable visual themes (**Light Mode**, **Dark Mode**, **Glass Light**, and **Noir Glass Dark**).

## Catalogue\n- **44 jewellery options** across Earrings, Necklaces, Rings, and Bracelets (11 in each category).\n\n## Features
- **4 Switchable Themes**:
  - **Light Mode**: Warm alabaster editorial storefront
  - **Dark Mode**: Deep obsidian & champagne gold night theme
  - **Glass Light**: Frosted translucent glass surfaces over soft warm pearl & rose-quartz ambient gradients
  - **Noir Glass (Glass Dark)**: Smoked obsidian frosted glass surfaces over warm bronze & amber ambient glows
- **Product Catalogue & Quick View**: Category filtering, live search, price/newest sorting, product quick-view modal, stock indicators, and compare-at pricing
- **Shopping Bag & Wishlist**: Slide-over glass bag drawer with complimentary shipping progress bar (`₹2,999+`), quantity controls, and persistent local storage that resolves across filtered views
- **Customer Accounts & Orders**: Registration, login, profile modal, order history, and Cash on Delivery checkout with atomic stock updates
- **Newsletter & Concierge Contact**: Persisted newsletter subscriptions and contact inquiries in SQLite
- **Admin Dashboard**: View orders with item/customer details, update order statuses, and create, edit/restock, or remove products

## Run locally (Windows)
1. Open the `aurelia-fullstack` folder in Terminal or PowerShell.
2. Create a virtual environment and install dependencies:
   ```powershell
   py -m venv .venv
   .\.venv\Scripts\Activate.ps1
   py -m pip install -r requirements.txt
   py app.py
   ```
3. Open http://127.0.0.1:5000 in your browser.

The SQLite database `aurelia.db` is created automatically on first run.

## Demo admin account
- Email: `admin@aurelia.store`
- Password: `Aurelia@123`

Change this password and configure a strong `SECRET_KEY` environment variable before deploying publicly.


## Frontend files
- `templates/index.html` — storefront page
- `static/app.js` — product loading, search, filters, cart and wishlist interactions
- `static/style.css` — responsive storefront styling

Run locally:
```bash
pip install -r requirements.txt
python app.py
```
Then open `http://127.0.0.1:5000`.
