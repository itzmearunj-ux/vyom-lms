'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { DatabaseSync } = require('node:sqlite');

const { initSchema } = require('../src/db/schema');
const { seedDatabase } = require('../src/db/seed');
const { createServer } = require('../src/server');

async function request(baseUrl, path, { method = 'GET', body, cookie } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (cookie) headers.Cookie = cookie;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });
  const setCookie = res.headers.get('set-cookie');
  const json = await res.json().catch(() => ({}));
  return { status: res.status, data: json, cookie: setCookie ? setCookie.split(';')[0] : cookie };
}

test('Moodle LMS end-to-end architecture & inbuilt SQLite DB tests', async (t) => {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON;');
  initSchema(db);
  const seedResult = seedDatabase(db);
  assert.equal(seedResult.seeded, true);
  assert.equal(seedResult.courses, 21);

  const server = createServer(db);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  t.after(() => {
    server.close();
    db.close();
  });

  await t.test('Catalog exposes 21 seeded courses (including Coddy & CBSE/JEE 9-12) across 10 categories', async () => {
    const catRes = await request(baseUrl, '/api/categories');
    assert.equal(catRes.status, 200);
    assert.equal(catRes.data.categories.length, 10);

    const courseRes = await request(baseUrl, '/api/courses');
    assert.equal(courseRes.status, 200);
    assert.equal(courseRes.data.courses.length, 21);

    let totalTopicQuizzes = 0;
    let totalInteractiveLabs = 0;
    for (const course of courseRes.data.courses) {
      const detail = await request(baseUrl, `/api/courses/${course.id}`);
      assert.ok(detail.data.course.animation && detail.data.course.animation.storyboard.length >= 2, `${course.shortname} should auto-populate interactive animation`);
      const topicSections = detail.data.sections.filter((s) => s.section > 0);
      assert.equal(topicSections.length, 3, `${course.shortname} should have 3 topic modules`);
      for (const sec of topicSections) {
        assert.equal(sec.modules.some((m) => m.modname === 'quiz'), true, `${course.shortname} "${sec.name}" must contain a quiz`);
        assert.equal(sec.modules.some((m) => m.modname === 'interactive'), true, `${course.shortname} "${sec.name}" must contain an interactive lab`);
        totalTopicQuizzes += sec.modules.filter((m) => m.modname === 'quiz').length;
        totalInteractiveLabs += sec.modules.filter((m) => m.modname === 'interactive').length;
      }
    }
    assert.equal(totalTopicQuizzes, 63);
    assert.equal(totalInteractiveLabs, 63);
  });

  await t.test('Student login, self-enrolment, quiz auto-grading, and gradebook sync', async () => {
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    assert.equal(login.status, 200);
    assert.equal(login.data.user.username, 'alex.student');
    const studentCookie = login.cookie;

    // Self-enrol into CLD204 (courseId 5)
    const courses = await request(baseUrl, '/api/courses', { cookie: studentCookie });
    const cld = courses.data.courses.find((c) => c.shortname === 'CLD204');
    assert.ok(cld);
    assert.equal(cld.enrolled, false);

    const enrol = await request(baseUrl, `/api/courses/${cld.id}/enrol`, {
      method: 'POST',
      body: {},
      cookie: studentCookie
    });
    assert.equal(enrol.status, 200);
    assert.equal(enrol.data.enrolled, true);

    // Fetch CLD204 sections
    const detail = await request(baseUrl, `/api/courses/${cld.id}`, { cookie: studentCookie });

    // Complete Topic 1 Interactive Lab in CLD204 (flashcard flip + 2 steps)
    const mod1 = detail.data.sections.find((s) => s.section === 1);
    const labMod = mod1.modules.find((m) => m.modname === 'interactive');
    assert.ok(labMod);
    const labAct = await request(baseUrl, `/api/activities/${labMod.cmId}`, { cookie: studentCookie });
    assert.equal(labAct.status, 200);
    assert.equal(labAct.data.data.cards.length, 3);
    assert.equal(labAct.data.data.steps.length, 2);

    const flipRes = await request(baseUrl, `/api/interactive/${labAct.data.data.id}/flip`, {
      method: 'POST',
      body: { cardIndex: 0 },
      cookie: studentCookie
    });
    assert.equal(flipRes.status, 200);

    const step0 = await request(baseUrl, `/api/interactive/${labAct.data.data.id}/check-step`, {
      method: 'POST',
      body: { stepIndex: 0, selectedIndex: 1 },
      cookie: studentCookie
    });
    assert.equal(step0.data.correct, true);

    const step1 = await request(baseUrl, `/api/interactive/${labAct.data.data.id}/check-step`, {
      method: 'POST',
      body: { stepIndex: 1, selectedIndex: 0 },
      cookie: studentCookie
    });
    assert.equal(step1.data.correct, true);
    assert.equal(step1.data.completedLab, true);

    // Locate Module 2 quiz
    const mod2 = detail.data.sections.find((s) => s.section === 2);
    const quizMod = mod2.modules.find((m) => m.modname === 'quiz');
    assert.ok(quizMod);

    const quizAct = await request(baseUrl, `/api/activities/${quizMod.cmId}`, { cookie: studentCookie });
    assert.equal(quizAct.status, 200);
    assert.equal(quizAct.data.data.questions.length, 2);

    // Start and submit quiz with all correct answers (index 1 for both CLD204 questions)
    const startAttempt = await request(baseUrl, `/api/quizzes/${quizAct.data.data.id}/attempts`, {
      method: 'POST',
      body: {},
      cookie: studentCookie
    });
    assert.equal(startAttempt.status, 201);

    const answers = {};
    for (const q of quizAct.data.data.questions) {
      answers[String(q.id)] = 1;
    }
    const submitAttempt = await request(baseUrl, `/api/quiz-attempts/${startAttempt.data.attempt.id}/submit`, {
      method: 'POST',
      body: { answers },
      cookie: studentCookie
    });
    assert.equal(submitAttempt.status, 200);
    assert.equal(submitAttempt.data.result.percentage, 100);

    // Verify Gradebook updated automatically
    const grades = await request(baseUrl, `/api/courses/${cld.id}/grades`, { cookie: studentCookie });
    assert.equal(grades.status, 200);
    const totalItem = grades.data.items.find((i) => i.itemtype === 'course');
    assert.equal(totalItem.finalgrade, 100);
    assert.equal(totalItem.letter, 'A');
  });

  await t.test('RBAC blocks student from grading, allows instructor to grade & notify', async () => {
    const stuLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    const instLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'dr.sarah', password: 'Teach@2026' }
    });

    const cs101 = (await request(baseUrl, '/api/courses?search=CS101')).data.courses[0];
    const detail = await request(baseUrl, `/api/courses/${cs101.id}`, { cookie: instLogin.cookie });
    const assignMod = detail.data.sections.flatMap((s) => s.modules).find((m) => m.modname === 'assign');
    const assignAct = await request(baseUrl, `/api/activities/${assignMod.cmId}`, { cookie: instLogin.cookie });

    assert.equal(assignAct.data.data.submissions.length, 1);
    const mayaSub = assignAct.data.data.submissions[0];

    // Student cannot grade
    const forbidden = await request(baseUrl, `/api/assignments/${assignAct.data.data.id}/grade`, {
      method: 'POST',
      body: { userid: mayaSub.userid, grade: 90, feedback: 'Nice' },
      cookie: stuLogin.cookie
    });
    assert.equal(forbidden.status, 403);

    // Instructor grades Maya's submission
    const graded = await request(baseUrl, `/api/assignments/${assignAct.data.data.id}/grade`, {
      method: 'POST',
      body: { userid: mayaSub.userid, grade: 95, feedback: 'Clean O(V+E) BFS implementation!' },
      cookie: instLogin.cookie
    });
    assert.equal(graded.status, 200);
    assert.equal(graded.data.grade, 95);
  });

  await t.test('Site Admin DB Inspector returns inbuilt SQLite mdl_* tables', async () => {
    const admLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'Admin@2026' }
    });
    const inspector = await request(baseUrl, '/api/admin/db-inspector?table=mdl_course', {
      cookie: admLogin.cookie
    });
    assert.equal(inspector.status, 200);
    assert.ok(inspector.data.tables.some((tbl) => tbl.name === 'mdl_course'));
    assert.ok(inspector.data.tables.some((tbl) => tbl.name === 'mdl_grade_items'));
    assert.ok(inspector.data.tables.some((tbl) => tbl.name === 'mdl_live_sessions'));
    assert.ok(inspector.data.tables.some((tbl) => tbl.name === 'mdl_marketing_campaigns'));
    assert.equal(inspector.data.rows.length, 21);
  });

  await t.test('Any individual can create courses, aggregate content, render video slides, book 1-on-1 live classes & generate IG campaigns', async () => {
    const stuLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    const cookie = stuLogin.cookie;

    // 1. Individual creates a non-tech mentorship course
    const catRes = await request(baseUrl, '/api/categories');
    const bizCat = catRes.data.categories.find((c) => c.idnumber === 'CAT-BIZ');
    const newCourse = await request(baseUrl, '/api/courses', {
      method: 'POST',
      body: {
        shortname: 'MUS101',
        fullname: 'Acoustic Guitar & Songwriting Mentorship',
        category: bizCat.id,
        course_type: 'mentorship_1on1',
        summary: 'Learn chord voicings and arrangement with 1-on-1 live feedback.'
      },
      cookie
    });
    assert.equal(newCourse.status, 201);
    assert.equal(newCourse.data.course_type, 'mentorship_1on1');

    // 2. Aggregator import attached straight into Topic 1
    const cDetail = await request(baseUrl, `/api/courses/${newCourse.data.id}`, { cookie });
    const sec1 = cDetail.data.sections.find((s) => s.section === 1);
    const aggRes = await request(baseUrl, '/api/aggregator/import', {
      method: 'POST',
      body: {
        title: 'Circle of Fifths Reference Guide',
        source_type: 'article',
        source_url: 'https://example.org/circle-of-fifths',
        domain_tag: 'Arts & Music',
        summary: 'Visual harmonic progressions for songwriters.',
        courseid: newCourse.data.id,
        sectionId: sec1.id
      },
      cookie
    });
    assert.equal(aggRes.status, 201);
    assert.equal(aggRes.data.count, 1);

    // 3. Video Studio slide lecture publish
    const vidRes = await request(baseUrl, '/api/video/upload', {
      method: 'POST',
      body: {
        name: 'Chord Transitions Visual Lecture',
        slides: [{ title: 'Open Chords', subtitle: 'Lesson 1', body: 'Smooth voice leading.', bg: '#0f172a' }],
        transcript: 'Practice smooth transitions at 60 BPM.',
        courseid: newCourse.data.id,
        sectionId: sec1.id
      },
      cookie
    });
    assert.equal(vidRes.status, 201);
    assert.ok(vidRes.data.cmId);

    // 4. Live 1-to-1 session creation + exclusivity check
    const liveCreate = await request(baseUrl, '/api/live', {
      method: 'POST',
      body: {
        name: '1-on-1 Fretboard Check-In',
        session_mode: '1on1',
        duration_minutes: 30,
        courseid: newCourse.data.id
      },
      cookie
    });
    assert.equal(liveCreate.status, 201);

    const mayaLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'maya.patel', password: 'Learn@2026' }
    });
    const book1 = await request(baseUrl, `/api/live/${liveCreate.data.id}/book`, {
      method: 'POST',
      body: { slot_label: '5:00 PM Slot' },
      cookie: mayaLogin.cookie
    });
    assert.equal(book1.status, 200);

    // Second user cannot double-book a 1-on-1 session
    const sarahLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'dr.sarah', password: 'Teach@2026' }
    });
    const book2 = await request(baseUrl, `/api/live/${liveCreate.data.id}/book`, {
      method: 'POST',
      body: {},
      cookie: sarahLogin.cookie
    });
    assert.equal(book2.status, 409);

    // 5. Marketing Campaign Generation & Promo Card SVG
    const campRes = await request(baseUrl, '/api/marketing/generate', {
      method: 'POST',
      body: {
        courseid: newCourse.data.id,
        target_audience: 'Aspiring Musicians & Hobbyists',
        tone: 'Warm & Encouraging'
      },
      cookie
    });
    assert.equal(campRes.status, 201);
    assert.ok(campRes.data.campaign.caption.length > 20);

    const svgFetch = await fetch(`${baseUrl}/api/marketing/card/${campRes.data.campaign.id}.svg`);
    assert.equal(svgFetch.status, 200);
    const svgText = await svgFetch.text();
    assert.ok(svgText.includes('VYOM'));

    // Publishing without IG credentials cleanly returns 400 config guard
    const pubRes = await request(baseUrl, `/api/marketing/${campRes.data.campaign.id}/publish-instagram`, {
      method: 'POST',
      body: { image_url: 'https://example.org/promo.jpg' },
      cookie
    });
    assert.equal(pubRes.status, 400);

    // 6. Live Meeting WebRTC Signaling endpoint
    const sigRes = await request(baseUrl, `/api/live/${liveCreate.data.id}/signal`, {
      method: 'POST',
      body: { type: 'join', fromPeer: 'peer-test-1' },
      cookie
    });
    assert.equal(sigRes.status, 200);
  });

  await t.test('AI Chatbot auto-replies with matching courses, captures unmet requirements, and emails Admin', async () => {
    // 1. Visitor asks for video rendering -> auto-matches FILM210
    const matchChat = await request(baseUrl, '/api/chatbot/message', {
      method: 'POST',
      body: { message: 'I want to learn video rendering and cinema' }
    });
    assert.equal(matchChat.status, 200);
    assert.ok(matchChat.data.reply.courses.some((c) => c.shortname === 'FILM210'));

    // 2. Visitor asks for an unavailable niche topic -> enters requirement capture
    const missChat = await request(baseUrl, '/api/chatbot/message', {
      method: 'POST',
      body: { sessionId: matchChat.data.sessionId, message: 'Aerospace Cryogenic Propulsion Engineering' }
    });
    assert.equal(missChat.status, 200);
    assert.equal(missChat.data.reply.courses.length, 0);
    assert.equal(missChat.data.reply.showInquiryForm, true);

    // 3. Submit client inquiry -> logs inquiry + queues/sends Admin email
    const inqRes = await request(baseUrl, '/api/chatbot/inquiry', {
      method: 'POST',
      body: {
        sessionId: matchChat.data.sessionId,
        client_name: 'Elena Vance',
        client_email: 'elena.client@example.com',
        requested_topic: 'Aerospace Cryogenic Propulsion Engineering',
        preferred_format: '1-on-1 Live Meeting / Coaching',
        details: 'Looking for a senior professor for 4 weekly 1-to-1 mentoring sessions.'
      }
    });
    assert.equal(inqRes.status, 201);
    assert.equal(inqRes.data.toEmail, 'admin@vyom.edu');

    // 4. Site Admin sees inquiry & generated email in /api/admin/inquiries
    const admLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'Admin@2026' }
    });
    const admInq = await request(baseUrl, '/api/admin/inquiries', { cookie: admLogin.cookie });
    assert.equal(admInq.status, 200);
    assert.equal(admInq.data.inquiries.length, 1);
    assert.equal(admInq.data.inquiries[0].client_email, 'elena.client@example.com');
    assert.equal(admInq.data.outbox.length, 1);
    assert.ok(admInq.data.outbox[0].subject.includes('Aerospace Cryogenic Propulsion Engineering'));
  });

  await t.test('Animation Video Studio parses script into animated storyboard & saves to SQLite', async () => {
    const stuLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    const cookie = stuLogin.cookie;

    const sbRes = await request(baseUrl, '/api/animation/storyboard', {
      method: 'POST',
      body: {
        title: 'Supply Chain Growth Explainer',
        script_text: '[Scene: Problem]\nManual tracking slows delivery.\n\n[Scene: Growth Metrics]\nAutomated routing lifts on-time score by 35 percent.',
        sec_per_scene: 4
      },
      cookie
    });
    assert.equal(sbRes.status, 200);
    assert.equal(sbRes.data.scenes.length, 2);
    assert.equal(sbRes.data.scenes[1].visual_type, 'bar_chart_flow');

    const saveRes = await request(baseUrl, '/api/animation/save', {
      method: 'POST',
      body: {
        title: 'Supply Chain Growth Explainer',
        script_text: 'Sample script',
        storyboard: sbRes.data.scenes,
        theme: 'executive_midnight',
        duration_seconds: 8
      },
      cookie
    });
    assert.equal(saveRes.status, 201);
    assert.ok(saveRes.data.animationId);

    const listRes = await request(baseUrl, '/api/animation');
    assert.equal(listRes.status, 200);
    assert.ok(listRes.data.animations.length >= 22);
    assert.equal(listRes.data.animations[0].title, 'Supply Chain Growth Explainer');

    const langRes = await request(baseUrl, '/api/animation/languages');
    assert.equal(langRes.status, 200);
    assert.ok(langRes.data.languages.length >= 12);
    assert.ok(langRes.data.visualTypes.includes('animal_lion'));
    assert.ok(langRes.data.visualTypes.includes('animal_elephant'));
    assert.ok(langRes.data.visualTypes.includes('two_characters_dialogue'));

    const wildSb = await request(baseUrl, '/api/animation/storyboard', {
      method: 'POST',
      body: {
        title: 'Wildlife Story',
        script_text: 'The lion walks the savannah.\n\nAn elephant drinks water.\n\nFish swim in the ocean.'
      },
      cookie
    });
    assert.equal(wildSb.status, 200);
    assert.equal(wildSb.data.scenes[0].visual_type, 'animal_lion');
    assert.equal(wildSb.data.scenes[1].visual_type, 'animal_elephant');
    assert.equal(wildSb.data.scenes[2].visual_type, 'animal_ocean_fish');
  });

  await t.test('Coddy tracks execute live Python, JavaScript, and SQL coding challenges and persist progress', async () => {
    const login = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    assert.equal(login.status, 200);
    const cookie = login.cookie;

    const coursesRes = await request(baseUrl, '/api/courses', { cookie });
    const py = coursesRes.data.courses.find((c) => c.shortname === 'PY101');
    const js = coursesRes.data.courses.find((c) => c.shortname === 'JS102');
    const sql = coursesRes.data.courses.find((c) => c.shortname === 'SQL105');
    assert.ok(py && js && sql, 'PY101, JS102, and SQL105 Coddy courses should exist');

    // 1. Run Python coding challenge inside PY101 Topic 1 lab
    const pyDetail = await request(baseUrl, `/api/courses/${py.id}`, { cookie });
    const pyLabCm = pyDetail.data.sections.find((s) => s.section === 1).modules.find((m) => m.modname === 'interactive');
    const pyAct = await request(baseUrl, `/api/activities/${pyLabCm.cmId}`, { cookie });
    assert.equal(pyAct.status, 200);
    assert.equal(pyAct.data.data.steps[0].kind, 'code_challenge');

    const pyRun = await request(baseUrl, `/api/interactive/${pyAct.data.data.id}/run-code`, {
      method: 'POST',
      body: {
        stepIndex: 0,
        code: 'def sum_evens(nums):\n    total = 0\n    for n in nums:\n        if n % 2 == 0:\n            total = total + n\n    return total'
      },
      cookie
    });
    assert.equal(pyRun.status, 200);
    assert.equal(pyRun.data.allPassed, true);

    // Verify Topic 2 vowel challenge with `ch in "aeiou"`
    const pySec2LabCm = pyDetail.data.sections.find((s) => s.section === 2).modules.find((m) => m.modname === 'interactive');
    const pySec2Act = await request(baseUrl, `/api/activities/${pySec2LabCm.cmId}`, { cookie });
    const pyVowelRun = await request(baseUrl, `/api/interactive/${pySec2Act.data.data.id}/run-code`, {
      method: 'POST',
      body: {
        stepIndex: 0,
        code: 'def count_vowels(text):\n    count = 0\n    for ch in text.lower():\n        if ch in "aeiou":\n            count = count + 1\n    return count'
      },
      cookie
    });
    assert.equal(pyVowelRun.status, 200);
    assert.equal(pyVowelRun.data.allPassed, true);

    // 2. Enrol & run JavaScript coding challenge in JS102
    await request(baseUrl, `/api/courses/${js.id}/enrol`, { method: 'POST', body: {}, cookie });
    const jsDetail = await request(baseUrl, `/api/courses/${js.id}`, { cookie });
    const jsLabCm = jsDetail.data.sections.find((s) => s.section === 1).modules.find((m) => m.modname === 'interactive');
    const jsAct = await request(baseUrl, `/api/activities/${jsLabCm.cmId}`, { cookie });

    const jsRun = await request(baseUrl, `/api/interactive/${jsAct.data.data.id}/run-code`, {
      method: 'POST',
      body: {
        stepIndex: 0,
        code: 'function filterActiveNames(users) { return users.filter((u) => u.active).map((u) => u.name); }'
      },
      cookie
    });
    assert.equal(jsRun.status, 200);
    assert.equal(jsRun.data.allPassed, true);

    // 3. Enrol & run live in-memory SQL query challenge in SQL105
    await request(baseUrl, `/api/courses/${sql.id}/enrol`, { method: 'POST', body: {}, cookie });
    const sqlDetail = await request(baseUrl, `/api/courses/${sql.id}`, { cookie });
    const sqlLabCm = sqlDetail.data.sections.find((s) => s.section === 1).modules.find((m) => m.modname === 'interactive');
    const sqlAct = await request(baseUrl, `/api/activities/${sqlLabCm.cmId}`, { cookie });

    const sqlRun = await request(baseUrl, `/api/interactive/${sqlAct.data.data.id}/run-code`, {
      method: 'POST',
      body: {
        stepIndex: 0,
        code: "SELECT name, score FROM learners WHERE country = 'India' AND score >= 85 ORDER BY score DESC;"
      },
      cookie
    });
    assert.equal(sqlRun.status, 200);
    assert.equal(sqlRun.data.allPassed, true);
    assert.equal(sqlRun.data.completedLab, true);
    assert.equal(sqlRun.data.rows.length, 2);
  });

  await t.test('Online Editor, CBSE/JEE solvers, Tech coding upgrades, Session Drafts & Postgres SQL Export', async () => {
    const stuLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'alex.student', password: 'Learn@2026' }
    });
    const cookie = stuLogin.cookie;

    // 1. Standalone Online Editor runs Python & SQL
    const edPy = await request(baseUrl, '/api/editor/run', {
      method: 'POST',
      body: { language: 'python', code: 'print("Hello VYOM", 3 + 4)' },
      cookie
    });
    assert.equal(edPy.status, 200);
    assert.equal(edPy.data.ok, true);
    assert.ok(edPy.data.output.includes('Hello VYOM 7'));

    // 2. CBSE Physics course exists & executes projectile simulator
    const coursesRes = await request(baseUrl, '/api/courses', { cookie });
    const phy = coursesRes.data.courses.find((c) => c.shortname === 'PHY1112');
    const cs = coursesRes.data.courses.find((c) => c.shortname === 'CS101');
    assert.ok(phy && cs);
    await request(baseUrl, `/api/courses/${phy.id}/enrol`, { method: 'POST', body: {}, cookie });
    const phyDetail = await request(baseUrl, `/api/courses/${phy.id}`, { cookie });
    const phyLabCm = phyDetail.data.sections.find((s) => s.section === 1).modules.find((m) => m.modname === 'interactive');
    const phyAct = await request(baseUrl, `/api/activities/${phyLabCm.cmId}`, { cookie });
    const phyRun = await request(baseUrl, `/api/interactive/${phyAct.data.data.id}/run-code`, {
      method: 'POST',
      body: { stepIndex: 0, code: 'def max_height(u):\n    return (u * u) // 20' },
      cookie
    });
    assert.equal(phyRun.data.allPassed, true);

    // 3. Tech course CS101 includes live Python coding test (two_sum_pair) & preserves session draft
    const csDetail = await request(baseUrl, `/api/courses/${cs.id}`, { cookie });
    const csLabCm = csDetail.data.sections.find((s) => s.section === 1).modules.find((m) => m.modname === 'interactive');
    const draftSave = await request(baseUrl, `/api/activities/${csLabCm.cmId}/draft`, {
      method: 'PUT',
      body: { state: { codeByStep: { '2': 'def two_sum_pair(nums, target):\n    return True' } } },
      cookie
    });
    assert.equal(draftSave.status, 200);
    const csActReloaded = await request(baseUrl, `/api/activities/${csLabCm.cmId}`, { cookie });
    assert.ok(csActReloaded.data.draft.codeByStep['2'].includes('two_sum_pair'));
    assert.equal(csActReloaded.data.data.steps[2].kind, 'code_challenge');

    // Manual Mark-as-Done bypass on interactive/quiz is blocked
    const bypass = await request(baseUrl, `/api/activities/${csLabCm.cmId}/completion`, {
      method: 'POST',
      body: { completed: true },
      cookie
    });
    assert.equal(bypass.status, 400);

    // 4. Admin populates animations & exports PostgreSQL SQL migration script
    const admLogin = await request(baseUrl, '/api/auth/login', {
      method: 'POST',
      body: { username: 'admin', password: 'Admin@2026' }
    });
    const pgExport = await fetch(`${baseUrl}/api/admin/export-postgres.sql`, {
      headers: { Cookie: admLogin.cookie }
    });
    assert.equal(pgExport.status, 200);
    const pgSql = await pgExport.text();
    assert.ok(pgSql.includes('CREATE TABLE IF NOT EXISTS mdl_course'));
    assert.ok(pgSql.includes('ALTER TABLE public."mdl_course" ENABLE ROW LEVEL SECURITY;'));
    assert.ok(pgSql.includes('INSERT INTO public."mdl_activity_drafts"') || pgSql.includes('CREATE TABLE IF NOT EXISTS mdl_activity_drafts'));
  });
});
