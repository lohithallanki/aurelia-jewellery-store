'use strict';

const THEME_STORAGE_KEY = 'aurelia_theme';
const CART_STORAGE_KEY = 'aurelia_cart';
const WISH_STORAGE_KEY = 'aurelia_wish';
const FREE_SHIPPING_THRESHOLD = 2999;
const SHIPPING_FEE = 149;

const FALLBACK_IMAGE =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720">
      <rect width="600" height="720" fill="#f2ece2"/>
      <circle cx="300" cy="330" r="95" fill="none" stroke="#a7834b" stroke-width="6"/>
      <text x="300" y="485" text-anchor="middle" font-family="Georgia, serif" font-size="28" fill="#726b63">AURELIA</text>
    </svg>`
  );

const state = {
  products: [],
  catalog: new Map(),
  category: 'All',
  cart: readJSON(CART_STORAGE_KEY, []),
  wishlist: readJSON(WISH_STORAGE_KEY, []),
  user: null,
  adminTab: 'orders',
  adminOrders: [],
};

const $ = (id) => document.getElementById(id);
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch])
  );
}

let toastTimer = null;
function toast(message) {
  const el = $('toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  let data = {};
  try {
    data = await res.json();
  } catch {
    data = {};
  }
  if (!res.ok) {
    throw new Error(data.error || 'Something went wrong. Please try again.');
  }
  return data;
}

/* ==========================================================================
   Theme Management (Light, Dark, Glass Light, Glass Dark)
   ========================================================================== */

const THEME_LABELS = {
  light: 'Light mode',
  dark: 'Dark mode',
  'glass-light': 'Glass Light theme',
  'glass-dark': 'Noir Glass theme',
};

function syncThemeButtons(theme) {
  document.querySelectorAll('[data-theme-opt]').forEach((btn) => {
    const active = btn.getAttribute('data-theme-opt') === theme;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function setTheme(theme, silent = false) {
  if (!THEME_LABELS[theme]) return;
  document.documentElement.setAttribute('data-theme', theme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
  syncThemeButtons(theme);
  if (!silent) {
    toast(`Switched to ${THEME_LABELS[theme]}`);
  }
}

function initTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  syncThemeButtons(current);
}

/* ==========================================================================
   Navigation & Badges
   ========================================================================== */

function toggleMenu() {
  const nav = $('nav');
  const open = nav.classList.toggle('open');
  const btn = document.querySelector('.mobile-menu');
  if (btn) btn.setAttribute('aria-expanded', open ? 'true' : 'false');
}

function closeMenu() {
  const nav = $('nav');
  nav.classList.remove('open');
  const btn = document.querySelector('.mobile-menu');
  if (btn) btn.setAttribute('aria-expanded', 'false');
}

function updateBadges() {
  const cartTotal = state.cart.reduce((sum, item) => sum + item.qty, 0);
  $('cartCount').textContent = cartTotal;
  $('wishCount').textContent = state.wishlist.length;
  const dot = $('accountDot');
  if (dot) dot.hidden = !state.user;
}

function saveCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
  } catch {}
  updateBadges();
}

function saveWishlist() {
  try {
    localStorage.setItem(WISH_STORAGE_KEY, JSON.stringify(state.wishlist));
  } catch {}
  updateBadges();
}

/* ==========================================================================
   Catalogue Loading, Filtering & Quick View
   ========================================================================== */

function cacheProducts(list) {
  list.forEach((p) => state.catalog.set(p.id, p));
}

async function ensureProductsLoaded(ids) {
  const missing = [...new Set(ids)].filter((id) => !state.catalog.has(id));
  if (!missing.length) return;
  try {
    const fetched = await api('/api/products?ids=' + encodeURIComponent(missing.join(',')));
    cacheProducts(fetched);
  } catch {
    // Ignore transient errors
  }
}

function pickCategory(cat) {
  const allowed = ['All', 'Earrings', 'Necklaces', 'Rings', 'Bracelets'];
  state.category = allowed.includes(cat) ? cat : 'All';
  cat = state.category;
  // A category click starts a clean category view, not a leftover search.
  if ($('search')) $('search').value = '';
  document.querySelectorAll('#filters button').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-cat') === cat);
  });
  closeMenu();
  $('shop').scrollIntoView({ behavior: 'smooth' });
  loadProducts();
}

function sortNewest() {
  $('sort').value = 'newest';
  pickCategory('All');
}

let searchDebounce = null;
let productRequestId = 0;
function debouncedLoadProducts() {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(loadProducts, 180);
}

async function loadProducts() {
  const requestId = ++productRequestId;
  const q = $('search')?.value.trim() || '';
  const sort = $('sort')?.value || 'featured';
  const selectedCategory = String(state.category || 'All').trim();
  const grid = $('products');
  if (!grid) return;

  try {
    // Ask the API to filter first, then verify the category client-side too.
    // The request id prevents a slow earlier response replacing a newer view.
    const params = new URLSearchParams({ q, category: selectedCategory, sort });
    const response = await api('/api/products?' + params.toString());
    if (requestId !== productRequestId) return;

    const categoryKey = selectedCategory.toLowerCase();
    const list = (Array.isArray(response) ? response : []).filter((product) =>
      categoryKey === 'all' || String(product.category || '').trim().toLowerCase() === categoryKey
    );

    state.products = list;
    cacheProducts(list);

    if (!list.length) {
      grid.innerHTML = '<div class="empty">No pieces in this category match your search. Try clearing your search.</div>';
      return;
    }

    grid.innerHTML = list.map(renderProductCard).join('');
  } catch {
    if (requestId === productRequestId) {
      grid.innerHTML = '<div class="empty">Could not load products. Please refresh the page.</div>';
    }
  }
}

function productImageUrl(value) {
  const candidate = String(value || '').trim();

  // Product artwork is served by this Flask app using same-origin paths.
  // Keep trusted local product-art SVG paths instead of replacing them
  // with the generic AURELIA fallback image.
  if (/^\/product-art\/\d+\.svg(?:\?.*)?$/i.test(candidate)) {
    return candidate;
  }

  // Continue allowing externally hosted product photographs.
  if (/^https?:\/\//i.test(candidate)) {
    return candidate;
  }

  return FALLBACK_IMAGE;
}

function renderProductCard(p) {
  const liked = state.wishlist.includes(p.id);
  const outOfStock = p.stock <= 0;
  const lowStock = p.stock > 0 && p.stock <= 5;
  const imgSrc = esc(productImageUrl(p.image));

  return `
    <article class="product-card">
      <div class="product-photo" onclick="showProduct(${p.id})">
        <img src="${imgSrc}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
        ${outOfStock ? '<span class="stock-badge out">Sold out</span>' : lowStock ? `<span class="stock-badge low">Only ${p.stock} left</span>` : ''}
        <button type="button" class="heart ${liked ? 'liked' : ''}" onclick="event.stopPropagation(); toggleWish(${p.id})" aria-label="Toggle wishlist">
          ${liked ? '♥' : '♡'}
        </button>
        <button type="button" class="quick-add" ${outOfStock ? 'disabled' : ''} onclick="event.stopPropagation(); addCart(${p.id})">
          ${outOfStock ? 'Out of stock' : 'Add to bag +'}
        </button>
      </div>
      <div class="product-info">
        <small>${esc(p.category)}</small>
        <h3 onclick="showProduct(${p.id})">${esc(p.name)}</h3>
        <div class="price-row">
          <strong>${money(p.price)}</strong>
          ${p.compare_price ? `<del>${money(p.compare_price)}</del>` : ''}
        </div>
        <p class="muted">${esc(p.material || '')}</p>
      </div>
    </article>
  `;
}

async function showProduct(id) {
  let p = state.catalog.get(id);
  if (!p) {
    try {
      p = await api('/api/products/' + id);
      state.catalog.set(p.id, p);
    } catch (e) {
      toast(e.message);
      return;
    }
  }
  const liked = state.wishlist.includes(p.id);
  const outOfStock = p.stock <= 0;
  const imgSrc = esc(productImageUrl(p.image));

  modal(`
    <div class="quick-view">
      <img src="${imgSrc}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
      <div>
        <p class="eyebrow">${esc(p.category)}</p>
        <h2>${esc(p.name)}</h2>
        <div class="price-row" style="margin-bottom:12px">
          <strong style="font-size:18px">${money(p.price)}</strong>
          ${p.compare_price ? `<del>${money(p.compare_price)}</del>` : ''}
        </div>
        <p class="muted" style="margin-bottom:10px">Material: ${esc(p.material || 'Fine finish')}</p>
        <p>${esc(p.description || 'Designed to make every day feel special.')}</p>
        <p class="muted" style="margin:14px 0">
          ${outOfStock ? 'Currently out of stock' : `${p.stock} available in studio stock`}
        </p>
        <div class="form-stack">
          <button type="button" ${outOfStock ? 'disabled' : ''} onclick="addCart(${p.id}); closeModal(); showCart();">
            ${outOfStock ? 'Out of stock' : 'Add to bag'}
          </button>
          <button type="button" class="secondary-btn" onclick="toggleWish(${p.id}); showProduct(${p.id})">
            ${liked ? '♥ Saved in wishlist' : '♡ Save to wishlist'}
          </button>
        </div>
      </div>
    </div>
  `);
}

function openSearch() {
  closeMenu();
  const input = $('search');
  $('shop').scrollIntoView({ behavior: 'smooth' });
  setTimeout(() => input && input.focus(), 250);
}

/* ==========================================================================
   Modal & Slide-over Bag Drawer Helpers
   ========================================================================== */

function modal(html) {
  closeDrawer();
  $('modalContent').innerHTML = html;
  $('overlay').classList.add('open');
}

function closeModal() {
  $('overlay').classList.remove('open');
}

function openDrawer(html) {
  closeModal();
  $('drawerContent').innerHTML = html;
  $('drawerOverlay').classList.add('open');
}

function closeDrawer() {
  $('drawerOverlay').classList.remove('open');
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    closeDrawer();
  }
});

/* ==========================================================================
   Cart & Wishlist
   ========================================================================== */

function addCart(id) {
  const p = state.catalog.get(id);
  if (!p) return;
  if (p.stock <= 0) {
    toast('This piece is currently out of stock.');
    return;
  }
  const existing = state.cart.find((x) => x.id === id);
  if (existing) {
    const limit = Math.min(10, p.stock);
    if (existing.qty >= limit) {
      toast(`Maximum ${limit} available for ${p.name}`);
      return;
    }
    existing.qty += 1;
  } else {
    state.cart.push({ id, qty: 1 });
  }
  saveCart();
  toast(`${p.name} added to your bag`);
}

function changeQty(id, delta) {
  const item = state.cart.find((x) => x.id === id);
  if (!item) return;
  const p = state.catalog.get(id);
  const maxQty = p ? Math.min(10, Math.max(1, p.stock)) : 10;
  const next = item.qty + delta;
  if (next <= 0) {
    removeCart(id);
    return;
  }
  item.qty = Math.min(maxQty, next);
  saveCart();
  showCart();
}

function removeCart(id) {
  state.cart = state.cart.filter((x) => x.id !== id);
  saveCart();
  showCart();
}

async function showCart() {
  await ensureProductsLoaded(state.cart.map((x) => x.id));

  // Filter out any products that were removed from active catalogue
  const validItems = state.cart.filter((x) => state.catalog.has(x.id));
  if (validItems.length !== state.cart.length) {
    state.cart = validItems;
    saveCart();
  }

  const count = state.cart.reduce((n, x) => n + x.qty, 0);
  const subtotal = state.cart.reduce((sum, x) => sum + (state.catalog.get(x.id)?.price || 0) * x.qty, 0);
  const shipping = subtotal === 0 ? 0 : subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;
  const remaining = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const pct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const rows = state.cart
    .map((x) => {
      const p = state.catalog.get(x.id);
      if (!p) return '';
      return `
        <div class="cart-row">
          <img src="${esc(productImageUrl(p.image))}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
          <div>
            <b>${esc(p.name)}</b>
            <small>${money(p.price)} each</small>
            <div class="qty-controls">
              <button type="button" onclick="changeQty(${p.id}, -1)" aria-label="Decrease quantity">−</button>
              <span>${x.qty}</span>
              <button type="button" onclick="changeQty(${p.id}, 1)" aria-label="Increase quantity">+</button>
            </div>
          </div>
          <button type="button" class="icon-remove" onclick="removeCart(${p.id})" aria-label="Remove item">✕</button>
        </div>
      `;
    })
    .join('');

  openDrawer(`
    <p class="eyebrow">YOUR SELECTION</p>
    <h2>Your bag (${count})</h2>
    ${
      rows
        ? `
      <div class="shipping-meter">
        ${
          remaining === 0
            ? '✦ You have unlocked <b>complimentary shipping</b>!'
            : `Add <b>${money(remaining)}</b> more for complimentary shipping`
        }
        <div class="shipping-bar"><span style="width:${pct}%"></span></div>
      </div>
      ${rows}
      <div style="margin-top:16px">
        <div class="summary-line"><span>Subtotal</span><span>${money(subtotal)}</span></div>
        <div class="summary-line"><span>Shipping</span><span>${shipping === 0 ? 'Complimentary' : money(shipping)}</span></div>
        <div class="cart-total"><span>Total</span><span>${money(total)}</span></div>
      </div>
      <div class="form-stack" style="margin-top:12px">
        <button type="button" onclick="checkout()">Continue to checkout</button>
      </div>
    `
        : '<div class="empty">Your bag is waiting for something lovely.<br><br><button type="button" class="secondary-btn" onclick="closeDrawer(); pickCategory(\'All\')">Browse jewellery</button></div>'
    }
  `);
}

function toggleWish(id) {
  const exists = state.wishlist.includes(id);
  state.wishlist = exists ? state.wishlist.filter((x) => x !== id) : [...state.wishlist, id];
  saveWishlist();
  loadProducts();
  toast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
}

async function showWishlist() {
  await ensureProductsLoaded(state.wishlist);
  const items = state.wishlist.map((id) => state.catalog.get(id)).filter(Boolean);

  modal(`
    <p class="eyebrow">SAVED FOR LATER</p>
    <h2>Your wishlist (${items.length})</h2>
    ${
      items.length
        ? items
            .map(
              (p) => `
          <div class="cart-row">
            <img src="${esc(productImageUrl(p.image))}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}'">
            <div>
              <b>${esc(p.name)}</b>
              <small>${money(p.price)} · ${esc(p.material || p.category)}</small>
            </div>
            <div style="display:flex;gap:6px;align-items:center">
              <button type="button" class="secondary-btn" onclick="addCart(${p.id})">Add</button>
              <button type="button" class="icon-remove" onclick="toggleWish(${p.id}); showWishlist()" aria-label="Remove from wishlist">✕</button>
            </div>
          </div>
        `
            )
            .join('')
        : '<div class="empty">Your wishlist is empty. Tap ♥ on any piece to save it here.</div>'
    }
  `);
}

/* ==========================================================================
   Account, Auth & Checkout
   ========================================================================== */

async function refreshSession() {
  try {
    const data = await api('/api/me');
    state.user = data.user || null;
  } catch {
    state.user = null;
  }
  updateBadges();
  return state.user;
}

async function showAccount() {
  await refreshSession();

  if (state.user) {
    modal(`
      <p class="eyebrow">YOUR AURELIA PROFILE</p>
      <h2>Hello, ${esc(state.user.name)}</h2>
      <div class="account-card">
        <span class="pill-badge">${state.user.is_admin ? 'Store Admin' : 'Member'}</span>
        <p style="margin:10px 0 0"><b>Email:</b> ${esc(state.user.email)}</p>
      </div>
      <div class="action-grid">
        <button type="button" class="primary" onclick="showOrders()">My orders</button>
        <button type="button" class="secondary-btn" onclick="showWishlist()">Wishlist (${state.wishlist.length})</button>
        ${state.user.is_admin ? '<button type="button" class="primary" onclick="adminPanel()">Admin dashboard</button>' : ''}
        <button type="button" class="secondary-btn" onclick="logout()">Sign out</button>
      </div>
    `);
    return;
  }

  modal(`
    <p class="eyebrow">WELCOME TO AURELIA</p>
    <h2>Sign in</h2>
    <form class="form-stack" onsubmit="event.preventDefault(); login();">
      <input id="loginEmail" type="email" placeholder="Email address" required>
      <input id="loginPass" type="password" placeholder="Password" required>
      <button type="submit">Sign in</button>
      <p>New here? <button type="button" class="switch" onclick="showRegister()">Create an account</button></p>
    </form>
  `);
}

function showRegister() {
  modal(`
    <p class="eyebrow">JOIN OUR WORLD</p>
    <h2>Create account</h2>
    <form class="form-stack" onsubmit="event.preventDefault(); register();">
      <input id="regName" placeholder="Full name" required>
      <input id="regEmail" type="email" placeholder="Email address" required>
      <input id="regPass" type="password" placeholder="Password (8+ characters)" minlength="8" required>
      <button type="submit">Create account</button>
      <p>Already have an account? <button type="button" class="switch" onclick="showAccount()">Sign in</button></p>
    </form>
  `);
}

async function login() {
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({
        email: $('loginEmail').value,
        password: $('loginPass').value,
      }),
    });
    state.user = data.user;
    updateBadges();
    closeModal();
    toast(`Welcome back, ${state.user.name}`);
  } catch (e) {
    toast(e.message);
  }
}

async function register() {
  try {
    const data = await api('/api/register', {
      method: 'POST',
      body: JSON.stringify({
        name: $('regName').value,
        email: $('regEmail').value,
        password: $('regPass').value,
      }),
    });
    state.user = data.user;
    updateBadges();
    closeModal();
    toast('Your AURELIA account is ready!');
  } catch (e) {
    toast(e.message);
  }
}

async function logout() {
  await api('/api/logout', { method: 'POST' });
  state.user = null;
  updateBadges();
  closeModal();
  toast('Signed out');
}

async function checkout() {
  const user = await refreshSession();
  if (!user) {
    showAccount();
    toast('Please sign in to place your order.');
    return;
  }

  await ensureProductsLoaded(state.cart.map((x) => x.id));
  const subtotal = state.cart.reduce((sum, x) => sum + (state.catalog.get(x.id)?.price || 0) * x.qty, 0);
  const shipping = subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE;
  const total = subtotal + shipping;

  modal(`
    <p class="eyebrow">ALMOST YOURS</p>
    <h2>Delivery details</h2>
    <form class="form-stack" onsubmit="event.preventDefault(); placeOrder();">
      <textarea id="address" rows="3" placeholder="House / Flat, Street, City, PIN code" required minlength="8"></textarea>
      <input id="phone" type="tel" placeholder="10-digit mobile number" maxlength="14" required>
      <label class="muted" for="payment">Payment method</label>
      <select id="payment">
        <option value="COD">Cash on Delivery (Pay at doorstep)</option>
      </select>
      <div class="account-card" style="margin:4px 0">
        <div class="summary-line"><span>Items subtotal</span><span>${money(subtotal)}</span></div>
        <div class="summary-line"><span>Shipping</span><span>${shipping === 0 ? 'Complimentary' : money(shipping)}</span></div>
        <div class="cart-total"><span>Order total</span><span>${money(total)}</span></div>
      </div>
      <button type="submit">Place order · ${money(total)}</button>
    </form>
  `);
}

async function placeOrder() {
  try {
    const data = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: state.cart,
        address: $('address').value,
        phone: $('phone').value,
        payment: $('payment').value,
      }),
    });
    state.cart = [];
    saveCart();
    closeModal();
    toast(`Order #${data.order_id} placed! Total: ${money(data.total)}`);
    await loadProducts();
  } catch (e) {
    toast(e.message);
  }
}

async function showOrders() {
  try {
    const orders = await api('/api/orders');
    modal(`
      <p class="eyebrow">YOUR AURELIA ACCOUNT</p>
      <h2>Your orders (${orders.length})</h2>
      ${
        orders.length
          ? orders
              .map(
                (o) => `
            <div class="cart-row" style="grid-template-columns:1fr auto">
              <div>
                <b>Order #${o.id} · ${money(o.total)}</b>
                <small><span class="pill-badge">${esc(o.status)}</span> · ${esc(o.created_at)}</small>
                <small>${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join(', ')}</small>
                <small>Deliver to: ${esc(o.address)}</small>
              </div>
            </div>
          `
              )
              .join('')
          : '<div class="empty">You have not placed any orders yet.</div>'
      }
    `);
  } catch {
    showAccount();
    toast('Sign in to view your orders');
  }
}

/* ==========================================================================
   Admin Dashboard (Orders + Full Product CRUD)
   ========================================================================== */

async function showAdmin() {
  const user = await refreshSession();
  if (!user || !user.is_admin) {
    modal(`
      <p class="eyebrow">AURELIA MANAGEMENT</p>
      <h2>Admin sign in</h2>
      <form class="form-stack" onsubmit="event.preventDefault(); adminLogin();">
        <input id="loginEmail" value="admin@aurelia.store" type="email" required>
        <input id="loginPass" type="password" placeholder="Admin password" required>
        <button type="submit">Sign in to admin</button>
      </form>
    `);
    return;
  }
  adminPanel();
}

async function adminLogin() {
  await login();
  const user = await refreshSession();
  if (user && user.is_admin) {
    adminPanel();
  } else {
    toast('This account does not have admin privileges.');
  }
}

function setAdminTab(tab) {
  state.adminTab = tab;
  adminPanel();
}

async function adminPanel() {
  try {
    const [orders, products] = await Promise.all([
      api('/api/admin/orders'),
      api('/api/products'),
    ]);
    state.adminOrders = orders;
    cacheProducts(products);

    const ordersHtml = orders.length
      ? `
      <div class="table-scroll">
        <table class="admin-table">
          <tr><th>Order</th><th>Customer &amp; Items</th><th>Total</th><th>Status</th></tr>
          ${orders
            .map(
              (o) => `
            <tr>
              <td>#${o.id}</td>
              <td>
                <b>${esc(o.customer)}</b><br>
                <small>${esc(o.phone)} · ${esc(o.address)}</small><br>
                <small>${o.items.map((i) => `${esc(i.name)} × ${i.qty}`).join(', ')}</small>
              </td>
              <td>${money(o.total)}</td>
              <td>
                <select onchange="setOrderStatus(${o.id}, this.value)">
                  ${['Order placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']
                    .map((s) => `<option ${o.status === s ? 'selected' : ''}>${s}</option>`)
                    .join('')}
                </select>
              </td>
            </tr>
          `
            )
            .join('')}
        </table>
      </div>
    `
      : '<p>No orders yet.</p>';

    const productsHtml = `
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <span><b>${products.length}</b> active pieces</span>
        <button type="button" class="primary" onclick="productForm()">Add product +</button>
      </div>
      <div class="table-scroll">
        <table class="admin-table">
          <tr><th>Piece</th><th>Price</th><th>Stock</th><th>Actions</th></tr>
          ${products
            .map(
              (p) => `
            <tr>
              <td><b>${esc(p.name)}</b><br><small>${esc(p.category)}</small></td>
              <td>${money(p.price)}</td>
              <td>${p.stock}</td>
              <td style="display:flex;gap:6px;flex-wrap:wrap">
                <button type="button" onclick="productForm(${p.id})">Edit</button>
                <button type="button" onclick="deleteProduct(${p.id})">Remove</button>
              </td>
            </tr>
          `
            )
            .join('')}
        </table>
      </div>
    `;

    modal(`
      <p class="eyebrow">STORE MANAGEMENT</p>
      <h2>Admin dashboard</h2>
      <div class="admin-tabs">
        <button type="button" class="${state.adminTab === 'orders' ? 'active' : ''}" onclick="setAdminTab('orders')">Orders (${orders.length})</button>
        <button type="button" class="${state.adminTab === 'products' ? 'active' : ''}" onclick="setAdminTab('products')">Catalogue (${products.length})</button>
      </div>
      ${state.adminTab === 'orders' ? ordersHtml : productsHtml}
      <div style="margin-top:20px;display:flex;justify-content:flex-end">
        <button type="button" class="secondary-btn" onclick="logout()">Sign out</button>
      </div>
    `);
  } catch (e) {
    toast(e.message);
  }
}

async function setOrderStatus(id, status) {
  try {
    await api('/api/admin/orders/' + id, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    toast(`Order #${id} updated to ${status}`);
  } catch (e) {
    toast(e.message);
  }
}

function productForm(id = null) {
  const p = id ? state.catalog.get(id) : null;
  const cats = ['Earrings', 'Necklaces', 'Rings', 'Bracelets'];

  modal(`
    <p class="eyebrow">STORE MANAGEMENT</p>
    <h2>${p ? 'Edit product' : 'Add a product'}</h2>
    <form class="form-stack" onsubmit="event.preventDefault(); saveProduct(${p ? p.id : 'null'});">
      <input id="pName" placeholder="Product name" value="${esc(p?.name || '')}" required>
      <select id="pCat">
        ${cats.map((c) => `<option ${p?.category === c ? 'selected' : ''}>${c}</option>`).join('')}
      </select>
      <input id="pPrice" type="number" min="1" placeholder="Selling price in INR" value="${p?.price || ''}" required>
      <input id="pCompare" type="number" min="0" placeholder="Original / compare-at price (optional)" value="${p?.compare_price || ''}">
      <input id="pMat" placeholder="Material (e.g. 18K gold-plated brass)" value="${esc(p?.material || '')}">
      <input id="pImg" placeholder="Image URL" value="${esc(p?.image || '')}">
      <textarea id="pDesc" rows="3" placeholder="Product description">${esc(p?.description || '')}</textarea>
      <input id="pStock" type="number" min="0" placeholder="Stock quantity" value="${p ? p.stock : 20}" required>
      <button type="submit">${p ? 'Save changes' : 'Create product'}</button>
      <button type="button" class="secondary-btn" onclick="adminPanel()">Back to dashboard</button>
    </form>
  `);
}

async function saveProduct(id) {
  const payload = {
    name: $('pName').value,
    category: $('pCat').value,
    price: $('pPrice').value,
    compare_price: $('pCompare').value,
    material: $('pMat').value,
    image: $('pImg').value,
    description: $('pDesc').value,
    stock: $('pStock').value,
  };

  try {
    if (id) {
      await api('/api/admin/products/' + id, { method: 'PUT', body: JSON.stringify(payload) });
      toast('Product updated');
    } else {
      await api('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) });
      toast('Product added');
    }
    state.adminTab = 'products';
    await loadProducts();
    adminPanel();
  } catch (e) {
    toast(e.message);
  }
}

async function deleteProduct(id) {
  if (!confirm('Remove this piece from the storefront?')) return;
  try {
    await api('/api/admin/products/' + id, { method: 'DELETE' });
    await loadProducts();
    adminPanel();
    toast('Product removed');
  } catch (e) {
    toast(e.message);
  }
}

/* ==========================================================================
   Newsletter, Help & Contact Modals
   ========================================================================== */

async function subscribe(event) {
  event.preventDefault();
  const emailEl = $('newsletterEmail');
  const msgEl = $('newsletterMsg');
  try {
    const res = await api('/api/newsletter', {
      method: 'POST',
      body: JSON.stringify({ email: emailEl.value }),
    });
    msgEl.textContent = res.message;
    emailEl.value = '';
    toast('Subscribed to AURELIA notes');
  } catch (e) {
    toast(e.message);
  }
}

function showShippingInfo() {
  modal(`
    <p class="eyebrow">CUSTOMER CARE</p>
    <h2>Shipping &amp; returns</h2>
    <p><b>Complimentary Shipping:</b> Enjoy free insured shipping on all orders above ₹2,999. Orders under ₹2,999 carry a flat ₹149 delivery fee.</p>
    <p><b>Dispatch Timeline:</b> Every AURELIA piece is hand-checked, packed in our signature gift box, and dispatched within 24–48 business hours.</p>
    <p><b>Easy 7-Day Returns:</b> Unworn pieces in original gift packaging can be returned or exchanged within 7 days of delivery.</p>
  `);
}

function showCareGuide() {
  modal(`
    <p class="eyebrow">KEEPING YOUR SPARKLE</p>
    <h2>Jewellery care guide</h2>
    <p><b>Last on, first off:</b> Put your jewellery on after applying perfume, hairspray, or skincare.</p>
    <p><b>Gentle cleaning:</b> Wipe softly after wear with a dry microfiber cloth to preserve lustre.</p>
    <p><b>Mindful storage:</b> Store each piece separately in your AURELIA pouch away from direct moisture.</p>
  `);
}

function showContactModal() {
  modal(`
    <p class="eyebrow">CONCIERGE</p>
    <h2>Contact us</h2>
    <p>Questions about sizing, gifting, or an existing order? Send our studio a note.</p>
    <form class="form-stack" onsubmit="event.preventDefault(); submitContact();">
      <input id="cName" placeholder="Your name" value="${esc(state.user?.name || '')}" required>
      <input id="cEmail" type="email" placeholder="Your email" value="${esc(state.user?.email || '')}" required>
      <textarea id="cMsg" rows="4" placeholder="How can we help?" required minlength="5"></textarea>
      <button type="submit">Send message</button>
    </form>
  `);
}

async function submitContact() {
  try {
    const res = await api('/api/contact', {
      method: 'POST',
      body: JSON.stringify({
        name: $('cName').value,
        email: $('cEmail').value,
        message: $('cMsg').value,
      }),
    });
    closeModal();
    toast(res.message);
  } catch (e) {
    toast(e.message);
  }
}

/* ==========================================================================
   Boot
   ========================================================================== */

initTheme();
updateBadges();
refreshSession();
loadProducts();
