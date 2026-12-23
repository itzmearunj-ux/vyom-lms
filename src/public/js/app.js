import { api } from './api.js';
import { store, navigate, parseHash } from './state.js';
import { esc, initials, toast } from './components.js';
import { renderAuthView } from './views/auth.js';
import { renderCatalogView } from './views/catalog.js';
import { renderDashboardView } from './views/dashboard.js';
import { renderCourseView } from './views/course.js';
import { renderActivityView } from './views/activity.js';
import { renderCalendarView } from './views/calendar.js';
import { renderAdminView } from './views/admin.js';
import { renderAggregatorView } from './views/aggregator.js';
import { renderVideoStudioView } from './views/videoStudio.js';
import { renderAnimationStudioView } from './views/animationStudio.js';
import { renderEditorView } from './views/editor.js';
import { renderLiveView } from './views/live.js';
import { renderMarketingView } from './views/marketing.js';
import { mountChatbot } from './chatbot.js';

async function syncSession() {
  try {
    const res = await api('/api/auth/me');
    store.user = res.user;
    if (store.user) {
      const dash = await api('/api/dashboard').catch(() => ({ notifications: [] }));
      store.notifications = dash.notifications || [];
    } else {
      store.notifications = [];
    }
  } catch {
    store.user = null;
    store.notifications = [];
  }
}

function renderTopbar(appEl) {
  const route = store.route;
  const unreadCount = store.notifications.filter((n) => !n.timeread).length;

  const header = document.createElement('header');
  header.className = 'topbar';
  header.innerHTML = `
    <div class="topbar-left">
      <div class="brand" id="brand-home" title="VYOM — The Infinite Learning Universe">
        <img src="/assets/vyom-logo.svg" alt="VYOM — The Infinite Learning Universe" class="vyom-nav-logo" />
      </div>
      <nav class="nav-links">
        <button class="nav-link ${route.name === 'catalog' ? 'active' : ''}" data-nav="#/catalog">Courses ▾</button>
        <button class="nav-link ${route.name === 'aggregator' ? 'active' : ''}" data-nav="#/aggregator">Aggregator</button>
        <button class="nav-link ${route.name === 'editor' ? 'active' : ''}" data-nav="#/editor">Editor</button>
        <button class="nav-link ${route.name === 'animation-studio' ? 'active' : ''}" data-nav="#/animation-studio">Studio</button>
        <button class="nav-link ${route.name === 'live' ? 'active' : ''}" data-nav="#/live">Live Classes</button>
        ${store.user ? `
          <button class="nav-link ${route.name === 'video-studio' ? 'active' : ''}" data-nav="#/video-studio">Video Studio</button>
          <button class="nav-link ${route.name === 'marketing' ? 'active' : ''}" data-nav="#/marketing">Claude + IG</button>
          <button class="nav-link ${route.name === 'dashboard' ? 'active' : ''}" data-nav="#/dashboard">Dashboard</button>
          <button class="nav-link ${route.name === 'calendar' ? 'active' : ''}" data-nav="#/calendar">Calendar</button>
          ${store.user.isManager ? `<button class="nav-link ${route.name === 'admin' ? 'active' : ''}" data-nav="#/admin">Admin</button>` : ''}
        ` : ''}
      </nav>
    </div>

    <div class="topbar-right">
      <form class="topbar-search-form" id="topbar-search-form">
        <input class="topbar-search-input" id="topbar-search-input" type="search" placeholder="Search courses, topics, or skills..." value="${esc(store.catalogSearch || '')}" />
        <button class="topbar-search-btn" type="submit" aria-label="Search courses">🔍</button>
      </form>
      ${store.user ? `
        <button class="icon-btn" id="notif-toggle-btn" title="Notifications">
          🔔
          ${unreadCount > 0 ? `<span class="badge-count">${unreadCount}</span>` : ''}
        </button>
        <div class="user-pill" id="user-menu-btn">
          <div class="avatar" style="background:${esc(store.user.avatar_color)};">
            ${initials(store.user.firstname, store.user.lastname)}
          </div>
          <span style="font-size:0.86rem;font-weight:600;">${esc(store.user.firstname)}</span>
        </div>
        <button class="btn btn-secondary btn-sm" id="logout-btn">Log out</button>
        <div id="notif-popover" class="popover" style="display:none;"></div>
      ` : `
        <button class="btn btn-secondary btn-sm" id="signin-nav-btn">Sign In</button>
        <button class="btn btn-vyom-teal btn-sm" id="joinfree-nav-btn">Join Free</button>
      `}
    </div>
  `;

  header.querySelector('#brand-home').onclick = () => navigate('#/catalog');
  header.querySelectorAll('[data-nav]').forEach((b) => {
    b.onclick = () => navigate(b.dataset.nav);
  });

  const topSearchForm = header.querySelector('#topbar-search-form');
  const topSearchInput = header.querySelector('#topbar-search-input');
  if (topSearchForm && topSearchInput) {
    topSearchForm.onsubmit = (e) => {
      e.preventDefault();
      store.catalogSearch = topSearchInput.value.trim();
      if (store.route.name !== 'catalog') {
        navigate('#/catalog');
      } else {
        renderApp().then(() => {
          document.getElementById('catalog-browse-anchor')?.scrollIntoView({ behavior: 'smooth' });
        });
      }
    };
  }

  const signInBtn = header.querySelector('#signin-nav-btn');
  if (signInBtn) signInBtn.onclick = () => navigate('#/login');
  const joinFreeBtn = header.querySelector('#joinfree-nav-btn');
  if (joinFreeBtn) joinFreeBtn.onclick = () => navigate('#/login');

  const logoutBtn = header.querySelector('#logout-btn');
  if (logoutBtn) {
    logoutBtn.onclick = async () => {
      await api('/api/auth/logout', { method: 'POST', body: {} });
      store.user = null;
      store.notifications = [];
      toast('Signed out.', 'info');
      navigate('#/login');
      renderApp();
    };
  }

  const notifBtn = header.querySelector('#notif-toggle-btn');
  const popover = header.querySelector('#notif-popover');
  if (notifBtn && popover) {
    notifBtn.onclick = () => {
      const open = popover.style.display === 'block';
      popover.style.display = open ? 'none' : 'block';
      if (!open) {
        popover.innerHTML = `
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
            <strong>Notifications</strong>
            <button class="btn btn-ghost btn-sm" id="pop-mark-read">Mark all read</button>
          </div>
          ${store.notifications.length === 0 ? `<p style="font-size:0.85rem;color:var(--text-muted);">No notifications.</p>` : store.notifications.map((n) => `
            <div style="padding:8px;border-radius:6px;margin-bottom:6px;background:${n.timeread ? 'var(--surface-subtle)' : 'var(--primary-light)'};">
              <div style="font-weight:600;font-size:0.84rem;">${esc(n.subject)}</div>
              <div style="font-size:0.78rem;color:var(--text-muted);">${esc(n.message)}</div>
            </div>
          `).join('')}
        `;
        popover.querySelector('#pop-mark-read').onclick = async () => {
          await api('/api/notifications/read', { method: 'POST', body: {} });
          await syncSession();
          renderApp();
        };
      }
    };
  }

  appEl.appendChild(header);
}

async function renderApp() {
  store.route = parseHash();
  const appEl = document.getElementById('app');
  appEl.innerHTML = '';

  renderTopbar(appEl);

  const main = document.createElement('div');
  appEl.appendChild(main);

  const { name, params } = store.route;
  if (name === 'login') {
    await renderAuthView(main, syncSession);
  } else if (name === 'dashboard') {
    await renderDashboardView(main);
  } else if (name === 'catalog') {
    await renderCatalogView(main);
  } else if (name === 'course') {
    await renderCourseView(main, params.courseId, params.tab);
  } else if (name === 'activity') {
    await renderActivityView(main, params.cmId);
  } else if (name === 'aggregator') {
    await renderAggregatorView(main);
  } else if (name === 'video-studio') {
    await renderVideoStudioView(main);
  } else if (name === 'animation-studio') {
    await renderAnimationStudioView(main);
  } else if (name === 'editor') {
    await renderEditorView(main);
  } else if (name === 'live') {
    await renderLiveView(main, params.sessionId);
  } else if (name === 'marketing') {
    await renderMarketingView(main);
  } else if (name === 'calendar') {
    await renderCalendarView(main);
  } else if (name === 'admin') {
    await renderAdminView(main);
  }
}

window.addEventListener('hashchange', renderApp);

(async function boot() {
  await syncSession();
  mountChatbot();
  if (!window.location.hash) {
    window.location.hash = store.user ? '#/dashboard' : '#/catalog';
  }
  await renderApp();
})();
