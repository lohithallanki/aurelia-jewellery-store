const DEFAULT_PRODUCTS = [
  {
    id: 1,
    name: 'Celeste Gold Hoops',
    category: 'Earrings',
    material: '18K gold-plated brass',
    price: 2499,
    compare_price: 2999,
    image: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?w=900',
    description: 'Sculpted lightweight hoops designed for effortless transition from morning coffee to evening dinner.',
    stock: 18,
  },
  {
    id: 2,
    name: 'Mira Pearl Drops',
    category: 'Earrings',
    material: 'Freshwater-style pearls',
    price: 1899,
    compare_price: 2299,
    image: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?w=900',
    description: 'Lustrous baroque-inspired pearl drops suspended from delicate hypoallergenic posts.',
    stock: 14,
  },
  {
    id: 3,
    name: 'Solitaire Glow Ring',
    category: 'Rings',
    material: '925 sterling silver',
    price: 3299,
    compare_price: null,
    image: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?w=900',
    description: 'A luminous cubic-zirconia solitaire set in polished 925 sterling silver for timeless daily sparkle.',
    stock: 12,
  },
  {
    id: 4,
    name: 'Aurelia Tennis Bracelet',
    category: 'Bracelets',
    material: '18K gold-plated brass',
    price: 4599,
    compare_price: 5299,
    image: 'https://images.unsplash.com/photo-1611591437281-460bfbe1220a?w=900',
    description: 'Hand-set continuous stones in a fluid warm gold silhouette that catches the light from every angle.',
    stock: 9,
  },
  {
    id: 5,
    name: 'Serene Pendant Necklace',
    category: 'Necklaces',
    material: '18K gold-plated brass',
    price: 3799,
    compare_price: null,
    image: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?w=900',
    description: 'An heirloom-inspired medallion pendant on an adjustable fine chain, made for layering or solo wear.',
    stock: 16,
  },
  {
    id: 6,
    name: 'Luna Layered Chain',
    category: 'Necklaces',
    material: 'Gold vermeil finish',
    price: 2899,
    compare_price: 3499,
    image: 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?w=900',
    description: 'Dual-strand herringbone and box-link chain crafted in thick gold vermeil over sterling silver.',
    stock: 20,
  },
  {
    id: 7,
    name: 'Iris Statement Ring',
    category: 'Rings',
    material: '925 sterling silver',
    price: 2199,
    compare_price: null,
    image: 'https://images.unsplash.com/photo-1603561596112-0a132b757442?w=900',
    description: 'Architectural organic curves shaped to stack seamlessly or anchor a minimalist ring edit.',
    stock: 15,
  },
  {
    id: 8,
    name: 'Daisy Charm Bracelet',
    category: 'Bracelets',
    material: 'Gold-plated stainless steel',
    price: 1699,
    compare_price: 1999,
    image: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?w=900',
    description: 'Water-resistant dainty link bracelet finished with petite floral charms for everyday joy.',
    stock: 22,
  },
];

const store = {
  getProducts() {
    const saved = localStorage.getItem('aurelia_fe_products');
    if (saved) return JSON.parse(saved);
    localStorage.setItem('aurelia_fe_products', JSON.stringify(DEFAULT_PRODUCTS));
    return [...DEFAULT_PRODUCTS];
  },
  saveProducts(list) {
    localStorage.setItem('aurelia_fe_products', JSON.stringify(list));
  },
  getOrders() {
    return JSON.parse(localStorage.getItem('aurelia_fe_orders') || '[]');
  },
  saveOrders(list) {
    localStorage.setItem('aurelia_fe_orders', JSON.stringify(list));
  },
  getMessages() {
    return JSON.parse(localStorage.getItem('aurelia_fe_messages') || '[]');
  },
  saveMessages(list) {
    localStorage.setItem('aurelia_fe_messages', JSON.stringify(list));
  },
  getSubscribers() {
    return JSON.parse(localStorage.getItem('aurelia_fe_subscribers') || '[]');
  },
  saveSubscribers(list) {
    localStorage.setItem('aurelia_fe_subscribers', JSON.stringify(list));
  },
};

const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem('aurelia_cart') || '[]'),
  wishlist: JSON.parse(localStorage.getItem('aurelia_wishlist') || '[]'),
  user: JSON.parse(localStorage.getItem('aurelia_fe_user') || 'null'),
  category: 'All',
  search: '',
  sort: 'featured',
  wishlistOnly: false,
};

const fmtINR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove('show'), 2800);
}

/* Theme Handling */
function initTheme() {
  const saved = localStorage.getItem('aurelia_theme') || 'light';
  document.documentElement.setAttribute('data-theme', saved);
  const sel = document.getElementById('themeSelect');
  if (sel) {
    sel.value = saved;
    sel.addEventListener('change', (e) => {
      document.documentElement.setAttribute('data-theme', e.target.value);
      localStorage.setItem('aurelia_theme', e.target.value);
    });
  }
}

/* Products */
function loadProducts() {
  let list = store.getProducts();

  if (state.wishlistOnly) {
    list = list.filter((p) => state.wishlist.includes(p.id));
  }
  if (state.category !== 'All') {
    list = list.filter((p) => p.category === state.category);
  }
  if (state.search) {
    const q = state.search.toLowerCase();
    list = list.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.material.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q)
    );
  }

  if (state.sort === 'price-low') list.sort((a, b) => a.price - b.price);
  else if (state.sort === 'price-high') list.sort((a, b) => b.price - a.price);
  else if (state.sort === 'newest') list.sort((a, b) => b.id - a.id);
  else list.sort((a, b) => a.id - b.id);

  state.products = list;
  renderProducts();
}

function renderProducts() {
  const grid = document.getElementById('productGrid');
  if (!state.products.length) {
    grid.innerHTML = `<div class="info-card glass-panel" style="grid-column:1/-1;text-align:center;">
      <p>No jewellery pieces match your current filter.</p>
    </div>`;
    return;
  }

  grid.innerHTML = state.products
    .map((p) => {
      const wished = state.wishlist.includes(p.id);
      const outOfStock = p.stock <= 0;
      return `
      <article class="product-card glass-panel">
        <div class="product-img-wrap">
          <img src="${p.image || 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=900'}" alt="${p.name}" onclick="openQuickView(${p.id})" />
          <button class="wish-btn ${wished ? 'active' : ''}" onclick="toggleWishlist(${p.id})" title="Save to Wishlist">${wished ? '♥' : '♡'}</button>
          <span class="stock-tag">${outOfStock ? 'Sold Out' : p.stock <= 5 ? `Only ${p.stock} left` : `${p.stock} in stock`}</span>
        </div>
        <div class="product-body">
          <span class="product-meta">${p.category} • ${p.material}</span>
          <h3 class="product-title" onclick="openQuickView(${p.id})">${p.name}</h3>
          <div class="price-row">
            <span class="price">${fmtINR(p.price)}</span>
            ${p.compare_price ? `<span class="compare-price">${fmtINR(p.compare_price)}</span>` : ''}
          </div>
          <div class="card-actions">
            <button class="btn btn-outline btn-sm" onclick="openQuickView(${p.id})">Quick View</button>
            <button class="btn btn-primary btn-sm" ${outOfStock ? 'disabled' : ''} onclick="addToCart(${p.id})">
              ${outOfStock ? 'Unavailable' : 'Add to Bag'}
            </button>
          </div>
        </div>
      </article>
    `;
    })
    .join('');
}

/* Quick View */
function openQuickView(id) {
  const p = store.getProducts().find((item) => item.id === id);
  if (!p) return;
  const body = document.getElementById('quickViewBody');
  body.innerHTML = `
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:1.5rem;align-items:center;">
      <img src="${p.image}" alt="${p.name}" style="width:100%;border-radius:14px;aspect-ratio:1/1;object-fit:cover;" />
      <div>
        <span class="eyebrow">${p.category} • ${p.material}</span>
        <h2 style="font-family:var(--font-serif);font-size:1.9rem;margin-bottom:0.5rem;">${p.name}</h2>
        <div class="price-row" style="margin-bottom:1rem;">
          <span class="price" style="font-size:1.3rem;">${fmtINR(p.price)}</span>
          ${p.compare_price ? `<span class="compare-price">${fmtINR(p.compare_price)}</span>` : ''}
        </div>
        <p style="color:var(--muted);margin-bottom:1rem;">${p.description}</p>
        <p style="font-size:0.85rem;margin-bottom:1.25rem;">Availability: <strong>${p.stock > 0 ? p.stock + ' pieces ready to ship' : 'Out of stock'}</strong></p>
        <button class="btn btn-primary" style="width:100%;" ${p.stock <= 0 ? 'disabled' : ''} onclick="addToCart(${p.id}); closeModal('quickViewModal');">
          Add to Shopping Bag
        </button>
      </div>
    </div>
  `;
  openModal('quickViewModal');
}

/* Wishlist */
function toggleWishlist(id) {
  const idx = state.wishlist.indexOf(id);
  if (idx >= 0) {
    state.wishlist.splice(idx, 1);
    showToast('Removed from wishlist');
  } else {
    state.wishlist.push(id);
    showToast('Saved to wishlist');
  }
  localStorage.setItem('aurelia_wishlist', JSON.stringify(state.wishlist));
  updateBadges();
  if (state.wishlistOnly) loadProducts();
  else renderProducts();
}

/* Cart */
function saveCart() {
  localStorage.setItem('aurelia_cart', JSON.stringify(state.cart));
  updateBadges();
  renderCart();
}

function addToCart(id) {
  const prod = store.getProducts().find((p) => p.id === id);
  if (!prod || prod.stock <= 0) return;
  const existing = state.cart.find((item) => item.id === id);
  if (existing) {
    if (existing.qty >= prod.stock) {
      showToast(`Maximum stock (${prod.stock}) reached`);
      return;
    }
    existing.qty += 1;
  } else {
    state.cart.push({ id: prod.id, name: prod.name, price: prod.price, image: prod.image, qty: 1 });
  }
  saveCart();
  showToast(`${prod.name} added to bag`);
}

function changeQty(id, delta) {
  const idx = state.cart.findIndex((i) => i.id === id);
  if (idx < 0) return;
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
  saveCart();
}

function updateBadges() {
  const cartCount = state.cart.reduce((sum, i) => sum + i.qty, 0);
  document.getElementById('cartBadge').textContent = cartCount;
  document.getElementById('wishBadge').textContent = state.wishlist.length;
}

function renderCart() {
  const list = document.getElementById('cartItems');
  const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const freeTarget = 2999;
  const remaining = Math.max(0, freeTarget - subtotal);
  const pct = Math.min(100, (subtotal / freeTarget) * 100);

  document.getElementById('shippingMsg').textContent =
    remaining === 0
      ? 'You have unlocked Complimentary Insured Shipping!'
      : `Add ${fmtINR(remaining)} more for Complimentary Shipping`;
  document.getElementById('shippingProgress').style.width = pct + '%';

  const shipping = subtotal === 0 ? 0 : subtotal >= freeTarget ? 0 : 149;
  document.getElementById('cartSubtotal').textContent = fmtINR(subtotal);
  document.getElementById('cartShipping').textContent = shipping === 0 ? 'Free' : fmtINR(shipping);
  document.getElementById('cartTotal').textContent = fmtINR(subtotal + shipping);

  if (!state.cart.length) {
    list.innerHTML = '<p style="color:var(--muted);text-align:center;margin:2rem 0;">Your shopping bag is currently empty.</p>';
    return;
  }

  list.innerHTML = state.cart
    .map(
      (item) => `
    <div class="cart-item">
      <img src="${item.image}" alt="${item.name}" />
      <div style="flex:1;">
        <div style="font-weight:600;">${item.name}</div>
        <div style="color:var(--muted);font-size:0.85rem;">${fmtINR(item.price)}</div>
      </div>
      <div class="qty-controls">
        <button onclick="changeQty(${item.id}, -1)">−</button>
        <span>${item.qty}</span>
        <button onclick="changeQty(${item.id}, 1)">+</button>
      </div>
    </div>
  `
    )
    .join('');
}

/* Auth & Account */
function syncUser() {
  const accountBtn = document.getElementById('accountBtn');
  const adminBtn = document.getElementById('adminBtn');
  if (state.user) {
    accountBtn.textContent = state.user.name.split(' ')[0];
    adminBtn.style.display = state.user.is_admin ? 'inline-flex' : 'none';
  } else {
    accountBtn.textContent = 'Sign In';
    adminBtn.style.display = 'none';
  }
}

function openAccountModal() {
  if (!state.user) {
    openModal('authModal');
    return;
  }
  const orders = store.getOrders().filter((o) => o.email === state.user.email);
  const container = document.getElementById('accountBody');
  container.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:1.25rem;">
      <div>
        <strong>${state.user.name}</strong>
        <div style="color:var(--muted);font-size:0.85rem;">${state.user.email}</div>
      </div>
      <button class="btn btn-outline btn-sm" onclick="logoutUser()">Sign Out</button>
    </div>
    <h3 style="font-family:var(--font-serif);font-size:1.4rem;margin-bottom:0.75rem;">Order History</h3>
    ${
      orders.length
        ? orders
            .map(
              (o) => `
      <div class="order-card">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:0.4rem;">
          <strong>Order #${o.id}</strong>
          <span class="badge">${o.status}</span>
        </div>
        <div style="font-size:0.85rem;color:var(--muted);margin-bottom:0.5rem;">
          ${o.created_at} • Payment: ${o.payment} • Total: <strong>${fmtINR(o.total)}</strong>
        </div>
        <div style="font-size:0.86rem;">
          ${o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}
        </div>
        ${
          ['Order placed', 'Processing'].includes(o.status)
            ? `<button class="btn btn-outline btn-sm" style="margin-top:0.65rem;" onclick="cancelOrder(${o.id})">Cancel Order</button>`
            : ''
        }
      </div>
    `
            )
            .join('')
        : '<p style="color:var(--muted);">No orders placed yet.</p>'
    }
  `;
  openModal('accountModal');
}

function cancelOrder(id) {
  const orders = store.getOrders();
  const order = orders.find((o) => o.id === id);
  if (!order) return;
  order.status = 'Cancelled';
  store.saveOrders(orders);

  const products = store.getProducts();
  order.items.forEach((item) => {
    const prod = products.find((p) => p.id === item.id);
    if (prod) prod.stock += item.qty;
  });
  store.saveProducts(products);

  showToast('Order cancelled & stock restored');
  openAccountModal();
  loadProducts();
}

function logoutUser() {
  state.user = null;
  localStorage.removeItem('aurelia_fe_user');
  syncUser();
  closeModal('accountModal');
  showToast('Signed out');
}

/* Checkout */
function submitCheckout(e) {
  e.preventDefault();
  if (!state.user) {
    closeDrawer();
    openModal('authModal');
    showToast('Please sign in to place your order');
    return;
  }
  if (!state.cart.length) {
    showToast('Your bag is empty');
    return;
  }
  const address = document.getElementById('checkoutAddress').value.trim();
  const phone = document.getElementById('checkoutPhone').value.replace(/\D/g, '');
  const payment = document.getElementById('checkoutPayment').value;

  if (address.length < 8 || phone.length !== 10) {
    showToast('Enter a complete address and a 10-digit mobile number');
    return;
  }

  const products = store.getProducts();
  for (const item of state.cart) {
    const p = products.find((prod) => prod.id === item.id);
    if (!p || p.stock < item.qty) {
      showToast(`Insufficient stock for ${item.name}`);
      return;
    }
  }

  state.cart.forEach((item) => {
    const p = products.find((prod) => prod.id === item.id);
    if (p) p.stock -= item.qty;
  });
  store.saveProducts(products);

  const subtotal = state.cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const shipping_fee = subtotal >= 2999 ? 0 : 149;
  const orders = store.getOrders();
  const newOrder = {
    id: 1001 + orders.length,
    customer: state.user.name,
    email: state.user.email,
    subtotal,
    shipping_fee,
    total: subtotal + shipping_fee,
    address,
    phone,
    payment,
    status: 'Order placed',
    created_at: new Date().toLocaleString('en-IN'),
    items: state.cart.map((i) => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
  };
  orders.unshift(newOrder);
  store.saveOrders(orders);

  state.cart = [];
  saveCart();
  closeDrawer();
  loadProducts();
  showToast(`Order #${newOrder.id} confirmed!`);
}

/* Admin Dashboard */
function openAdminModal() {
  const orders = store.getOrders();
  const products = store.getProducts();
  const messages = store.getMessages();
  const revenue = orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0);
  const lowStock = products.filter((p) => p.stock <= 5).length;

  document.getElementById('adminStats').innerHTML = `
    <div class="stat-box"><small>Revenue</small><strong>${fmtINR(revenue)}</strong></div>
    <div class="stat-box"><small>Orders</small><strong>${orders.length}</strong></div>
    <div class="stat-box"><small>Active Pieces</small><strong>${products.length}</strong></div>
    <div class="stat-box"><small>Low Stock</small><strong>${lowStock}</strong></div>
    <div class="stat-box"><small>Inquiries</small><strong>${messages.length}</strong></div>
  `;

  document.getElementById('adminOrdersList').innerHTML =
    orders
      .map(
        (o) => `
    <div class="order-card">
      <div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;">
        <div><strong>#${o.id}</strong> — ${o.customer} (${o.phone})</div>
        <select class="select" onchange="updateOrderStatus(${o.id}, this.value)">
          ${['Order placed', 'Processing', 'Shipped', 'Delivered', 'Cancelled']
            .map((s) => `<option value="${s}" ${o.status === s ? 'selected' : ''}>${s}</option>`)
            .join('')}
        </select>
      </div>
      <div style="font-size:0.84rem;color:var(--muted);margin-top:0.35rem;">
        ${o.address} • ${o.payment} • Total: <strong>${fmtINR(o.total)}</strong>
      </div>
      <div style="font-size:0.84rem;margin-top:0.3rem;">${o.items.map((i) => `${i.name} × ${i.qty}`).join(', ')}</div>
    </div>
  `
      )
      .join('') || '<p style="color:var(--muted);">No orders yet.</p>';

  document.getElementById('adminProductsList').innerHTML = products
    .map(
      (p) => `
    <div class="order-card" style="display:flex;justify-content:space-between;align-items:center;gap:0.75rem;">
      <div>
        <strong>${p.name}</strong> <span style="color:var(--muted);">(${p.category})</span>
        <div style="font-size:0.84rem;">${fmtINR(p.price)} • Stock: <strong>${p.stock}</strong></div>
      </div>
      <div style="display:flex;gap:0.4rem;">
        <button class="btn btn-outline btn-sm" onclick="restockProduct(${p.id})">+5 Stock</button>
        <button class="btn btn-danger btn-sm" onclick="deleteProduct(${p.id})">Remove</button>
      </div>
    </div>
  `
    )
    .join('');

  document.getElementById('adminMessagesList').innerHTML =
    messages
      .map(
        (m) => `
    <div class="order-card">
      <strong>${m.name}</strong> <span style="color:var(--muted);font-size:0.82rem;">(${m.email} • ${m.created_at})</span>
      <p style="font-size:0.88rem;margin-top:0.35rem;">${m.message}</p>
    </div>
  `
      )
      .join('') || '<p style="color:var(--muted);">No concierge inquiries yet.</p>';

  openModal('adminModal');
}

function updateOrderStatus(id, status) {
  const orders = store.getOrders();
  const order = orders.find((o) => o.id === id);
  if (!order) return;

  const products = store.getProducts();
  if (order.status !== 'Cancelled' && status === 'Cancelled') {
    order.items.forEach((item) => {
      const p = products.find((prod) => prod.id === item.id);
      if (p) p.stock += item.qty;
    });
  } else if (order.status === 'Cancelled' && status !== 'Cancelled') {
    order.items.forEach((item) => {
      const p = products.find((prod) => prod.id === item.id);
      if (p) p.stock = Math.max(0, p.stock - item.qty);
    });
  }
  order.status = status;
  store.saveOrders(orders);
  store.saveProducts(products);
  showToast(`Order #${id} updated to ${status}`);
  loadProducts();
}

function restockProduct(id) {
  const products = store.getProducts();
  const p = products.find((item) => item.id === id);
  if (!p) return;
  p.stock += 5;
  store.saveProducts(products);
  showToast(`Restocked ${p.name}`);
  openAdminModal();
  loadProducts();
}

function deleteProduct(id) {
  const products = store.getProducts().filter((item) => item.id !== id);
  store.saveProducts(products);
  showToast('Product removed');
  openAdminModal();
  loadProducts();
}

/* Modal & Drawer Helpers */
function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }
function openDrawer() { renderCart(); document.getElementById('cartDrawer').classList.add('open'); }
function closeDrawer() { document.getElementById('cartDrawer').classList.remove('open'); }

/* Boot */
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  updateBadges();
  syncUser();
  loadProducts();

  document.querySelectorAll('[data-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-cat]').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.dataset.cat;
      state.wishlistOnly = false;
      loadProducts();
    });
  });

  document.getElementById('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value.trim();
    loadProducts();
  });

  document.getElementById('sortSelect').addEventListener('change', (e) => {
    state.sort = e.target.value;
    loadProducts();
  });

  document.getElementById('wishlistFilterBtn').addEventListener('click', () => {
    state.wishlistOnly = !state.wishlistOnly;
    showToast(state.wishlistOnly ? 'Showing saved wishlist pieces' : 'Showing all pieces');
    loadProducts();
  });

  document.getElementById('loginForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const isAdmin = email === 'admin@aurelia.store';
    state.user = {
      name: isAdmin ? 'AURELIA Admin' : email.split('@')[0],
      email,
      is_admin: isAdmin,
    };
    localStorage.setItem('aurelia_fe_user', JSON.stringify(state.user));
    syncUser();
    closeModal('authModal');
    showToast('Welcome back to AURELIA');
  });

  document.getElementById('registerForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    state.user = { name, email, is_admin: email === 'admin@aurelia.store' };
    localStorage.setItem('aurelia_fe_user', JSON.stringify(state.user));
    syncUser();
    closeModal('authModal');
    showToast('Account created!');
  });

  document.getElementById('checkoutForm').addEventListener('submit', submitCheckout);

  document.getElementById('newsletterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('newsEmail').value.trim().toLowerCase();
    const subs = store.getSubscribers();
    if (!subs.includes(email)) {
      subs.push(email);
      store.saveSubscribers(subs);
    }
    e.target.reset();
    showToast('Thank you — you are on the AURELIA list!');
  });

  document.getElementById('contactForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const msgs = store.getMessages();
    msgs.unshift({
      name: document.getElementById('contactName').value.trim(),
      email: document.getElementById('contactEmail').value.trim(),
      message: document.getElementById('contactMessage').value.trim(),
      created_at: new Date().toLocaleString('en-IN'),
    });
    store.saveMessages(msgs);
    e.target.reset();
    showToast('Thank you! Our concierge team has received your note.');
  });

  document.getElementById('addProductForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const products = store.getProducts();
    const nextId = products.length ? Math.max(...products.map((p) => p.id)) + 1 : 1;
    products.push({
      id: nextId,
      name: document.getElementById('prodName').value.trim(),
      category: document.getElementById('prodCategory').value,
      material: document.getElementById('prodMaterial').value.trim() || '18K gold-plated brass',
      price: Number(document.getElementById('prodPrice').value),
      compare_price: Number(document.getElementById('prodCompare').value) || null,
      stock: Number(document.getElementById('prodStock').value) || 15,
      image:
        document.getElementById('prodImage').value.trim() ||
        'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=900',
      description:
        document.getElementById('prodDesc').value.trim() ||
        'Designed to make every day feel special.',
    });
    store.saveProducts(products);
    e.target.reset();
    showToast('New piece published');
    openAdminModal();
    loadProducts();
  });
});
