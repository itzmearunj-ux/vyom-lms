import { api } from '../api.js';
import { store } from '../state.js';
import { esc, toast } from '../components.js';

const STARTER_SAMPLES = {
  python: `# VYOM Online Python Editor (Technology & JEE Solvers)\ndef fibonacci(n):\n    a = 0\n    b = 1\n    out = []\n    for _ in range(n):\n        out.append(a)\n        nxt = a + b\n        a = b\n        b = nxt\n    return out\n\nprint("Fibonacci(7):", fibonacci(7))\n`,
  javascript: `// VYOM Online JavaScript Editor\nconst nums = [10, 25, 40, 55];\nconst squared = nums.map((x) => x * x);\nconsole.log("Squared:", squared);\n`,
  sql: `-- Live SQLite Playground (tables: learners, experiments)\nSELECT name, track, grade_level, score\nFROM learners\nWHERE score >= 90\nORDER BY score DESC;\n`,
  web: `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #f8fafc; padding: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; padding: 20px; border-radius: 14px; }
    button { background: #16B8A6; color: #062E2B; border: none; padding: 10px 16px; border-radius: 8px; font-weight: 700; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h2>VYOM Live Web Sandbox</h2>
    <p id="msg">Click the button to test interactive DOM scripting!</p>
    <button onclick="document.getElementById('msg').textContent = 'Interactive JS executed live at ' + new Date().toLocaleTimeString()">Run Interaction</button>
  </div>
</body>
</html>`
};

export async function renderEditorView(container) {
  let language = 'python';
  let code = STARTER_SAMPLES.python;
  let editableCourses = [];
  let selectedCourseId = '';
  let sections = [];
  let showPublish = false;

  if (store.user) {
    try {
      const res = await api('/api/courses');
      editableCourses = (res.courses || []).filter((c) => c.canEdit);
      if (editableCourses.length > 0) {
        selectedCourseId = String(editableCourses[0].id);
        const detail = await api(`/api/courses/${selectedCourseId}`);
        sections = (detail.sections || []).filter((s) => s.section > 0);
      }
    } catch {
      // Non-blocking
    }
  }

  const draw = () => {
    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <h1 class="page-title">Online Code &amp; Technology Class Editor</h1>
            <p class="page-subtitle">Write and execute Python, JavaScript, SQL, or live HTML/CSS/JS — and publish coding tests directly into Technology &amp; CBSE courses.</p>
          </div>
          ${editableCourses.length > 0 ? `
            <button class="btn ${showPublish ? 'btn-success' : 'btn-primary'}" id="toggle-publish-drawer">
              ${showPublish ? '✓ Course Builder Open' : '+ Publish to Course'}
            </button>
          ` : ''}
        </div>

        <div class="tabs" style="margin-bottom:14px;">
          <button class="tab-btn ${language === 'python' ? 'active' : ''}" data-ed-lang="python">🐍 Python</button>
          <button class="tab-btn ${language === 'javascript' ? 'active' : ''}" data-ed-lang="javascript">⚡ JavaScript</button>
          <button class="tab-btn ${language === 'sql' ? 'active' : ''}" data-ed-lang="sql">🗄️ SQL Playground</button>
          <button class="tab-btn ${language === 'web' ? 'active' : ''}" data-ed-lang="web">🌐 HTML / CSS / JS</button>
        </div>

        <div class="dash-grid">
          <div class="card card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;gap:8px;flex-wrap:wrap;">
              <strong>Code Workspace (${esc(language.toUpperCase())})</strong>
              <div style="display:flex;gap:8px;">
                <button class="btn btn-secondary btn-sm" id="ed-reset-btn">↺ Reset Sample</button>
                <button class="btn btn-primary btn-sm" id="ed-run-btn">▶ Run Code</button>
              </div>
            </div>
            <textarea class="coddy-editor" id="ed-textarea" style="min-height:320px;" spellcheck="false">${esc(code)}</textarea>
          </div>

          <div class="card card-body">
            <strong style="display:block;margin-bottom:10px;">Live Execution Output</strong>
            <div id="ed-output">
              ${language === 'web'
                ? `<iframe id="ed-web-frame" sandbox="allow-scripts" style="width:100%;height:320px;border:1px solid var(--border);border-radius:10px;background:#fff;"></iframe>`
                : `<div class="coddy-output-panel" style="min-height:320px;"><div style="color:#94A3B8;font-size:0.86rem;">Click <strong>▶ Run Code</strong> to execute your program or query.</div></div>`
              }
            </div>
          </div>
        </div>

        ${showPublish && editableCourses.length > 0 ? `
          <div class="card card-body" style="margin-top:20px;">
            <h3 style="margin:0 0 12px;">Publish Live Coding Challenge / Lesson to Technology Course</h3>
            <form id="ed-publish-form">
              <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
                <div class="form-group">
                  <label class="form-label">Target Course</label>
                  <select class="select" name="courseId" id="ed-course-sel">
                    ${editableCourses.map((c) => `<option value="${c.id}" ${String(c.id) === selectedCourseId ? 'selected' : ''}>${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Topic Section</label>
                  <select class="select" name="sectionId" id="ed-sec-sel">
                    ${sections.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}
                  </select>
                </div>
                <div class="form-group">
                  <label class="form-label">Activity Type</label>
                  <select class="select" name="activityKind" id="ed-act-kind">
                    <option value="code_challenge">Live Coding Challenge (with Tests)</option>
                    <option value="page">Technology Lesson Page (Markdown)</option>
                  </select>
                </div>
              </div>

              <div style="display:grid;grid-template-columns:2fr 1fr;gap:12px;">
                <div class="form-group">
                  <label class="form-label">Activity Title</label>
                  <input class="input" name="title" placeholder="e.g. Coding Test: Palindrome Check" required />
                </div>
                <div class="form-group">
                  <label class="form-label">Function Name (for JS/Python tests)</label>
                  <input class="input" name="fn_name" value="solve" />
                </div>
              </div>

              <div class="form-group">
                <label class="form-label">Prompt / Instructions (uses current editor code as starter template)</label>
                <textarea class="textarea" name="prompt" placeholder="Describe what the student must compute or return..."></textarea>
              </div>

              <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
                <div class="form-group">
                  <label class="form-label">Test Input Arguments JSON (e.g. [5])</label>
                  <input class="input" name="test_args" value="[5]" />
                </div>
                <div class="form-group">
                  <label class="form-label">Expected Return JSON (e.g. 25)</label>
                  <input class="input" name="test_expected" value="25" />
                </div>
              </div>
              <button class="btn btn-success" type="submit">Publish Activity to Course</button>
            </form>
          </div>
        ` : ''}
      </div>
    `;

    const ta = container.querySelector('#ed-textarea');
    ta.oninput = () => { code = ta.value; };
    ta.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.preventDefault();
        const s = ta.selectionStart;
        ta.value = ta.value.slice(0, s) + '    ' + ta.value.slice(ta.selectionEnd);
        ta.selectionStart = ta.selectionEnd = s + 4;
        code = ta.value;
      }
    });

    if (language === 'web') {
      const iframe = container.querySelector('#ed-web-frame');
      if (iframe) iframe.srcdoc = code;
    }

    container.querySelectorAll('[data-ed-lang]').forEach((btn) => {
      btn.onclick = () => {
        language = btn.dataset.edLang;
        code = STARTER_SAMPLES[language];
        draw();
      };
    });

    container.querySelector('#ed-reset-btn').onclick = () => {
      code = STARTER_SAMPLES[language];
      draw();
    };

    container.querySelector('#ed-run-btn').onclick = async () => {
      if (language === 'web') {
        const iframe = container.querySelector('#ed-web-frame');
        if (iframe) iframe.srcdoc = code;
        toast('Web sandbox updated!', 'success');
        return;
      }
      const outEl = container.querySelector('#ed-output');
      try {
        const res = await api('/api/editor/run', {
          method: 'POST',
          body: { language, code }
        });
        let html = '<div class="coddy-output-panel" style="min-height:320px;">';
        if (res.error) html += `<div class="coddy-err">⚠ ${esc(res.error)}</div>`;
        if (res.output) html += `<pre class="coddy-stdout">${esc(res.output)}</pre>`;
        if (Array.isArray(res.rows) && res.columns) {
          html += res.rows.length === 0
            ? '<div style="color:#94A3B8;">Query returned 0 rows.</div>'
            : `<div style="overflow-x:auto;"><table class="coddy-sql-table"><thead><tr>${res.columns.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${res.rows.map((r) => `<tr>${res.columns.map((c) => `<td>${esc(r[c])}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        }
        html += '</div>';
        outEl.innerHTML = html;
      } catch (err) {
        toast(err.message, 'error');
      }
    };

    const pubToggle = container.querySelector('#toggle-publish-drawer');
    if (pubToggle) {
      pubToggle.onclick = () => { showPublish = !showPublish; draw(); };
    }

    const courseSel = container.querySelector('#ed-course-sel');
    if (courseSel) {
      courseSel.onchange = async () => {
        selectedCourseId = courseSel.value;
        const detail = await api(`/api/courses/${selectedCourseId}`);
        sections = (detail.sections || []).filter((s) => s.section > 0);
        const secSel = container.querySelector('#ed-sec-sel');
        if (secSel) secSel.innerHTML = sections.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
      };
    }

    const pubForm = container.querySelector('#ed-publish-form');
    if (pubForm) {
      pubForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(pubForm);
        const raw = Object.fromEntries(fd.entries());
        let args = [5];
        let expected = 25;
        try { args = JSON.parse(raw.test_args || '[]'); } catch {}
        try { expected = JSON.parse(raw.test_expected || 'null'); } catch { expected = raw.test_expected; }

        try {
          await api('/api/editor/publish', {
            method: 'POST',
            body: {
              courseId: Number(raw.courseId),
              sectionId: Number(raw.sectionId),
              activityKind: raw.activityKind,
              title: raw.title,
              language: language === 'web' ? 'javascript' : language,
              fn_name: raw.fn_name || 'solve',
              starter_code: code,
              content: code,
              prompt: raw.prompt,
              tests: [{ label: `${raw.fn_name || 'solve'}(${JSON.stringify(args)}) -> ${JSON.stringify(expected)}`, args, expected }]
            }
          });
          toast('Published activity into course! Students can launch it right away.', 'success');
          showPublish = false;
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  };

  draw();
}
