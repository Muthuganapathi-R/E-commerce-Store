// ---- API helper -----------------------------------------------------
const api = {
  async request(path, options = {}) {
    const res = await fetch(`/api${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Something went wrong.');
    }
    return data;
  },
  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body: JSON.stringify(body) }); },
};

// ---- Cart (persisted client-side in localStorage) --------------------
const CART_KEY = 'store_cart_v1';

const cart = {
  getItems() {
    try {
      return JSON.parse(localStorage.getItem(CART_KEY)) || [];
    } catch {
      return [];
    }
  },
  save(items) {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
    updateCartBadge();
  },
  add(product, quantity = 1) {
    const items = this.getItems();
    const existing = items.find((i) => i.productId === product.id);
    if (existing) {
      existing.quantity += quantity;
    } else {
      items.push({
        productId: product.id,
        name: product.name,
        price: parseFloat(product.price),
        image_url: product.image_url,
        quantity,
      });
    }
    this.save(items);
  },
  updateQuantity(productId, quantity) {
    let items = this.getItems();
    if (quantity <= 0) {
      items = items.filter((i) => i.productId !== productId);
    } else {
      const item = items.find((i) => i.productId === productId);
      if (item) item.quantity = quantity;
    }
    this.save(items);
  },
  remove(productId) {
    const items = this.getItems().filter((i) => i.productId !== productId);
    this.save(items);
  },
  clear() {
    this.save([]);
  },
  count() {
    return this.getItems().reduce((sum, i) => sum + i.quantity, 0);
  },
  subtotal() {
    return this.getItems().reduce((sum, i) => sum + i.price * i.quantity, 0);
  },
  applyProductUpdate(product) {
    if (!product || product.id == null) return false;
    const items = this.getItems();
    let changed = false;
    for (const item of items) {
      if (item.productId === product.id) {
        if (product.price != null) item.price = parseFloat(product.price);
        if (product.name != null) item.name = product.name;
        if (product.image_url != null) item.image_url = product.image_url;
        changed = true;
      }
    }
    if (changed) this.save(items);
    return changed;
  },
};

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (badge) badge.textContent = cart.count();
}

// ---- Header: current user state --------------------------------------
async function renderAuthNav() {
  const slot = document.getElementById('auth-nav-slot');
  if (!slot) return;
  try {
    const { user } = await api.get('/auth/me');
    slot.innerHTML = `
      <span style="opacity:0.85;">Hi, ${escapeHtml(user.name.split(' ')[0])}</span>
      <a href="/orders.html">Orders</a>
      <button class="linklike" id="logout-btn">Log out</button>
    `;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await api.post('/auth/logout', {});
      window.location.href = '/index.html';
    });
  } catch {
    slot.innerHTML = `<a href="/login.html">Log in</a><a href="/register.html">Register</a>`;
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function formatPrice(value) {
  return `$${parseFloat(value).toFixed(2)}`;
}

// Inline SVG placeholder used whenever a product image fails to load (e.g. the
// external image host is unreachable from the deployment's network). Keeps
// the grid/layout intact instead of showing a broken-image icon.
const IMAGE_FALLBACK =
  'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
      <rect width="600" height="600" fill="#eee7db"/>
      <g fill="none" stroke="#b5aa96" stroke-width="3">
        <rect x="180" y="200" width="240" height="180" rx="6"/>
        <circle cx="240" cy="250" r="18"/>
        <path d="M180 350l70-60 60 40 60-70 50 60v40z"/>
      </g>
    </svg>
  `);

function withImageFallback(imgHtml) {
  return imgHtml.replace('<img ', `<img onerror="this.onerror=null;this.src='${IMAGE_FALLBACK}';" `);
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderAuthNav();
});

(function loadRealtime() {
  const script = document.createElement('script');
  script.src = '/js/realtime.js';
  script.defer = true;
  document.head.appendChild(script);
})();
