'use strict';

const config = require('../config');

function toLetterGrade(percentage) {
  if (percentage === null || percentage === undefined || Number.isNaN(percentage)) return '-';
  for (const band of config.GRADE_SCALE) {
    if (percentage >= band.min) return band.letter;
  }
  return 'F';
}

function ensureCourseTotalItem(db, courseid) {
  const existing = db.prepare(
    "SELECT id FROM mdl_grade_items WHERE courseid = ? AND itemtype = 'course'"
  ).get(courseid);
  if (existing) return existing.id;

  const res = db.prepare(`
    INSERT INTO mdl_grade_items (courseid, itemtype, itemmodule, iteminstance, itemname, grademax, gradepass, weight, sortorder)
    VALUES (?, 'course', NULL, NULL, 'Course total', 100, 60, 1, 999)
  `).run(courseid);
  return Number(res.lastInsertRowid);
}

function upsertModGradeItem(db, { courseid, itemmodule, iteminstance, itemname, grademax = 100, gradepass = 60, weight = 1, sortorder = 10 }) {
  const existing = db.prepare(
    "SELECT id FROM mdl_grade_items WHERE courseid = ? AND itemtype = 'mod' AND itemmodule = ? AND iteminstance = ?"
  ).get(courseid, itemmodule, iteminstance);

  if (existing) {
    db.prepare(`
      UPDATE mdl_grade_items
      SET itemname = ?, grademax = ?, gradepass = ?, weight = ?
      WHERE id = ?
    `).run(itemname, grademax, gradepass, weight, existing.id);
    return existing.id;
  }

  const res = db.prepare(`
    INSERT INTO mdl_grade_items (courseid, itemtype, itemmodule, iteminstance, itemname, grademax, gradepass, weight, sortorder)
    VALUES (?, 'mod', ?, ?, ?, ?, ?, ?, ?)
  `).run(courseid, itemmodule, iteminstance, itemname, grademax, gradepass, weight, sortorder);
  return Number(res.lastInsertRowid);
}

function recordGrade(db, { courseid, itemmodule, iteminstance, userid, rawgrade, feedback = '', graderId = null }) {
  const item = db.prepare(
    "SELECT id, grademax FROM mdl_grade_items WHERE courseid = ? AND itemtype = 'mod' AND itemmodule = ? AND iteminstance = ?"
  ).get(courseid, itemmodule, iteminstance);
  if (!item) return null;

  const now = Date.now();
  const clamped = Math.max(0, Math.min(Number(rawgrade), Number(item.grademax)));
  db.prepare(`
    INSERT INTO mdl_grade_grades (itemid, userid, rawgrade, finalgrade, feedback, usermodified, timemodified)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(itemid, userid) DO UPDATE SET
      rawgrade = excluded.rawgrade,
      finalgrade = excluded.finalgrade,
      feedback = excluded.feedback,
      usermodified = excluded.usermodified,
      timemodified = excluded.timemodified
  `).run(item.id, userid, clamped, clamped, feedback, graderId, now);

  recomputeCourseTotal(db, courseid, userid, graderId);
  return clamped;
}

function recomputeCourseTotal(db, courseid, userid, graderId = null) {
  const courseItemId = ensureCourseTotalItem(db, courseid);
  const rows = db.prepare(`
    SELECT gi.grademax, gi.weight, gg.finalgrade
    FROM mdl_grade_items gi
    JOIN mdl_grade_grades gg ON gg.itemid = gi.id
    WHERE gi.courseid = ? AND gi.itemtype = 'mod' AND gg.userid = ? AND gg.finalgrade IS NOT NULL
  `).all(courseid, userid);

  if (rows.length === 0) return null;

  let weightedSum = 0;
  let totalWeight = 0;
  for (const r of rows) {
    const pct = r.grademax > 0 ? (r.finalgrade / r.grademax) * 100 : 0;
    const w = r.weight > 0 ? r.weight : 1;
    weightedSum += pct * w;
    totalWeight += w;
  }
  const totalPct = totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 100) / 100 : 0;
  const now = Date.now();

  db.prepare(`
    INSERT INTO mdl_grade_grades (itemid, userid, rawgrade, finalgrade, feedback, usermodified, timemodified)
    VALUES (?, ?, ?, ?, '', ?, ?)
    ON CONFLICT(itemid, userid) DO UPDATE SET
      rawgrade = excluded.rawgrade,
      finalgrade = excluded.finalgrade,
      usermodified = excluded.usermodified,
      timemodified = excluded.timemodified
  `).run(courseItemId, userid, totalPct, totalPct, graderId, now);

  return totalPct;
}

function getStudentCourseGrades(db, courseid, userid) {
  const items = db.prepare(`
    SELECT gi.id, gi.itemtype, gi.itemmodule, gi.iteminstance, gi.itemname,
           gi.grademax, gi.gradepass, gi.weight, gi.sortorder,
           gg.finalgrade, gg.feedback, gg.timemodified
    FROM mdl_grade_items gi
    LEFT JOIN mdl_grade_grades gg ON gg.itemid = gi.id AND gg.userid = ?
    WHERE gi.courseid = ?
    ORDER BY CASE WHEN gi.itemtype = 'course' THEN 1 ELSE 0 END, gi.sortorder, gi.id
  `).all(userid, courseid);

  return items.map((item) => {
    const pct = item.finalgrade !== null && item.finalgrade !== undefined && item.grademax > 0
      ? Math.round((item.finalgrade / item.grademax) * 1000) / 10
      : null;
    return {
      ...item,
      percentage: pct,
      letter: pct !== null ? toLetterGrade(pct) : '-',
      passed: pct !== null ? item.finalgrade >= item.gradepass : null
    };
  });
}

module.exports = {
  toLetterGrade,
  ensureCourseTotalItem,
  upsertModGradeItem,
  recordGrade,
  recomputeCourseTotal,
  getStudentCourseGrades
};
