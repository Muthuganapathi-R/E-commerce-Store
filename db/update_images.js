// Updates product image_url values to category-relevant photos (by product name).
// Run this if your database was seeded before the image refresh.
//
// Usage: npm run db:update-images

const fs = require('fs');
const path = require('path');
const pool = require('./pool');

async function updateImages() {
  const sql = fs.readFileSync(path.join(__dirname, 'update_product_images.sql'), 'utf8');
  console.log('Updating product images…');
  await pool.query(sql);
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM products WHERE image_url LIKE $1', ['%unsplash.com%']);
  console.log(`${rows[0].count} product(s) now use Unsplash catalog images.`);
}

updateImages()
  .then(() => {
    console.log('Image update complete.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Failed to update images:', err.message);
    process.exit(1);
  });
