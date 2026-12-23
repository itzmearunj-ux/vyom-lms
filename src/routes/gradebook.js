'use strict';

const config = require('../config');
const { canAccessCourse, canEditCourse } = require('../lib/auth');
const { getStudentCourseGrades, toLetterGrade } = require('../lib/gradebook');
const { sendJson, sendError } = require('../lib/http');
const { computeCourseProgress } = require('./courses');

async function handleGradebookAndDashboardRoutes(req, res, pathname, { db, user }) {
  const gradeMatch = pathname.match(/^\/api\/courses\/(\d+)\/grades$/);
  if (req.method === 'GET' && gradeMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(gradeMatch[1]);
    if (!canAccessCourse(db, user, courseId)) {
      return sendError(res, 403, 'Enrol in this course to view grades.');
    }

    const canEdit = canEditCourse(db, user, courseId);
    const items = getStudentCourseGrades(db, courseId, user.id);

    let matrix = null;
    if (canEdit) {
      const gradeItems = db.prepare(`
        SELECT id, itemtype, itemmodule, itemname, grademax
        FROM mdl_grade_items
        WHERE courseid = ?
        ORDER BY CASE WHEN itemtype = 'course' THEN 1 ELSE 0 END, sortorder, id
      `).all(courseId).map((i) => ({ ...i }));

      const students = db.prepare(`
        SELECT DISTINCT u.id, u.firstname, u.lastname, u.email
        FROM mdl_user_enrolments ue
        JOIN mdl_enrol e ON e.id = ue.enrolid
        JOIN mdl_user u ON u.id = ue.userid
        JOIN mdl_context ctx ON ctx.contextlevel = ? AND ctx.instanceid = e.courseid
        JOIN mdl_role_assignments ra ON ra.contextid = ctx.id AND ra.userid = u.id
        JOIN mdl_role r ON r.id = ra.roleid
        WHERE e.courseid = ? AND ue.status = 0 AND r.shortname = 'student'
        ORDER BY u.firstname, u.lastname
      `).all(config.CONTEXT_LEVELS.COURSE, courseId).map((s) => {
        const grades = {};
        for (const item of gradeItems) {
          const g = db.prepare(
            'SELECT finalgrade FROM mdl_grade_grades WHERE itemid = ? AND userid = ?'
          ).get(item.id, s.id);
          grades[item.id] = g ? g.finalgrade : null;
        }
        return { ...s, grades };
      });

      matrix = { items: gradeItems, students };
    }

    return sendJson(res, 200, { items, canEdit, matrix });
  }

  if (req.method === 'GET' && pathname === '/api/dashboard') {
    if (!user) return sendError(res, 401, 'Authentication required.');

    const myCourses = db.prepare(`
      SELECT DISTINCT c.id, c.shortname, c.fullname, c.level, c.estimated_hours, c.accent_color,
             cat.name AS category_name
      FROM mdl_course c
      JOIN mdl_course_categories cat ON cat.id = c.category
      LEFT JOIN mdl_enrol e ON e.courseid = c.id AND e.status = 0
      LEFT JOIN mdl_user_enrolments ue ON ue.enrolid = e.id AND ue.userid = ? AND ue.status = 0
      LEFT JOIN mdl_context ctx ON ctx.contextlevel = ? AND ctx.instanceid = c.id
      LEFT JOIN mdl_role_assignments ra ON ra.contextid = ctx.id AND ra.userid = ?
      WHERE c.visible = 1 AND (ue.id IS NOT NULL OR ra.id IS NOT NULL)
      ORDER BY c.id ASC
    `).all(user.id, config.CONTEXT_LEVELS.COURSE, user.id).map((c) => {
      const progress = computeCourseProgress(db, c.id, user.id);
      const totalGrade = db.prepare(`
        SELECT gg.finalgrade
        FROM mdl_grade_items gi
        JOIN mdl_grade_grades gg ON gg.itemid = gi.id
        WHERE gi.courseid = ? AND gi.itemtype = 'course' AND gg.userid = ?
      `).get(c.id, user.id);
      const courseTotal = totalGrade ? totalGrade.finalgrade : null;
      return {
        ...c,
        progress,
        courseTotal,
        letterGrade: courseTotal !== null ? toLetterGrade(courseTotal) : '-'
      };
    });

    const courseIds = myCourses.map((c) => c.id);
    let upcomingEvents = [];
    if (courseIds.length > 0) {
      const placeholders = courseIds.map(() => '?').join(',');
      upcomingEvents = db.prepare(`
        SELECT e.*, c.shortname AS course_shortname, c.fullname AS course_fullname,
               cm.id AS cmId
        FROM mdl_event e
        JOIN mdl_course c ON c.id = e.courseid
        LEFT JOIN mdl_modules m ON m.name = e.modulename
        LEFT JOIN mdl_course_modules cm ON cm.module = m.id AND cm.instance = e.instance
        WHERE e.courseid IN (${placeholders}) AND e.timestart >= ?
        ORDER BY e.timestart ASC
        LIMIT 12
      `).all(...courseIds, Date.now() - 86400000).map((ev) => ({ ...ev }));
    }

    const notifications = db.prepare(`
      SELECT n.*, u.firstname AS from_first, u.lastname AS from_last
      FROM mdl_notifications n
      LEFT JOIN mdl_user u ON u.id = n.useridfrom
      WHERE n.useridto = ?
      ORDER BY n.timecreated DESC
      LIMIT 15
    `).all(user.id).map((n) => ({ ...n }));

    let pendingGradingCount = 0;
    if (user.isTeacherAnywhere) {
      const row = db.prepare(`
        SELECT COUNT(*) AS cnt
        FROM mdl_assign_submission s
        JOIN mdl_assign a ON a.id = s.assignment
        JOIN mdl_context ctx ON ctx.contextlevel = ? AND ctx.instanceid = a.course
        JOIN mdl_role_assignments ra ON ra.contextid = ctx.id AND ra.userid = ?
        JOIN mdl_role r ON r.id = ra.roleid
        WHERE s.status = 'submitted' AND r.shortname = 'editingteacher'
      `).get(config.CONTEXT_LEVELS.COURSE, user.id);
      pendingGradingCount = row ? Number(row.cnt) : 0;
    }

    return sendJson(res, 200, {
      myCourses,
      upcomingEvents,
      notifications,
      pendingGradingCount
    });
  }

  if (req.method === 'GET' && pathname === '/api/calendar') {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const events = db.prepare(`
      SELECT e.*, c.shortname AS course_shortname, c.fullname AS course_fullname,
             c.accent_color, cm.id AS cmId
      FROM mdl_event e
      LEFT JOIN mdl_course c ON c.id = e.courseid
      LEFT JOIN mdl_modules m ON m.name = e.modulename
      LEFT JOIN mdl_course_modules cm ON cm.module = m.id AND cm.instance = e.instance
      ORDER BY e.timestart ASC
    `).all().map((ev) => ({ ...ev }));
    return sendJson(res, 200, { events });
  }

  if (req.method === 'POST' && pathname === '/api/notifications/read') {
    if (!user) return sendError(res, 401, 'Authentication required.');
    db.prepare('UPDATE mdl_notifications SET timeread = ? WHERE useridto = ? AND timeread IS NULL')
      .run(Date.now(), user.id);
    return sendJson(res, 200, { ok: true });
  }

  return false;
}

module.exports = {
  handleGradebookAndDashboardRoutes
};
