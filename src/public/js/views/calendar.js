import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDateTime, toast } from '../components.js';

export async function renderCalendarView(container) {
  if (!store.user) {
    navigate('#/login');
    return;
  }

  let events = [];
  try {
    const res = await api('/api/calendar');
    events = res.events || [];
  } catch (err) {
    toast(err.message, 'error');
    return;
  }

  container.innerHTML = `
    <div class="page-wrap">
      <div class="page-header">
        <div>
          <h1 class="page-title">Academic Calendar</h1>
          <p class="page-subtitle">All assignment deadlines and quiz closing dates across the platform.</p>
        </div>
      </div>

      <div class="card card-body">
        ${events.length === 0 ? `
          <p style="color:var(--text-muted);">No scheduled events.</p>
        ` : `
          <table class="data-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Course</th>
                <th>Event</th>
                <th>Type</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              ${events.map((ev) => `
                <tr>
                  <td><strong>${formatDateTime(ev.timestart)}</strong></td>
                  <td><span class="chip">${esc(ev.course_shortname || 'Site')}</span></td>
                  <td>
                    <div style="font-weight:600;">${esc(ev.name)}</div>
                    <div style="font-size:0.8rem;color:var(--text-muted);">${esc(ev.description)}</div>
                  </td>
                  <td><span class="chip chip-primary">${esc(ev.modulename || ev.eventtype)}</span></td>
                  <td>
                    ${ev.cmId ? `<a class="btn btn-secondary btn-sm" href="#/activity/${ev.cmId}">Open Activity</a>` : '—'}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        `}
      </div>
    </div>
  `;
}
