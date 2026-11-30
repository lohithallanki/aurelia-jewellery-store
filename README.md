# AURELIA — Frontend only

This folder contains only the storefront frontend extracted from the AURELIA project:

- `index.html` — page structure; links the stylesheet and JavaScript.
- `style.css` — responsive styling and theme visuals.
- `app.js` — storefront interactions and API calls.

## Preview
Open `index.html` in a browser, or serve this folder with a local static server.

## Important: backend connection
The frontend calls the Flask API using `/api/...` routes. Product loading, accounts, orders, newsletter/contact submissions, and admin features require the Flask backend and its database to be running on the same origin (or the API base URL in `app.js` must be configured for your hosted backend). This frontend-only package does not include backend code or database files.
