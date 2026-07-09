-- Simple E-commerce Store — DESTRUCTIVE RESET (PostgreSQL)
-- Drops and recreates every table, then reseeds sample products.
-- Only run this intentionally (npm run db:reset) — never on every deploy.

DROP TABLE IF EXISTS order_items CASCADE;
DROP TABLE IF EXISTS orders CASCADE;
DROP TABLE IF EXISTS products CASCADE;
DROP TABLE IF EXISTS users CASCADE;

CREATE TABLE users (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(120) NOT NULL,
    email          VARCHAR(180) NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE products (
    id             SERIAL PRIMARY KEY,
    name           VARCHAR(200) NOT NULL,
    description    TEXT,
    price          NUMERIC(10,2) NOT NULL CHECK (price >= 0),
    image_url      VARCHAR(500),
    category       VARCHAR(100),
    stock          INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE orders (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total          NUMERIC(10,2) NOT NULL CHECK (total >= 0),
    status         VARCHAR(30) NOT NULL DEFAULT 'pending',
    shipping_name  VARCHAR(150),
    shipping_address VARCHAR(300),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE order_items (
    id             SERIAL PRIMARY KEY,
    order_id       INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id     INTEGER NOT NULL REFERENCES products(id),
    product_name   VARCHAR(200) NOT NULL,
    quantity       INTEGER NOT NULL CHECK (quantity > 0),
    price          NUMERIC(10,2) NOT NULL CHECK (price >= 0)
);

CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_order_items_order_id ON order_items(order_id);

-- Seed data: sample products
INSERT INTO products (name, description, price, image_url, category, stock) VALUES
('Everyday Canvas Backpack', 'A durable 20L canvas backpack with padded laptop sleeve, perfect for daily commutes.', 49.99, 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?w=600&h=600&fit=crop', 'Bags', 35),
('Ceramic Pour-Over Coffee Set', 'Hand-glazed ceramic dripper and mug set for a slower morning coffee ritual.', 34.50, 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=600&h=600&fit=crop', 'Home', 20),
('Wireless Mechanical Keyboard', 'Compact 75% mechanical keyboard with hot-swappable switches and USB-C charging.', 89.00, 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600&h=600&fit=crop', 'Electronics', 15),
('Merino Wool Beanie', 'Soft, breathable merino wool beanie that keeps you warm without the itch.', 22.00, 'https://images.unsplash.com/photo-1576871337622-98d48d1eb136?w=600&h=600&fit=crop', 'Apparel', 60),
('Stainless Steel Water Bottle', 'Double-wall insulated bottle that keeps drinks cold for 24h or hot for 12h.', 18.75, 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=600&h=600&fit=crop', 'Home', 80),
('Minimalist Desk Lamp', 'Dimmable LED desk lamp with a warm-to-cool color temperature dial.', 42.30, 'https://images.unsplash.com/photo-1507473885765-e6ed257f9c23?w=600&h=600&fit=crop', 'Home', 25),
('Trail Running Shoes', 'Lightweight trail shoes with aggressive grip for mixed terrain.', 74.99, 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop', 'Apparel', 40),
('Bluetooth Portable Speaker', 'Compact speaker with 12-hour battery life and IPX6 water resistance.', 39.99, 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&fit=crop', 'Electronics', 50),
('Leather Notebook Cover', 'Refillable leather cover sized for A5 notebooks, ages beautifully over time.', 27.00, 'https://images.unsplash.com/photo-1531346870497-3d62cfcfd867?w=600&h=600&fit=crop', 'Stationery', 30),
('Cast Iron Skillet', '10-inch pre-seasoned cast iron skillet, oven safe up to 500°F.', 31.99, 'https://images.unsplash.com/photo-1585664624472-180c775a5800?w=600&h=600&fit=crop', 'Home', 18),
('Sunglasses - Polarized', 'UV400 polarized sunglasses with a lightweight acetate frame.', 24.99, 'https://images.unsplash.com/photo-1572635196233-14b1f6a2980a?w=600&h=600&fit=crop', 'Apparel', 45),
('Yoga Mat - Non Slip', 'Extra-thick 6mm eco-friendly TPE yoga mat with carry strap.', 29.50, 'https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=600&h=600&fit=crop', 'Fitness', 55);
