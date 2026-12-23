'use strict';

const config = require('../config');
const { ensureContext, assignRole } = require('../lib/auth');
const { getEmailSettings } = require('../lib/mailer');
const { ensureCourseAnimations } = require('../lib/courseAnimations');
const { buildPostgresDumpSql, copySqliteToPostgres } = require('../db/postgresMigrator');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

async function handleAdminRoutes(req, res, pathname, urlObj, { db, user }) {
  if (!pathname.startsWith('/api/admin')) return false;
  if (!user) {
    sendError(res, 401, 'Authentication required.');
    return true;
  }
  if (!user.isManager) {
    sendError(res, 403, 'Site Manager privileges required.');
    return true;
  }

  if (req.method === 'GET' && pathname === '/api/admin/overview') {
    const counts = {
      users: db.prepare('SELECT COUNT(*) AS c FROM mdl_user').get().c,
      courses: db.prepare('SELECT COUNT(*) AS c FROM mdl_course').get().c,
      categories: db.prepare('SELECT COUNT(*) AS c FROM mdl_course_categories').get().c,
      enrolments: db.prepare('SELECT COUNT(*) AS c FROM mdl_user_enrolments').get().c,
      activities: db.prepare('SELECT COUNT(*) AS c FROM mdl_course_modules').get().c,
      submissions: db.prepare('SELECT COUNT(*) AS c FROM mdl_assign_submission').get().c,
      quizAttempts: db.prepare('SELECT COUNT(*) AS c FROM mdl_quiz_attempts').get().c
    };

    const users = db.prepare(`
      SELECT u.id, u.username, u.email, u.firstname, u.lastname, u.department,
             u.avatar_color, u.last_login, u.created_at,
             (SELECT GROUP_CONCAT(DISTINCT r.shortname)
              FROM mdl_role_assignments ra
              JOIN mdl_role r ON r.id = ra.roleid
              WHERE ra.userid = u.id) AS assigned_roles
      FROM mdl_user u
      ORDER BY u.id ASC
    `).all().map((u) => ({ ...u }));

    const categories = db.prepare(`
      SELECT c.*, COUNT(co.id) AS course_count
      FROM mdl_course_categories c
      LEFT JOIN mdl_course co ON co.category = c.id
      GROUP BY c.id
      ORDER BY c.sortorder, c.id
    `).all().map((c) => ({ ...c }));

    return sendJson(res, 200, { counts, users, categories });
  }

  if (req.method === 'POST' && pathname === '/api/admin/categories') {
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const idnumber = String(body.idnumber || '').trim().toUpperCase();
    const description = String(body.description || '').trim();

    if (!name || !idnumber) {
      return sendError(res, 400, 'Category name and idnumber are required.');
    }
    const maxSort = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_categories').get();
    const ins = db.prepare(`
      INSERT INTO mdl_course_categories (name, idnumber, description, parent, sortorder, icon, visible)
      VALUES (?, ?, ?, 0, ?, 'book', 1)
    `).run(name, idnumber, description, Number(maxSort.m) + 1);
    const catId = Number(ins.lastInsertRowid);
    const sysCtx = ensureContext(db, config.CONTEXT_LEVELS.SYSTEM, 0);
    ensureContext(db, config.CONTEXT_LEVELS.CATEGORY, catId, sysCtx.path);

    return sendJson(res, 201, { id: catId, name, idnumber });
  }

  const userRoleMatch = pathname.match(/^\/api\/admin\/users\/(\d+)\/role$/);
  if (req.method === 'POST' && userRoleMatch) {
    const targetUserId = Number(userRoleMatch[1]);
    const body = await readJsonBody(req);
    const roleShortname = String(body.role || '');
    if (![config.ROLES.MANAGER, config.ROLES.TEACHER, config.ROLES.STUDENT].includes(roleShortname)) {
      return sendError(res, 400, 'Invalid role shortname.');
    }
    const sysCtx = ensureContext(db, config.CONTEXT_LEVELS.SYSTEM, 0);
    assignRole(db, targetUserId, roleShortname, sysCtx.id);
    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'GET' && pathname === '/api/admin/db-inspector') {
    const selectedTable = urlObj.searchParams.get('table') || 'mdl_course';
    const tables = db.prepare(`
      SELECT name FROM sqlite_master
      WHERE type = 'table' AND name LIKE 'mdl_%'
      ORDER BY name ASC
    `).all().map((t) => {
      const cnt = db.prepare(`SELECT COUNT(*) AS c FROM "${t.name}"`).get().c;
      return { name: t.name, rowCount: cnt };
    });

    const allowed = tables.some((t) => t.name === selectedTable);
    let previewRows = [];
    let columns = [];
    if (allowed) {
      const pragmaCols = db.prepare(`PRAGMA table_info("${selectedTable}")`).all();
      columns = pragmaCols.map((c) => ({ name: c.name, type: c.type, pk: Boolean(c.pk) }));
      previewRows = db.prepare(`SELECT * FROM "${selectedTable}" LIMIT 25`).all().map((r) => {
        const clean = { ...r };
        if ('password_hash' in clean) clean.password_hash = '***redacted***';
        if ('smtp_pass' in clean && clean.smtp_pass) clean.smtp_pass = '***redacted***';
        if ('anthropic_api_key' in clean && clean.anthropic_api_key) clean.anthropic_api_key = '***redacted***';
        if ('ig_access_token' in clean && clean.ig_access_token) clean.ig_access_token = '***redacted***';
        return clean;
      });
    }

    return sendJson(res, 200, {
      engine: 'Node.js Built-in SQLite (node:sqlite)',
      dbPath: config.DB_PATH,
      tables,
      selectedTable: allowed ? selectedTable : null,
      columns,
      rows: previewRows
    });
  }

  if (req.method === 'GET' && pathname === '/api/admin/inquiries') {
    const inquiries = db.prepare(`
      SELECT * FROM mdl_client_inquiries
      ORDER BY created_at DESC
      LIMIT 50
    `).all().map((r) => ({ ...r }));

    const outbox = db.prepare(`
      SELECT * FROM mdl_outbox_emails
      ORDER BY created_at DESC
      LIMIT 50
    `).all().map((r) => ({ ...r }));

    const s = getEmailSettings(db);
    return sendJson(res, 200, {
      inquiries,
      outbox,
      emailSettings: {
        admin_email: s.admin_email,
        smtp_host: s.smtp_host,
        smtp_port: s.smtp_port,
        smtp_secure: s.smtp_secure,
        smtp_user: s.smtp_user,
        from_email: s.from_email,
        hasSmtpPass: Boolean(s.smtp_pass)
      }
    });
  }

  if (req.method === 'POST' && pathname === '/api/admin/email-settings') {
    const body = await readJsonBody(req);
    const existing = db.prepare('SELECT * FROM mdl_email_settings WHERE id = 1').get();
    const adminEmail = String(body.admin_email || existing?.admin_email || 'admin@vyom.edu').trim();
    const smtpHost = String(body.smtp_host !== undefined ? body.smtp_host : (existing?.smtp_host || '')).trim();
    const smtpPort = Math.max(1, Number(body.smtp_port || existing?.smtp_port || 587));
    const smtpSecure = body.smtp_secure ? 1 : 0;
    const smtpUser = String(body.smtp_user !== undefined ? body.smtp_user : (existing?.smtp_user || '')).trim();
    const smtpPass = body.smtp_pass ? String(body.smtp_pass) : (existing?.smtp_pass || '');
    const fromEmail = String(body.from_email || existing?.from_email || 'noreply@vyom.edu').trim();

    db.prepare(`
      INSERT INTO mdl_email_settings (id, admin_email, smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, from_email, updated_at)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        admin_email = excluded.admin_email,
        smtp_host = excluded.smtp_host,
        smtp_port = excluded.smtp_port,
        smtp_secure = excluded.smtp_secure,
        smtp_user = excluded.smtp_user,
        smtp_pass = excluded.smtp_pass,
        from_email = excluded.from_email,
        updated_at = excluded.updated_at
    `).run(adminEmail, smtpHost, smtpPort, smtpSecure, smtpUser, smtpPass, fromEmail, Date.now());

    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/admin/populate-animations') {
    const body = await readJsonBody(req).catch(() => ({}));
    const stats = ensureCourseAnimations(db, { overwrite: Boolean(body.overwrite) });
    return sendJson(res, 200, { ok: true, ...stats });
  }

  if (req.method === 'GET' && pathname === '/api/admin/export-postgres.sql') {
    const dump = buildPostgresDumpSql(db);
    res.writeHead(200, {
      'Content-Type': 'application/sql; charset=utf-8',
      'Content-Disposition': 'attachment; filename="vyom-lms-postgres.sql"'
    });
    res.end(dump.sql);
    return true;
  }

  if (req.method === 'POST' && pathname === '/api/admin/migrate-postgres') {
    const body = await readJsonBody(req);
    try {
      const stats = await copySqliteToPostgres(db, body.databaseUrl || process.env.DATABASE_URL);
      return sendJson(res, 200, { ok: true, ...stats });
    } catch (err) {
      return sendError(res, 400, err.message);
    }
  }

  return false;
}

module.exports = {
  handleAdminRoutes
};
