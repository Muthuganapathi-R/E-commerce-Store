// DESTRUCTIVE: drops and recreates every table, then reseeds sample
// products. Use this in local development when you want a clean slate.
// NEVER run this against a production database you care about.
//
// Usage: npm run db:reset

const fs = require('fs');
const path = require('path');
const readline = require('readline');
const pool = require('./pool');

async function reset() {
  const resetSql = fs.readFileSync(path.join(__dirname, 'reset.sql'), 'utf8');
  console.log('Dropping and recreating all tables, then seeding sample data...');
  await pool.query(resetSql);
  console.log('Database reset complete.');
}

function confirm() {
  if (process.env.CONFIRM_RESET === 'true') return Promise.resolve(true);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question('This will DELETE all existing data. Type "yes" to continue: ', (answer) => {
      rl.close();
      resolve(answer.trim().toLowerCase() === 'yes');
    });
  });
}

confirm()
  .then((ok) => {
    if (!ok) {
      console.log('Cancelled.');
      process.exit(0);
    }
    return reset();
  })
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Failed to reset database:', err.message);
    process.exit(1);
  });
