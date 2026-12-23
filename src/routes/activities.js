'use strict';

const { withTransaction } = require('../db/connection');
const { canAccessCourse, canEditCourse } = require('../lib/auth');
const { markCompletion } = require('../lib/courseBuilder');
const { recordGrade } = require('../lib/gradebook');
const { executeCodeChallenge } = require('../lib/codeRunner');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

async function handleActivityRoutes(req, res, pathname, { db, user }) {
  const actMatch = pathname.match(/^\/api\/activities\/(\d+)$/);
  if (req.method === 'GET' && actMatch) {
    if (!user) return sendError(res, 401, 'Please sign in to access course activities.');
    const cmId = Number(actMatch[1]);
    const cm = db.prepare(`
      SELECT cm.*, m.name AS modname, m.display_name AS moddisplay,
             c.shortname AS course_shortname, c.fullname AS course_fullname,
             COALESCE(cmc.completionstate, 0) AS completionstate
      FROM mdl_course_modules cm
      JOIN mdl_modules m ON m.id = cm.module
      JOIN mdl_course c ON c.id = cm.course
      LEFT JOIN mdl_course_modules_completion cmc
        ON cmc.coursemoduleid = cm.id AND cmc.userid = ?
      WHERE cm.id = ?
    `).get(user.id, cmId);

    if (!cm) return sendError(res, 404, 'Activity not found.');
    if (!canAccessCourse(db, user, cm.course)) {
      return sendError(res, 403, 'You must be enrolled in this course to view this activity.');
    }

    const canEdit = canEditCourse(db, user, cm.course);
    let data = null;

    if (cm.modname === 'page') {
      data = { ...db.prepare('SELECT * FROM mdl_page WHERE id = ?').get(cm.instance) };
    } else if (cm.modname === 'resource') {
      data = { ...db.prepare('SELECT * FROM mdl_resource WHERE id = ?').get(cm.instance) };
    } else if (cm.modname === 'forum') {
      const forum = { ...db.prepare('SELECT * FROM mdl_forum WHERE id = ?').get(cm.instance) };
      const discussions = db.prepare(`
        SELECT d.*, u.firstname, u.lastname, u.avatar_color,
               (SELECT COUNT(*) FROM mdl_forum_posts p WHERE p.discussion = d.id) AS post_count
        FROM mdl_forum_discussions d
        JOIN mdl_user u ON u.id = d.userid
        WHERE d.forum = ?
        ORDER BY d.pinned DESC, d.timemodified DESC
      `).all(forum.id).map((d) => {
        const posts = db.prepare(`
          SELECT p.*, u.firstname, u.lastname, u.avatar_color, u.department
          FROM mdl_forum_posts p
          JOIN mdl_user u ON u.id = p.userid
          WHERE p.discussion = ?
          ORDER BY p.created ASC
        `).all(d.id).map((p) => ({ ...p }));
        return { ...d, posts };
      });
      data = { ...forum, discussions };
    } else if (cm.modname === 'assign') {
      const assign = { ...db.prepare('SELECT * FROM mdl_assign WHERE id = ?').get(cm.instance) };
      const mySubmission = db.prepare(
        'SELECT * FROM mdl_assign_submission WHERE assignment = ? AND userid = ?'
      ).get(assign.id, user.id);
      const myGrade = db.prepare(
        'SELECT * FROM mdl_assign_grades WHERE assignment = ? AND userid = ?'
      ).get(assign.id, user.id);

      let submissions = null;
      if (canEdit) {
        submissions = db.prepare(`
          SELECT s.*, u.firstname, u.lastname, u.email, u.avatar_color,
                 g.grade AS graded_score, g.feedback AS graded_feedback, g.timemodified AS graded_at
          FROM mdl_assign_submission s
          JOIN mdl_user u ON u.id = s.userid
          LEFT JOIN mdl_assign_grades g ON g.assignment = s.assignment AND g.userid = s.userid
          WHERE s.assignment = ?
          ORDER BY s.timemodified DESC
        `).all(assign.id).map((row) => ({ ...row }));
      }

      data = {
        ...assign,
        mySubmission: mySubmission ? { ...mySubmission } : null,
        myGrade: myGrade ? { ...myGrade } : null,
        submissions
      };
    } else if (cm.modname === 'quiz') {
      const quiz = { ...db.prepare('SELECT * FROM mdl_quiz WHERE id = ?').get(cm.instance) };
      const questions = db.prepare(`
        SELECT id, qtype, questiontext, options_json, points, sortorder
        FROM mdl_quiz_questions
        WHERE quizid = ?
        ORDER BY sortorder ASC, id ASC
      `).all(quiz.id).map((q) => ({
        id: q.id,
        qtype: q.qtype,
        questiontext: q.questiontext,
        options: JSON.parse(q.options_json),
        points: q.points,
        sortorder: q.sortorder
      }));

      const attempts = db.prepare(`
        SELECT * FROM mdl_quiz_attempts
        WHERE quiz = ? AND userid = ?
        ORDER BY attempt DESC
      `).all(quiz.id, user.id).map((a) => {
        if (a.state === 'finished') {
          const review = db.prepare(`
            SELECT qa.questionid, qa.selected_index, qa.is_correct,
                   qq.questiontext, qq.options_json, qq.correct_index, qq.explanation, qq.points
            FROM mdl_quiz_answers qa
            JOIN mdl_quiz_questions qq ON qq.id = qa.questionid
            WHERE qa.attemptid = ?
            ORDER BY qq.sortorder ASC
          `).all(a.id).map((r) => ({
            ...r,
            options: JSON.parse(r.options_json)
          }));
          return { ...a, review };
        }
        return { ...a };
      });

      data = { ...quiz, questions, attempts };
    } else if (cm.modname === 'interactive') {
      const lab = { ...db.prepare('SELECT * FROM mdl_interactive WHERE id = ?').get(cm.instance) };
      const cards = JSON.parse(lab.cards_json || '[]');
      const rawSteps = JSON.parse(lab.steps_json || '[]');
      const savedState = db.prepare(
        'SELECT flipped_cards_json, solved_steps_json FROM mdl_interactive_state WHERE interactiveid = ? AND userid = ?'
      ).get(lab.id, user.id);

      const flippedCards = savedState ? JSON.parse(savedState.flipped_cards_json || '[]') : [];
      const solvedSteps = savedState ? JSON.parse(savedState.solved_steps_json || '[]') : [];

      const steps = rawSteps.map((s, idx) => ({
        index: idx,
        kind: s.kind || 'mcq',
        language: s.language || '',
        fn_name: s.fn_name || '',
        title: s.title,
        prompt: s.prompt,
        code: s.code || '',
        starter_code: s.starter_code || '',
        solution_code: s.solution_code || '',
        tests: s.tests || [],
        expected_rows: s.expected_rows || [],
        options: s.options || [],
        hint: s.hint || '',
        solved: solvedSteps.includes(idx),
        explanation: solvedSteps.includes(idx) ? (s.explanation || '') : '',
        correct_index: solvedSteps.includes(idx) ? s.correct_index : undefined
      }));

      data = {
        id: lab.id,
        name: lab.name,
        intro: lab.intro,
        lab_type: lab.lab_type,
        cards,
        steps,
        flippedCards,
        solvedSteps
      };
    } else if (cm.modname === 'video') {
      const vid = { ...db.prepare('SELECT * FROM mdl_video WHERE id = ?').get(cm.instance) };
      data = {
        ...vid,
        slides: JSON.parse(vid.slides_json || '[]')
      };
    } else if (cm.modname === 'liveclass') {
      const sess = db.prepare(`
        SELECT ls.*, u.firstname AS host_first, u.lastname AS host_last, u.persona AS host_persona, u.headline AS host_headline
        FROM mdl_live_sessions ls
        JOIN mdl_user u ON u.id = ls.host_userid
        WHERE ls.id = ?
      `).get(cm.instance);
      data = sess ? { ...sess, whiteboard: JSON.parse(sess.whiteboard_json || '[]') } : null;
    }

    const orderedCms = db.prepare(`
      SELECT cm.id AS cmId, m.name AS modname, cm.instance
      FROM mdl_course_modules cm
      JOIN mdl_course_sections cs ON cs.id = cm.section
      JOIN mdl_modules m ON m.id = cm.module
      WHERE cm.course = ? AND cm.visible = 1
      ORDER BY cs.section ASC, cm.sortorder ASC, cm.id ASC
    `).all(cm.course);
    const curIdx = orderedCms.findIndex((item) => item.cmId === cmId);
    const prevCm = curIdx > 0 ? orderedCms[curIdx - 1].cmId : null;
    const nextCm = curIdx >= 0 && curIdx < orderedCms.length - 1 ? orderedCms[curIdx + 1].cmId : null;

    const draftRow = db.prepare(
      'SELECT state_json, updated_at FROM mdl_activity_drafts WHERE userid = ? AND cmid = ?'
    ).get(user.id, cmId);
    const draft = draftRow ? JSON.parse(draftRow.state_json || '{}') : {};

    return sendJson(res, 200, {
      activity: { ...cm, canEdit, prevCm, nextCm },
      data,
      draft
    });
  }

  const interactiveFlipMatch = pathname.match(/^\/api\/interactive\/(\d+)\/flip$/);
  if (req.method === 'POST' && interactiveFlipMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const labId = Number(interactiveFlipMatch[1]);
    const lab = db.prepare('SELECT * FROM mdl_interactive WHERE id = ?').get(labId);
    if (!lab) return sendError(res, 404, 'Interactive lab not found.');
    if (!canAccessCourse(db, user, lab.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const cardIdx = Number(body.cardIndex);
    const existing = db.prepare(
      'SELECT flipped_cards_json, solved_steps_json FROM mdl_interactive_state WHERE interactiveid = ? AND userid = ?'
    ).get(labId, user.id);

    const flipped = new Set(existing ? JSON.parse(existing.flipped_cards_json || '[]') : []);
    flipped.add(cardIdx);
    const solved = existing ? JSON.parse(existing.solved_steps_json || '[]') : [];

    db.prepare(`
      INSERT INTO mdl_interactive_state (interactiveid, userid, flipped_cards_json, solved_steps_json, timemodified)
      VALUES (?, ?, ?, ?, ?)
      ON CONFLICT(interactiveid, userid) DO UPDATE SET
        flipped_cards_json = excluded.flipped_cards_json,
        timemodified = excluded.timemodified
    `).run(labId, user.id, JSON.stringify([...flipped]), JSON.stringify(solved), Date.now());

    return sendJson(res, 200, { ok: true, flippedCards: [...flipped] });
  }

  const interactiveStepMatch = pathname.match(/^\/api\/interactive\/(\d+)\/check-step$/);
  if (req.method === 'POST' && interactiveStepMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const labId = Number(interactiveStepMatch[1]);
    const lab = db.prepare('SELECT * FROM mdl_interactive WHERE id = ?').get(labId);
    if (!lab) return sendError(res, 404, 'Interactive lab not found.');
    if (!canAccessCourse(db, user, lab.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const stepIndex = Number(body.stepIndex);
    const selectedIndex = Number(body.selectedIndex);
    const steps = JSON.parse(lab.steps_json || '[]');
    const step = steps[stepIndex];
    if (!step) return sendError(res, 400, 'Invalid step index.');

    const isCorrect = selectedIndex === Number(step.correct_index);
    const existing = db.prepare(
      'SELECT flipped_cards_json, solved_steps_json FROM mdl_interactive_state WHERE interactiveid = ? AND userid = ?'
    ).get(labId, user.id);

    const flipped = existing ? JSON.parse(existing.flipped_cards_json || '[]') : [];
    const solvedSet = new Set(existing ? JSON.parse(existing.solved_steps_json || '[]') : []);

    if (isCorrect) {
      solvedSet.add(stepIndex);
      db.prepare(`
        INSERT INTO mdl_interactive_state (interactiveid, userid, flipped_cards_json, solved_steps_json, timemodified)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(interactiveid, userid) DO UPDATE SET
          solved_steps_json = excluded.solved_steps_json,
          timemodified = excluded.timemodified
      `).run(labId, user.id, JSON.stringify(flipped), JSON.stringify([...solvedSet]), Date.now());

      if (solvedSet.size >= steps.length) {
        const cm = db.prepare(`
          SELECT cm.id FROM mdl_course_modules cm
          JOIN mdl_modules m ON m.id = cm.module
          WHERE m.name = 'interactive' AND cm.instance = ?
        `).get(labId);
        if (cm) markCompletion(db, { cmId: cm.id, userid: user.id, state: 2 });
      }
    }

    return sendJson(res, 200, {
      correct: isCorrect,
      explanation: isCorrect ? (step.explanation || 'Great job!') : 'Not quite — check the hint and try again!',
      solvedSteps: [...solvedSet],
      completedLab: solvedSet.size >= steps.length
    });
  }

  const interactiveRunCodeMatch = pathname.match(/^\/api\/interactive\/(\d+)\/run-code$/);
  if (req.method === 'POST' && interactiveRunCodeMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const labId = Number(interactiveRunCodeMatch[1]);
    const lab = db.prepare('SELECT * FROM mdl_interactive WHERE id = ?').get(labId);
    if (!lab) return sendError(res, 404, 'Interactive lab not found.');
    if (!canAccessCourse(db, user, lab.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const stepIndex = Number(body.stepIndex);
    const code = String(body.code || '');
    const steps = JSON.parse(lab.steps_json || '[]');
    const step = steps[stepIndex];
    if (!step || step.kind !== 'code_challenge') {
      return sendError(res, 400, 'Invalid coding challenge step index.');
    }

    const exec = executeCodeChallenge(step, code);
    const existing = db.prepare(
      'SELECT flipped_cards_json, solved_steps_json FROM mdl_interactive_state WHERE interactiveid = ? AND userid = ?'
    ).get(labId, user.id);

    const flipped = existing ? JSON.parse(existing.flipped_cards_json || '[]') : [];
    const solvedSet = new Set(existing ? JSON.parse(existing.solved_steps_json || '[]') : []);

    if (exec.allPassed) {
      solvedSet.add(stepIndex);
      db.prepare(`
        INSERT INTO mdl_interactive_state (interactiveid, userid, flipped_cards_json, solved_steps_json, timemodified)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(interactiveid, userid) DO UPDATE SET
          solved_steps_json = excluded.solved_steps_json,
          timemodified = excluded.timemodified
      `).run(labId, user.id, JSON.stringify(flipped), JSON.stringify([...solvedSet]), Date.now());

      if (solvedSet.size >= steps.length) {
        const cm = db.prepare(`
          SELECT cm.id FROM mdl_course_modules cm
          JOIN mdl_modules m ON m.id = cm.module
          WHERE m.name = 'interactive' AND cm.instance = ?
        `).get(labId);
        if (cm) markCompletion(db, { cmId: cm.id, userid: user.id, state: 2 });
      }
    }

    return sendJson(res, 200, {
      ...exec,
      explanation: exec.allPassed ? (step.explanation || 'All tests passed!') : '',
      solvedSteps: [...solvedSet],
      completedLab: solvedSet.size >= steps.length
    });
  }

  const draftMatch = pathname.match(/^\/api\/activities\/(\d+)\/draft$/);
  if (req.method === 'PUT' && draftMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const cmId = Number(draftMatch[1]);
    const cm = db.prepare('SELECT id, course FROM mdl_course_modules WHERE id = ?').get(cmId);
    if (!cm) return sendError(res, 404, 'Activity not found.');
    if (!canAccessCourse(db, user, cm.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const existing = db.prepare('SELECT state_json FROM mdl_activity_drafts WHERE userid = ? AND cmid = ?').get(user.id, cmId);
    const merged = {
      ...(existing ? JSON.parse(existing.state_json || '{}') : {}),
      ...(body.state && typeof body.state === 'object' ? body.state : body)
    };
    db.prepare(`
      INSERT INTO mdl_activity_drafts (userid, cmid, state_json, updated_at)
      VALUES (?, ?, ?, ?)
      ON CONFLICT(userid, cmid) DO UPDATE SET
        state_json = excluded.state_json,
        updated_at = excluded.updated_at
    `).run(user.id, cmId, JSON.stringify(merged), Date.now());
    return sendJson(res, 200, { ok: true, draft: merged });
  }

  const compMatch = pathname.match(/^\/api\/activities\/(\d+)\/completion$/);
  if (req.method === 'POST' && compMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const cmId = Number(compMatch[1]);
    const cm = db.prepare(`
      SELECT cm.id, cm.course, m.name AS modname
      FROM mdl_course_modules cm JOIN mdl_modules m ON m.id = cm.module
      WHERE cm.id = ?
    `).get(cmId);
    if (!cm) return sendError(res, 404, 'Activity not found.');
    if (!canAccessCourse(db, user, cm.course)) return sendError(res, 403, 'Not enrolled.');

    if (['quiz', 'assign', 'interactive'].includes(cm.modname)) {
      return sendError(res, 400, 'Complete the quiz, assignment, or interactive steps to finish this activity.');
    }

    const body = await readJsonBody(req);
    if (!body.completed) {
      return sendError(res, 400, 'Manual un-completion is disabled; sessions stay recorded once completed.');
    }
    markCompletion(db, { cmId, userid: user.id, state: 1 });
    return sendJson(res, 200, { ok: true, completionstate: 1 });
  }

  const discMatch = pathname.match(/^\/api\/forums\/(\d+)\/discussions$/);
  if (req.method === 'POST' && discMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const forumId = Number(discMatch[1]);
    const forum = db.prepare('SELECT * FROM mdl_forum WHERE id = ?').get(forumId);
    if (!forum) return sendError(res, 404, 'Forum not found.');
    if (!canAccessCourse(db, user, forum.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const subject = String(body.subject || '').trim();
    const message = String(body.message || '').trim();
    if (!subject || !message) return sendError(res, 400, 'Subject and message are required.');

    const now = Date.now();
    const discId = withTransaction(db, () => {
      const dRes = db.prepare(`
        INSERT INTO mdl_forum_discussions (course, forum, name, userid, pinned, timemodified)
        VALUES (?, ?, ?, ?, 0, ?)
      `).run(forum.course, forumId, subject, user.id, now);
      const id = Number(dRes.lastInsertRowid);
      db.prepare(`
        INSERT INTO mdl_forum_posts (discussion, parent, userid, subject, message, created, modified)
        VALUES (?, 0, ?, ?, ?, ?, ?)
      `).run(id, user.id, subject, message, now, now);
      return id;
    });

    return sendJson(res, 201, { id: discId });
  }

  const postMatch = pathname.match(/^\/api\/discussions\/(\d+)\/posts$/);
  if (req.method === 'POST' && postMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const discussionId = Number(postMatch[1]);
    const disc = db.prepare('SELECT * FROM mdl_forum_discussions WHERE id = ?').get(discussionId);
    if (!disc) return sendError(res, 404, 'Discussion not found.');
    if (!canAccessCourse(db, user, disc.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const message = String(body.message || '').trim();
    if (!message) return sendError(res, 400, 'Reply message cannot be empty.');

    const now = Date.now();
    const resPost = withTransaction(db, () => {
      const r = db.prepare(`
        INSERT INTO mdl_forum_posts (discussion, parent, userid, subject, message, created, modified)
        VALUES (?, 0, ?, ?, ?, ?, ?)
      `).run(discussionId, user.id, `Re: ${disc.name}`, message, now, now);
      db.prepare('UPDATE mdl_forum_discussions SET timemodified = ? WHERE id = ?').run(now, discussionId);
      return Number(r.lastInsertRowid);
    });

    return sendJson(res, 201, { id: resPost });
  }

  const submitAssignMatch = pathname.match(/^\/api\/assignments\/(\d+)\/submit$/);
  if (req.method === 'POST' && submitAssignMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const assignId = Number(submitAssignMatch[1]);
    const assign = db.prepare('SELECT * FROM mdl_assign WHERE id = ?').get(assignId);
    if (!assign) return sendError(res, 404, 'Assignment not found.');
    if (!canAccessCourse(db, user, assign.course)) return sendError(res, 403, 'Not enrolled.');

    const body = await readJsonBody(req);
    const onlinetext = String(body.onlinetext || '').trim();
    const attachment_url = String(body.attachment_url || '').trim();
    if (!onlinetext && !attachment_url) {
      return sendError(res, 400, 'Provide submission text or an attachment URL.');
    }

    const now = Date.now();
    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO mdl_assign_submission (assignment, userid, status, onlinetext, attachment_url, timecreated, timemodified)
        VALUES (?, ?, 'submitted', ?, ?, ?, ?)
        ON CONFLICT(assignment, userid) DO UPDATE SET
          status = 'submitted',
          onlinetext = excluded.onlinetext,
          attachment_url = excluded.attachment_url,
          timemodified = excluded.timemodified
      `).run(assignId, user.id, onlinetext, attachment_url, now, now);

      const cm = db.prepare(`
        SELECT cm.id FROM mdl_course_modules cm
        JOIN mdl_modules m ON m.id = cm.module
        WHERE m.name = 'assign' AND cm.instance = ?
      `).get(assignId);
      if (cm) markCompletion(db, { cmId: cm.id, userid: user.id, state: 1 });
    });

    return sendJson(res, 200, { ok: true, status: 'submitted' });
  }

  const gradeAssignMatch = pathname.match(/^\/api\/assignments\/(\d+)\/grade$/);
  if (req.method === 'POST' && gradeAssignMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const assignId = Number(gradeAssignMatch[1]);
    const assign = db.prepare('SELECT * FROM mdl_assign WHERE id = ?').get(assignId);
    if (!assign) return sendError(res, 404, 'Assignment not found.');
    if (!canEditCourse(db, user, assign.course)) {
      return sendError(res, 403, 'Instructor or manager role required to grade assignments.');
    }

    const body = await readJsonBody(req);
    const studentId = Number(body.userid);
    const grade = Number(body.grade);
    const feedback = String(body.feedback || '').trim();

    if (!studentId || Number.isNaN(grade) || grade < 0 || grade > assign.grade) {
      return sendError(res, 400, `Grade must be between 0 and ${assign.grade}.`);
    }

    const now = Date.now();
    withTransaction(db, () => {
      db.prepare(`
        INSERT INTO mdl_assign_grades (assignment, userid, grader, grade, feedback, timemodified)
        VALUES (?, ?, ?, ?, ?, ?)
        ON CONFLICT(assignment, userid) DO UPDATE SET
          grader = excluded.grader,
          grade = excluded.grade,
          feedback = excluded.feedback,
          timemodified = excluded.timemodified
      `).run(assignId, studentId, user.id, grade, feedback, now);

      db.prepare(`
        UPDATE mdl_assign_submission SET status = 'graded', timemodified = ?
        WHERE assignment = ? AND userid = ?
      `).run(now, assignId, studentId);

      recordGrade(db, {
        courseid: assign.course,
        itemmodule: 'assign',
        iteminstance: assignId,
        userid: studentId,
        rawgrade: grade,
        feedback,
        graderId: user.id
      });

      const cm = db.prepare(`
        SELECT cm.id FROM mdl_course_modules cm
        JOIN mdl_modules m ON m.id = cm.module
        WHERE m.name = 'assign' AND cm.instance = ?
      `).get(assignId);
      if (cm) markCompletion(db, { cmId: cm.id, userid: studentId, state: 2 });

      db.prepare(`
        INSERT INTO mdl_notifications (useridfrom, useridto, subject, message, contexturl, timecreated)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        user.id,
        studentId,
        `Graded: ${assign.name}`,
        `Your submission received ${grade} / ${assign.grade}.${feedback ? ` Feedback: "${feedback}"` : ''}`,
        `#/course/${assign.course}`,
        now
      );
    });

    return sendJson(res, 200, { ok: true, grade });
  }

  const startQuizMatch = pathname.match(/^\/api\/quizzes\/(\d+)\/attempts$/);
  if (req.method === 'POST' && startQuizMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const quizId = Number(startQuizMatch[1]);
    const quiz = db.prepare('SELECT * FROM mdl_quiz WHERE id = ?').get(quizId);
    if (!quiz) return sendError(res, 404, 'Quiz not found.');
    if (!canAccessCourse(db, user, quiz.course)) return sendError(res, 403, 'Not enrolled.');

    const inProgress = db.prepare(
      "SELECT * FROM mdl_quiz_attempts WHERE quiz = ? AND userid = ? AND state = 'inprogress'"
    ).get(quizId, user.id);
    if (inProgress) {
      return sendJson(res, 200, { attempt: { ...inProgress } });
    }

    const countRow = db.prepare(
      'SELECT COUNT(*) AS cnt FROM mdl_quiz_attempts WHERE quiz = ? AND userid = ?'
    ).get(quizId, user.id);
    const attemptNum = Number(countRow.cnt) + 1;
    if (attemptNum > quiz.attempts_allowed) {
      return sendError(res, 400, `Maximum attempts (${quiz.attempts_allowed}) reached.`);
    }

    const now = Date.now();
    const resIns = db.prepare(`
      INSERT INTO mdl_quiz_attempts (quiz, userid, attempt, state, timestart)
      VALUES (?, ?, ?, 'inprogress', ?)
    `).run(quizId, user.id, attemptNum, now);

    const attempt = db.prepare('SELECT * FROM mdl_quiz_attempts WHERE id = ?').get(Number(resIns.lastInsertRowid));
    return sendJson(res, 201, { attempt: { ...attempt } });
  }

  const submitQuizMatch = pathname.match(/^\/api\/quiz-attempts\/(\d+)\/submit$/);
  if (req.method === 'POST' && submitQuizMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const attemptId = Number(submitQuizMatch[1]);
    const attempt = db.prepare('SELECT * FROM mdl_quiz_attempts WHERE id = ?').get(attemptId);
    if (!attempt || attempt.userid !== user.id) return sendError(res, 404, 'Quiz attempt not found.');
    if (attempt.state === 'finished') return sendError(res, 400, 'Attempt already submitted.');

    const quiz = db.prepare('SELECT * FROM mdl_quiz WHERE id = ?').get(attempt.quiz);
    const questions = db.prepare('SELECT * FROM mdl_quiz_questions WHERE quizid = ?').all(quiz.id);
    const body = await readJsonBody(req);
    const answersMap = body.answers || {};

    const result = withTransaction(db, () => {
      let earned = 0;
      let possible = 0;
      const now = Date.now();

      for (const q of questions) {
        possible += Number(q.points);
        const rawChoice = answersMap[String(q.id)];
        const selected = rawChoice === undefined || rawChoice === null ? null : Number(rawChoice);
        const isCorrect = selected !== null && selected === Number(q.correct_index) ? 1 : 0;
        if (isCorrect) earned += Number(q.points);

        db.prepare(`
          INSERT INTO mdl_quiz_answers (attemptid, questionid, selected_index, is_correct)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(attemptid, questionid) DO UPDATE SET
            selected_index = excluded.selected_index,
            is_correct = excluded.is_correct
        `).run(attemptId, q.id, selected, isCorrect);
      }

      const percentage = possible > 0 ? Math.round((earned / possible) * 1000) / 10 : 0;
      const scaledGrade = Math.round((percentage / 100) * Number(quiz.grade) * 10) / 10;

      db.prepare(`
        UPDATE mdl_quiz_attempts
        SET state = 'finished', sumgrades = ?, maxgrades = ?, percentage = ?, timefinish = ?
        WHERE id = ?
      `).run(earned, possible, percentage, now, attemptId);

      // Keep highest attempt score in Gradebook (Moodle Highest Grade method)
      const bestAttempt = db.prepare(
        "SELECT MAX(percentage) AS best_pct FROM mdl_quiz_attempts WHERE quiz = ? AND userid = ? AND state = 'finished'"
      ).get(quiz.id, user.id);
      const bestScaled = Math.round(((bestAttempt.best_pct || percentage) / 100) * Number(quiz.grade) * 10) / 10;

      recordGrade(db, {
        courseid: quiz.course,
        itemmodule: 'quiz',
        iteminstance: quiz.id,
        userid: user.id,
        rawgrade: bestScaled,
        feedback: `Quiz score: ${percentage}% (${earned}/${possible} pts)`
      });

      const cm = db.prepare(`
        SELECT cm.id FROM mdl_course_modules cm
        JOIN mdl_modules m ON m.id = cm.module
        WHERE m.name = 'quiz' AND cm.instance = ?
      `).get(quiz.id);
      if (cm) {
        const passed = scaledGrade >= Number(quiz.pass_grade) ? 2 : 1;
        markCompletion(db, { cmId: cm.id, userid: user.id, state: passed });
      }

      return { earned, possible, percentage, scaledGrade };
    });

    return sendJson(res, 200, { ok: true, result });
  }

  return false;
}

module.exports = {
  handleActivityRoutes
};
