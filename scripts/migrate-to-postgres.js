'use strict';

const { getDb } = require('../src/db/connection');
const { initSchema } = require('../src/db/schema');
const { seedDatabase } = require('../src/db/seed');
const { copySqliteToPostgres } = require('../src/db/postgresMigrator');

async function main() {
  const targetUrl = process.argv[2] || process.env.DATABASE_URL;
  if (!targetUrl) {
    console.error('Usage: node scripts/migrate-to-postgres.js <POSTGRES_DATABASE_URL>');
    console.error('Or set DATABASE_URL in your environment.');
    process.exit(1);
  }

  const db = getDb();
  initSchema(db);
  seedDatabase(db);

  console.log('Copying VYOM LMS SQLite database tables and rows to PostgreSQL...');
  const res = await copySqliteToPostgres(db, targetUrl);
  console.log(`Migration complete: ${res.tablesMigrated} tables verified, ${res.rowsCopied} rows copied into PostgreSQL.`);
}

main().catch((err) => {
  console.error('PostgreSQL migration failed:', err.message);
  process.exit(1);
});
