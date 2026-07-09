require('dotenv').config();
const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const pool = require('./db/pool');
const realtime = require('./realtime/hub');
const authRoutes = require('./routes/auth');
const productRoutes = require('./routes/products');
const orderRoutes = require('./routes/orders');
const adminRoutes = require('./routes/admin');

const app = express();
const PORT = process.env.PORT || 3000;
const isProd = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin: allowedOrigins.length ? allowedOrigins : true,
  credentials: true,
}));

app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', database: 'connected', realtime: 'websocket' });
  } catch (err) {
    res.status(503).json({ status: 'degraded', database: 'unreachable', error: err.message });
  }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));

app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: isProd ? 'Something went wrong on our end.' : err.message });
});

async function start() {
  try {
    await pool.query('SELECT 1');
    console.log('Database connection OK.');
  } catch (err) {
    console.error('\n✗ Could not connect to PostgreSQL.');
    console.error(`  ${err.message}`);
    console.error('  Check your DATABASE_URL / PGHOST/PGUSER/PGPASSWORD/PGDATABASE env vars,');
    console.error('  and make sure you have run: npm run db:init\n');
    process.exit(1);
  }

  const server = http.createServer(app);
  realtime.init(server);

  server.listen(PORT, () => {
    console.log(`Fieldstone store running on port ${PORT} (${isProd ? 'production' : 'development'})`);
    console.log(`Realtime WebSocket: ws://localhost:${PORT}/ws`);
  });
}

start();
