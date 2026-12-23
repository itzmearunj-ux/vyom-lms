import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDateTime, toast } from '../components.js';

export async function renderAdminView(container) {
  if (!store.user || !store.user.isManager) {
    toast('Site Manager permissions required.', 'error');
    navigate('#/dashboard');
    return;
  }

  let activeTab = 'overview';
  let selectedTable = 'mdl_course';

  const draw = async () => {
    const overview = await api('/api/admin/overview');
    let dbInspector = null;
    let inquiryData = null;
    if (activeTab === 'database') {
      dbInspector = await api(`/api/admin/db-inspector?table=${encodeURIComponent(selectedTable)}`);
    } else if (activeTab === 'inquiries') {
      inquiryData = await api('/api/admin/inquiries');
    }

    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <h1 class="page-title">Site Administration</h1>
            <p class="page-subtitle">Manage users, roles, categories, client inquiries, SMTP email delivery, and the inbuilt SQLite database.</p>
          </div>
        </div>

        <div class="tabs">
          <button class="tab-btn ${activeTab === 'overview' ? 'active' : ''}" data-admtab="overview">Users &amp; Categories</button>
          <button class="tab-btn ${activeTab === 'inquiries' ? 'active' : ''}" data-admtab="inquiries">Client Inquiries &amp; Admin Mail</button>
          <button class="tab-btn ${activeTab === 'database' ? 'active' : ''}" data-admtab="database">Inbuilt SQLite DB Inspector</button>
        </div>

        ${activeTab === 'overview' ? `
          <div class="stats-grid">
            <div class="stat-card"><div class="stat-label">Users</div><div class="stat-value">${overview.counts.users}</div></div>
            <div class="stat-card"><div class="stat-label">Courses</div><div class="stat-value">${overview.counts.courses}</div></div>
            <div class="stat-card"><div class="stat-label">Enrolments</div><div class="stat-value">${overview.counts.enrolments}</div></div>
            <div class="stat-card"><div class="stat-label">Course Modules</div><div class="stat-value">${overview.counts.activities}</div></div>
            <div class="stat-card"><div class="stat-label">Submissions</div><div class="stat-value">${overview.counts.submissions}</div></div>
            <div class="stat-card"><div class="stat-label">Quiz Attempts</div><div class="stat-value">${overview.counts.quizAttempts}</div></div>
          </div>

          <div class="dash-grid">
            <div class="card card-body">
              <h3 style="margin:0 0 12px;">Platform Users & RBAC Roles</h3>
              <table class="data-table">
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Department</th>
                    <th>Assigned Roles</th>
                    <th>Grant System Role</th>
                  </tr>
                </thead>
                <tbody>
                  ${overview.users.map((u) => `
                    <tr>
                      <td>
                        <strong>${esc(u.firstname)} ${esc(u.lastname)}</strong>
                        <div style="font-size:0.78rem;color:var(--text-muted);">${esc(u.username)} · ${esc(u.email)}</div>
                      </td>
                      <td>${esc(u.department)}</td>
                      <td><span class="chip chip-primary">${esc(u.assigned_roles || 'student')}</span></td>
                      <td>
                        <button class="btn btn-secondary btn-sm" data-grant-role="editingteacher" data-uid="${u.id}">+ Teacher</button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>

            <div class="card card-body">
              <h3 style="margin:0 0 12px;">Course Categories</h3>
              <ul style="padding-left:18px;margin:0 0 16px;">
                ${overview.categories.map((c) => `
                  <li style="margin-bottom:6px;">
                    <strong>${esc(c.name)}</strong> (${c.course_count} courses) <span class="chip">${esc(c.idnumber)}</span>
                  </li>
                `).join('')}
              </ul>
              <form id="new-cat-form">
                <div class="form-group">
                  <label class="form-label">New Category Name</label>
                  <input class="input" name="name" placeholder="e.g. Robotics & IoT" required />
                </div>
                <div class="form-group">
                  <label class="form-label">ID Number</label>
                  <input class="input" name="idnumber" placeholder="e.g. CAT-ROB" required />
                </div>
                <button class="btn btn-primary btn-sm" type="submit">Add Category</button>
              </form>
            </div>
          </div>
        ` : activeTab === 'inquiries' ? `
          <div class="dash-grid">
            <div style="display:flex;flex-direction:column;gap:18px;">
              <div class="card card-body">
                <h3 style="margin:0 0 12px;">Client Requirement Inquiries (${inquiryData.inquiries.length})</h3>
                ${inquiryData.inquiries.length === 0 ? `<p style="color:var(--text-muted);">No inquiries received yet from the AI Advisor.</p>` : `
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Client</th>
                        <th>Requested Topic &amp; Format</th>
                        <th>Email Status</th>
                        <th>Received</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${inquiryData.inquiries.map((inq) => `
                        <tr>
                          <td>
                            <strong>${esc(inq.client_name)}</strong>
                            <div style="font-size:0.78rem;color:var(--text-muted);">${esc(inq.client_email)}</div>
                          </td>
                          <td>
                            <strong>${esc(inq.requested_topic)}</strong>
                            <div style="font-size:0.78rem;color:var(--text-muted);">${esc(inq.preferred_format)} · ${esc(inq.details)}</div>
                          </td>
                          <td><span class="chip ${inq.email_status === 'sent_smtp' ? 'chip-success' : inq.email_status === 'smtp_failed' ? 'chip-danger' : 'chip-warning'}">${esc(inq.email_status)}</span></td>
                          <td style="font-size:0.8rem;">${formatDateTime(inq.created_at)}</td>
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                `}
              </div>

              <div class="card card-body">
                <h3 style="margin:0 0 12px;">Admin Email Outbox (${inquiryData.outbox.length})</h3>
                ${inquiryData.outbox.length === 0 ? `<p style="color:var(--text-muted);">No emails dispatched or queued yet.</p>` : inquiryData.outbox.map((mail) => `
                  <div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
                      <strong>${esc(mail.subject)}</strong>
                      <span class="chip ${mail.delivery_status === 'sent_smtp' ? 'chip-success' : mail.delivery_status === 'failed' ? 'chip-danger' : 'chip-warning'}">${esc(mail.delivery_status)}</span>
                    </div>
                    <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:6px;">
                      To: ${esc(mail.to_email)} · Reply-To: ${esc(mail.reply_to)} · ${formatDateTime(mail.created_at)}
                    </div>
                    <pre style="margin:0;background:var(--surface-subtle);padding:10px;border-radius:6px;font-size:0.8rem;white-space:pre-wrap;">${esc(mail.body_text)}</pre>
                  </div>
                `).join('')}
              </div>
            </div>

            <div class="card card-body">
              <h3 style="margin:0 0 12px;">Admin Email &amp; SMTP Delivery Settings</h3>
              <form id="smtp-settings-form">
                <div class="form-group">
                  <label class="form-label">Admin Recipient Email</label>
                  <input class="input" type="email" name="admin_email" value="${esc(inquiryData.emailSettings.admin_email)}" required />
                </div>
                <div class="form-group">
                  <label class="form-label">From Email</label>
                  <input class="input" type="email" name="from_email" value="${esc(inquiryData.emailSettings.from_email)}" required />
                </div>
                <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px;">
                  <div class="form-group">
                    <label class="form-label">SMTP Host (Optional for live SMTP)</label>
                    <input class="input" name="smtp_host" value="${esc(inquiryData.emailSettings.smtp_host)}" placeholder="smtp.gmail.com" />
                  </div>
                  <div class="form-group">
                    <label class="form-label">Port</label>
                    <input class="input" type="number" name="smtp_port" value="${inquiryData.emailSettings.smtp_port}" />
                  </div>
                </div>
                <div class="form-group">
                  <label class="form-label">SMTP Username</label>
                  <input class="input" name="smtp_user" value="${esc(inquiryData.emailSettings.smtp_user)}" placeholder="you@gmail.com" />
                </div>
                <div class="form-group">
                  <label class="form-label">SMTP Password / App Password (${inquiryData.emailSettings.hasSmtpPass ? 'saved' : 'not set'})</label>
                  <input class="input" type="password" name="smtp_pass" placeholder="App password" />
                </div>
                <button class="btn btn-primary btn-sm" type="submit" style="width:100%;">Save Email Settings</button>
              </form>
            </div>
          </div>
        ` : `
          <div class="card card-body" style="margin-bottom:16px;">
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
              <div>
                <strong>Database Engine:</strong> ${esc(dbInspector.engine)}
                <div style="font-size:0.82rem;color:var(--text-muted);">File: <code>${esc(dbInspector.dbPath)}</code></div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                <button class="btn btn-secondary btn-sm" id="adm-populate-anims">🎬 Auto-Populate Course Animations</button>
                <a class="btn btn-secondary btn-sm" href="/api/admin/export-postgres.sql" download="vyom-lms-postgres.sql">🐘 Export PostgreSQL (.sql)</a>
                <span class="chip chip-success">${dbInspector.tables.length} Moodle-Aligned Tables</span>
              </div>
            </div>
          </div>

          <div class="card card-body" style="margin-bottom:16px;">
            <h3 style="margin:0 0 8px;font-size:1.05rem;">🐘 Copy &amp; Migrate Database to Free PostgreSQL (Supabase / Neon / Render)</h3>
            <p style="margin:0 0 10px;font-size:0.84rem;color:var(--text-muted);">
              Paste any PostgreSQL connection string (<code>postgresql://...</code>) to copy all ${dbInspector.tables.length} <code>mdl_*</code> tables and rows live, or download the <code>.sql</code> dump above.
            </p>
            <form id="pg-migrate-form" style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;">
              <input class="input" name="databaseUrl" style="flex:1;min-width:260px;" placeholder="postgresql://postgres:password@db.xxxx.supabase.co:5432/postgres" required />
              <button class="btn btn-primary btn-sm" type="submit">Copy DB to PostgreSQL</button>
            </form>
          </div>

          <div class="course-shell">
            <aside class="course-index-drawer">
              <div class="drawer-title">SQLite Tables</div>
              ${dbInspector.tables.map((t) => `
                <div class="drawer-mod-link ${t.name === dbInspector.selectedTable ? 'active' : ''}" data-tbl="${esc(t.name)}">
                  <span>${esc(t.name)}</span>
                  <span class="chip">${t.rowCount}</span>
                </div>
              `).join('')}
            </aside>

            <main class="card card-body" style="overflow-x:auto;">
              <h3 style="margin:0 0 12px;">Table: <code>${esc(dbInspector.selectedTable)}</code></h3>
              <table class="data-table">
                <thead>
                  <tr>
                    ${dbInspector.columns.map((c) => `<th>${esc(c.name)}<div style="font-weight:400;font-size:0.7rem;">${esc(c.type)}</div></th>`).join('')}
                  </tr>
                </thead>
                <tbody>
                  ${dbInspector.rows.length === 0 ? `
                    <tr><td colspan="${dbInspector.columns.length}" style="color:var(--text-muted);">No rows in table.</td></tr>
                  ` : dbInspector.rows.map((r) => `
                    <tr>
                      ${dbInspector.columns.map((c) => `<td style="max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(r[c.name] ?? '')}</td>`).join('')}
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </main>
          </div>
        `}
      </div>
    `;

    container.querySelectorAll('[data-admtab]').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.admtab;
        draw();
      };
    });

    container.querySelectorAll('[data-tbl]').forEach((el) => {
      el.onclick = () => {
        selectedTable = el.dataset.tbl;
        draw();
      };
    });

    container.querySelectorAll('[data-grant-role]').forEach((btn) => {
      btn.onclick = async () => {
        await api(`/api/admin/users/${btn.dataset.uid}/role`, {
          method: 'POST',
          body: { role: btn.dataset.grantRole }
        });
        toast('Role granted!', 'success');
        draw();
      };
    });

    const catForm = container.querySelector('#new-cat-form');
    if (catForm) {
      catForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(catForm);
        try {
          await api('/api/admin/categories', { method: 'POST', body: Object.fromEntries(fd.entries()) });
          toast('Category created!', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    const smtpForm = container.querySelector('#smtp-settings-form');
    if (smtpForm) {
      smtpForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(smtpForm);
        try {
          await api('/api/admin/email-settings', { method: 'POST', body: Object.fromEntries(fd.entries()) });
          toast('Admin email & SMTP settings saved!', 'success');
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    const popAnimBtn = container.querySelector('#adm-populate-anims');
    if (popAnimBtn) {
      popAnimBtn.onclick = async () => {
        popAnimBtn.disabled = true;
        try {
          const res = await api('/api/admin/populate-animations', { method: 'POST', body: { overwrite: true } });
          toast(`Populated interactive animations for ${res.created} / ${res.totalCourses} courses!`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          popAnimBtn.disabled = false;
        }
      };
    }

    const pgForm = container.querySelector('#pg-migrate-form');
    if (pgForm) {
      pgForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(pgForm);
        const btn = pgForm.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = 'Migrating...';
        try {
          const res = await api('/api/admin/migrate-postgres', {
            method: 'POST',
            body: { databaseUrl: fd.get('databaseUrl') }
          });
          toast(`Copied ${res.tablesMigrated} tables (${res.rowsCopied} rows) to PostgreSQL!`, 'success');
        } catch (err) {
          toast(err.message, 'error');
        } finally {
          btn.disabled = false;
          btn.textContent = 'Copy DB to PostgreSQL';
        }
      };
    }
  };

  await draw();
}
