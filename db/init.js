// Initializes the database: creates tables if they don't exist yet, and
// seeds sample products only if the products table is currently empty.
// Safe to run on every deploy/restart (e.g. as a Docker entrypoint step) —
// it will never drop or overwrite existing data.
//
// Usage: npm run db:init

const fs = require('fs');
const path = require('path');
const pool = require('./pool');

async function init() {
  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');

  console.log('Ensuring database tables exist...');
  await pool.query(schemaSql);
  console.log('Tables ready.');

  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM products');
  if (rows[0].count > 0) {
    console.log(`Products table already has ${rows[0].count} rows — skipping seed.`);
    return;
  }

  console.log('Products table is empty — seeding sample products...');
  const seedSql = fs.readFileSync(path.join(__dirname, 'seed_products.sql'), 'utf8');
  await pool.query(seedSql);
  console.log('Seeded sample products.');
}

init()
  .then(() => {
    console.log('Database initialization complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err.message);
    process.exit(1);
  });
