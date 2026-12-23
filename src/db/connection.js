'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const config = require('../config');

let dbInstance = null;

/**
 * Open or return the singleton SQLite database connection.
 * Supports ':memory:' or a custom file path for tests.
 */
function getDb(dbPath = config.DB_PATH) {
  if (dbInstance) {
    return dbInstance;
  }

  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  dbInstance = db;
  return dbInstance;
}

/**
 * Close and reset the singleton connection (useful for isolated tests).
 */
function closeDb() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

/**
 * Execute a callback inside an atomic SQLite transaction.
 */
function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE;');
  try {
    const result = fn();
    db.exec('COMMIT;');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK;');
    } catch (_) {
      // Ignore rollback errors if connection already rolled back
    }
    throw err;
  }
}

module.exports = {
  getDb,
  closeDb,
  withTransaction
};
