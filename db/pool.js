const { Pool } = require('pg');
require('dotenv').config();

// Uses DATABASE_URL if provided, otherwise falls back to individual PG* env vars
// (all of which are also picked up automatically by `pg`, but we set them
// explicitly here so the app fails fast with a clear config if missing).
// Most hosted Postgres providers (Render, Supabase, Neon, Heroku, RDS) require
// SSL and use certificates that aren't in Node's default CA bundle. Set
// PGSSL=true (or DATABASE_URL containing `sslmode=require`) to enable it.
// rejectUnauthorized:false is the standard escape hatch these providers
// document for their managed certs; set PGSSL_STRICT=true if you have the
// real CA cert configured and want full verification instead.
const wantsSsl = process.env.PGSSL === 'true' || /sslmode=require/.test(process.env.DATABASE_URL || '');
const ssl = wantsSsl ? { rejectUnauthorized: process.env.PGSSL_STRICT === 'true' } : false;

const connectionConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL, ssl }
  : {
      host: process.env.PGHOST || 'localhost',
      port: process.env.PGPORT || 5432,
      database: process.env.PGDATABASE || 'ecommerce',
      user: process.env.PGUSER || 'postgres',
      password: process.env.PGPASSWORD || 'postgres',
      ssl,
    };

const pool = new Pool(connectionConfig);

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = pool;
