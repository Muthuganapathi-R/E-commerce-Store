# Fieldstone — Real-Time E-Commerce Store

A full-stack online store with **live inventory updates**, product catalog management, shopping cart, secure checkout, order history, and an admin dashboard. When someone checks out or an admin edits a product, every open browser tab updates instantly via WebSockets.

- **Frontend:** plain HTML, CSS, JavaScript (no framework/build step)
- **Backend:** Express.js (Node.js) + WebSocket (`ws`)
- **Database:** PostgreSQL
- **Realtime:** WebSocket hub at `/ws` — stock, prices, and catalog changes push to all clients

---

## Features

| Feature             | Description                                                                                        |
| ------------------- | -------------------------------------------------------------------------------------------------- |
| **Live catalog**    | Product stock and prices update in real time across shop, product detail, and cart pages           |
| **Product images**  | Each seeded product uses a category-relevant Unsplash photo (backpack, coffee set, keyboard, etc.) |
| **Shopping cart**   | Client-side cart in `localStorage`; prices sync live when the catalog changes                      |
| **Checkout**        | Transaction-safe orders with row-level locking — prevents overselling the last item                |
| **Auth**            | Email + bcrypt password, JWT in httpOnly cookie                                                    |
| **Order history**   | Logged-in users see past orders with line items                                                    |
| **Admin dashboard** | `/admin/` — manage products, view all orders, update fulfillment status                            |
| **Health check**    | `GET /api/health` verifies Postgres connectivity                                                   |

---

## Project structure

```
ecommerce-store/
├── server.js                  # Express + HTTP server + WebSocket init
├── realtime/
│   └── hub.js                 # WebSocket broadcast hub
├── Dockerfile
├── docker-compose.yml
├── render.yaml
├── Procfile
├── db/
│   ├── schema.sql
│   ├── seed_products.sql      # Sample products + Unsplash images
│   ├── update_product_images.sql
│   ├── init.js
│   ├── update_images.js       # Refresh images on existing DBs
│   ├── reset.sql / reset.js
│   └── pool.js
├── middleware/
│   ├── auth.js
│   └── admin.js
├── routes/
│   ├── auth.js
│   ├── products.js
│   ├── orders.js              # Broadcasts stock changes after checkout
│   └── admin.js               # Broadcasts catalog + order updates
└── public/
    ├── index.html             # Shop (live product grid)
    ├── product.html             # Product detail (live stock/price)
    ├── cart.html / checkout.html / orders.html
    ├── login.html / register.html
    ├── css/style.css
    ├── js/
    │   ├── common.js          # API helper, cart, auth nav
    │   └── realtime.js        # WebSocket client + live badge
    └── admin/                 # Admin dashboard (separate UI)
        ├── index.html
        ├── css/admin.css
        └── js/admin.js
```

---

## Quick start (Docker)

Requires Docker + Docker Compose.

```bash
cd ecommerce-store
docker compose up --build
```

Open **http://localhost:3000**

- Storefront: http://localhost:3000
- Admin: http://localhost:3000/admin/
- WebSocket: `ws://localhost:3000/ws`

Data persists in a Docker volume (`docker compose down` keeps it; `docker compose down -v` wipes it).

---

## Local setup (without Docker)

### Prerequisites

- Node.js 18+
- PostgreSQL

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment

```bash
cp .env.example .env
```

Edit `.env`:

| Variable                                                 | Purpose                                             |
| -------------------------------------------------------- | --------------------------------------------------- |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Postgres connection (or use `DATABASE_URL`)         |
| `JWT_SECRET`                                             | Random string for session signing                   |
| `ADMIN_EMAILS`                                           | Comma-separated emails allowed into `/admin/`       |
| `COOKIE_SECURE`                                          | `false` for local HTTP, `true` for HTTPS production |

Create the database if needed:

```bash
createdb ecommerce
```

### 3. Initialize the database

```bash
npm run db:init
```

Creates tables and seeds 12 sample products (only if the products table is empty).

**Already seeded with old placeholder images?** Run:

```bash
npm run db:update-images
```

### 4. Start the server

```bash
npm run dev    # development (auto-restart)
npm start      # production
```

Open **http://localhost:3000**

---

## Admin dashboard

1. Set `ADMIN_EMAILS=you@example.com` in `.env`
2. Register at `/register.html` with that email
3. Go to **http://localhost:3000/admin/**

Admin can:

- View store stats (products, orders, revenue, low stock)
- Add, edit, and delete products
- View all customer orders and change status (`pending` → `processing` → `shipped` → `delivered`)

All admin changes broadcast instantly to the storefront.

---

## Real-time updates

The store uses a WebSocket connection (`/ws`) to push events:

| Event             | Trigger               | Storefront effect                         |
| ----------------- | --------------------- | ----------------------------------------- |
| `product:updated` | Checkout, admin edit  | Stock/price refresh on shop, detail, cart |
| `product:created` | Admin adds product    | Shop grid reloads (when unfiltered)       |
| `product:deleted` | Admin removes product | Card removed from shop grid               |
| `order:created`   | Customer checkout     | Admin dashboard toast + stats refresh     |
| `order:updated`   | Admin status change   | Admin orders panel refresh                |

A **Live** badge in the header shows connection status. Open two browser windows — place an order in one and watch stock drop in the other without refreshing.

---

## Product images

Each product uses an Unsplash photo matched to its name:

| Product                      | Image subject       |
| ---------------------------- | ------------------- |
| Everyday Canvas Backpack     | Canvas backpack     |
| Ceramic Pour-Over Coffee Set | Pour-over coffee    |
| Wireless Mechanical Keyboard | Mechanical keyboard |
| Merino Wool Beanie           | Wool beanie         |
| Stainless Steel Water Bottle | Insulated bottle    |
| Minimalist Desk Lamp         | Desk lamp           |
| Trail Running Shoes          | Running shoes       |
| Bluetooth Portable Speaker   | Portable speaker    |
| Leather Notebook Cover       | Leather journal     |
| Cast Iron Skillet            | Cast iron pan       |
| Sunglasses - Polarized       | Sunglasses          |
| Yoga Mat - Non Slip          | Yoga mat            |

Replace `image_url` values in the admin dashboard or seed SQL with your own hosted images for production.

---

## Deploy to the cloud

Single Node process + Postgres + WebSocket support. Works on Render, Railway, Heroku, Fly.io, Docker hosts, etc.

### Render

Push to GitHub, then **New → Blueprint** and point at the repo (`render.yaml` provisions web service + Postgres).

### Railway / Heroku

Uses the `Procfile`:

```
release: node db/init.js
web: node server.js
```

Add a Postgres plugin and set:

```
NODE_ENV=production
PGSSL=true
JWT_SECRET=<random>
COOKIE_SECURE=true
ADMIN_EMAILS=you@example.com
```

### Production env vars

| Variable                | Required               | Notes                                 |
| ----------------------- | ---------------------- | ------------------------------------- |
| `DATABASE_URL` or `PG*` | Yes                    | Postgres connection                   |
| `PGSSL=true`            | Yes (managed Postgres) | SSL for cloud databases               |
| `JWT_SECRET`            | Yes                    | Long random string                    |
| `NODE_ENV=production`   | Yes                    | Production error handling             |
| `COOKIE_SECURE=true`    | Yes (HTTPS only)       | Required for login cookies over HTTPS |
| `ADMIN_EMAILS`          | Recommended            | Who can access `/admin/`              |
| `CORS_ORIGIN`           | If split frontend      | Comma-separated allowed origins       |

**WebSocket note:** Most PaaS providers (Render, Railway, Fly.io) support WebSockets on the same port as HTTP. No extra configuration needed for this project.

---

## API overview

### Public

| Method | Path                       | Description                          |
| ------ | -------------------------- | ------------------------------------ |
| GET    | `/api/products`            | List products (`?category=&search=`) |
| GET    | `/api/products/:id`        | Product detail                       |
| GET    | `/api/products/categories` | Category list                        |
| POST   | `/api/auth/register`       | Create account                       |
| POST   | `/api/auth/login`          | Log in                               |
| POST   | `/api/auth/logout`         | Log out                              |
| GET    | `/api/auth/me`             | Current user                         |
| POST   | `/api/orders`              | Place order (auth required)          |
| GET    | `/api/orders`              | Order history (auth required)        |
| GET    | `/api/health`              | Health + DB status                   |

### Admin (auth + `ADMIN_EMAILS` required)

| Method     | Path                           | Description             |
| ---------- | ------------------------------ | ----------------------- |
| GET        | `/api/admin/stats`             | Dashboard metrics       |
| GET/POST   | `/api/admin/products`          | List / create products  |
| PUT/DELETE | `/api/admin/products/:id`      | Update / delete product |
| GET        | `/api/admin/orders`            | All orders              |
| PATCH      | `/api/admin/orders/:id/status` | Update order status     |

### WebSocket

Connect to `ws://<host>/ws` (or `wss://` in production). Messages are JSON:

```json
{
  "type": "product:updated",
  "payload": { "id": 1, "stock": 34, "price": "49.99" },
  "ts": 1710000000000
}
```

---

## npm scripts

| Script                     | Description                          |
| -------------------------- | ------------------------------------ |
| `npm start`                | Run production server                |
| `npm run dev`              | Dev server with auto-restart         |
| `npm run db:init`          | Create tables + seed (safe to rerun) |
| `npm run db:reset`         | **Destructive** — wipe and reseed    |
| `npm run db:update-images` | Update product images on existing DB |

---

## Troubleshooting

### Products not loading

1. Run `npm run db:init`
2. Check `GET /api/health` — should return `"database": "connected"`
3. Set `PGSSL=true` for managed Postgres

### Login works but session lost immediately

- `COOKIE_SECURE=true` while testing over plain HTTP — set it to `false` locally

### Live badge shows offline / no realtime updates

- Confirm the server logs `WebSocket realtime hub ready at /ws`
- Check browser console for WebSocket errors
- Some corporate proxies block WebSockets — test on localhost first

### Old random placeholder images still showing

```bash
npm run db:update-images
```

Or reset dev data: `npm run db:reset`

### Admin access denied

- Set `ADMIN_EMAILS` in `.env` to the exact email you registered with
- Restart the server after changing `.env`

---
