'use strict';

const crypto = require('node:crypto');
const config = require('../config');

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

function createSession(db, userid) {
  const now = Date.now();
  const id = crypto.randomBytes(32).toString('hex');
  const expiresAt = now + config.SESSION_TTL_MS;
  db.prepare('INSERT INTO mdl_sessions (id, userid, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(id, userid, now, expiresAt);
  db.prepare('UPDATE mdl_user SET last_login = ? WHERE id = ?').run(now, userid);
  return { id, expiresAt };
}

function getSessionUser(db, sessionId) {
  if (!sessionId) return null;
  const now = Date.now();
  const row = db.prepare(`
    SELECT u.id, u.username, u.email, u.firstname, u.lastname, u.department,
           u.institution, u.persona, u.headline, u.bio, u.avatar_color, u.suspended, u.last_login, u.created_at
    FROM mdl_sessions s
    JOIN mdl_user u ON u.id = s.userid
    WHERE s.id = ? AND s.expires_at > ? AND u.suspended = 0
  `).get(sessionId, now);
  if (!row) return null;

  const user = { ...row };
  user.systemRoles = getUserSystemRoles(db, user.id);
  user.isManager = user.systemRoles.includes(config.ROLES.MANAGER);
  user.isTeacherAnywhere = user.isManager || hasAnyCourseRole(db, user.id, config.ROLES.TEACHER);
  return user;
}

function deleteSession(db, sessionId) {
  if (!sessionId) return;
  db.prepare('DELETE FROM mdl_sessions WHERE id = ?').run(sessionId);
}

function ensureContext(db, contextlevel, instanceid, parentPath = '') {
  const existing = db.prepare(
    'SELECT id, contextlevel, instanceid, path FROM mdl_context WHERE contextlevel = ? AND instanceid = ?'
  ).get(contextlevel, instanceid);
  if (existing) return { ...existing };

  const res = db.prepare(
    'INSERT INTO mdl_context (contextlevel, instanceid, path) VALUES (?, ?, ?)'
  ).run(contextlevel, instanceid, '');
  const id = Number(res.lastInsertRowid);
  const fullPath = parentPath ? `${parentPath}/${id}` : `/${id}`;
  db.prepare('UPDATE mdl_context SET path = ? WHERE id = ?').run(fullPath, id);
  return { id, contextlevel, instanceid, path: fullPath };
}

function getRoleId(db, shortname) {
  const row = db.prepare('SELECT id FROM mdl_role WHERE shortname = ?').get(shortname);
  return row ? row.id : null;
}

function assignRole(db, userid, roleShortname, contextid) {
  const roleid = getRoleId(db, roleShortname);
  if (!roleid) throw new Error(`Unknown role: ${roleShortname}`);
  db.prepare(`
    INSERT OR IGNORE INTO mdl_role_assignments (roleid, contextid, userid, timemodified)
    VALUES (?, ?, ?, ?)
  `).run(roleid, contextid, userid, Date.now());
}

function getUserSystemRoles(db, userid) {
  const rows = db.prepare(`
    SELECT r.shortname
    FROM mdl_role_assignments ra
    JOIN mdl_role r ON r.id = ra.roleid
    JOIN mdl_context ctx ON ctx.id = ra.contextid
    WHERE ra.userid = ? AND ctx.contextlevel = ?
  `).all(userid, config.CONTEXT_LEVELS.SYSTEM);
  return rows.map((r) => r.shortname);
}

function hasAnyCourseRole(db, userid, roleShortname) {
  const row = db.prepare(`
    SELECT 1
    FROM mdl_role_assignments ra
    JOIN mdl_role r ON r.id = ra.roleid
    JOIN mdl_context ctx ON ctx.id = ra.contextid
    WHERE ra.userid = ? AND r.shortname = ? AND ctx.contextlevel = ?
    LIMIT 1
  `).get(userid, roleShortname, config.CONTEXT_LEVELS.COURSE);
  return Boolean(row);
}

function getCourseRoles(db, userid, courseid) {
  const rows = db.prepare(`
    SELECT r.shortname
    FROM mdl_role_assignments ra
    JOIN mdl_role r ON r.id = ra.roleid
    JOIN mdl_context ctx ON ctx.id = ra.contextid
    WHERE ra.userid = ? AND ctx.contextlevel = ? AND ctx.instanceid = ?
  `).all(userid, config.CONTEXT_LEVELS.COURSE, courseid);
  return rows.map((r) => r.shortname);
}

function isEnrolledInCourse(db, userid, courseid) {
  const row = db.prepare(`
    SELECT ue.id
    FROM mdl_user_enrolments ue
    JOIN mdl_enrol e ON e.id = ue.enrolid
    WHERE ue.userid = ? AND e.courseid = ? AND ue.status = 0 AND e.status = 0
    LIMIT 1
  `).get(userid, courseid);
  return Boolean(row);
}

function canEditCourse(db, user, courseid) {
  if (!user) return false;
  if (user.isManager) return true;
  const roles = getCourseRoles(db, user.id, courseid);
  return roles.includes(config.ROLES.TEACHER) || roles.includes(config.ROLES.MANAGER);
}

function canAccessCourse(db, user, courseid) {
  if (!user) return false;
  if (canEditCourse(db, user, courseid)) return true;
  return isEnrolledInCourse(db, user.id, courseid);
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  getSessionUser,
  deleteSession,
  ensureContext,
  getRoleId,
  assignRole,
  getUserSystemRoles,
  getCourseRoles,
  isEnrolledInCourse,
  canEditCourse,
  canAccessCourse
};
