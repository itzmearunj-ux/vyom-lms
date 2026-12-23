import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDate, openModal, toast } from '../components.js';

export async function renderAggregatorView(container) {
  let domain = '';
  let mediaType = '';
  let search = '';
  let myCourses = [];

  if (store.user) {
    const cRes = await api('/api/courses').catch(() => ({ courses: [] }));
    myCourses = (cRes.courses || []).filter((c) => c.canEdit);
  }

  const draw = async () => {
    const qs = new URLSearchParams();
    if (domain) qs.set('domain', domain);
    if (mediaType) qs.set('media_type', mediaType);
    if (search) qs.set('search', search);

    const { items, domains } = await api(`/api/aggregator?${qs.toString()}`);

    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <h1 class="page-title">Universal Knowledge Aggregator Engine</h1>
            <p class="page-subtitle">Aggregate courses, articles, RSS feeds, research papers, podcasts &amp; videos across every domain into VYOM.</p>
          </div>
          ${store.user ? `<button class="btn btn-primary" id="agg-import-btn">+ Aggregate Feed / Resource</button>` : `<button class="btn btn-primary" onclick="location.hash='#/login'">Sign In to Aggregate</button>`}
        </div>

        <div class="category-pills">
          <button class="cat-pill ${domain === '' ? 'active' : ''}" data-dom="">All Domains</button>
          ${domains.map((d) => `
            <button class="cat-pill ${domain === d ? 'active' : ''}" data-dom="${esc(d)}">${esc(d)}</button>
          `).join('')}
        </div>

        <div class="filter-bar">
          <div class="search-box">
            <input class="input" id="agg-search" placeholder="Search aggregated videos, papers, feeds, or guides..." value="${esc(search)}" />
          </div>
          <select class="select" id="agg-media" style="width:190px;">
            <option value="">All Media Types</option>
            <option value="video" ${mediaType === 'video' ? 'selected' : ''}>Video</option>
            <option value="article" ${mediaType === 'article' ? 'selected' : ''}>Article</option>
            <option value="course" ${mediaType === 'course' ? 'selected' : ''}>External Course</option>
            <option value="pdf" ${mediaType === 'pdf' ? 'selected' : ''}>Document / PDF</option>
            <option value="audio" ${mediaType === 'audio' ? 'selected' : ''}>Audio / Podcast</option>
          </select>
        </div>

        <div class="course-grid">
          ${items.length === 0 ? `
            <div class="card card-body">No aggregated resources match this filter.</div>
          ` : items.map((item) => `
            <article class="card card-body" style="display:flex;flex-direction:column;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
                <span class="chip chip-primary">${esc(item.domain_tag)}</span>
                <span class="chip">${esc(item.media_type)} · ${item.duration_minutes}m</span>
              </div>
              <h3 style="margin:0 0 8px;font-size:1.05rem;">${esc(item.title)}</h3>
              <p style="margin:0 0 14px;font-size:0.87rem;color:var(--text-muted);flex:1;">${esc(item.summary)}</p>
              <div style="font-size:0.78rem;color:var(--text-muted);margin-bottom:12px;">
                By ${esc(item.author_name)} · ${formatDate(item.published_at)}
                ${item.course_shortname ? ` · Linked to <strong>${esc(item.course_shortname)}</strong>` : ''}
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                ${item.content_url ? `<a class="btn btn-primary btn-sm" href="${esc(item.content_url)}" target="_blank" rel="noopener">Open Source ↗</a>` : ''}
                ${item.courseid ? `<button class="btn btn-secondary btn-sm" data-goto-course="${item.courseid}">View Course</button>` : ''}
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-dom]').forEach((b) => {
      b.onclick = () => { domain = b.dataset.dom; draw(); };
    });
    container.querySelector('#agg-media').onchange = (e) => { mediaType = e.target.value; draw(); };
    let t;
    container.querySelector('#agg-search').oninput = (e) => {
      clearTimeout(t);
      t = setTimeout(() => { search = e.target.value; draw(); }, 250);
    };
    container.querySelectorAll('[data-goto-course]').forEach((b) => {
      b.onclick = () => navigate(`#/course/${b.dataset.gotoCourse}`);
    });

    const impBtn = container.querySelector('#agg-import-btn');
    if (impBtn) {
      impBtn.onclick = () => openImportModal(myCourses, draw);
    }
  };

  await draw();
}

function openImportModal(myCourses, onDone) {
  openModal('Aggregate External Feed, Video, or Resource', `
    <form id="agg-import-form">
      <div class="form-group">
        <label class="form-label">Title</label>
        <input class="input" name="title" placeholder="e.g. Harvard CS50 Lecture or Clinical Review" required />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Source Type</label>
          <select class="select" name="source_type">
            <option value="article">Web Article / Blog</option>
            <option value="rss">RSS / Atom Feed</option>
            <option value="video">Video / MP4 / YouTube URL</option>
            <option value="document">Research Paper / PDF</option>
            <option value="podcast">Audio / Podcast</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Domain Tag</label>
          <input class="input" name="domain_tag" value="Business & Consulting" required />
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Source URL</label>
        <input class="input" name="source_url" placeholder="https://..." required />
      </div>
      <div class="form-group">
        <label style="display:flex;align-items:center;gap:8px;font-size:0.86rem;cursor:pointer;">
          <input type="checkbox" name="fetch_live" value="1" />
          Fetch live RSS / HTML metadata from URL on import
        </label>
      </div>
      <div class="form-group">
        <label class="form-label">Summary / Notes</label>
        <textarea class="textarea" name="summary" style="min-height:80px;" placeholder="Key takeaways for learners..."></textarea>
      </div>
      ${myCourses.length > 0 ? `
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
          <div class="form-group">
            <label class="form-label">Attach to My Course (Optional)</label>
            <select class="select" name="courseid" id="agg-course-sel">
              <option value="">Catalog Only</option>
              ${myCourses.map((c) => `<option value="${c.id}">${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label class="form-label">Target Topic Section</label>
            <select class="select" name="sectionId" id="agg-sec-sel" disabled>
              <option value="">Select course first</option>
            </select>
          </div>
        </div>
      ` : ''}
      <button class="btn btn-primary" type="submit" style="width:100%;">Import into VYOM Aggregator</button>
    </form>
  `, (bodyEl, close) => {
    const courseSel = bodyEl.querySelector('#agg-course-sel');
    const secSel = bodyEl.querySelector('#agg-sec-sel');
    if (courseSel && secSel) {
      courseSel.onchange = async () => {
        if (!courseSel.value) {
          secSel.disabled = true;
          secSel.innerHTML = '<option value="">Select course first</option>';
          return;
        }
        const detail = await api(`/api/courses/${courseSel.value}`);
        secSel.disabled = false;
        secSel.innerHTML = detail.sections.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
      };
    }

    bodyEl.querySelector('#agg-import-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const payload = Object.fromEntries(fd.entries());
      payload.fetch_live = fd.get('fetch_live') === '1';
      try {
        const res = await api('/api/aggregator/import', { method: 'POST', body: payload });
        close();
        toast(`Imported ${res.count} aggregated item(s)!`, 'success');
        onDone();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });
}
