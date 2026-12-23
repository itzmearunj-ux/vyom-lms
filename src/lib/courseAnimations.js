'use strict';

function pickDomainSceneTypes(course) {
  const txt = `${course.shortname || ''} ${course.fullname || ''} ${course.category_name || ''}`.toLowerCase();
  if (/(phy|physics|rocket|motion|mechanics|optics|space)/.test(txt)) {
    return ['space_rocket', 'classroom_scene', 'orbital_diagram', 'bar_chart_flow'];
  }
  if (/(chem|chemistry|atomic|mole|organic|reaction|health|nutrition|clinical)/.test(txt)) {
    return ['orbital_diagram', 'medical_heart', 'classroom_scene', 'process_timeline'];
  }
  if (/(math|calculus|algebra|matrix|geometry|data|fin|sql)/.test(txt)) {
    return ['classroom_scene', 'bar_chart_flow', 'orbital_diagram', 'character_explainer'];
  }
  if (/(py|js|cs|web|ai|llm|cloud|sec|cyber|code)/.test(txt)) {
    return ['character_explainer', 'process_timeline', 'orbital_diagram', 'bar_chart_flow'];
  }
  if (/(biz|consult|pm|design|ux|law)/.test(txt)) {
    return ['two_characters_dialogue', 'bar_chart_flow', 'process_timeline', 'character_explainer'];
  }
  if (/(film|art|cinema|video)/.test(txt)) {
    return ['nature_forest', 'character_explainer', 'two_characters_dialogue', 'kinetic_typography'];
  }
  return ['character_explainer', 'orbital_diagram', 'process_timeline', 'classroom_scene'];
}

function buildCourseStoryboard(db, course) {
  const sections = db.prepare(`
    SELECT name, summary FROM mdl_course_sections
    WHERE course = ? AND section > 0 AND visible = 1
    ORDER BY section ASC LIMIT 3
  `).all(course.id);

  const types = pickDomainSceneTypes(course);
  const scenes = [
    {
      index: 0,
      title: `${course.shortname}: Overview`,
      narration: `${course.fullname}. ${course.summary}`,
      visual_type: types[0],
      keywords: [course.shortname, course.level || 'Interactive', 'VYOM'],
      duration_sec: 5
    }
  ];

  sections.forEach((sec, idx) => {
    scenes.push({
      index: idx + 1,
      title: sec.name.replace(/^Topic \d+:\s*/i, ''),
      narration: sec.summary || `${sec.name} covers interactive labs, coding exercises, and topic assessments.`,
      visual_type: types[(idx + 1) % types.length],
      keywords: ['Concept', 'Practice', 'Mastery'],
      duration_sec: 5
    });
  });

  if (scenes.length === 1) {
    scenes.push({
      index: 1,
      title: 'Interactive Practice & Mastery',
      narration: 'Complete all interactive labs, live code tests, and topic quizzes to earn full course completion.',
      visual_type: types[1],
      keywords: ['Hands-On', 'Tests', 'Verified'],
      duration_sec: 5
    });
  }

  return scenes;
}

/**
 * Automatically populates interactive storyboards in mdl_animations for every course
 * that does not yet have one (called on startup, course creation, and by Admin).
 */
function ensureCourseAnimations(db, { targetCourseId = null, overwrite = false } = {}) {
  const adminUser = db.prepare("SELECT id FROM mdl_user WHERE username = 'admin'").get()
    || db.prepare('SELECT id FROM mdl_user ORDER BY id ASC LIMIT 1').get();
  if (!adminUser) return { created: 0, totalCourses: 0 };

  const courses = targetCourseId
    ? db.prepare(`
        SELECT c.*, cat.name AS category_name
        FROM mdl_course c JOIN mdl_course_categories cat ON cat.id = c.category
        WHERE c.id = ?
      `).all(targetCourseId)
    : db.prepare(`
        SELECT c.*, cat.name AS category_name
        FROM mdl_course c JOIN mdl_course_categories cat ON cat.id = c.category
        ORDER BY c.id ASC
      `).all();

  const themes = ['executive_midnight', 'teal_innovation', 'champagne_editorial', 'violet_studio'];
  let created = 0;

  for (let i = 0; i < courses.length; i++) {
    const course = courses[i];
    const existing = db.prepare('SELECT id FROM mdl_animations WHERE courseid = ?').get(course.id);
    if (existing && !overwrite) continue;

    const storyboard = buildCourseStoryboard(db, course);
    const totalSec = storyboard.reduce((acc, s) => acc + (Number(s.duration_sec) || 5), 0);
    const scriptText = storyboard.map((s) => `[Scene: ${s.title}]\n${s.narration}`).join('\n\n');
    const title = `${course.shortname} — Interactive Course Animation`;
    const theme = themes[i % themes.length];

    if (existing && overwrite) {
      db.prepare(`
        UPDATE mdl_animations
        SET title = ?, script_text = ?, storyboard_json = ?, theme = ?, duration_seconds = ?
        WHERE id = ?
      `).run(title, scriptText, JSON.stringify(storyboard), theme, totalSec, existing.id);
      created++;
    } else {
      db.prepare(`
        INSERT INTO mdl_animations (userid, courseid, title, script_text, storyboard_json, theme, video_url, duration_seconds, created_at)
        VALUES (?, ?, ?, ?, ?, ?, '', ?, ?)
      `).run(
        course.created_by || adminUser.id,
        course.id,
        title,
        scriptText,
        JSON.stringify(storyboard),
        theme,
        totalSec,
        Date.now()
      );
      created++;
    }
  }

  return { created, totalCourses: courses.length };
}

module.exports = {
  ensureCourseAnimations,
  buildCourseStoryboard
};
