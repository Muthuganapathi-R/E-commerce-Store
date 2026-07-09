const express = require('express');
const pool = require('../db/pool');
const { requireAuth } = require('../middleware/auth');
const { broadcast } = require('../realtime/hub');

const router = express.Router();

// POST /api/orders  - place an order (checkout)
// body: { items: [{ productId, quantity }], shippingName, shippingAddress }
router.post('/', requireAuth, async (req, res) => {
  const { items, shippingName, shippingAddress } = req.body;

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your cart is empty.' });
  }
  if (!shippingName || !shippingAddress) {
    return res.status(400).json({ error: 'Shipping name and address are required.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    let total = 0;
    const lineItems = [];

    // Validate each item against current DB state (price + stock), never trust client-sent prices.
    for (const item of items) {
      const productId = parseInt(item.productId, 10);
      const quantity = parseInt(item.quantity, 10);
      if (Number.isNaN(productId) || Number.isNaN(quantity) || quantity <= 0) {
        throw { status: 400, message: 'Invalid item in cart.' };
      }

      const result = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [productId]);
      const product = result.rows[0];
      if (!product) {
        throw { status: 404, message: `Product ${productId} no longer exists.` };
      }
      if (product.stock < quantity) {
        throw { status: 409, message: `Not enough stock for "${product.name}". Only ${product.stock} left.` };
      }

      const lineTotal = parseFloat(product.price) * quantity;
      total += lineTotal;
      lineItems.push({ product, quantity });
    }

    const orderResult = await client.query(
      `INSERT INTO orders (user_id, total, status, shipping_name, shipping_address)
       VALUES ($1, $2, 'processing', $3, $4) RETURNING *`,
      [req.user.id, total.toFixed(2), shippingName, shippingAddress]
    );
    const order = orderResult.rows[0];

    for (const { product, quantity } of lineItems) {
      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name, quantity, price)
         VALUES ($1, $2, $3, $4, $5)`,
        [order.id, product.id, product.name, quantity, product.price]
      );
      await client.query('UPDATE products SET stock = stock - $1 WHERE id = $2', [quantity, product.id]);
    }

    await client.query('COMMIT');

    for (const { product, quantity } of lineItems) {
      const stockResult = await pool.query('SELECT stock, price FROM products WHERE id = $1', [product.id]);
      const updated = stockResult.rows[0];
      broadcast('product:updated', {
        id: product.id,
        stock: updated.stock,
        price: updated.price,
        name: product.name,
      });
    }
    broadcast('order:created', {
      id: order.id,
      total: order.total,
      status: order.status,
      userId: req.user.id,
    });

    res.status(201).json({ order, items: lineItems.map(({ product, quantity }) => ({
      productId: product.id, name: product.name, quantity, price: product.price,
    })) });
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.status) {
      return res.status(err.status).json({ error: err.message });
    }
    console.error('Checkout error:', err);
    res.status(500).json({ error: 'Something went wrong while processing your order.' });
  } finally {
    client.release();
  }
});

// GET /api/orders - order history for the logged-in user
router.get('/', requireAuth, async (req, res) => {
  try {
    const ordersResult = await pool.query(
      'SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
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

    const withItems = orders.map((o) => ({ ...o, items: itemsByOrder[o.id] || [] }));
    res.json({ orders: withItems });
  } catch (err) {
    console.error('Order history error:', err);
    res.status(500).json({ error: 'Could not load your orders.' });
  }
});

// GET /api/orders/:id - single order detail (only if it belongs to the user)
router.get('/:id', requireAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid order id.' });

    const orderResult = await pool.query('SELECT * FROM orders WHERE id = $1 AND user_id = $2', [id, req.user.id]);
    const order = orderResult.rows[0];
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const itemsResult = await pool.query('SELECT * FROM order_items WHERE order_id = $1', [id]);
    res.json({ order: { ...order, items: itemsResult.rows } });
  } catch (err) {
    console.error('Order detail error:', err);
    res.status(500).json({ error: 'Could not load this order.' });
  }
});

module.exports = router;
