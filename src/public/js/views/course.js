import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, initials, formatDate, modIconGlyph, openModal, toast } from '../components.js';
import { THEMES, renderAnimatedSceneFrame } from './animationStudio.js';
import { AUDIO_LANGUAGES, prepareSyncedAudioTracks, scheduleTracksOnAudioGraph } from '../audioSync.js';

let courseAnimRaf = null;
let courseAnimAudioStop = null;

export async function renderCourseView(container, courseId, initialTab = 'course') {
  let activeTab = initialTab;
  let editMode = false;
  let modFilter = 'all';
  const collapsedSections = new Set();

  const draw = async () => {
    if (courseAnimRaf) {
      cancelAnimationFrame(courseAnimRaf);
      courseAnimRaf = null;
    }
    if (courseAnimAudioStop) {
      courseAnimAudioStop();
      courseAnimAudioStop = null;
    }
    let payload;
    try {
      payload = await api(`/api/courses/${courseId}`);
    } catch (err) {
      toast(err.message, 'error');
      navigate('#/catalog');
      return;
    }

    const { course, sections } = payload;
    const canViewContent = course.enrolled || course.canEdit;

    let tabHtml = '';
    if (activeTab === 'course') {
      tabHtml = renderCourseSectionsTab(course, sections, canViewContent, editMode, modFilter, collapsedSections);
    } else if (activeTab === 'participants') {
      tabHtml = await renderParticipantsTab(courseId);
    } else if (activeTab === 'grades') {
      tabHtml = await renderGradesTab(courseId);
    }

    container.innerHTML = `
      <div class="page-wrap">
        <div class="card" style="margin-bottom:20px;overflow:hidden;">
          <div style="background:linear-gradient(135deg, ${esc(course.accent_color)}, #0f172a);color:#fff;padding:24px;">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;">
              <div>
                <div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;">
                  <span class="course-code-pill">${esc(course.shortname)}</span>
                  <span style="font-size:0.85rem;opacity:0.9;">${esc(course.category_name)} · ${esc(course.level)} · ⏱ ${course.estimated_hours}h</span>
                </div>
                <h1 style="margin:0;font-size:1.75rem;">${esc(course.fullname)}</h1>
                <p style="margin:8px 0 0;opacity:0.9;max-width:760px;font-size:0.94rem;">${esc(course.summary)}</p>
              </div>
              <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
                <a class="btn btn-secondary btn-sm" href="#/editor">💻 Online Code Editor</a>
                ${course.canEdit ? `
                  <button class="btn ${editMode ? 'btn-success' : 'btn-secondary'}" id="toggle-edit-btn">
                    ${editMode ? '✓ Edit Mode: ON' : '✎ Edit Mode'}
                  </button>
                ` : ''}
                ${!canViewContent ? `
                  <button class="btn btn-success" id="course-enrol-btn">Enrol in Course</button>
                ` : (!course.canEdit ? `
                  <button class="btn btn-secondary btn-sm" id="course-unenrol-btn">Unenrol</button>
                ` : '')}
              </div>
            </div>
            ${course.progress ? `
              <div style="margin-top:18px;max-width:420px;">
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;margin-bottom:4px;">
                  <span>Course Completion (${course.progress.completed}/${course.progress.total})</span>
                  <strong>${course.progress.percent}%</strong>
                </div>
                <div class="progress-track" style="background:rgba(255,255,255,0.25);">
                  <div class="progress-fill" style="width:${course.progress.percent}%;background:#4ade80;"></div>
                </div>
              </div>
            ` : ''}
          </div>
        </div>

        <div class="course-shell">
          <aside class="course-index-drawer">
            <div class="drawer-title">Course Index</div>
            ${sections.map((sec) => `
              <div>
                <div class="drawer-sec-title">${esc(sec.name)}</div>
                ${sec.modules.map((m) => `
                  <div class="drawer-mod-link" data-open-act="${m.cmId}">
                    <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">
                      ${modIconGlyph(m.modname)} ${esc(m.name)}
                    </span>
                    ${m.completionstate >= 1 ? '<span style="color:var(--success);font-weight:700;">✓</span>' : ''}
                  </div>
                `).join('')}
              </div>
            `).join('')}
          </aside>

          <main>
            <div class="tabs">
              <button class="tab-btn ${activeTab === 'course' ? 'active' : ''}" data-tab="course">Course</button>
              <button class="tab-btn ${activeTab === 'participants' ? 'active' : ''}" data-tab="participants">Participants</button>
              <button class="tab-btn ${activeTab === 'grades' ? 'active' : ''}" data-tab="grades">Grades</button>
            </div>
            <div id="course-tab-content">${tabHtml}</div>
          </main>
        </div>
      </div>
    `;

    // Bind events
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        draw();
      };
    });

    const editBtn = container.querySelector('#toggle-edit-btn');
    if (editBtn) {
      editBtn.onclick = () => {
        editMode = !editMode;
        draw();
      };
    }

    const enrolBtn = container.querySelector('#course-enrol-btn');
    if (enrolBtn) {
      enrolBtn.onclick = async () => {
        if (!store.user) {
          toast('Please sign in first to enrol.', 'info');
          navigate('#/login');
          return;
        }
        try {
          await api(`/api/courses/${courseId}/enrol`, { method: 'POST', body: {} });
          toast('Enrolled! You now have full access.', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    const unenrolBtn = container.querySelector('#course-unenrol-btn');
    if (unenrolBtn) {
      unenrolBtn.onclick = async () => {
        await api(`/api/courses/${courseId}/unenrol`, { method: 'POST', body: {} });
        toast('Unenrolled from course.', 'info');
        draw();
      };
    }

    container.querySelectorAll('[data-open-act]').forEach((el) => {
      el.onclick = () => {
        if (!canViewContent) {
          toast('Please enrol in this course to open activities.', 'info');
          return;
        }
        navigate(`#/activity/${el.dataset.openAct}`);
      };
    });

    // Interactive Course Animation Overview Player
    const animCanvas = container.querySelector('#course-anim-canvas');
    const playAnimBtn = container.querySelector('#course-anim-play-btn');
    const stopAnimBtn = container.querySelector('#course-anim-stop-btn');
    if (animCanvas && course.animation && Array.isArray(course.animation.storyboard) && course.animation.storyboard.length > 0) {
      const ctx = animCanvas.getContext('2d');
      const pal = THEMES[course.animation.theme] || THEMES.executive_midnight;
      const storyboard = course.animation.storyboard;
      renderAnimatedSceneFrame(ctx, animCanvas.width, animCanvas.height, storyboard[0], 0.85, pal);

      if (playAnimBtn) {
        playAnimBtn.onclick = async () => {
          if (courseAnimRaf) cancelAnimationFrame(courseAnimRaf);
          if (courseAnimAudioStop) courseAnimAudioStop();
          const langSel = container.querySelector('#course-anim-lang');
          const lang = langSel ? langSel.value : 'en';
          playAnimBtn.disabled = true;
          playAnimBtn.textContent = 'Synthesizing Voice...';
          try {
            const { prepared, audioCtx } = await prepareSyncedAudioTracks(storyboard, { lang, translate: true });
            const totalMs = prepared.reduce((acc, s) => acc + (Number(s.duration_sec) || 5) * 1000, 0);
            courseAnimAudioStop = scheduleTracksOnAudioGraph(audioCtx, prepared, audioCtx.destination, { includeAmbient: false });
            const startTs = performance.now();
            const step = (nowTs) => {
              if (!document.body.contains(animCanvas)) return;
              const elapsed = nowTs - startTs;
              let acc = 0;
              let active = prepared[prepared.length - 1];
              let prog = 1;
              for (const sc of prepared) {
                const dur = (Number(sc.duration_sec) || 5) * 1000;
                if (elapsed < acc + dur) {
                  active = sc;
                  prog = Math.min(1, (elapsed - acc) / dur);
                  break;
                }
                acc += dur;
              }
              renderAnimatedSceneFrame(ctx, animCanvas.width, animCanvas.height, active, prog, pal);
              if (elapsed < totalMs) {
                courseAnimRaf = requestAnimationFrame(step);
              } else {
                playAnimBtn.disabled = false;
                playAnimBtn.textContent = '▶ Replay Animation + Voice';
              }
            };
            courseAnimRaf = requestAnimationFrame(step);
            playAnimBtn.textContent = 'Playing...';
          } catch (err) {
            toast(err.message, 'error');
            playAnimBtn.disabled = false;
            playAnimBtn.textContent = '▶ Play Interactive Animation';
          }
        };
      }
      if (stopAnimBtn) {
        stopAnimBtn.onclick = () => {
          if (courseAnimRaf) { cancelAnimationFrame(courseAnimRaf); courseAnimRaf = null; }
          if (courseAnimAudioStop) { courseAnimAudioStop(); courseAnimAudioStop = null; }
          if (playAnimBtn) {
            playAnimBtn.disabled = false;
            playAnimBtn.textContent = '▶ Play Interactive Animation';
          }
        };
      }
    }

    container.querySelectorAll('[data-add-act-sec]').forEach((btn) => {
      btn.onclick = () => openAddActivityModal(courseId, Number(btn.dataset.addActSec), draw);
    });

    container.querySelectorAll('[data-mod-filter]').forEach((btn) => {
      btn.onclick = () => {
        modFilter = btn.dataset.modFilter;
        draw();
      };
    });

    container.querySelectorAll('[data-toggle-sec]').forEach((btn) => {
      btn.onclick = () => {
        const sid = Number(btn.dataset.toggleSec);
        if (collapsedSections.has(sid)) collapsedSections.delete(sid);
        else collapsedSections.add(sid);
        draw();
      };
    });
  };

  await draw();
}

function renderCourseSectionsTab(course, sections, canViewContent, editMode, modFilter, collapsedSections) {
  const filters = [
    { id: 'all', label: 'All Activities' },
    { id: 'video', label: '🎬 Videos' },
    { id: 'interactive', label: '⚡ Interactive Labs' },
    { id: 'quiz', label: '✅ Quizzes' },
    { id: 'liveclass', label: '📡 Live Classes' },
    { id: 'page', label: '📄 Lessons' },
    { id: 'assign', label: '📝 Assignments' }
  ];

  const addSecBtn = container.querySelector('#add-section-btn');
    if (addSecBtn) {
      addSecBtn.onclick = () => openAddSectionModal(courseId, draw);
    }

    const headerBanner = '';
    const animCardHtml = (course.animation && Array.isArray(course.animation.storyboard) && course.animation.storyboard.length > 0) ? `
      <div class="card card-body" style="margin-bottom:18px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:12px;">
          <div>
            <strong style="font-size:1rem;">🎬 ${esc(course.animation.title)}</strong>
            <div style="font-size:0.8rem;color:var(--text-muted);">Auto-populated interactive course animation (${course.animation.storyboard.length} scenes) with 12-language voice sync.</div>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <select class="select" id="course-anim-lang" style="width:170px;padding:6px 10px;">
              ${AUDIO_LANGUAGES.map((l) => `<option value="${l.code}">${esc(l.label)}</option>`).join('')}
            </select>
            <button class="btn btn-primary btn-sm" id="course-anim-play-btn">▶ Play Interactive Animation</button>
            <button class="btn btn-secondary btn-sm" id="course-anim-stop-btn">⏹ Stop</button>
          </div>
        </div>
        <canvas id="course-anim-canvas" width="960" height="420" style="width:100%;border-radius:12px;display:block;background:#0f172a;"></canvas>
      </div>
    ` : '';

  return `
    ${animCardHtml}
    ${!canViewContent ? `
      <div class="card card-body" style="margin-bottom:16px;border-left:4px solid var(--primary);">
        <strong>Preview Mode:</strong> Enrol in <strong>${esc(course.shortname)}</strong> to open lessons, interactive labs, quizzes, and assignments.
      </div>
    ` : ''}

    <div class="topic-filter-pills">
      ${filters.map((f) => `
        <button class="cat-pill ${modFilter === f.id ? 'active' : ''}" data-mod-filter="${f.id}">${f.label}</button>
      `).join('')}
    </div>

    ${sections.map((sec) => {
      const visibleMods = modFilter === 'all' ? sec.modules : sec.modules.filter((m) => m.modname === modFilter);
      const totalInSec = sec.modules.length;
      const doneInSec = sec.modules.filter((m) => m.completionstate >= 1).length;
      const isCollapsed = collapsedSections.has(sec.id);

      return `
      <section class="topic-section">
        <div class="topic-header">
          <div style="cursor:pointer;flex:1;" data-toggle-sec="${sec.id}">
            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
              <span style="font-size:0.85rem;color:var(--text-muted);">${isCollapsed ? '▶' : '▼'}</span>
              <h2 class="topic-title">${esc(sec.name)}</h2>
              ${canViewContent && totalInSec > 0 ? `
                <span class="chip ${doneInSec === totalInSec ? 'chip-success' : 'chip-primary'}">${doneInSec}/${totalInSec} done</span>
              ` : ''}
            </div>
            ${sec.summary ? `<p class="topic-summary">${esc(sec.summary)}</p>` : ''}
          </div>
          ${editMode ? `
            <button class="btn btn-primary btn-sm" data-add-act-sec="${sec.id}">+ Add Activity or Resource</button>
          ` : ''}
        </div>
        ${isCollapsed ? '' : `
          <div class="activity-list">
            ${visibleMods.length === 0 ? `
              <div style="padding:12px;color:var(--text-muted);font-size:0.88rem;">No matching activities in this topic.</div>
            ` : visibleMods.map((m) => `
              <div class="activity-row">
                <div class="activity-left">
                  <div class="mod-icon mod-${esc(m.modname)}">${modIconGlyph(m.modname)}</div>
                  <div style="min-width:0;">
                    <div class="activity-title" data-open-act="${m.cmId}">${esc(m.name)}</div>
                    <div class="activity-intro">
                      <span style="text-transform:uppercase;font-weight:700;font-size:0.72rem;color:var(--primary);">${esc(m.moddisplay)}</span>
                      ${m.meta?.reading_minutes ? ` · ${m.meta.reading_minutes} min read` : ''}
                      ${m.meta?.duedate ? ` · Due ${formatDate(m.meta.duedate)}` : ''}
                      ${m.intro ? ` — ${esc(m.intro)}` : ''}
                    </div>
                  </div>
                </div>
                <div style="display:flex;gap:8px;align-items:center;">
                  ${canViewContent ? `
                    <button class="btn btn-sm btn-ghost" data-open-act="${m.cmId}">
                      ${m.modname === 'interactive' ? 'Launch ⚡' : m.modname === 'quiz' ? 'Open Quiz' : 'Open'}
                    </button>
                    <span class="chip ${m.completionstate >= 1 ? 'chip-success' : ''}">
                      ${m.completionstate >= 1 ? '✓ Completed' : 'In Progress'}
                    </span>
                  ` : '<span class="chip">Locked</span>'}
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </section>
    `;
    }).join('')}

    ${editMode ? `
      <button class="btn btn-secondary" id="add-section-btn" style="width:100%;">+ Add New Topic Section</button>
    ` : ''}
  `;
}

async function renderParticipantsTab(courseId) {
  if (!store.user) {
    return `<div class="card card-body">Sign in and enrol to view course participants.</div>`;
  }
  try {
    const { participants } = await api(`/api/courses/${courseId}/participants`);
    return `
      <div class="card card-body">
        <h3 style="margin:0 0 14px;">Enrolled Participants (${participants.length})</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>User</th>
              <th>Department</th>
              <th>Course Role</th>
            </tr>
          </thead>
          <tbody>
            ${participants.map((p) => `
              <tr>
                <td>
                  <div style="display:flex;align-items:center;gap:10px;">
                    <div class="avatar" style="background:${esc(p.avatar_color)};">${initials(p.firstname, p.lastname)}</div>
                    <div>
                      <div style="font-weight:600;">${esc(p.firstname)} ${esc(p.lastname)}</div>
                      <div style="font-size:0.78rem;color:var(--text-muted);">${esc(p.email)}</div>
                    </div>
                  </div>
                </td>
                <td>${esc(p.department)}</td>
                <td><span class="chip chip-primary">${esc(p.roles || 'Student')}</span></td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;
  } catch (err) {
    return `<div class="card card-body">${esc(err.message)}</div>`;
  }
}

async function renderGradesTab(courseId) {
  if (!store.user) {
    return `<div class="card card-body">Sign in and enrol to view grades.</div>`;
  }
  try {
    const { items, canEdit, matrix } = await api(`/api/courses/${courseId}/grades`);
    let html = `
      <div class="card card-body" style="margin-bottom:20px;">
        <h3 style="margin:0 0 14px;">My Gradebook Report</h3>
        <table class="data-table">
          <thead>
            <tr>
              <th>Grade Item</th>
              <th>Score</th>
              <th>Range</th>
              <th>Percentage</th>
              <th>Letter</th>
              <th>Feedback</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((it) => `
              <tr style="${it.itemtype === 'course' ? 'background:#f8fafc;font-weight:700;' : ''}">
                <td>${esc(it.itemname)}</td>
                <td>${it.finalgrade !== null && it.finalgrade !== undefined ? it.finalgrade : '—'}</td>
                <td>0–${it.grademax}</td>
                <td>${it.percentage !== null ? `${it.percentage}%` : '—'}</td>
                <td><span class="chip ${it.passed === true ? 'chip-success' : it.passed === false ? 'chip-danger' : ''}">${esc(it.letter)}</span></td>
                <td style="font-size:0.82rem;color:var(--text-muted);">${esc(it.feedback || '—')}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    if (canEdit && matrix) {
      html += `
        <div class="card card-body">
          <h3 style="margin:0 0 14px;">Instructor Grader Report (All Students)</h3>
          <div style="overflow-x:auto;">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Student</th>
                  ${matrix.items.map((i) => `<th>${esc(i.itemname)}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${matrix.students.length === 0 ? `
                  <tr><td colspan="${matrix.items.length + 1}" style="color:var(--text-muted);">No enrolled students yet.</td></tr>
                ` : matrix.students.map((s) => `
                  <tr>
                    <td><strong>${esc(s.firstname)} ${esc(s.lastname)}</strong></td>
                    ${matrix.items.map((i) => `<td>${s.grades[i.id] !== null && s.grades[i.id] !== undefined ? s.grades[i.id] : '—'}</td>`).join('')}
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
    }
    return html;
  } catch (err) {
    return `<div class="card card-body">${esc(err.message)}</div>`;
  }
}

function openAddSectionModal(courseId, onDone) {
  openModal('Add Topic Section', `
    <form id="add-sec-form">
      <div class="form-group">
        <label class="form-label">Section Name</label>
        <input class="input" name="name" placeholder="e.g. Topic 4: Advanced Case Studies" required />
      </div>
      <div class="form-group">
        <label class="form-label">Summary</label>
        <textarea class="textarea" name="summary" placeholder="What will students learn in this topic?"></textarea>
      </div>
      <button class="btn btn-primary" type="submit" style="width:100%;">Add Topic</button>
    </form>
  `, (bodyEl, close) => {
    bodyEl.querySelector('#add-sec-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        await api(`/api/courses/${courseId}/sections`, {
          method: 'POST',
          body: Object.fromEntries(fd.entries())
        });
        close();
        toast('Section added!', 'success');
        onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });
}

function openAddActivityModal(courseId, sectionId, onDone) {
  openModal('Add Activity or Resource', `
    <form id="add-act-form">
      <div class="form-group">
        <label class="form-label">Module Type</label>
        <select class="select" name="moduleName" id="mod-type-select">
          <option value="page">Lesson Page</option>
          <option value="video">Video Lecture</option>
          <option value="liveclass">Live Class (1-to-1 / 1-to-Many)</option>
          <option value="resource">Study Resource / Cheat Sheet</option>
          <option value="assign">Graded Assignment</option>
          <option value="quiz">Auto-Graded Quiz</option>
          <option value="forum">Discussion Forum</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">Activity Title</label>
        <input class="input" name="name" required placeholder="e.g. 4.1 Distributed Consensus" />
      </div>
      <div class="form-group">
        <label class="form-label">Short Intro</label>
        <input class="input" name="intro" placeholder="Brief summary shown on course page" />
      </div>
      <div id="dynamic-mod-fields"></div>
      <button class="btn btn-primary" type="submit" style="width:100%;">Create Activity</button>
    </form>
  `, (bodyEl, close) => {
    const typeSel = bodyEl.querySelector('#mod-type-select');
    const dyn = bodyEl.querySelector('#dynamic-mod-fields');

    const renderDyn = () => {
      const t = typeSel.value;
      if (t === 'page') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Lesson Content (Markdown supported)</label>
            <textarea class="textarea" name="content" required placeholder="### Lesson Heading&#10;Write your lecture notes..."></textarea>
          </div>
        `;
      } else if (t === 'resource') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Resource Notes / Content</label>
            <textarea class="textarea" name="content_body" required></textarea>
          </div>
        `;
      } else if (t === 'assign') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Instructions</label>
            <textarea class="textarea" name="instructions" required></textarea>
          </div>
          <div class="form-group">
            <label class="form-label">Max Grade</label>
            <input class="input" type="number" name="grade" value="100" min="1" />
          </div>
        `;
      } else if (t === 'video') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Video URL (MP4 / WebM or use Video Studio to render)</label>
            <input class="input" name="video_url" placeholder="https://... or leave blank for slide lecture" />
          </div>
          <div class="form-group">
            <label class="form-label">Transcript / Key Takeaways</label>
            <textarea class="textarea" name="transcript"></textarea>
          </div>
        `;
      } else if (t === 'liveclass') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Live Mode</label>
            <select class="select" name="session_mode">
              <option value="1on1">1-to-1 Coaching / Tutoring</option>
              <option value="1tomany">1-to-Many Live Class</option>
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Scheduled Start</label>
            <input class="input" type="datetime-local" name="scheduled_at" />
          </div>
        `;
      } else if (t === 'quiz') {
        dyn.innerHTML = `
          <div class="form-group">
            <label class="form-label">Sample Question 1</label>
            <input class="input" name="q_text" required placeholder="Question prompt" />
          </div>
          <div class="form-group">
            <label class="form-label">Options (comma separated)</label>
            <input class="input" name="q_opts" required value="Option A, Option B, Option C, Option D" />
          </div>
          <div class="form-group">
            <label class="form-label">Correct Option Index (0-based)</label>
            <input class="input" type="number" name="q_correct" value="0" min="0" max="3" />
          </div>
        `;
      } else {
        dyn.innerHTML = '';
      }
    };
    typeSel.onchange = renderDyn;
    renderDyn();

    bodyEl.querySelector('#add-act-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const raw = Object.fromEntries(fd.entries());
      const payload = {
        sectionId,
        moduleName: raw.moduleName,
        name: raw.name,
        intro: raw.intro,
        content: raw.content,
        content_body: raw.content_body,
        instructions: raw.instructions,
        video_url: raw.video_url,
        transcript: raw.transcript,
        session_mode: raw.session_mode,
        scheduled_at: raw.scheduled_at,
        grade: raw.grade ? Number(raw.grade) : 100
      };
      if (raw.moduleName === 'video' && !raw.video_url) {
        payload.slides = [{
          title: raw.name,
          subtitle: 'VYOM Video Lecture',
          body: raw.transcript || raw.intro || 'Interactive video overview.',
          bg: '#0f172a'
        }];
      }
      if (raw.moduleName === 'quiz') {
        payload.questions = [{
          questiontext: raw.q_text,
          options: String(raw.q_opts).split(',').map((s) => s.trim()).filter(Boolean),
          correct_index: Number(raw.q_correct || 0),
          explanation: 'Configured by course instructor.'
        }];
      }

      try {
        await api(`/api/courses/${courseId}/activities`, { method: 'POST', body: payload });
        close();
        toast('Activity added to section!', 'success');
        onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });
}
