const express = require('express');
const pool = require('../db/pool');
const { requireAdmin } = require('../middleware/admin');
const { broadcast } = require('../realtime/hub');

const router = express.Router();

const ORDER_STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

function parsePositiveInt(value) {
  const n = parseInt(value, 10);
  return Number.isNaN(n) ? null : n;
}

function parsePrice(value) {
  const n = parseFloat(value);
  if (Number.isNaN(n) || n < 0) return null;
  return n;
}

function validateProductBody(body, { partial = false } = {}) {
  const errors = [];
  const data = {};

  if (!partial || body.name !== undefined) {
    const name = String(body.name ?? '').trim();
    if (!name) errors.push('Product name is required.');
    else if (name.length > 200) errors.push('Product name is too long.');
    else data.name = name;
  }

  if (!partial || body.description !== undefined) {
    data.description = body.description == null ? null : String(body.description).trim();
  }

  if (!partial || body.price !== undefined) {
    const price = parsePrice(body.price);
    if (price === null) errors.push('Price must be a non-negative number.');
    else data.price = price;
  }

  if (!partial || body.image_url !== undefined) {
    const imageUrl = body.image_url == null ? null : String(body.image_url).trim();
    if (imageUrl && imageUrl.length > 500) errors.push('Image URL is too long.');
    else data.image_url = imageUrl || null;
  }

  if (!partial || body.category !== undefined) {
    const category = body.category == null ? null : String(body.category).trim();
    if (category && category.length > 100) errors.push('Category is too long.');
    else data.category = category || null;
  }

  if (!partial || body.stock !== undefined) {
    const stock = parsePositiveInt(body.stock);
    if (stock === null || body.stock === '' || body.stock === undefined) {
      errors.push('Stock must be a non-negative integer.');
    } else if (stock < 0) {
      errors.push('Stock must be a non-negative integer.');
    } else {
      data.stock = stock;
    }
  }

  return { errors, data };
}

router.use(requireAdmin);

// GET /api/admin/session — verify admin access for the dashboard UI
router.get('/session', (req, res) => {
  res.json({ admin: true, user: req.user });
});

// GET /api/admin/stats
router.get('/stats', async (req, res) => {
  try {
    const [products, orders, revenue, lowStock] = await Promise.all([
      pool.query('SELECT COUNT(*)::int AS count FROM products'),
      pool.query('SELECT COUNT(*)::int AS count FROM orders'),
      pool.query('SELECT COALESCE(SUM(total), 0)::numeric AS total FROM orders WHERE status <> $1', ['cancelled']),
      pool.query('SELECT COUNT(*)::int AS count FROM products WHERE stock <= 5'),
    ]);

    res.json({
      stats: {
        productCount: products.rows[0].count,
        orderCount: orders.rows[0].count,
        revenue: parseFloat(revenue.rows[0].total),
        lowStockCount: lowStock.rows[0].count,
      },
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Could not load dashboard stats.' });
  }
});

// GET /api/admin/products
router.get('/products', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM products ORDER BY created_at DESC');
    res.json({ products: result.rows });
  } catch (err) {
    console.error('Admin list products error:', err);
    res.status(500).json({ error: 'Could not load products.' });
  }
});

// POST /api/admin/products
router.post('/products', async (req, res) => {
  const { errors, data } = validateProductBody(req.body);
  if (errors.length) return res.status(400).json({ error: errors[0] });

  try {
    const result = await pool.query(
      `INSERT INTO products (name, description, price, image_url, category, stock)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [data.name, data.description, data.price, data.image_url, data.category, data.stock]
    );
    const product = result.rows[0];
    broadcast('product:created', { product });
    res.status(201).json({ product });
  } catch (err) {
    console.error('Admin create product error:', err);
    res.status(500).json({ error: 'Could not create product.' });
  }
});

// PUT /api/admin/products/:id
router.put('/products/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid product id.' });

  const { errors, data } = validateProductBody(req.body, { partial: true });
  if (errors.length) return res.status(400).json({ error: errors[0] });
  if (Object.keys(data).length === 0) {
    return res.status(400).json({ error: 'No fields to update.' });
  }

  const fields = Object.keys(data);
  const values = Object.values(data);
  const setClause = fields.map((field, i) => `${field} = $${i + 1}`).join(', ');

  try {
    const result = await pool.query(
      `UPDATE products SET ${setClause} WHERE id = $${fields.length + 1} RETURNING *`,
      [...values, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found.' });
    const product = result.rows[0];
    broadcast('product:updated', product);
    res.json({ product });
  } catch (err) {
    console.error('Admin update product error:', err);
    res.status(500).json({ error: 'Could not update product.' });
  }
});

// DELETE /api/admin/products/:id
router.delete('/products/:id', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid product id.' });

  try {
    const inOrders = await pool.query(
      'SELECT 1 FROM order_items WHERE product_id = $1 LIMIT 1',
      [id]
    );
    if (inOrders.rows.length > 0) {
      return res.status(409).json({ error: 'Cannot delete a product that appears in past orders.' });
    }

    const result = await pool.query('DELETE FROM products WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) return res.status(404).json({ error: 'Product not found.' });
    broadcast('product:deleted', { id });
    res.json({ message: 'Product deleted.' });
  } catch (err) {
    console.error('Admin delete product error:', err);
    res.status(500).json({ error: 'Could not delete product.' });
  }
});

// GET /api/admin/orders
router.get('/orders', async (req, res) => {
  try {
    const ordersResult = await pool.query(
      `SELECT o.*, u.name AS customer_name, u.email AS customer_email
       FROM orders o
       JOIN users u ON u.id = o.user_id
       ORDER BY o.created_at DESC`
    );
    const orders = ordersResult.rows;
    if (orders.length === 0) return res.json({ orders: [] });

    const orderIds = orders.map((o) => o.id);
    const itemsResult = await pool.query(
      'SELECT * FROM order_items WHERE order_id = ANY($1::int[])',
      [orderIds]
    );

    const itemsByOrder = {};
    for (const item of itemsResult.rows) {
      if (!itemsByOrder[item.order_id]) itemsByOrder[item.order_id] = [];
      itemsByOrder[item.order_id].push(item);
    }

    res.json({
      orders: orders.map((o) => ({ ...o, items: itemsByOrder[o.id] || [] })),
    });
  } catch (err) {
    console.error('Admin list orders error:', err);
    res.status(500).json({ error: 'Could not load orders.' });
  }
});

// PATCH /api/admin/orders/:id/status
router.patch('/orders/:id/status', async (req, res) => {
  const id = parsePositiveInt(req.params.id);
  if (id === null) return res.status(400).json({ error: 'Invalid order id.' });

  const status = String(req.body.status || '').trim().toLowerCase();
  if (!ORDER_STATUSES.includes(status)) {
    return res.status(400).json({ error: `Status must be one of: ${ORDER_STATUSES.join(', ')}.` });
  }

  try {
    const result = await pool.query(
      'UPDATE orders SET status = $1 WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: 'Order not found.' });
    const order = result.rows[0];
    broadcast('order:updated', { order });
    res.json({ order });
  } catch (err) {
    console.error('Admin update order status error:', err);
    res.status(500).json({ error: 'Could not update order status.' });
  }
});

module.exports = router;
