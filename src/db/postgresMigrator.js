'use strict';

const { Client } = require('pg');

function mapSqliteTypeToPg(sqliteType, isPk) {
  if (isPk) return 'SERIAL PRIMARY KEY';
  const t = String(sqliteType || 'TEXT').toUpperCase();
  if (t.includes('INT')) return 'BIGINT';
  if (t.includes('REAL') || t.includes('FLOAT') || t.includes('DOUBLE')) return 'DOUBLE PRECISION';
  return 'TEXT';
}

function sqlLiteralPg(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : 'NULL';
  return `'${String(val).replace(/'/g, "''")}'`;
}

/**
 * Generates PostgreSQL-compatible DDL & full INSERT script from the active SQLite DB.
 */
function buildPostgresDumpSql(db) {
  const tables = db.prepare(`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name LIKE 'mdl_%'
    ORDER BY name ASC
  `).all().map((t) => t.name);

  const lines = [
    '-- VYOM Infinite Learning Universe — PostgreSQL Migration Export',
    `-- Generated at ${new Date().toISOString()}`,
    'BEGIN;',
    ''
  ];

  for (const tbl of tables) {
    const cols = db.prepare(`PRAGMA table_info("${tbl}")`).all();
    const colDefs = cols.map((c) => {
      const isPk = c.pk === 1 && String(c.type || '').toUpperCase().includes('INT');
      const pgType = mapSqliteTypeToPg(c.type, isPk);
      const notNull = !isPk && c.notnull ? ' NOT NULL' : '';
      return `  "${c.name}" ${pgType}${notNull}`;
    });
    lines.push(`CREATE TABLE IF NOT EXISTS "${tbl}" (\n${colDefs.join(',\n')}\n);`);

    const rows = db.prepare(`SELECT * FROM "${tbl}"`).all();
    if (rows.length > 0) {
      const colNames = cols.map((c) => `"${c.name}"`).join(', ');
      for (const r of rows) {
        const vals = cols.map((c) => sqlLiteralPg(r[c.name])).join(', ');
        lines.push(`INSERT INTO "${tbl}" (${colNames}) VALUES (${vals}) ON CONFLICT DO NOTHING;`);
      }
      const pkCol = cols.find((c) => c.pk === 1 && String(c.type || '').toUpperCase().includes('INT'));
      if (pkCol) {
        lines.push(
          `SELECT setval(pg_get_serial_sequence('"${tbl}"', '${pkCol.name}'), COALESCE((SELECT MAX("${pkCol.name}") FROM "${tbl}"), 1), true);`
        );
      }
    }
    lines.push('');
  }

  lines.push('COMMIT;');
  return { tableCount: tables.length, sql: lines.join('\n') };
}

/**
 * Connects directly to a PostgreSQL database (Supabase, Neon, Render, Aiven) and copies
 * schema + all rows from SQLite into PostgreSQL idempotently.
 */
async function copySqliteToPostgres(db, databaseUrl) {
  const connStr = String(databaseUrl || process.env.DATABASE_URL || '').trim();
  if (!connStr) {
    throw new Error('PostgreSQL connection string (DATABASE_URL) is required.');
  }

  const tables = db.prepare(`
    SELECT name FROM sqlite_master
    WHERE type = 'table' AND name LIKE 'mdl_%'
    ORDER BY name ASC
  `).all().map((t) => t.name);

  const needsSsl = !/(localhost|127\.0\.0\.1)/i.test(connStr);
  const client = new Client({
    connectionString: connStr,
    ssl: needsSsl ? { rejectUnauthorized: false } : false
  });

  await client.connect();
  let totalRows = 0;

  try {
    await client.query('BEGIN');
    for (const tbl of tables) {
      const cols = db.prepare(`PRAGMA table_info("${tbl}")`).all();
      const colDefs = cols.map((c) => {
        const isPk = c.pk === 1 && String(c.type || '').toUpperCase().includes('INT');
        const pgType = mapSqliteTypeToPg(c.type, isPk);
        const notNull = !isPk && c.notnull ? ' NOT NULL' : '';
        return `"${c.name}" ${pgType}${notNull}`;
      });
      await client.query(`CREATE TABLE IF NOT EXISTS "${tbl}" (${colDefs.join(', ')});`);

      const rows = db.prepare(`SELECT * FROM "${tbl}"`).all();
      if (rows.length > 0) {
        const colNames = cols.map((c) => `"${c.name}"`).join(', ');
        const placeholders = cols.map((_, idx) => `$${idx + 1}`).join(', ');
        const insertSql = `INSERT INTO "${tbl}" (${colNames}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;
        for (const r of rows) {
          const vals = cols.map((c) => (r[c.name] === undefined ? null : r[c.name]));
          await client.query(insertSql, vals);
          totalRows++;
        }
        const pkCol = cols.find((c) => c.pk === 1 && String(c.type || '').toUpperCase().includes('INT'));
        if (pkCol) {
          await client.query(
            `SELECT setval(pg_get_serial_sequence('"${tbl}"', '${pkCol.name}'), COALESCE((SELECT MAX("${pkCol.name}") FROM "${tbl}"), 1), true)`
          );
        }
      }
    }
    await client.query('COMMIT');
    return { tablesMigrated: tables.length, rowsCopied: totalRows };
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch {}
    throw err;
  } finally {
    await client.end();
  }
}

module.exports = {
  buildPostgresDumpSql,
  copySqliteToPostgres
};
