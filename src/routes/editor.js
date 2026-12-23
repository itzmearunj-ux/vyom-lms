'use strict';

const { DatabaseSync } = require('node:sqlite');
const { withTransaction } = require('../db/connection');
const { canEditCourse } = require('../lib/auth');
const {
  addPageActivity,
  addQuizActivity,
  addInteractiveActivity
} = require('../lib/courseBuilder');
const { runJavaScriptChallenge, runPythonChallenge } = require('../lib/codeRunner');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

const PLAYGROUND_SQL_SETUP = `
  CREATE TABLE learners (id INTEGER, name TEXT, track TEXT, grade_level TEXT, score INTEGER);
  INSERT INTO learners VALUES
    (1, 'Priya', 'Python & AI', 'Tech', 95),
    (2, 'Arun', 'Cloud & DevOps', 'Tech', 89),
    (3, 'Megha', 'JEE Physics', 'Class 12', 93),
    (4, 'Rohan', 'CBSE Maths', 'Class 10', 87),
    (5, 'Kavya', 'SQL Analytics', 'Tech', 91);

  CREATE TABLE experiments (id INTEGER, subject TEXT, formula TEXT, constant_val TEXT);
  INSERT INTO experiments VALUES
    (1, 'Physics', 'F = m * a', 'g = 9.8 m/s^2'),
    (2, 'Chemistry', 'PV = nRT', 'R = 8.314 J/mol*K'),
    (3, 'Maths', 'd/dx(x^n) = n*x^(n-1)', 'pi = 3.14159');
`;

function runSqlPlayground(sqlQuery) {
  const mem = new DatabaseSync(':memory:');
  try {
    mem.exec(PLAYGROUND_SQL_SETUP);
    const cleaned = String(sqlQuery || '').trim();
    if (!cleaned) return { ok: false, error: 'SQL query cannot be empty.', columns: [], rows: [] };
    if (!/^(select|with|pragma)\b/i.test(cleaned)) {
      return { ok: false, error: 'Editor SQL sandbox allows SELECT / WITH / PRAGMA read queries.', columns: [], rows: [] };
    }
    const rows = mem.prepare(cleaned).all().map((r) => ({ ...r }));
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    return { ok: true, columns, rows };
  } catch (err) {
    return { ok: false, error: err.message, columns: [], rows: [] };
  } finally {
    mem.close();
  }
}

async function handleEditorRoutes(req, res, pathname, { db, user }) {
  if (!pathname.startsWith('/api/editor')) return false;

  if (req.method === 'POST' && pathname === '/api/editor/run') {
    const body = await readJsonBody(req);
    const language = String(body.language || 'python').toLowerCase();
    const code = String(body.code || '');

    if (!code.trim()) {
      return sendError(res, 400, 'Code editor content cannot be empty.');
    }

    if (language === 'sql') {
      const out = runSqlPlayground(code);
      return sendJson(res, 200, { language: 'sql', ...out });
    }

    if (language === 'python') {
      const resPy = runPythonChallenge(code, [{ mode: 'stdout', label: 'Execution', expected: '' }]);
      return sendJson(res, 200, {
        language: 'python',
        ok: resPy.ok && !resPy.error,
        output: resPy.output || '(Finished with no print output)',
        error: resPy.error || ''
      });
    }

    const resJs = runJavaScriptChallenge(code, [{ mode: 'stdout', label: 'Execution', expected: '' }]);
    return sendJson(res, 200, {
      language: 'javascript',
      ok: resJs.ok && !resJs.error,
      output: resJs.output || '(Finished with no console.log output)',
      error: resJs.error || ''
    });
  }

  // Publish authored code challenge / lesson / quiz into a course from the Online Editor
  if (req.method === 'POST' && pathname === '/api/editor/publish') {
    if (!user) return sendError(res, 401, 'Sign in required to publish activities into courses.');
    const body = await readJsonBody(req);
    const courseId = Number(body.courseId);
    const sectionId = Number(body.sectionId);
    const activityKind = String(body.activityKind || 'code_challenge');
    const title = String(body.title || '').trim();

    if (!courseId || !sectionId || !title) {
      return sendError(res, 400, 'Course, topic section, and title are required.');
    }
    if (!canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'Instructor or Admin permissions required for this course.');
    }

    const maxSort = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_modules WHERE section = ?').get(sectionId);
    const sortorder = Number(maxSort.m) + 1;

    const created = withTransaction(db, () => {
      if (activityKind === 'page') {
        return addPageActivity(db, {
          course: courseId,
          sectionId,
          name: title,
          intro: String(body.intro || 'Authored in VYOM Online Editor'),
          content: String(body.content || ''),
          reading_minutes: Number(body.reading_minutes || 8),
          sortorder
        });
      }

      if (activityKind === 'quiz') {
        const questions = Array.isArray(body.questions) && body.questions.length > 0
          ? body.questions
          : [{
            questiontext: String(body.q_text || 'Concept check'),
            options: Array.isArray(body.q_options) ? body.q_options : ['Option A', 'Option B', 'Option C'],
            correct_index: Number(body.q_correct || 0),
            explanation: String(body.q_explanation || 'Authored by instructor.')
          }];
        return addQuizActivity(db, {
          course: courseId,
          sectionId,
          name: title,
          intro: String(body.intro || 'Published via VYOM Editor'),
          questions,
          sortorder
        });
      }

      // Default: Interactive Live Coding Challenge
      const language = String(body.language || 'python').toLowerCase();
      const fnName = String(body.fn_name || 'solve').trim();
      const starterCode = String(body.starter_code || '');
      const solutionCode = String(body.solution_code || starterCode);
      const tests = Array.isArray(body.tests) && body.tests.length > 0
        ? body.tests
        : [{ label: 'Output check', args: [], expected: body.expected }];

      return addInteractiveActivity(db, {
        course: courseId,
        sectionId,
        name: title,
        intro: String(body.intro || 'Live coding challenge authored in VYOM Online Editor'),
        lab_type: 'code_playground',
        cards: [{ front: `${language.toUpperCase()} Challenge`, back: `Implement ${fnName} and run automated tests.` }],
        steps: [{
          kind: 'code_challenge',
          language,
          fn_name: fnName,
          title,
          prompt: String(body.prompt || 'Solve the coding task below and click Run & Test Code.'),
          starter_code: starterCode,
          solution_code: solutionCode,
          hint: String(body.hint || 'Break down edge cases step by step.'),
          explanation: String(body.explanation || 'All automated tests passed!'),
          tests
        }],
        sortorder
      });
    });

    return sendJson(res, 201, { ok: true, ...created });
  }

  return false;
}

module.exports = {
  handleEditorRoutes
};
