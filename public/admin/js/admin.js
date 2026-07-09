const adminApi = {
  async request(path, options = {}) {
    const res = await fetch(`/api/admin${path}`, {
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Something went wrong.');
    return data;
  },
  get(path) { return this.request(path); },
  post(path, body) { return this.request(path, { method: 'POST', body: JSON.stringify(body) }); },
  put(path, body) { return this.request(path, { method: 'PUT', body: JSON.stringify(body) }); },
  patch(path, body) { return this.request(path, { method: 'PATCH', body: JSON.stringify(body) }); },
  delete(path) { return this.request(path, { method: 'DELETE' }); },
};

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function formatPrice(value) {
  return `$${parseFloat(value).toFixed(2)}`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function showToast(message, type = 'success') {
  const el = document.getElementById('admin-toast');
  if (!el) return;
  el.className = `alert ${type}`;
  el.textContent = message;
  el.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => el.classList.add('hidden'), 3500);
}

let currentUser = null;
let editingProductId = null;

async function checkSession() {
  try {
    const { user } = await adminApi.get('/session');
    currentUser = user;
    return true;
  } catch {
    return false;
  }
}

function showGate(reason) {
  document.getElementById('admin-gate').classList.remove('hidden');
  document.getElementById('admin-app').classList.add('hidden');
  document.getElementById('gate-message').textContent = reason;
}

function showApp() {
  document.getElementById('admin-gate').classList.add('hidden');
  document.getElementById('admin-app').classList.remove('hidden');
  document.getElementById('admin-user-email').textContent = currentUser.email;
}

function switchPanel(panelId) {
  document.querySelectorAll('[data-panel]').forEach((el) => {
    el.classList.toggle('hidden', el.dataset.panel !== panelId);
  });
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.nav === panelId);
  });
}

async function loadStats() {
  const { stats } = await adminApi.get('/stats');
  document.getElementById('stat-products').textContent = stats.productCount;
  document.getElementById('stat-orders').textContent = stats.orderCount;
  document.getElementById('stat-revenue').textContent = formatPrice(stats.revenue);
  document.getElementById('stat-lowstock').textContent = stats.lowStockCount;
}

async function loadProducts() {
  const tbody = document.getElementById('products-tbody');
  tbody.innerHTML = `<tr><td colspan="7" style="color:var(--muted);">Loading…</td></tr>`;

  const { products } = await adminApi.get('/products');
  if (products.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="color:var(--muted);">No products yet.</td></tr>`;
    return;
  }

  tbody.innerHTML = products.map((p) => `
    <tr>
      <td><img class="thumb" src="${escapeHtml(p.image_url || '')}" alt="" onerror="this.style.visibility='hidden'"></td>
      <td><strong>${escapeHtml(p.name)}</strong></td>
      <td>${escapeHtml(p.category || '—')}</td>
      <td>${formatPrice(p.price)}</td>
      <td>${p.stock <= 5 ? `<span class="badge warn">${p.stock}</span>` : p.stock}</td>
      <td style="max-width:180px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--muted);font-size:0.82rem;">${escapeHtml(p.description || '')}</td>
      <td class="actions">
        <button class="btn sm secondary" data-edit="${p.id}">Edit</button>
        <button class="btn sm danger" data-delete="${p.id}">Delete</button>
      </td>
    </tr>
  `).join('');

  tbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openProductModal(parseInt(btn.dataset.edit, 10), products));
  });
  tbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => deleteProduct(parseInt(btn.dataset.delete, 10)));
  });
}

async function deleteProduct(id) {
  if (!confirm('Delete this product? This cannot be undone.')) return;
  try {
    await adminApi.delete(`/products/${id}`);
    showToast('Product deleted.');
    await loadProducts();
    await loadStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function productFormValues(form) {
  return {
    name: form.querySelector('[name="name"]').value.trim(),
    description: form.querySelector('[name="description"]').value.trim(),
    price: form.querySelector('[name="price"]').value,
    image_url: form.querySelector('[name="image_url"]').value.trim(),
    category: form.querySelector('[name="category"]').value.trim(),
    stock: form.querySelector('[name="stock"]').value,
  };
}

function fillProductForm(form, p) {
  form.querySelector('[name="name"]').value = p.name;
  form.querySelector('[name="description"]').value = p.description || '';
  form.querySelector('[name="price"]').value = p.price;
  form.querySelector('[name="image_url"]').value = p.image_url || '';
  form.querySelector('[name="category"]').value = p.category || '';
  form.querySelector('[name="stock"]').value = p.stock;
}
function openProductModal(id, products) {
  editingProductId = id || null;
  const title = document.getElementById('product-modal-title');
  const form = document.getElementById('product-form');

  title.textContent = id ? 'Edit product' : 'Add product';
  form.reset();

  if (id) {
    const p = products.find((x) => x.id === id);
    if (p) fillProductForm(form, p);
  }

  document.getElementById('product-modal-backdrop').classList.remove('hidden');
}

function closeProductModal() {
  document.getElementById('product-modal-backdrop').classList.add('hidden');
  editingProductId = null;
}

async function saveProduct(e) {
  e.preventDefault();
  const form = e.target;
  const body = productFormValues(form);

  try {
    if (editingProductId) {
      await adminApi.put(`/products/${editingProductId}`, body);
      showToast('Product updated.');
    } else {
      await adminApi.post('/products', body);
      showToast('Product created.');
    }
    closeProductModal();
    await loadProducts();
    await loadStats();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function loadOrders() {
  const wrap = document.getElementById('orders-list');
  wrap.innerHTML = `<p style="color:var(--muted);">Loading…</p>`;

  const { orders } = await adminApi.get('/orders');
  if (orders.length === 0) {
    wrap.innerHTML = `<p style="color:var(--muted);">No orders yet.</p>`;
    return;
  }

  wrap.innerHTML = orders.map((o) => {
    const itemLines = (o.items || []).map((it) => `
      <div class="order-line">
        <span>${escapeHtml(it.product_name)} × ${it.quantity}</span>
        <span>${formatPrice(it.price * it.quantity)}</span>
      </div>
    `).join('');

    const statusOptions = ['pending', 'processing', 'shipped', 'delivered', 'cancelled']
      .map((s) => `<option value="${s}" ${s === o.status ? 'selected' : ''}>${s}</option>`)
      .join('');

    return `
      <div class="order-card" data-order-id="${o.id}">
        <div class="order-card-head">
          <div>
            <strong>Order #${o.id}</strong>
            <div class="meta">${formatDate(o.created_at)} · ${escapeHtml(o.customer_name)} (${escapeHtml(o.customer_email)})</div>
            <div class="meta">${escapeHtml(o.shipping_name || '')} — ${escapeHtml(o.shipping_address || '')}</div>
          </div>
          <div>
            <select class="status-select" data-status="${o.id}">${statusOptions}</select>
          </div>
        </div>
        ${itemLines}
        <div class="order-line" style="font-weight:700;margin-top:8px;padding-top:8px;border-top:1px solid var(--line);">
          <span>Total</span><span>${formatPrice(o.total)}</span>
        </div>
      </div>
    `;
  }).join('');

  wrap.querySelectorAll('[data-status]').forEach((sel) => {
    sel.addEventListener('change', async (e) => {
      const orderId = parseInt(e.target.dataset.status, 10);
      const status = e.target.value;
      try {
        await adminApi.patch(`/orders/${orderId}/status`, { status });
        showToast(`Order #${orderId} marked as ${status}.`);
        await loadStats();
      } catch (err) {
        showToast(err.message, 'error');
        await loadOrders();
      }
    });
  });
}

async function initDashboard() {
  document.querySelectorAll('[data-nav]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const panel = btn.dataset.nav;
      switchPanel(panel);
      if (panel === 'overview') await loadStats();
      if (panel === 'products') await loadProducts();
      if (panel === 'orders') await loadOrders();
    });
  });

  document.getElementById('add-product-btn').addEventListener('click', () => openProductModal(null, []));
  document.getElementById('product-form').addEventListener('submit', saveProduct);
  document.getElementById('product-modal-cancel').addEventListener('click', closeProductModal);
  document.getElementById('product-modal-backdrop').addEventListener('click', (e) => {
    if (e.target.id === 'product-modal-backdrop') closeProductModal();
  });

  document.getElementById('logout-btn').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' });
    window.location.reload();
  });

  switchPanel('overview');
  await loadStats();

  window.addEventListener('store:order-created', async () => {
    showToast('New order received!', 'success');
    await loadStats();
    if (!document.querySelector('[data-panel="orders"]').classList.contains('hidden')) {
      await loadOrders();
    }
  });

  window.addEventListener('store:order-updated', async () => {
    if (!document.querySelector('[data-panel="orders"]').classList.contains('hidden')) {
      await loadOrders();
    }
  });

  window.addEventListener('store:product-updated', async () => {
    if (!document.querySelector('[data-panel="products"]').classList.contains('hidden')) {
      await loadProducts();
    }
    await loadStats();
  });
}

async function init() {
  const ok = await checkSession();
  if (!ok) {
    showGate('Sign in with an admin account to access the dashboard. Your email must be listed in ADMIN_EMAILS on the server.');
    return;
  }
  showApp();
  await initDashboard();
}

init();
