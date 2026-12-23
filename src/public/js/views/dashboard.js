import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDate, toast } from '../components.js';

export async function renderDashboardView(container) {
  if (!store.user) {
    navigate('#/login');
    return;
  }

  let data;
  try {
    data = await api('/api/dashboard');
  } catch (err) {
    toast(err.message, 'error');
    return;
  }

  const { myCourses, upcomingEvents, notifications, pendingGradingCount } = data;
  const avgProgress = myCourses.length > 0
    ? Math.round(myCourses.reduce((acc, c) => acc + c.progress.percent, 0) / myCourses.length)
    : 0;

  container.innerHTML = `
    <div class="page-wrap">
      <div class="page-header">
        <div>
          <h1 class="page-title">Welcome back, ${esc(store.user.firstname)}</h1>
          <p class="page-subtitle">${esc(store.user.department)} · Your personalized Moodle-style learning hub</p>
        </div>
        <button class="btn btn-primary" id="browse-more-btn">Explore Course Catalog</button>
      </div>

      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-label">Active Courses</div>
          <div class="stat-value">${myCourses.length}</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Avg. Completion</div>
          <div class="stat-value">${avgProgress}%</div>
        </div>
        <div class="stat-card">
          <div class="stat-label">Upcoming Deadlines</div>
          <div class="stat-value">${upcomingEvents.length}</div>
        </div>
        ${store.user.isTeacherAnywhere ? `
          <div class="stat-card" style="border-color:${pendingGradingCount > 0 ? 'var(--warning)' : 'var(--border)'};">
            <div class="stat-label">Submissions to Grade</div>
            <div class="stat-value" style="color:${pendingGradingCount > 0 ? 'var(--warning)' : 'var(--text)'};">${pendingGradingCount}</div>
          </div>
        ` : `
          <div class="stat-card">
            <div class="stat-label">Unread Alerts</div>
            <div class="stat-value">${notifications.filter((n) => !n.timeread).length}</div>
          </div>
        `}
      </div>

      <div class="dash-grid">
        <div>
          <h2 style="margin:0 0 14px;font-size:1.15rem;">My Enrolled & Taught Courses</h2>
          ${myCourses.length === 0 ? `
            <div class="card card-body">
              <p style="margin:0 0 12px;color:var(--text-muted);">You are not enrolled in any courses yet.</p>
              <button class="btn btn-primary" id="empty-catalog-btn">Browse 10+ Courses</button>
            </div>
          ` : `
            <div class="course-grid" style="grid-template-columns:repeat(auto-fill, minmax(280px, 1fr));">
              ${myCourses.map((c) => `
                <div class="course-card">
                  <div class="course-banner" style="background:linear-gradient(135deg, ${esc(c.accent_color)}, #0f172a);height:78px;">
                    <span class="course-code-pill">${esc(c.shortname)}</span>
                    <span style="font-size:0.76rem;opacity:0.9;">${esc(c.category_name)}</span>
                  </div>
                  <div class="course-card-body">
                    <h3 class="course-card-title">${esc(c.fullname)}</h3>
                    <div class="progress-wrap">
                      <div class="progress-label">
                        <span>${c.progress.completed} / ${c.progress.total} activities</span>
                        <strong>${c.progress.percent}%</strong>
                      </div>
                      <div class="progress-track">
                        <div class="progress-fill" style="width:${c.progress.percent}%;"></div>
                      </div>
                    </div>
                    <div class="course-card-footer">
                      <span class="chip ${c.courseTotal !== null ? 'chip-success' : ''}">
                        Grade: ${c.courseTotal !== null ? `${c.courseTotal}% (${c.letterGrade})` : 'In progress'}
                      </span>
                      <button class="btn btn-primary btn-sm" data-course="${c.id}">Open</button>
                    </div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>

        <aside style="display:flex;flex-direction:column;gap:18px;">
          <div class="card card-body">
            <h3 style="margin:0 0 12px;font-size:1rem;">Timeline & Deadlines</h3>
            ${upcomingEvents.length === 0 ? `
              <p style="color:var(--text-muted);font-size:0.88rem;margin:0;">No upcoming deadlines.</p>
            ` : upcomingEvents.map((ev) => `
              <div style="padding:10px 0;border-bottom:1px solid #f1f5f9;">
                <div style="font-size:0.76rem;color:var(--primary);font-weight:700;">${esc(ev.course_shortname)} · ${formatDate(ev.timestart)}</div>
                <div style="font-weight:600;font-size:0.9rem;margin:2px 0;">
                  ${ev.cmId ? `<a href="#/activity/${ev.cmId}">${esc(ev.name)}</a>` : esc(ev.name)}
                </div>
                <div style="font-size:0.8rem;color:var(--text-muted);">${esc(ev.description)}</div>
              </div>
            `).join('')}
          </div>

          <div class="card card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h3 style="margin:0;font-size:1rem;">Recent Notifications</h3>
              ${notifications.some((n) => !n.timeread) ? `<button class="btn btn-ghost btn-sm" id="mark-read-btn">Mark all read</button>` : ''}
            </div>
            ${notifications.length === 0 ? `
              <p style="color:var(--text-muted);font-size:0.88rem;margin:0;">No notifications yet.</p>
            ` : notifications.slice(0, 5).map((n) => `
              <div style="padding:8px 10px;border-radius:8px;margin-bottom:6px;background:${n.timeread ? 'transparent' : 'var(--primary-light)'};">
                <div style="font-weight:600;font-size:0.86rem;">${esc(n.subject)}</div>
                <div style="font-size:0.8rem;color:var(--text-muted);">${esc(n.message)}</div>
              </div>
            `).join('')}
          </div>
        </aside>
      </div>
    </div>
  `;

  container.querySelector('#browse-more-btn').onclick = () => navigate('#/catalog');
  const emptyBtn = container.querySelector('#empty-catalog-btn');
  if (emptyBtn) emptyBtn.onclick = () => navigate('#/catalog');

  container.querySelectorAll('[data-course]').forEach((btn) => {
    btn.onclick = () => navigate(`#/course/${btn.dataset.course}`);
  });

  const markBtn = container.querySelector('#mark-read-btn');
  if (markBtn) {
    markBtn.onclick = async () => {
      await api('/api/notifications/read', { method: 'POST', body: {} });
      renderDashboardView(container);
    };
  }
}
