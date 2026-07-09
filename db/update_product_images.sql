-- Updates seeded product images to category-relevant Unsplash photos.
-- Safe to run on an existing database (matches products by name).

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=600&fit=crop'
WHERE name = 'Everyday Canvas Backpack';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&h=600&fit=crop'
WHERE name = 'Ceramic Pour-Over Coffee Set';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&h=600&fit=crop'
WHERE name = 'Wireless Mechanical Keyboard';

UPDATE products SET image_url = '/img1.png'
WHERE name = 'Merino Wool Beanie';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&h=600&fit=crop'
WHERE name = 'Stainless Steel Water Bottle';

UPDATE products SET image_url = '/Lamp.png'
WHERE name = 'Minimalist Desk Lamp';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop'
WHERE name = 'Trail Running Shoes';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&fit=crop'
WHERE name = 'Bluetooth Portable Speaker';

UPDATE products SET image_url = '/Notebook_Cover.png'
WHERE name = 'Leather Notebook Cover';

UPDATE products SET image_url = '/Iron_Skillet.png'
WHERE name = 'Cast Iron Skillet';

UPDATE products SET image_url = '/glass.png'
WHERE name = 'Sunglasses - Polarized';

UPDATE products SET image_url = 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=600&h=600&fit=crop'
WHERE name = 'Yoga Mat - Non Slip';
