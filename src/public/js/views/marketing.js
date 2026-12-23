import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDateTime, toast } from '../components.js';

export async function renderMarketingView(container) {
  if (!store.user) {
    navigate('#/login');
    return;
  }

  const [mktRes, coursesRes] = await Promise.all([
    api('/api/marketing'),
    api('/api/courses')
  ]);

  const { settings, campaigns } = mktRes;
  const courses = coursesRes.courses || [];

  container.innerHTML = `
    <div class="page-wrap">
      <div class="page-header">
        <div>
          <h1 class="page-title">Claude AI Marketing &amp; Instagram Studio</h1>
          <p class="page-subtitle">Generate high-converting Instagram feed campaigns with Anthropic Claude and publish directly to your connected Instagram Business account.</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <span class="chip ${settings.hasAnthropicKey ? 'chip-success' : 'chip-warning'}">
            Claude API: ${settings.hasAnthropicKey ? 'Connected' : 'Template Preview (Add Key Below)'}
          </span>
          <span class="chip ${settings.hasInstagramConfig ? 'chip-success' : 'chip-warning'}">
            Instagram API: ${settings.hasInstagramConfig ? `Connected (${esc(settings.igHandle || settings.igUserId)})` : 'Not Connected'}
          </span>
        </div>
      </div>

      <div class="studio-grid" style="margin-bottom:24px;">
        <div class="card card-body">
          <h3 style="margin:0 0 12px;">1. Generate Instagram Feed Campaign (Claude AI)</h3>
          <form id="mkt-generate-form">
            <div class="form-group">
              <label class="form-label">Course / Offering to Promote</label>
              <select class="select" name="courseid">
                <option value="">Custom Topic Below</option>
                ${courses.map((c) => `<option value="${c.id}">${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
              </select>
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Target Audience</label>
                <input class="input" name="target_audience" value="Consultants, Professors &amp; Professionals" required />
              </div>
              <div class="form-group">
                <label class="form-label">Brand Voice / Tone</label>
                <select class="select" name="tone">
                  <option>Executive &amp; Authoritative</option>
                  <option>Warm, Academic &amp; Inspiring</option>
                  <option>Action-Oriented Creator</option>
                </select>
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Public Image URL for Instagram Feed (Optional HTTPS PNG/JPG)</label>
              <input class="input" name="image_url" placeholder="https://example.com/course-promo.jpg" />
            </div>
            <div class="form-group">
              <label class="form-label">Custom Campaign Angle / Offer</label>
              <textarea class="textarea" name="custom_prompt" style="min-height:74px;" placeholder="e.g. Highlight 1-on-1 consulting sessions and interactive video labs..."></textarea>
            </div>
            <button class="btn btn-primary" type="submit" style="width:100%;">✨ Generate Instagram Campaign with Claude</button>
          </form>
        </div>

        <div class="card card-body">
          <h3 style="margin:0 0 12px;">2. Claude &amp; Instagram Graph API Credentials</h3>
          <form id="mkt-settings-form">
            <div class="form-group">
              <label class="form-label">Anthropic Claude API Key (${settings.hasAnthropicKey ? 'saved — enter to replace' : 'optional'})</label>
              <input class="input" type="password" name="anthropic_api_key" placeholder="sk-ant-..." />
            </div>
            <div class="form-group">
              <label class="form-label">Claude Model</label>
              <input class="input" name="claude_model" value="${esc(settings.claudeModel)}" />
            </div>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Instagram Business User ID</label>
                <input class="input" name="ig_user_id" value="${esc(settings.igUserId)}" placeholder="178414..." />
              </div>
              <div class="form-group">
                <label class="form-label">Instagram Handle</label>
                <input class="input" name="ig_handle" value="${esc(settings.igHandle)}" placeholder="@vyom.universe" />
              </div>
            </div>
            <div class="form-group">
              <label class="form-label">Instagram Graph Access Token (${settings.hasInstagramConfig ? 'saved — enter to replace' : 'required to auto-post'})</label>
              <input class="input" type="password" name="ig_access_token" placeholder="EAAG..." />
            </div>
            <button class="btn btn-secondary" type="submit" style="width:100%;">Save Integration Settings</button>
          </form>
        </div>
      </div>

      <h2 style="margin:0 0 14px;font-size:1.2rem;">Generated Campaigns (${campaigns.length})</h2>
      <div class="course-grid">
        ${campaigns.map((camp) => `
          <article class="card card-body" style="display:flex;flex-direction:column;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
              <span class="chip ${camp.generated_via === 'claude_api' ? 'chip-primary' : ''}">
                ${camp.generated_via === 'claude_api' ? `Claude (${esc(camp.claude_model_used)})` : 'Template Preview'}
              </span>
              <span class="chip ${camp.ig_status === 'published' ? 'chip-success' : camp.ig_status === 'failed' ? 'chip-danger' : 'chip-warning'}">
                IG: ${esc(camp.ig_status.toUpperCase())}
              </span>
            </div>

            <img src="/api/marketing/card/${camp.id}.svg" alt="Promo card" style="width:100%;aspect-ratio:1/1;object-fit:cover;border-radius:10px;margin-bottom:12px;border:1px solid var(--border);" />

            <h3 style="margin:0 0 6px;font-size:1rem;">${esc(camp.title)}</h3>
            <p style="margin:0 0 8px;font-size:0.86rem;white-space:pre-wrap;">${esc(camp.caption)}</p>
            <div style="font-size:0.8rem;color:var(--primary);margin-bottom:10px;">${esc(camp.hashtags)}</div>
            ${camp.ig_error ? `<div style="font-size:0.78rem;color:var(--danger);margin-bottom:8px;">Error: ${esc(camp.ig_error)}</div>` : ''}
            ${camp.ig_media_id ? `<div style="font-size:0.78rem;color:var(--success);margin-bottom:8px;">Published IG Media ID: <code>${esc(camp.ig_media_id)}</code></div>` : ''}
            <div style="font-size:0.76rem;color:var(--text-muted);margin-bottom:10px;">Created ${formatDateTime(camp.created_at)}</div>

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:auto;">
              <button class="btn btn-secondary btn-sm" data-copy-cap="${camp.id}">Copy Caption</button>
              <a class="btn btn-secondary btn-sm" href="/api/marketing/card/${camp.id}.svg" download="vyom-ig-card-${camp.id}.svg">Download Graphic</a>
              <button class="btn btn-primary btn-sm" data-pub-ig="${camp.id}">Post to Instagram Feed</button>
            </div>
          </article>
        `).join('')}
      </div>
    </div>
  `;

  container.querySelector('#mkt-settings-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/api/marketing/settings', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      toast('Claude & Instagram settings saved!', 'success');
      renderMarketingView(container);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  container.querySelector('#mkt-generate-form').onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const res = await api('/api/marketing/generate', { method: 'POST', body: Object.fromEntries(fd.entries()) });
      if (res.claudeError) {
        toast(`Claude fallback used: ${res.claudeError}`, 'info');
      } else {
        toast(res.campaign.generated_via === 'claude_api' ? 'Campaign generated with Claude!' : 'Draft generated (add Claude key for AI copy).', 'success');
      }
      renderMarketingView(container);
    } catch (err) {
      toast(err.message, 'error');
    }
  };

  container.querySelectorAll('[data-copy-cap]').forEach((b) => {
    b.onclick = async () => {
      const camp = campaigns.find((c) => c.id === Number(b.dataset.copyCap));
      if (!camp) return;
      await navigator.clipboard?.writeText(`${camp.caption}\n\n${camp.cta}\n\n${camp.hashtags}`).catch(() => {});
      toast('Caption & hashtags copied!', 'success');
    };
  });

  container.querySelectorAll('[data-pub-ig]').forEach((b) => {
    b.onclick = async () => {
      const camp = campaigns.find((c) => c.id === Number(b.dataset.pubIg));
      const imageUrl = camp?.image_url || prompt('Enter a publicly reachable HTTPS image URL (PNG/JPG) to post to Instagram Feed:');
      if (!imageUrl) return;
      try {
        const res = await api(`/api/marketing/${b.dataset.pubIg}/publish-instagram`, {
          method: 'POST',
          body: { image_url: imageUrl }
        });
        toast(`Posted to Instagram! Media ID: ${res.ig_media_id}`, 'success');
        renderMarketingView(container);
      } catch (err) {
        toast(err.message, 'error');
        renderMarketingView(container);
      }
    };
  });
}
