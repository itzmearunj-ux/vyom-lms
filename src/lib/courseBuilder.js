'use strict';

const config = require('../config');
const { ensureContext, assignRole } = require('./auth');
const { ensureCourseTotalItem, upsertModGradeItem } = require('./gradebook');

function getModuleId(db, moduleName) {
  const row = db.prepare('SELECT id FROM mdl_modules WHERE name = ?').get(moduleName);
  if (!row) throw new Error(`Module type not registered: ${moduleName}`);
  return row.id;
}

function createCourse(db, {
  category,
  shortname,
  fullname,
  summary = '',
  format = 'topics',
  course_type = 'self_paced',
  source_origin = 'native',
  level = 'Beginner',
  estimated_hours = 12,
  accent_color = '#3730a3',
  startdate = Date.now(),
  enddate = null,
  created_by = null,
  selfEnrolKey = '',
  teacherIds = []
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_course (
      category, shortname, fullname, summary, format, course_type, source_origin,
      level, estimated_hours, accent_color, startdate, enddate, visible, enablecompletion,
      created_by, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?)
  `).run(
    category, shortname, fullname, summary, format, course_type, source_origin,
    level, estimated_hours, accent_color, startdate, enddate, created_by, now
  );
  const courseId = Number(res.lastInsertRowid);

  // Moodle Context (level 50 = COURSE)
  const catCtx = ensureContext(db, config.CONTEXT_LEVELS.CATEGORY, category);
  const courseCtx = ensureContext(db, config.CONTEXT_LEVELS.COURSE, courseId, catCtx.path);

  // Enrolment methods (manual + self)
  const studentRole = db.prepare('SELECT id FROM mdl_role WHERE shortname = ?').get(config.ROLES.STUDENT);
  const manualEnrol = db.prepare(`
    INSERT INTO mdl_enrol (enrol, courseid, status, password, roleid)
    VALUES ('manual', ?, 0, '', ?)
  `).run(courseId, studentRole.id);
  db.prepare(`
    INSERT INTO mdl_enrol (enrol, courseid, status, password, roleid)
    VALUES ('self', ?, 0, ?, ?)
  `).run(courseId, selfEnrolKey || '', studentRole.id);

  // Assign teachers & enrol them manually as course participants
  const manualEnrolId = Number(manualEnrol.lastInsertRowid);
  for (const tid of teacherIds) {
    assignRole(db, tid, config.ROLES.TEACHER, courseCtx.id);
    db.prepare(`
      INSERT OR IGNORE INTO mdl_user_enrolments (enrolid, userid, status, timestart, timecreated)
      VALUES (?, ?, 0, ?, ?)
    `).run(manualEnrolId, tid, now, now);
  }

  // Course total gradebook item
  ensureCourseTotalItem(db, courseId);

  // Section 0: General
  createSection(db, {
    course: courseId,
    section: 0,
    name: 'General & Course Overview',
    summary: 'Welcome to the course! Review the syllabus, join discussions, and track announcements.'
  });

  return courseId;
}

function createSection(db, { course, section, name, summary = '', visible = 1 }) {
  const res = db.prepare(`
    INSERT INTO mdl_course_sections (course, section, name, summary, visible)
    VALUES (?, ?, ?, ?, ?)
  `).run(course, section, name, summary, visible);
  return Number(res.lastInsertRowid);
}

function addCourseModule(db, { course, sectionId, moduleName, instanceId, sortorder = 1, completion = 1 }) {
  const moduleId = getModuleId(db, moduleName);
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_course_modules (course, module, instance, section, sortorder, visible, completion, added)
    VALUES (?, ?, ?, ?, ?, 1, ?, ?)
  `).run(course, moduleId, instanceId, sectionId, sortorder, completion, now);
  const cmId = Number(res.lastInsertRowid);

  const courseCtx = ensureContext(db, config.CONTEXT_LEVELS.COURSE, course);
  ensureContext(db, config.CONTEXT_LEVELS.MODULE, cmId, courseCtx.path);
  return cmId;
}

function addPageActivity(db, { course, sectionId, name, intro = '', content, reading_minutes = 10, sortorder = 1 }) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_page (course, name, intro, content, reading_minutes, timemodified)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(course, name, intro, content, reading_minutes, now);
  const instanceId = Number(res.lastInsertRowid);
  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'page',
    instanceId,
    sortorder,
    completion: 1
  });
  return { cmId, instanceId };
}

function addResourceActivity(db, {
  course,
  sectionId,
  name,
  intro = '',
  resource_type = 'document',
  external_url = '',
  content_body = '',
  sortorder = 1
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_resource (course, name, intro, resource_type, external_url, content_body, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(course, name, intro, resource_type, external_url, content_body, now);
  const instanceId = Number(res.lastInsertRowid);
  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'resource',
    instanceId,
    sortorder,
    completion: 1
  });
  return { cmId, instanceId };
}

function addForumActivity(db, { course, sectionId, name, intro = '', type = 'general', sortorder = 1 }) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_forum (course, type, name, intro, timemodified)
    VALUES (?, ?, ?, ?, ?)
  `).run(course, type, name, intro, now);
  const instanceId = Number(res.lastInsertRowid);
  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'forum',
    instanceId,
    sortorder,
    completion: 1
  });
  return { cmId, instanceId };
}

function addAssignmentActivity(db, {
  course,
  sectionId,
  name,
  intro,
  instructions = '',
  duedate,
  grade = 100,
  weight = 1,
  sortorder = 1
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_assign (course, name, intro, instructions, duedate, grade, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(course, name, intro, instructions, duedate, grade, now);
  const instanceId = Number(res.lastInsertRowid);

  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'assign',
    instanceId,
    sortorder,
    completion: 2
  });

  upsertModGradeItem(db, {
    courseid: course,
    itemmodule: 'assign',
    iteminstance: instanceId,
    itemname: name,
    grademax: grade,
    gradepass: Math.round(grade * 0.6),
    weight,
    sortorder: sortorder * 10
  });

  db.prepare(`
    INSERT INTO mdl_event (name, description, courseid, eventtype, modulename, instance, timestart)
    VALUES (?, ?, ?, 'due', 'assign', ?, ?)
  `).run(`${name} due`, intro, course, instanceId, duedate);

  return { cmId, instanceId };
}

function addQuizActivity(db, {
  course,
  sectionId,
  name,
  intro = '',
  timelimit = 900,
  attempts_allowed = 3,
  grade = 100,
  pass_grade = 60,
  duedate = null,
  weight = 1,
  sortorder = 1,
  questions = []
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_quiz (course, name, intro, timelimit, attempts_allowed, grade, pass_grade, duedate, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(course, name, intro, timelimit, attempts_allowed, grade, pass_grade, duedate, now);
  const instanceId = Number(res.lastInsertRowid);

  questions.forEach((q, idx) => {
    db.prepare(`
      INSERT INTO mdl_quiz_questions (quizid, qtype, questiontext, options_json, correct_index, explanation, points, sortorder)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      instanceId,
      q.qtype || 'multichoice',
      q.questiontext,
      JSON.stringify(q.options),
      q.correct_index,
      q.explanation || '',
      q.points || 1,
      idx + 1
    );
  });

  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'quiz',
    instanceId,
    sortorder,
    completion: 2
  });

  upsertModGradeItem(db, {
    courseid: course,
    itemmodule: 'quiz',
    iteminstance: instanceId,
    itemname: name,
    grademax: grade,
    gradepass: pass_grade,
    weight,
    sortorder: sortorder * 10
  });

  if (duedate) {
    db.prepare(`
      INSERT INTO mdl_event (name, description, courseid, eventtype, modulename, instance, timestart)
      VALUES (?, ?, ?, 'due', 'quiz', ?, ?)
    `).run(`${name} closes`, intro, course, instanceId, duedate);
  }

  return { cmId, instanceId };
}

function addInteractiveActivity(db, {
  course,
  sectionId,
  name,
  intro = '',
  lab_type = 'mixed',
  cards = [],
  steps = [],
  sortorder = 1
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_interactive (course, name, intro, lab_type, cards_json, steps_json, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(course, name, intro, lab_type, JSON.stringify(cards), JSON.stringify(steps), now);
  const instanceId = Number(res.lastInsertRowid);
  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'interactive',
    instanceId,
    sortorder,
    completion: 2
  });
  return { cmId, instanceId };
}

function addVideoActivity(db, {
  course,
  sectionId,
  name,
  intro = '',
  video_url = '',
  video_source = 'rendered',
  slides = [],
  transcript = '',
  duration_seconds = 180,
  sortorder = 1
}) {
  const now = Date.now();
  const res = db.prepare(`
    INSERT INTO mdl_video (course, name, intro, video_url, video_source, slides_json, transcript, duration_seconds, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    course, name, intro, video_url, video_source,
    JSON.stringify(slides), transcript, duration_seconds, now
  );
  const instanceId = Number(res.lastInsertRowid);
  const cmId = addCourseModule(db, {
    course,
    sectionId,
    moduleName: 'video',
    instanceId,
    sortorder,
    completion: 1
  });
  return { cmId, instanceId };
}

function addLiveClassActivity(db, {
  course,
  sectionId = null,
  host_userid,
  name,
  intro = '',
  session_mode = '1tomany',
  scheduled_at = Date.now() + 86400000,
  duration_minutes = 60,
  max_participants = 50,
  sortorder = 1
}) {
  const now = Date.now();
  const roomCode = `KNT-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const res = db.prepare(`
    INSERT INTO mdl_live_sessions (
      course, host_userid, name, intro, session_mode, scheduled_at,
      duration_minutes, max_participants, room_code, status, whiteboard_json, timemodified
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', '[]', ?)
  `).run(
    course || null, host_userid, name, intro, session_mode, scheduled_at,
    duration_minutes, session_mode === '1on1' ? 2 : max_participants, roomCode, now
  );
  const instanceId = Number(res.lastInsertRowid);
  let cmId = null;
  if (course && sectionId) {
    cmId = addCourseModule(db, {
      course,
      sectionId,
      moduleName: 'liveclass',
      instanceId,
      sortorder,
      completion: 1
    });
  }
  if (course) {
    db.prepare(`
      INSERT INTO mdl_event (name, description, courseid, eventtype, modulename, instance, timestart)
      VALUES (?, ?, ?, 'course', 'liveclass', ?, ?)
    `).run(`Live (${session_mode === '1on1' ? '1-to-1' : '1-to-Many'}): ${name}`, intro, course, instanceId, scheduled_at);
  }
  return { cmId, instanceId, roomCode };
}

function enrolUserInCourse(db, { userid, courseid, enrolType = 'self', roleShortname = config.ROLES.STUDENT }) {
  const enrol = db.prepare(
    'SELECT id FROM mdl_enrol WHERE courseid = ? AND enrol = ? AND status = 0'
  ).get(courseid, enrolType);
  if (!enrol) throw new Error(`Enrolment method ${enrolType} unavailable for course ${courseid}`);

  const now = Date.now();
  db.prepare(`
    INSERT OR IGNORE INTO mdl_user_enrolments (enrolid, userid, status, timestart, timecreated)
    VALUES (?, ?, 0, ?, ?)
  `).run(enrol.id, userid, now, now);

  const courseCtx = ensureContext(db, config.CONTEXT_LEVELS.COURSE, courseid);
  assignRole(db, userid, roleShortname, courseCtx.id);
}

function markCompletion(db, { cmId, userid, state = 1 }) {
  db.prepare(`
    INSERT INTO mdl_course_modules_completion (coursemoduleid, userid, completionstate, timemodified)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(coursemoduleid, userid) DO UPDATE SET
      completionstate = excluded.completionstate,
      timemodified = excluded.timemodified
  `).run(cmId, userid, state, Date.now());
}

module.exports = {
  createCourse,
  createSection,
  addCourseModule,
  addPageActivity,
  addResourceActivity,
  addForumActivity,
  addAssignmentActivity,
  addQuizActivity,
  addInteractiveActivity,
  addVideoActivity,
  addLiveClassActivity,
  enrolUserInCourse,
  markCompletion
};
