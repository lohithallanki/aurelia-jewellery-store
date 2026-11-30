# AURELIA Jewellery Store — Standalone Frontend

A pure HTML/CSS/JavaScript frontend extracted from the AURELIA Jewellery Store project. No Python or backend server is required—it runs directly in any browser using `localStorage` for persistence.

## Folder Structure
```text
aurelia-frontend/
├── index.html       # Main storefront markup & modals (no Jinja2 dependencies)
├── README.md        # Usage guide
├── css/
│   └── styles.css   # 4 switchable themes (Light, Dark, Glass Light, Noir Glass)
└── js/
    └── app.js       # Client-side catalogue, cart, wishlist, orders & admin studio
```

## How to Run
1. Unzip `aurelia-frontend-only.zip`.
2. Double-click `index.html` to open it directly in your browser (or serve it with VS Code Live Server / `npx serve`).
3. Sign in with `admin@aurelia.store` (any password) to unlock the **Admin** button in the top bar.
