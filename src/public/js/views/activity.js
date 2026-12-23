import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, initials, formatDateTime, modIconGlyph, renderMarkdown, toast } from '../components.js';
import { drawSlideFrame } from './videoStudio.js';

export async function renderActivityView(container, cmId) {
  if (!store.user) {
    navigate('#/login');
    return;
  }

  let activeAttemptId = null;
  let selectedReviewId = null;

  const draw = async () => {
    let payload;
    try {
      payload = await api(`/api/activities/${cmId}`);
    } catch (err) {
      toast(err.message, 'error');
      navigate('#/dashboard');
      return;
    }

    const { activity, data, draft = {} } = payload;
    let bodyHtml = '';

    if (activity.modname === 'page') {
      bodyHtml = `
        <div class="card card-body" id="reading-activity-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;padding-bottom:12px;border-bottom:1px solid var(--border);flex-wrap:wrap;gap:8px;">
            <span class="chip chip-primary">⏱ ${data.reading_minutes || 10} min read</span>
            <span class="chip ${activity.completionstate >= 1 ? 'chip-success' : 'chip-warning'}" id="verified-comp-badge">
              ${activity.completionstate >= 1 ? '✓ Activity Completed' : '🔒 Active Session — Read through end to complete'}
            </span>
          </div>
          ${renderMarkdown(data.content)}
          <div id="reading-end-sentinel" style="margin-top:20px;padding-top:12px;border-top:1px dashed var(--border);font-size:0.82rem;color:var(--text-muted);">
            ${activity.completionstate >= 1 ? '✓ Reading milestone verified and saved to your session.' : 'Keep reading — your session stays active and records completion once reviewed.'}
          </div>
        </div>
      `;
    } else if (activity.modname === 'resource') {
      bodyHtml = `
        <div class="card card-body" id="reading-activity-card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:8px;">
            <span class="chip chip-warning">${esc(data.resource_type)}</span>
            <span class="chip ${activity.completionstate >= 1 ? 'chip-success' : 'chip-warning'}" id="verified-comp-badge">
              ${activity.completionstate >= 1 ? '✓ Resource Completed' : '🔒 Active Session — Review material to complete'}
            </span>
          </div>
          <p>${esc(data.intro)}</p>
          ${data.content_body ? `<pre style="background:#0f172a;color:#e2e8f0;padding:16px;border-radius:8px;overflow-x:auto;">${esc(data.content_body)}</pre>` : ''}
          ${data.external_url ? `<a class="btn btn-primary" href="${esc(data.external_url)}" target="_blank" rel="noopener">Open External Resource ↗</a>` : ''}
          <div id="reading-end-sentinel" style="margin-top:16px;font-size:0.82rem;color:var(--text-muted);">
            ${activity.completionstate >= 1 ? '✓ Resource review verified.' : 'Reviewing study material...'}
          </div>
        </div>
      `;
    } else if (activity.modname === 'forum') {
      bodyHtml = renderForumBody(data);
    } else if (activity.modname === 'assign') {
      bodyHtml = renderAssignmentBody(activity, data, draft);
    } else if (activity.modname === 'quiz') {
      bodyHtml = renderQuizBody(data, activeAttemptId, selectedReviewId, draft);
    } else if (activity.modname === 'interactive') {
      bodyHtml = renderInteractiveBody(data, activity, draft);
    } else if (activity.modname === 'video') {
      bodyHtml = renderVideoBody(data, activity);
    } else if (activity.modname === 'liveclass') {
      bodyHtml = renderLiveClassActivityBody(data);
    }

    const pagerHtml = `
      <div class="activity-pager">
        ${activity.prevCm ? `<a class="btn btn-secondary" href="#/activity/${activity.prevCm}">← Previous Activity</a>` : '<span></span>'}
        ${activity.nextCm ? `<a class="btn btn-primary" href="#/activity/${activity.nextCm}">Next Activity →</a>` : `<a class="btn btn-secondary" href="#/course/${activity.course}">Finish Topic →</a>`}
      </div>
    `;

    container.innerHTML = `
      <div class="page-wrap" style="max-width:960px;">
        <div style="display:flex;align-items:center;gap:8px;font-size:0.86rem;color:var(--text-muted);margin-bottom:12px;">
          <a href="#/course/${activity.course}">${esc(activity.course_shortname)}: ${esc(activity.course_fullname)}</a>
          <span>/</span>
          <span>${esc(activity.moddisplay)}</span>
        </div>

        <div class="page-header">
          <div style="display:flex;align-items:center;gap:14px;">
            <div class="mod-icon mod-${esc(activity.modname)}" style="width:48px;height:48px;font-size:1.35rem;">
              ${modIconGlyph(activity.modname)}
            </div>
            <div>
              <h1 class="page-title">${esc(data.name)}</h1>
              ${data.intro ? `<p class="page-subtitle">${esc(data.intro)}</p>` : ''}
            </div>
          </div>
          <a class="btn btn-secondary" href="#/course/${activity.course}">← Back to Course</a>
        </div>

        ${bodyHtml}
        ${pagerHtml}
      </div>
    `;

    bindActivityHandlers(container, activity, data, draft, {
      refresh: draw,
      setAttempt: (id) => { activeAttemptId = id; selectedReviewId = null; draw(); },
      setReview: (id) => { selectedReviewId = id; activeAttemptId = null; draw(); }
    });
  };

  await draw();
}

function renderForumBody(forum) {
  return `
    <div class="card card-body" style="margin-bottom:20px;">
      <h3 style="margin:0 0 12px;">Start a New Discussion Topic</h3>
      <form id="new-disc-form">
        <div class="form-group">
          <input class="input" name="subject" placeholder="Discussion subject..." required />
        </div>
        <div class="form-group">
          <textarea class="textarea" name="message" placeholder="Write your question or insight..." required style="min-height:80px;"></textarea>
        </div>
        <button class="btn btn-primary btn-sm" type="submit">Post to Forum</button>
      </form>
    </div>

    ${forum.discussions.map((d) => `
      <div class="card card-body" style="margin-bottom:16px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <div>
            ${d.pinned ? '<span class="chip chip-primary" style="margin-right:6px;">Pinned</span>' : ''}
            <strong style="font-size:1.05rem;">${esc(d.name)}</strong>
          </div>
          <span style="font-size:0.8rem;color:var(--text-muted);">${d.posts.length} posts</span>
        </div>

        ${d.posts.map((p) => `
          <div style="padding:12px;border-radius:8px;background:var(--surface-subtle);margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <div class="avatar" style="background:${esc(p.avatar_color)};width:26px;height:26px;font-size:0.72rem;">${initials(p.firstname, p.lastname)}</div>
              <strong style="font-size:0.88rem;">${esc(p.firstname)} ${esc(p.lastname)}</strong>
              <span style="font-size:0.78rem;color:var(--text-muted);">· ${formatDateTime(p.created)}</span>
            </div>
            <div style="font-size:0.92rem;white-space:pre-wrap;">${esc(p.message)}</div>
          </div>
        `).join('')}

        <form class="reply-form" data-disc-id="${d.id}" style="display:flex;gap:8px;margin-top:10px;">
          <input class="input" name="message" placeholder="Write a reply..." required />
          <button class="btn btn-secondary btn-sm" type="submit">Reply</button>
        </form>
      </div>
    `).join('')}
  `;
}

function renderAssignmentBody(activity, assign, draft = {}) {
  const sub = assign.mySubmission;
  const grade = assign.myGrade;

  let html = `
    <div class="card card-body" style="margin-bottom:20px;">
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px;">
        <span class="chip chip-primary">Max Grade: ${assign.grade}</span>
        <span class="chip chip-warning">Due: ${formatDateTime(assign.duedate)}</span>
        <span class="chip ${grade ? 'chip-success' : sub ? 'chip-primary' : 'chip-warning'}">
          Status: ${grade ? 'Graded' : sub ? 'Submitted for grading' : '🔒 Session Active — Draft Saved Until Submitted'}
        </span>
      </div>
      <h3 style="margin:0 0 8px;">Instructions</h3>
      <p style="margin:0;white-space:pre-wrap;">${esc(assign.instructions || assign.intro)}</p>
    </div>
  `;

  if (grade) {
    html += `
      <div class="card card-body" style="margin-bottom:20px;border-left:4px solid var(--success);background:var(--success-bg);">
        <h3 style="margin:0 0 6px;color:var(--success);">Grade Received: ${grade.grade} / ${assign.grade}</h3>
        <p style="margin:0;"><strong>Instructor Feedback:</strong> ${esc(grade.feedback || 'No written feedback.')}</p>
      </div>
    `;
  }

  if (!activity.canEdit) {
    const savedText = sub?.onlinetext || draft.assignText || '';
    const savedUrl = sub?.attachment_url || draft.assignUrl || '';
    html += `
      <div class="card card-body">
        <h3 style="margin:0 0 12px;">${sub ? 'Update Your Submission' : 'Add Submission'}</h3>
        <form id="assign-submit-form">
          <div class="form-group">
            <label class="form-label">Online Text Submission</label>
            <textarea class="textarea" name="onlinetext" id="assign-text-input" placeholder="Explain your solution, paste code snippets, or summarize your analysis...">${esc(savedText)}</textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Repository / Document URL (Optional)</label>
            <input class="input" name="attachment_url" id="assign-url-input" placeholder="https://github.com/..." value="${esc(savedUrl)}" />
          </div>
          <button class="btn btn-primary" type="submit">${sub ? 'Save Updated Submission' : 'Submit Assignment'}</button>
        </form>
      </div>
    `;
  } else {
    const subs = assign.submissions || [];
    html += `
      <div class="card card-body">
        <h3 style="margin:0 0 14px;">Instructor SpeedGrader (${subs.length} Submissions)</h3>
        ${subs.length === 0 ? `<p style="color:var(--text-muted);">No student submissions yet.</p>` : subs.map((s) => `
          <div style="border:1px solid var(--border);border-radius:8px;padding:16px;margin-bottom:14px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
              <strong>${esc(s.firstname)} ${esc(s.lastname)} (${esc(s.email)})</strong>
              <span class="chip ${s.status === 'graded' ? 'chip-success' : 'chip-warning'}">${esc(s.status)}</span>
            </div>
            <div style="background:var(--surface-subtle);padding:10px;border-radius:6px;font-size:0.9rem;margin-bottom:10px;white-space:pre-wrap;">${esc(s.onlinetext)}</div>
            ${s.attachment_url ? `<div style="margin-bottom:10px;font-size:0.85rem;">Attachment: <a href="${esc(s.attachment_url)}" target="_blank" rel="noopener">${esc(s.attachment_url)}</a></div>` : ''}
            <form class="grade-sub-form" data-student-id="${s.userid}" style="display:grid;grid-template-columns:120px 1fr auto;gap:10px;align-items:center;">
              <input class="input" type="number" name="grade" min="0" max="${assign.grade}" step="0.5" placeholder="0-${assign.grade}" value="${s.graded_score ?? ''}" required />
              <input class="input" name="feedback" placeholder="Instructor feedback..." value="${esc(s.graded_feedback || '')}" />
              <button class="btn btn-success btn-sm" type="submit">Save Grade</button>
            </form>
          </div>
        `).join('')}
      </div>
    `;
  }

  return html;
}

function renderQuizBody(quiz, activeAttemptId, selectedReviewId, draft = {}) {
  const attempts = quiz.attempts || [];
  const inProgress = attempts.find((a) => a.state === 'inprogress') || (activeAttemptId ? attempts.find((a) => a.id === activeAttemptId) : null);
  const savedAns = draft.quizAnswers || {};

  if (inProgress && inProgress.state === 'inprogress') {
    return `
      <div class="card card-body">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;flex-wrap:wrap;gap:8px;">
          <h3 style="margin:0;">Attempt #${inProgress.attempt} in Progress</h3>
          <span class="chip chip-primary">${quiz.questions.length} Questions · Auto-saved Session</span>
        </div>
        <form id="quiz-attempt-form" data-attempt-id="${inProgress.id}">
          ${quiz.questions.map((q, idx) => `
            <div class="quiz-question-card">
              <div style="font-weight:700;margin-bottom:6px;">Question ${idx + 1} (${q.points} pt)</div>
              <div style="margin-bottom:8px;">${esc(q.questiontext)}</div>
              ${q.options.map((opt, optIdx) => `
                <label class="quiz-option">
                  <input type="radio" name="q_${q.id}" value="${optIdx}" ${savedAns[String(q.id)] === optIdx ? 'checked' : ''} required />
                  <span>${esc(opt)}</span>
                </label>
              `).join('')}
            </div>
          `).join('')}
          <button class="btn btn-primary" type="submit">Submit All &amp; Finish</button>
        </form>
      </div>
    `;
  }

  const finishedAttempts = attempts.filter((a) => a.state === 'finished');
  const reviewAttempt = selectedReviewId
    ? finishedAttempts.find((a) => a.id === selectedReviewId)
    : finishedAttempts[0];

  return `
    <div class="card card-body" style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="chip chip-primary">Questions: ${quiz.questions.length}</span>
          <span class="chip">Time Limit: ${Math.round(quiz.timelimit / 60)} min</span>
          <span class="chip">Attempts Allowed: ${quiz.attempts_allowed}</span>
          <span class="chip chip-success">Pass Grade: ${quiz.pass_grade}%</span>
        </div>
        ${attempts.length < quiz.attempts_allowed ? `
          <button class="btn btn-primary" id="start-quiz-btn" data-quiz-id="${quiz.id}">
            ${finishedAttempts.length > 0 ? 'Re-attempt Quiz' : 'Attempt Quiz Now'}
          </button>
        ` : `<span class="chip chip-warning">All attempts used</span>`}
      </div>
    </div>

    ${finishedAttempts.length > 0 ? `
      <div class="card card-body" style="margin-bottom:20px;">
        <h3 style="margin:0 0 12px;">Your Attempt History</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Attempt</th>
              <th>Score</th>
              <th>Percentage</th>
              <th>Submitted</th>
              <th>Review</th>
            </tr>
          </thead>
          <tbody>
            ${finishedAttempts.map((a) => `
              <tr>
                <td>#${a.attempt}</td>
                <td>${a.sumgrades} / ${a.maxgrades}</td>
                <td><span class="chip ${a.percentage >= quiz.pass_grade ? 'chip-success' : 'chip-danger'}">${a.percentage}%</span></td>
                <td>${formatDateTime(a.timefinish)}</td>
                <td><button class="btn btn-secondary btn-sm" data-review-id="${a.id}">Review</button></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    ` : ''}

    ${reviewAttempt && reviewAttempt.review ? `
      <div class="card card-body">
        <h3 style="margin:0 0 14px;">Review — Attempt #${reviewAttempt.attempt} (${reviewAttempt.percentage}%)</h3>
        ${reviewAttempt.review.map((r, idx) => `
          <div class="quiz-question-card">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <strong>Question ${idx + 1}</strong>
              <span class="chip ${r.is_correct ? 'chip-success' : 'chip-danger'}">${r.is_correct ? 'Correct' : 'Incorrect'}</span>
            </div>
            <p style="margin:0 0 8px;">${esc(r.questiontext)}</p>
            ${r.options.map((opt, oIdx) => {
              let cls = 'quiz-option';
              if (oIdx === r.correct_index) cls += ' correct';
              else if (oIdx === r.selected_index && !r.is_correct) cls += ' wrong';
              return `<div class="${cls}">${oIdx === r.selected_index ? '◉' : '○'} ${esc(opt)}</div>`;
            }).join('')}
            ${r.explanation ? `<div style="margin-top:8px;font-size:0.84rem;color:var(--text-muted);"><strong>Explanation:</strong> ${esc(r.explanation)}</div>` : ''}
          </div>
        `).join('')}
      </div>
    ` : ''}
  `;
}

function bindActivityHandlers(container, activity, data, draft = {}, { refresh, setAttempt, setReview }) {
  const saveDraft = (() => {
    let t = null;
    return (patch) => {
      clearTimeout(t);
      t = setTimeout(() => {
        api(`/api/activities/${activity.id}/draft`, { method: 'PUT', body: { state: patch } }).catch(() => {});
      }, 350);
    };
  })();

  const readingCard = container.querySelector('#reading-activity-card');
  if (readingCard && activity.completionstate < 1 && (activity.modname === 'page' || activity.modname === 'resource')) {
    const sentinel = container.querySelector('#reading-end-sentinel');
    let timerDone = false;
    let sentinelSeen = false;
    const tryCompleteReading = async () => {
      if (timerDone && sentinelSeen && document.body.contains(readingCard)) {
        try {
          await api(`/api/activities/${activity.id}/completion`, { method: 'POST', body: { completed: true } });
          const badge = container.querySelector('#verified-comp-badge');
          if (badge) {
            badge.className = 'chip chip-success';
            badge.textContent = '✓ Activity Completed';
          }
          if (sentinel) sentinel.textContent = '✓ Reading milestone verified and saved to your session.';
        } catch {}
      }
    };
    setTimeout(() => { timerDone = true; tryCompleteReading(); }, 4500);
    if (sentinel && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          sentinelSeen = true;
          obs.disconnect();
          tryCompleteReading();
        }
      }, { threshold: 0.25 });
      obs.observe(sentinel);
    } else {
      sentinelSeen = true;
    }
  }

  const newDiscForm = container.querySelector('#new-disc-form');
  if (newDiscForm) {
    newDiscForm.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(newDiscForm);
      try {
        await api(`/api/forums/${data.id}/discussions`, {
          method: 'POST',
          body: Object.fromEntries(fd.entries())
        });
        toast('Discussion posted!', 'success');
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  container.querySelectorAll('.reply-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/discussions/${form.dataset.discId}/posts`, {
          method: 'POST',
          body: { message: fd.get('message') }
        });
        toast('Reply posted!', 'success');
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });

  const assignForm = container.querySelector('#assign-submit-form');
  if (assignForm) {
    const ta = assignForm.querySelector('#assign-text-input');
    const urlInp = assignForm.querySelector('#assign-url-input');
    if (ta) ta.oninput = () => saveDraft({ assignText: ta.value });
    if (urlInp) urlInp.oninput = () => saveDraft({ assignUrl: urlInp.value });

    assignForm.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(assignForm);
      try {
        await api(`/api/assignments/${data.id}/submit`, {
          method: 'POST',
          body: Object.fromEntries(fd.entries())
        });
        toast('Assignment submitted!', 'success');
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  container.querySelectorAll('.grade-sub-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      try {
        await api(`/api/assignments/${data.id}/grade`, {
          method: 'POST',
          body: {
            userid: Number(form.dataset.studentId),
            grade: Number(fd.get('grade')),
            feedback: fd.get('feedback')
          }
        });
        toast('Grade saved & synced to Gradebook!', 'success');
        refresh();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });

  const startQuizBtn = container.querySelector('#start-quiz-btn');
  if (startQuizBtn) {
    startQuizBtn.onclick = async () => {
      try {
        const res = await api(`/api/quizzes/${startQuizBtn.dataset.quizId}/attempts`, {
          method: 'POST',
          body: {}
        });
        setAttempt(res.attempt.id);
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  const quizForm = container.querySelector('#quiz-attempt-form');
  if (quizForm) {
    quizForm.addEventListener('change', () => {
      const partial = {};
      for (const q of data.questions) {
        const checked = quizForm.querySelector(`input[name="q_${q.id}"]:checked`);
        if (checked) partial[String(q.id)] = Number(checked.value);
      }
      saveDraft({ quizAnswers: partial });
    });

    quizForm.onsubmit = async (e) => {
      e.preventDefault();
      const answers = {};
      for (const q of data.questions) {
        const checked = quizForm.querySelector(`input[name="q_${q.id}"]:checked`);
        if (checked) answers[String(q.id)] = Number(checked.value);
      }
      try {
        const res = await api(`/api/quiz-attempts/${quizForm.dataset.attemptId}/submit`, {
          method: 'POST',
          body: { answers }
        });
        toast(`Quiz graded: ${res.result.percentage}%`, 'success');
        setReview(Number(quizForm.dataset.attemptId));
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  container.querySelectorAll('[data-review-id]').forEach((btn) => {
    btn.onclick = () => setReview(Number(btn.dataset.reviewId));
  });

  // Interactive Lab: Flashcard flip + persistence
  container.querySelectorAll('[data-flip-card]').forEach((cardEl) => {
    cardEl.onclick = async () => {
      const idx = Number(cardEl.dataset.flipCard);
      cardEl.classList.toggle('flipped');
      try {
        const res = await api(`/api/interactive/${data.id}/flip`, {
          method: 'POST',
          body: { cardIndex: idx }
        });
        const counter = container.querySelector('#flashcard-counter');
        if (counter && res.flippedCards) {
          counter.textContent = `${res.flippedCards.length} / ${data.cards.length} reviewed`;
        }
      } catch {
        // Non-blocking
      }
    };
  });

  // Interactive Lab: Hint toggle
  container.querySelectorAll('[data-hint-btn]').forEach((btn) => {
    btn.onclick = () => {
      const box = container.querySelector(`#hint-box-${btn.dataset.hintBtn}`);
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };
  });

  // Coddy Coding Challenge: Solution toggle & Reset starter code
  container.querySelectorAll('[data-sol-btn]').forEach((btn) => {
    btn.onclick = () => {
      const box = container.querySelector(`#sol-box-${btn.dataset.solBtn}`);
      if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
    };
  });

  container.querySelectorAll('[data-reset-code]').forEach((btn) => {
    btn.onclick = () => {
      const idx = Number(btn.dataset.resetCode);
      const step = data.steps[idx];
      const ta = container.querySelector(`#code-editor-${idx}`);
      if (ta && step) ta.value = step.starter_code || '';
    };
  });

  container.querySelectorAll('.coddy-editor').forEach((ta) => {
    const stepIdx = Number(ta.dataset.stepIndex);
    ta.addEventListener('input', () => {
      const nextCodeMap = { ...(draft.codeByStep || {}), [String(stepIdx)]: ta.value };
      draft.codeByStep = nextCodeMap;
      saveDraft({ codeByStep: nextCodeMap });
    });
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 4;
      }
    });
  });

  // Coddy Coding Challenge: Live Run & Test Code
  container.querySelectorAll('.coddy-code-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const stepIndex = Number(form.dataset.stepIndex);
      const ta = form.querySelector(`#code-editor-${stepIndex}`);
      const outBox = form.querySelector(`#code-output-${stepIndex}`);
      const runBtn = form.querySelector('.coddy-run-btn');
      if (!ta || !outBox) return;

      runBtn.disabled = true;
      runBtn.textContent = 'Running...';
      try {
        const res = await api(`/api/interactive/${data.id}/run-code`, {
          method: 'POST',
          body: { stepIndex, code: ta.value }
        });

        let html = '';
        if (res.error) {
          html += `<div class="coddy-err">⚠ ${esc(res.error)}</div>`;
        }
        if (res.output) {
          html += `<pre class="coddy-stdout">Output:\n${esc(res.output)}</pre>`;
        }
        if (Array.isArray(res.rows) && res.rows.length > 0 && Array.isArray(res.columns)) {
          html += `
            <div style="overflow-x:auto;margin:8px 0;">
              <table class="coddy-sql-table">
                <thead><tr>${res.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
                <tbody>${res.rows.map((r) => `<tr>${res.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody>
              </table>
            </div>
          `;
        }
        if (Array.isArray(res.results)) {
          html += `<div class="coddy-tests">${res.results.map((tc) => `
            <div class="coddy-test-row ${tc.passed ? 'pass' : 'fail'}">
              <span>${tc.passed ? '✔' : '✘'} <strong>${esc(tc.label)}</strong></span>
              <span style="font-size:0.78rem;">${tc.passed ? 'Passed' : `Expected ${esc(tc.expected)} · Got ${esc(tc.actual)}`}</span>
            </div>
          `).join('')}</div>`;
        }
        if (res.allPassed) {
          html += `<div class="coddy-pass-banner">🎉 All Tests Passed! ${esc(res.explanation)}</div>`;
          toast(res.completedLab ? 'Coddy Lab Completed! +XP earned ✓' : 'Challenge Solved! +50 XP ✓', 'success');
          const chip = container.querySelector(`#step-status-${stepIndex}`);
          if (chip) {
            chip.className = 'chip chip-success';
            chip.textContent = '✓ Solved';
          }
        } else {
          toast('Some tests did not pass yet — inspect output & hint.', 'error');
        }
        outBox.style.display = 'block';
        outBox.innerHTML = html;
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        runBtn.disabled = false;
        runBtn.textContent = '▶ Run & Test Code';
      }
    };
  });

  // Interactive Lab: Step check
  container.querySelectorAll('.lab-step-form').forEach((form) => {
    form.onsubmit = async (e) => {
      e.preventDefault();
      const stepIndex = Number(form.dataset.stepIndex);
      const checked = form.querySelector(`input[name="lab_step_${stepIndex}"]:checked`);
      if (!checked) {
        toast('Select an option first.', 'info');
        return;
      }
      try {
        const res = await api(`/api/interactive/${data.id}/check-step`, {
          method: 'POST',
          body: { stepIndex, selectedIndex: Number(checked.value) }
        });
        if (res.correct) {
          toast(res.completedLab ? 'Interactive Lab completed! ✓' : 'Step solved! ✓', 'success');
          refresh();
        } else {
          toast(res.explanation, 'error');
        }
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });

  // Video Slide & Playback Genuine Completion
  const vidEl = container.querySelector('#activity-video-player');
  if (vidEl && activity.completionstate < 1) {
    vidEl.onended = async () => {
      try {
        await api(`/api/activities/${activity.id}/completion`, { method: 'POST', body: { completed: true } });
        toast('Video lesson completed! ✓', 'success');
        const badge = container.querySelector('#video-comp-badge');
        if (badge) { badge.className = 'chip chip-success'; badge.textContent = '✓ Video Completed'; }
      } catch {}
    };
  }

  const slideCanvas = container.querySelector('#video-slide-canvas');
  if (slideCanvas && Array.isArray(data.slides) && data.slides.length > 0) {
    let slideIdx = 0;
    const ctx = slideCanvas.getContext('2d');
    const renderCur = () => {
      drawSlideFrame(ctx, slideCanvas.width, slideCanvas.height, data.slides[slideIdx], slideIdx, data.slides.length, 1);
      const lbl = container.querySelector('#vid-slide-idx');
      if (lbl) lbl.textContent = `${slideIdx + 1} / ${data.slides.length}`;
      if (slideIdx === data.slides.length - 1 && activity.completionstate < 1) {
        api(`/api/activities/${activity.id}/completion`, { method: 'POST', body: { completed: true } })
          .then(() => {
            const badge = container.querySelector('#video-comp-badge');
            if (badge) { badge.className = 'chip chip-success'; badge.textContent = '✓ Video Completed'; }
          })
          .catch(() => {});
      }
    };
    renderCur();
    const prevBtn = container.querySelector('#vid-prev-slide');
    const nextBtn = container.querySelector('#vid-next-slide');
    if (prevBtn) prevBtn.onclick = () => { slideIdx = (slideIdx - 1 + data.slides.length) % data.slides.length; renderCur(); };
    if (nextBtn) nextBtn.onclick = () => { slideIdx = (slideIdx + 1) % data.slides.length; renderCur(); };
  }
}

function renderVideoBody(video, activity) {
  return `
    <div class="card card-body">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;flex-wrap:wrap;gap:10px;">
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="chip chip-primary">🎬 ${esc(video.video_source)} video</span>
          <span class="chip">⏱ ${Math.round((video.duration_seconds || 60) / 60)} min</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <a class="btn btn-secondary btn-sm" href="#/video-studio">Open Video Studio</a>
          <span class="chip ${activity.completionstate >= 1 ? 'chip-success' : 'chip-warning'}" id="video-comp-badge">
            ${activity.completionstate >= 1 ? '✓ Video Completed' : '🔒 Watch to end to complete'}
          </span>
        </div>
      </div>

      ${video.video_url ? `
        <video id="activity-video-player" src="${esc(video.video_url)}" controls style="width:100%;border-radius:12px;background:#090d16;margin-bottom:16px;"></video>
      ` : ''}

      ${video.slides && video.slides.length > 0 ? `
        <canvas id="video-slide-canvas" width="960" height="540" style="width:100%;border-radius:12px;display:block;margin-bottom:12px;"></canvas>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:16px;">
          <button class="btn btn-secondary btn-sm" id="vid-prev-slide">← Prev Slide</button>
          <span class="chip" id="vid-slide-idx">1 / ${video.slides.length}</span>
          <button class="btn btn-primary btn-sm" id="vid-next-slide">Next Slide →</button>
        </div>
      ` : ''}

      ${video.transcript ? `
        <div style="padding:14px;border-radius:10px;background:var(--surface-subtle);">
          <strong style="display:block;margin-bottom:6px;">Transcript &amp; Notes</strong>
          <div style="font-size:0.9rem;white-space:pre-wrap;">${esc(video.transcript)}</div>
        </div>
      ` : ''}
    </div>
  `;
}

function renderLiveClassActivityBody(sess) {
  if (!sess) return '<div class="card card-body">Live session unavailable.</div>';
  return `
    <div class="card card-body">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
        <span class="chip ${sess.session_mode === '1on1' ? 'chip-warning' : 'chip-primary'}">
          ${sess.session_mode === '1on1' ? '👤 1-to-1 Coaching' : '👥 1-to-Many Live Class'}
        </span>
        <span class="chip">${esc(sess.status.toUpperCase())}</span>
        <span class="chip">Room: <code>${esc(sess.room_code)}</code></span>
      </div>
      <p style="margin:0 0 12px;">Host: <strong>${esc(sess.host_first)} ${esc(sess.host_last)}</strong> (${esc(sess.host_persona)}) · Scheduled: ${formatDateTime(sess.scheduled_at)}</p>
      <a class="btn btn-primary" href="#/live/${sess.id}">Enter Live Classroom &amp; Whiteboard →</a>
    </div>
  `;
}

function renderInteractiveBody(lab, activity, draft = {}) {
  const totalSteps = lab.steps.length;
  const solvedCount = lab.steps.filter((s) => s.solved).length;
  const xpEarned = solvedCount * 50 + (lab.flippedCards?.length || 0) * 10;
  const pct = totalSteps > 0 ? Math.round((solvedCount / totalSteps) * 100) : 0;
  const savedCodeMap = draft.codeByStep || {};

  return `
    <div class="card card-body" style="margin-bottom:20px;">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:10px;">
        <div>
          <strong>Interactive Practice &amp; Coding Progress</strong>
          <div style="font-size:0.84rem;color:var(--text-muted);">
            Flip flashcards and solve all ${totalSteps} hands-on ${lab.lab_type === 'code_playground' ? 'coding challenges' : 'steps'} to complete this lab.
          </div>
        </div>
        <div style="display:flex;gap:8px;align-items:center;">
          <span class="chip" style="background:#FEF3C7;color:#92400E;font-weight:700;">⚡ ${xpEarned} XP</span>
          <span class="chip ${activity.completionstate >= 1 ? 'chip-success' : 'chip-primary'}">
            ${activity.completionstate >= 1 ? '✓ Lab Completed' : `${solvedCount} / ${totalSteps} solved`}
          </span>
        </div>
      </div>
      <div class="progress-track">
        <div class="progress-fill" style="width:${pct}%;"></div>
      </div>
    </div>

    ${lab.cards.length > 0 ? `
      <div class="card card-body" style="margin-bottom:20px;">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
          <h3 style="margin:0;">1. Concept Flashcards (Click to Flip)</h3>
          <span class="chip" id="flashcard-counter">${lab.flippedCards.length} / ${lab.cards.length} reviewed</span>
        </div>
        <div class="flashcard-grid">
          ${lab.cards.map((c, idx) => `
            <div class="flashcard ${lab.flippedCards.includes(idx) ? 'flipped' : ''}" data-flip-card="${idx}" role="button" tabindex="0">
              <div class="flashcard-inner">
                <div class="flashcard-face flashcard-front">
                  <span class="chip chip-primary" style="align-self:flex-start;">Concept ${idx + 1}</span>
                  <div style="font-size:1.05rem;font-weight:700;">${esc(c.front)}</div>
                  <div style="font-size:0.78rem;color:var(--text-muted);">Click to reveal →</div>
                </div>
                <div class="flashcard-face flashcard-back">
                  <span style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.04em;color:#93c5fd;font-weight:700;">Key Insight</span>
                  <div style="font-size:0.88rem;line-height:1.45;">${esc(c.back)}</div>
                  <div style="font-size:0.74rem;color:#94a3b8;">Click to flip back</div>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    ` : ''}

    <div class="card card-body">
      <h3 style="margin:0 0 14px;">2. Hands-On Coding &amp; Interactive Challenges</h3>
      ${lab.steps.map((s) => s.kind === 'code_challenge' ? `
        <div class="lab-step-card coddy-step-card ${s.solved ? 'solved' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:8px;flex-wrap:wrap;">
            <div style="display:flex;align-items:center;gap:8px;">
              <span class="coddy-lang-badge">${esc((s.language || 'code').toUpperCase())}</span>
              <strong>${esc(s.title)}</strong>
            </div>
            <span class="chip ${s.solved ? 'chip-success' : ''}" id="step-status-${s.index}">${s.solved ? '✓ Solved' : 'Unsolved'}</span>
          </div>
          <p style="margin:0 0 10px;">${esc(s.prompt)}</p>

          <form class="coddy-code-form" data-step-index="${s.index}">
            <textarea class="coddy-editor" id="code-editor-${s.index}" data-step-index="${s.index}" spellcheck="false">${esc((savedCodeMap[String(s.index)] !== undefined ? savedCodeMap[String(s.index)] : s.starter_code) || '')}</textarea>
            <div style="display:flex;gap:8px;align-items:center;margin-top:10px;flex-wrap:wrap;">
              <button class="btn btn-primary btn-sm coddy-run-btn" type="submit">▶ Run &amp; Test Code</button>
              <button class="btn btn-secondary btn-sm" type="button" data-reset-code="${s.index}">↺ Reset</button>
              ${s.hint ? `<button class="btn btn-secondary btn-sm" type="button" data-hint-btn="${s.index}">💡 Bugsy Hint</button>` : ''}
              ${s.solution_code ? `<button class="btn btn-ghost btn-sm" type="button" data-sol-btn="${s.index}">👁 Show Solution</button>` : ''}
            </div>
            ${s.hint ? `<div class="lab-hint-box" id="hint-box-${s.index}" style="display:none;margin-top:10px;"><strong>Bugsy AI Hint:</strong> ${esc(s.hint)}</div>` : ''}
            ${s.solution_code ? `<pre class="lab-code-box" id="sol-box-${s.index}" style="display:none;margin-top:10px;"><code>${esc(s.solution_code)}</code></pre>` : ''}
            <div class="coddy-output-panel" id="code-output-${s.index}" style="display:none;"></div>
          </form>
        </div>
      ` : `
        <div class="lab-step-card ${s.solved ? 'solved' : ''}">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:6px;">
            <strong>${esc(s.title)}</strong>
            <span class="chip ${s.solved ? 'chip-success' : ''}">${s.solved ? '✓ Solved' : 'Unsolved'}</span>
          </div>
          <p style="margin:0 0 8px;">${esc(s.prompt)}</p>
          ${s.code ? `<pre class="lab-code-box"><code>${esc(s.code)}</code></pre>` : ''}

          <form class="lab-step-form" data-step-index="${s.index}">
            ${s.options.map((opt, oIdx) => `
              <label class="quiz-option ${s.solved && oIdx === s.correct_index ? 'correct' : ''}">
                <input type="radio" name="lab_step_${s.index}" value="${oIdx}"
                  ${s.solved && oIdx === s.correct_index ? 'checked' : ''}
                  ${s.solved ? 'disabled' : ''} />
                <span>${esc(opt)}</span>
              </label>
            `).join('')}

            ${s.solved ? `
              <div style="margin-top:10px;font-size:0.88rem;color:var(--success);font-weight:500;">
                ✓ ${esc(s.explanation)}
              </div>
            ` : `
              <div style="display:flex;gap:10px;align-items:center;margin-top:12px;">
                <button class="btn btn-primary btn-sm" type="submit">Check Answer</button>
                ${s.hint ? `<button class="btn btn-secondary btn-sm" type="button" data-hint-btn="${s.index}">💡 Show Hint</button>` : ''}
              </div>
              ${s.hint ? `<div class="lab-hint-box" id="hint-box-${s.index}" style="display:none;"><strong>Hint:</strong> ${esc(s.hint)}</div>` : ''}
            `}
          </form>
        </div>
      `).join('')}
    </div>
  `;
}
