'use strict';

const config = require('../config');
const { hashPassword, verifyPassword, createSession, deleteSession } = require('../lib/auth');
const { readJsonBody, sendJson, sendError, setSessionCookie, clearSessionCookie } = require('../lib/http');

const DEMO_ACCOUNTS = [
  {
    username: 'alex.student',
    label: 'Alex Rivera',
    role: 'Learner & Tutor',
    hint: 'Learn across all domains & create your own courses'
  },
  {
    username: 'dr.sarah',
    label: 'Dr. Sarah Chen',
    role: 'Professor',
    hint: 'University lectures, video rendering & research grading'
  },
  {
    username: 'consultant.raj',
    label: 'Rajesh Mehta',
    role: 'Consultant',
    hint: '1-on-1 executive coaching, live classes & Instagram marketing'
  },
  {
    username: 'admin',
    label: 'Site Administrator',
    role: 'Manager',
    hint: 'Full platform governance & SQLite DB inspector'
  }
];

async function handleAuthRoutes(req, res, pathname, { db, user, sessionId }) {
  if (req.method === 'GET' && pathname === '/api/auth/me') {
    if (!user) return sendJson(res, 200, { user: null });
    return sendJson(res, 200, { user });
  }

  if (req.method === 'GET' && pathname === '/api/auth/demo-accounts') {
    return sendJson(res, 200, { accounts: DEMO_ACCOUNTS });
  }

  if (req.method === 'POST' && pathname === '/api/auth/login') {
    const body = await readJsonBody(req);
    const identifier = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');

    if (!identifier || !password) {
      return sendError(res, 400, 'Username/email and password are required.');
    }

    const found = db.prepare(`
      SELECT * FROM mdl_user
      WHERE lower(username) = ? OR lower(email) = ?
      LIMIT 1
    `).get(identifier, identifier);

    if (!found || found.suspended || !verifyPassword(password, found.password_hash)) {
      return sendError(res, 401, 'Invalid username or password.');
    }

    const session = createSession(db, found.id);
    setSessionCookie(res, config.SESSION_COOKIE_NAME, session.id, config.SESSION_TTL_MS);

    const { password_hash, ...safeUser } = found;
    return sendJson(res, 200, { user: safeUser });
  }

  if (req.method === 'POST' && pathname === '/api/auth/demo-login') {
    const body = await readJsonBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    if (!DEMO_ACCOUNTS.some((a) => a.username === username)) {
      return sendError(res, 400, 'Unknown demo account.');
    }
    const found = db.prepare('SELECT * FROM mdl_user WHERE lower(username) = ?').get(username);
    if (!found) return sendError(res, 404, 'Demo user missing.');
    const session = createSession(db, found.id);
    setSessionCookie(res, config.SESSION_COOKIE_NAME, session.id, config.SESSION_TTL_MS);
    const { password_hash, ...safeUser } = found;
    return sendJson(res, 200, { user: safeUser });
  }

  if (req.method === 'POST' && pathname === '/api/auth/register') {
    const body = await readJsonBody(req);
    const username = String(body.username || '').trim().toLowerCase();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const firstname = String(body.firstname || '').trim();
    const lastname = String(body.lastname || '').trim();
    const department = String(body.department || 'General Studies').trim();
    const allowedPersonas = ['consultant', 'professor', 'tutor', 'learner'];
    const persona = allowedPersonas.includes(body.persona) ? body.persona : 'learner';
    const headline = String(body.headline || '').trim();

    if (!username || !email || !password || !firstname || !lastname) {
      return sendError(res, 400, 'All registration fields are required.');
    }
    if (password.length < 6) {
      return sendError(res, 400, 'Password must be at least 6 characters.');
    }

    const dup = db.prepare(
      'SELECT id FROM mdl_user WHERE lower(username) = ? OR lower(email) = ?'
    ).get(username, email);
    if (dup) {
      return sendError(res, 409, 'Username or email is already registered.');
    }

    const now = Date.now();
    const colors = ['#0f6cbf', '#6f42c1', '#198754', '#0b7a75', '#d9534f', '#fd7e14'];
    const color = colors[Math.floor(Math.random() * colors.length)];

    const result = db.prepare(`
      INSERT INTO mdl_user (username, email, password_hash, firstname, lastname, department, persona, headline, avatar_color, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(username, email, hashPassword(password), firstname, lastname, department, persona, headline, color, now);

    const newUserId = Number(result.lastInsertRowid);
    const session = createSession(db, newUserId);
    setSessionCookie(res, config.SESSION_COOKIE_NAME, session.id, config.SESSION_TTL_MS);

    return sendJson(res, 201, {
      user: {
        id: newUserId,
        username,
        email,
        firstname,
        lastname,
        department,
        persona,
        headline,
        avatar_color: color
      }
    });
  }

  if (req.method === 'POST' && pathname === '/api/auth/persona') {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const body = await readJsonBody(req);
    const allowed = ['consultant', 'professor', 'tutor', 'learner'];
    const persona = allowed.includes(body.persona) ? body.persona : user.persona;
    const headline = body.headline !== undefined ? String(body.headline).trim() : user.headline;
    db.prepare('UPDATE mdl_user SET persona = ?, headline = ? WHERE id = ?').run(persona, headline, user.id);
    return sendJson(res, 200, { ok: true, persona, headline });
  }

  if (req.method === 'POST' && pathname === '/api/auth/logout') {
    deleteSession(db, sessionId);
    clearSessionCookie(res, config.SESSION_COOKIE_NAME);
    return sendJson(res, 200, { ok: true });
  }

  return false;
}

module.exports = {
  handleAuthRoutes
};
