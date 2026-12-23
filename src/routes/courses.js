'use strict';

const config = require('../config');
const { withTransaction } = require('../db/connection');
const {
  canEditCourse,
  canAccessCourse,
  getCourseRoles,
  isEnrolledInCourse
} = require('../lib/auth');
const {
  createCourse,
  createSection,
  addPageActivity,
  addResourceActivity,
  addForumActivity,
  addAssignmentActivity,
  addQuizActivity,
  addInteractiveActivity,
  addVideoActivity,
  addLiveClassActivity,
  enrolUserInCourse
} = require('../lib/courseBuilder');
const { readJsonBody, sendJson, sendError } = require('../lib/http');
const { ensureCourseAnimations } = require('../lib/courseAnimations');

function computeCourseProgress(db, courseid, userid) {
  const row = db.prepare(`
    SELECT
      COUNT(cm.id) AS total_modules,
      SUM(CASE WHEN cmc.completionstate >= 1 THEN 1 ELSE 0 END) AS completed_modules
    FROM mdl_course_modules cm
    LEFT JOIN mdl_course_modules_completion cmc
      ON cmc.coursemoduleid = cm.id AND cmc.userid = ?
    WHERE cm.course = ? AND cm.visible = 1 AND cm.completion > 0
  `).get(userid, courseid);

  const total = row ? Number(row.total_modules) : 0;
  const completed = row && row.completed_modules ? Number(row.completed_modules) : 0;
  const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
  return { total, completed, percent };
}

function getCourseTeachers(db, courseid) {
  return db.prepare(`
    SELECT u.id, u.firstname, u.lastname, u.username, u.avatar_color, u.department
    FROM mdl_role_assignments ra
    JOIN mdl_role r ON r.id = ra.roleid
    JOIN mdl_context ctx ON ctx.id = ra.contextid
    JOIN mdl_user u ON u.id = ra.userid
    WHERE ctx.contextlevel = ? AND ctx.instanceid = ? AND r.shortname = ?
  `).all(config.CONTEXT_LEVELS.COURSE, courseid, config.ROLES.TEACHER).map((t) => ({ ...t }));
}

function resolveActivitySummary(db, modName, instanceId) {
  switch (modName) {
    case 'page':
      return db.prepare('SELECT id, name, intro, reading_minutes FROM mdl_page WHERE id = ?').get(instanceId);
    case 'resource':
      return db.prepare('SELECT id, name, intro, resource_type FROM mdl_resource WHERE id = ?').get(instanceId);
    case 'forum':
      return db.prepare('SELECT id, name, intro, type FROM mdl_forum WHERE id = ?').get(instanceId);
    case 'assign':
      return db.prepare('SELECT id, name, intro, duedate, grade FROM mdl_assign WHERE id = ?').get(instanceId);
    case 'quiz':
      return db.prepare('SELECT id, name, intro, timelimit, attempts_allowed, grade, duedate FROM mdl_quiz WHERE id = ?').get(instanceId);
    case 'interactive':
      return db.prepare('SELECT id, name, intro, lab_type FROM mdl_interactive WHERE id = ?').get(instanceId);
    case 'video':
      return db.prepare('SELECT id, name, intro, video_source, duration_seconds FROM mdl_video WHERE id = ?').get(instanceId);
    case 'liveclass':
      return db.prepare('SELECT id, name, intro, session_mode, scheduled_at, duration_minutes, status FROM mdl_live_sessions WHERE id = ?').get(instanceId);
    default:
      return null;
  }
}

async function handleCourseRoutes(req, res, pathname, urlObj, { db, user }) {
  if (req.method === 'GET' && pathname === '/api/categories') {
    const categories = db.prepare(`
      SELECT c.*, COUNT(co.id) AS course_count
      FROM mdl_course_categories c
      LEFT JOIN mdl_course co ON co.category = c.id AND co.visible = 1
      WHERE c.visible = 1
      GROUP BY c.id
      ORDER BY c.sortorder, c.id
    `).all().map((c) => ({ ...c }));
    return sendJson(res, 200, { categories });
  }

  if (req.method === 'GET' && pathname === '/api/courses') {
    const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();
    const categoryId = Number(urlObj.searchParams.get('category') || 0);
    const level = (urlObj.searchParams.get('level') || '').trim();
    const enrolledOnly = urlObj.searchParams.get('enrolled') === '1';

    let sql = `
      SELECT c.*, cat.name AS category_name, cat.icon AS category_icon,
             (SELECT COUNT(*) FROM mdl_user_enrolments ue
              JOIN mdl_enrol e ON e.id = ue.enrolid
              WHERE e.courseid = c.id AND ue.status = 0) AS enrolled_count,
             (SELECT COUNT(*) FROM mdl_course_modules cm
              WHERE cm.course = c.id AND cm.visible = 1) AS activity_count
      FROM mdl_course c
      JOIN mdl_course_categories cat ON cat.id = c.category
      WHERE c.visible = 1
    `;
    const params = [];

    if (categoryId > 0) {
      sql += ' AND c.category = ?';
      params.push(categoryId);
    }
    if (level) {
      sql += ' AND lower(c.level) = lower(?)';
      params.push(level);
    }
    if (search) {
      sql += ' AND (lower(c.fullname) LIKE ? OR lower(c.shortname) LIKE ? OR lower(c.summary) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY c.id ASC';

    let courses = db.prepare(sql).all(...params).map((c) => {
      const teachers = getCourseTeachers(db, c.id);
      const enrolled = user ? isEnrolledInCourse(db, user.id, c.id) : false;
      const canEdit = user ? canEditCourse(db, user, c.id) : false;
      const progress = user && enrolled ? computeCourseProgress(db, c.id, user.id) : null;
      const selfEnrol = db.prepare("SELECT password FROM mdl_enrol WHERE courseid = ? AND enrol = 'self' AND status = 0").get(c.id);
      return {
        ...c,
        teachers,
        enrolled,
        canEdit,
        progress,
        requiresKey: Boolean(selfEnrol && selfEnrol.password)
      };
    });

    if (enrolledOnly && user) {
      courses = courses.filter((c) => c.enrolled || c.canEdit);
    }

    return sendJson(res, 200, { courses });
  }

  if (req.method === 'POST' && pathname === '/api/courses') {
    if (!user) return sendError(res, 401, 'Please sign in to create a course.');

    const body = await readJsonBody(req);
    const shortname = String(body.shortname || '').trim().toUpperCase();
    const fullname = String(body.fullname || '').trim();
    const summary = String(body.summary || '').trim();
    const category = Number(body.category || 0);
    const course_type = ['self_paced', 'cohort', 'mentorship_1on1', 'aggregated_hub'].includes(body.course_type)
      ? body.course_type
      : 'self_paced';
    const level = String(body.level || 'All Levels');
    const estimated_hours = Math.max(1, Number(body.estimated_hours || 12));
    const accent_color = String(body.accent_color || '#3730a3');
    const selfEnrolKey = String(body.selfEnrolKey || '').trim();

    if (!shortname || !fullname || !category) {
      return sendError(res, 400, 'Course shortname, fullname, and category are required.');
    }
    const existing = db.prepare('SELECT id FROM mdl_course WHERE upper(shortname) = ?').get(shortname);
    if (existing) {
      return sendError(res, 409, `A course with shortname "${shortname}" already exists.`);
    }

    const courseId = withTransaction(db, () => {
      const id = createCourse(db, {
        category,
        shortname,
        fullname,
        summary,
        course_type,
        level,
        estimated_hours,
        accent_color,
        created_by: user.id,
        selfEnrolKey,
        teacherIds: [user.id]
      });
      createSection(db, {
        course: id,
        section: 1,
        name: 'Topic 1: Foundations & Overview',
        summary: 'Add lessons, rendered videos, live classes, interactive labs, or aggregated feeds here.'
      });
      if (user.persona === 'learner') {
        db.prepare("UPDATE mdl_user SET persona = 'tutor' WHERE id = ?").run(user.id);
      }
      ensureCourseAnimations(db, { targetCourseId: id });
      return id;
    });

    return sendJson(res, 201, { id: courseId, shortname, fullname, course_type });
  }

  const coursePatchMatch = pathname.match(/^\/api\/courses\/(\d+)$/);
  if (req.method === 'PATCH' && coursePatchMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(coursePatchMatch[1]);
    if (!canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'Instructor or course owner permissions required.');
    }
    const body = await readJsonBody(req);
    const existing = db.prepare('SELECT * FROM mdl_course WHERE id = ?').get(courseId);
    if (!existing) return sendError(res, 404, 'Course not found.');
    db.prepare(`
      UPDATE mdl_course
      SET fullname = ?, summary = ?, level = ?, estimated_hours = ?, course_type = ?
      WHERE id = ?
    `).run(
      body.fullname ? String(body.fullname).trim() : existing.fullname,
      body.summary !== undefined ? String(body.summary).trim() : existing.summary,
      body.level ? String(body.level) : existing.level,
      body.estimated_hours ? Math.max(1, Number(body.estimated_hours)) : existing.estimated_hours,
      body.course_type ? String(body.course_type) : existing.course_type,
      courseId
    );
    return sendJson(res, 200, { ok: true });
  }

  const courseMatch = pathname.match(/^\/api\/courses\/(\d+)$/);
  if (req.method === 'GET' && courseMatch) {
    const courseId = Number(courseMatch[1]);
    const course = db.prepare(`
      SELECT c.*, cat.name AS category_name
      FROM mdl_course c
      JOIN mdl_course_categories cat ON cat.id = c.category
      WHERE c.id = ?
    `).get(courseId);

    if (!course) return sendError(res, 404, 'Course not found.');

    const teachers = getCourseTeachers(db, courseId);
    const enrolled = user ? isEnrolledInCourse(db, user.id, courseId) : false;
    const canEdit = user ? canEditCourse(db, user, courseId) : false;
    const roles = user ? getCourseRoles(db, user.id, courseId) : [];
    const progress = user && (enrolled || canEdit) ? computeCourseProgress(db, courseId, user.id) : null;
    const selfEnrol = db.prepare("SELECT password FROM mdl_enrol WHERE courseid = ? AND enrol = 'self' AND status = 0").get(courseId);

    const rawSections = db.prepare(`
      SELECT * FROM mdl_course_sections
      WHERE course = ? AND visible = 1
      ORDER BY section ASC
    `).all(courseId);

    const rawModules = db.prepare(`
      SELECT cm.id AS cmId, cm.section AS sectionId, cm.instance, cm.sortorder, cm.completion,
             m.name AS modname, m.display_name AS moddisplay, m.icon AS modicon,
             COALESCE(cmc.completionstate, 0) AS completionstate
      FROM mdl_course_modules cm
      JOIN mdl_modules m ON m.id = cm.module
      LEFT JOIN mdl_course_modules_completion cmc
        ON cmc.coursemoduleid = cm.id AND cmc.userid = ?
      WHERE cm.course = ? AND cm.visible = 1
      ORDER BY cm.sortorder ASC, cm.id ASC
    `).all(user ? user.id : -1, courseId);

    const modulesBySection = new Map();
    for (const cm of rawModules) {
      const details = resolveActivitySummary(db, cm.modname, cm.instance);
      const item = {
        ...cm,
        name: details ? details.name : cm.moddisplay,
        intro: details ? details.intro : '',
        meta: details ? { ...details } : {}
      };
      if (!modulesBySection.has(cm.sectionId)) {
        modulesBySection.set(cm.sectionId, []);
      }
      modulesBySection.get(cm.sectionId).push(item);
    }

    const sections = rawSections.map((sec) => ({
      ...sec,
      modules: modulesBySection.get(sec.id) || []
    }));

    const courseAnim = db.prepare(
      'SELECT id, title, theme, storyboard_json, video_url, duration_seconds FROM mdl_animations WHERE courseid = ? ORDER BY id DESC LIMIT 1'
    ).get(courseId);

    return sendJson(res, 200, {
      course: {
        ...course,
        teachers,
        enrolled,
        canEdit,
        roles,
        progress,
        requiresKey: Boolean(selfEnrol && selfEnrol.password),
        animation: courseAnim ? {
          ...courseAnim,
          storyboard: JSON.parse(courseAnim.storyboard_json || '[]')
        } : null
      },
      sections
    });
  }

  const enrolMatch = pathname.match(/^\/api\/courses\/(\d+)\/enrol$/);
  if (req.method === 'POST' && enrolMatch) {
    if (!user) return sendError(res, 401, 'Please sign in to enrol in courses.');
    const courseId = Number(enrolMatch[1]);
    const body = await readJsonBody(req);

    const enrolMethod = db.prepare(
      "SELECT id, password FROM mdl_enrol WHERE courseid = ? AND enrol = 'self' AND status = 0"
    ).get(courseId);
    if (!enrolMethod) return sendError(res, 404, 'Self-enrolment is not enabled for this course.');

    if (enrolMethod.password && enrolMethod.password !== String(body.enrolmentKey || '')) {
      return sendError(res, 403, 'Invalid enrolment key.');
    }

    withTransaction(db, () => {
      enrolUserInCourse(db, {
        userid: user.id,
        courseid: courseId,
        enrolType: 'self',
        roleShortname: config.ROLES.STUDENT
      });
    });

    return sendJson(res, 200, { ok: true, enrolled: true });
  }

  const unenrolMatch = pathname.match(/^\/api\/courses\/(\d+)\/unenrol$/);
  if (req.method === 'POST' && unenrolMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(unenrolMatch[1]);
    if (canEditCourse(db, user, courseId) && !user.isManager) {
      return sendError(res, 400, 'Instructors cannot self-unenrol from their own course.');
    }
    db.prepare(`
      DELETE FROM mdl_user_enrolments
      WHERE userid = ? AND enrolid IN (SELECT id FROM mdl_enrol WHERE courseid = ?)
    `).run(user.id, courseId);
    return sendJson(res, 200, { ok: true, enrolled: false });
  }

  const participantsMatch = pathname.match(/^\/api\/courses\/(\d+)\/participants$/);
  if (req.method === 'GET' && participantsMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(participantsMatch[1]);
    if (!canAccessCourse(db, user, courseId)) {
      return sendError(res, 403, 'Enrol in this course to view participants.');
    }

    const participants = db.prepare(`
      SELECT DISTINCT u.id, u.username, u.firstname, u.lastname, u.email, u.department, u.avatar_color, u.last_login,
             GROUP_CONCAT(DISTINCT r.name) AS roles
      FROM mdl_user_enrolments ue
      JOIN mdl_enrol e ON e.id = ue.enrolid
      JOIN mdl_user u ON u.id = ue.userid
      LEFT JOIN mdl_context ctx ON ctx.contextlevel = ? AND ctx.instanceid = e.courseid
      LEFT JOIN mdl_role_assignments ra ON ra.contextid = ctx.id AND ra.userid = u.id
      LEFT JOIN mdl_role r ON r.id = ra.roleid
      WHERE e.courseid = ? AND ue.status = 0
      GROUP BY u.id
      ORDER BY u.firstname, u.lastname
    `).all(config.CONTEXT_LEVELS.COURSE, courseId).map((p) => ({ ...p }));

    return sendJson(res, 200, { participants });
  }

  const sectionsMatch = pathname.match(/^\/api\/courses\/(\d+)\/sections$/);
  if (req.method === 'POST' && sectionsMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(sectionsMatch[1]);
    if (!canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'Instructor or manager permissions required.');
    }
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const summary = String(body.summary || '').trim();
    if (!name) return sendError(res, 400, 'Section name is required.');

    const maxSec = db.prepare('SELECT COALESCE(MAX(section), 0) AS m FROM mdl_course_sections WHERE course = ?').get(courseId);
    const sectionId = createSection(db, {
      course: courseId,
      section: Number(maxSec.m) + 1,
      name,
      summary
    });
    return sendJson(res, 201, { id: sectionId, name });
  }

  const addActMatch = pathname.match(/^\/api\/courses\/(\d+)\/activities$/);
  if (req.method === 'POST' && addActMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const courseId = Number(addActMatch[1]);
    if (!canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'Instructor or manager permissions required.');
    }

    const body = await readJsonBody(req);
    const sectionId = Number(body.sectionId);
    const moduleName = String(body.moduleName || '').trim();
    const name = String(body.name || '').trim();
    const intro = String(body.intro || '').trim();

    if (!sectionId || !moduleName || !name) {
      return sendError(res, 400, 'sectionId, moduleName, and name are required.');
    }
    const secRow = db.prepare('SELECT id FROM mdl_course_sections WHERE id = ? AND course = ?').get(sectionId, courseId);
    if (!secRow) return sendError(res, 404, 'Section not found in this course.');

    const maxOrder = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_modules WHERE section = ?').get(sectionId);
    const sortorder = Number(maxOrder.m) + 1;

    const created = withTransaction(db, () => {
      if (moduleName === 'page') {
        return addPageActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          content: String(body.content || intro || 'Lesson content coming soon.'),
          reading_minutes: Number(body.reading_minutes || 10),
          sortorder
        });
      }
      if (moduleName === 'resource') {
        return addResourceActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          resource_type: String(body.resource_type || 'document'),
          external_url: String(body.external_url || ''),
          content_body: String(body.content_body || ''),
          sortorder
        });
      }
      if (moduleName === 'forum') {
        return addForumActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          sortorder
        });
      }
      if (moduleName === 'assign') {
        const dueMs = body.duedate ? new Date(body.duedate).getTime() : Date.now() + 7 * 86400000;
        return addAssignmentActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          instructions: String(body.instructions || ''),
          duedate: dueMs,
          grade: Math.max(1, Number(body.grade || 100)),
          sortorder
        });
      }
      if (moduleName === 'quiz') {
        const questions = Array.isArray(body.questions) ? body.questions : [];
        if (questions.length === 0) {
          throw Object.assign(new Error('Quiz requires at least one question.'), { status: 400 });
        }
        return addQuizActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          timelimit: Number(body.timelimit || 600),
          attempts_allowed: Number(body.attempts_allowed || 3),
          grade: Number(body.grade || 100),
          duedate: body.duedate ? new Date(body.duedate).getTime() : Date.now() + 10 * 86400000,
          questions,
          sortorder
        });
      }
      if (moduleName === 'interactive') {
        return addInteractiveActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          lab_type: String(body.lab_type || 'mixed'),
          cards: Array.isArray(body.cards) ? body.cards : [],
          steps: Array.isArray(body.steps) ? body.steps : [],
          sortorder
        });
      }
      if (moduleName === 'video') {
        return addVideoActivity(db, {
          course: courseId,
          sectionId,
          name,
          intro,
          video_url: String(body.video_url || ''),
          video_source: String(body.video_source || 'rendered'),
          slides: Array.isArray(body.slides) ? body.slides : [],
          transcript: String(body.transcript || ''),
          duration_seconds: Number(body.duration_seconds || 120),
          sortorder
        });
      }
      if (moduleName === 'liveclass') {
        const scheduledMs = body.scheduled_at ? new Date(body.scheduled_at).getTime() : Date.now() + 86400000;
        return addLiveClassActivity(db, {
          course: courseId,
          sectionId,
          host_userid: user.id,
          name,
          intro,
          session_mode: body.session_mode === '1on1' ? '1on1' : '1tomany',
          scheduled_at: scheduledMs,
          duration_minutes: Number(body.duration_minutes || 60),
          max_participants: Number(body.max_participants || 50),
          sortorder
        });
      }
      throw Object.assign(new Error(`Unsupported module type: ${moduleName}`), { status: 400 });
    });

    return sendJson(res, 201, { ok: true, ...created });
  }

  return false;
}

module.exports = {
  handleCourseRoutes,
  computeCourseProgress
};
