const express = require('express');
const pool = require('../db/pool');

const router = express.Router();

// GET /api/products?category=&search=
router.get('/', async (req, res) => {
  try {
    const { category, search } = req.query;
    const clauses = [];
    const params = [];

    if (category) {
      params.push(category);
      clauses.push(`category = $${params.length}`);
    }
    if (search) {
      params.push(`%${search}%`);
      clauses.push(`(name ILIKE $${params.length} OR description ILIKE $${params.length})`);
    }

    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
    const result = await pool.query(
      `SELECT * FROM products ${where} ORDER BY created_at DESC`,
      params
    );
    res.json({ products: result.rows });
  } catch (err) {
    console.error('List products error:', err);
    res.status(500).json({ error: 'Could not load products.' });
  }
});

// GET /api/products/categories
router.get('/categories', async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM products WHERE category IS NOT NULL ORDER BY category'
    );
    res.json({ categories: result.rows.map((r) => r.category) });
  } catch (err) {
    console.error('List categories error:', err);
    res.status(500).json({ error: 'Could not load categories.' });
  }
});

// GET /api/products/:id
router.get('/:id', async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (Number.isNaN(id)) return res.status(400).json({ error: 'Invalid product id.' });

    const result = await pool.query('SELECT * FROM products WHERE id = $1', [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json({ product: result.rows[0] });
  } catch (err) {
    console.error('Get product error:', err);
    res.status(500).json({ error: 'Could not load this product.' });
  }
});

module.exports = router;
