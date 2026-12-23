'use strict';

const config = require('../config');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

function buildLocalTemplateDraft(course, targetAudience, tone) {
  const title = course ? `${course.shortname}: ${course.fullname}` : 'VYOM Live Workshop';
  const hook = `Ready to level up? Discover ${title} — built for ${targetAudience}.`;
  const caption = `${hook}\n\n${course ? course.summary : 'Join interactive lessons, hands-on labs, video lectures, and live 1-on-1 & group coaching sessions.'}\n\nAvailable now on VYOM with self-paced modules, rendered video walkthroughs, and live tutor support.`;
  const hashtags = '#VYOM #TheInfiniteLearningUniverse #OnlineLearning #LifelongLearning #ExecutiveCoaching #Masterclass #TutorLed';
  const cta = 'Tap the link in bio to enrol or book your live 1-on-1 coaching slot today.';
  return { hook, caption, hashtags, cta };
}

async function generateWithClaude({ apiKey, model, course, targetAudience, tone, customPrompt }) {
  const systemPrompt = 'You are an expert educational brand strategist writing high-converting Instagram feed campaigns for tutors, professors, and consultants. Return strict JSON with keys: hook, caption, hashtags, cta.';
  const userPrompt = `Create an Instagram feed post campaign for this course/program:
Title: ${course ? `${course.shortname} - ${course.fullname}` : customPrompt}
Category: ${course?.category_name || 'Multi-disciplinary'}
Summary: ${course?.summary || customPrompt}
Target Audience: ${targetAudience}
Desired Tone: ${tone}
Additional Notes: ${customPrompt || 'Highlight interactive labs, rendered video lectures, and live 1-to-1 / 1-to-many sessions.'}

Respond ONLY with valid JSON: {"hook":"...","caption":"...","hashtags":"...","cta":"..."}`;

  const resp = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: model || 'claude-sonnet-4-20250514',
      max_tokens: 700,
      system: systemPrompt,
      messages: [{ role: 'user', content: userPrompt }]
    }),
    signal: AbortSignal.timeout(15000)
  });

  const payload = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(payload?.error?.message || `Anthropic API error (${resp.status})`);
  }

  const text = (payload.content || []).map((c) => c.text || '').join('\n').trim();
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    return {
      hook: text.split('\n')[0] || 'New Course Launch',
      caption: text,
      hashtags: '#VYOM #OnlineCourses #SkillGrowth',
      cta: 'Link in bio to join now.'
    };
  }
  return JSON.parse(jsonMatch[0]);
}

function renderCampaignCardSvg(campaign) {
  const escXml = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  const wrapLine = (text, maxChars = 34) => {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > maxChars) {
        if (cur) lines.push(cur.trim());
        cur = w;
      } else {
        cur = (cur + ' ' + w).trim();
      }
    }
    if (cur) lines.push(cur.trim());
    return lines.slice(0, 4);
  };

  const titleLines = wrapLine(campaign.title, 26);
  const hookLines = wrapLine(campaign.hook, 38);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080" viewBox="0 0 1080 1080">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0f172a" />
      <stop offset="55%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#312e81" />
    </linearGradient>
    <radialGradient id="accent" cx="80%" cy="20%" r="50%">
      <stop offset="0%" stop-color="#f59e0b" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#f59e0b" stop-opacity="0" />
    </radialGradient>
  </defs>
  <rect width="1080" height="1080" fill="url(#bg)" />
  <rect width="1080" height="1080" fill="url(#accent)" />
  <rect x="70" y="70" width="940" height="940" rx="36" fill="none" stroke="#ffffff" stroke-opacity="0.16" stroke-width="2" />
  <rect x="120" y="130" width="230" height="54" rx="27" fill="#f59e0b" fill-opacity="0.2" stroke="#fbbf24" />
  <text x="235" y="166" font-family="Segoe UI, Arial, sans-serif" font-size="24" font-weight="700" fill="#fde68a" text-anchor="middle">VYOM</text>
  ${titleLines.map((ln, idx) => `<text x="120" y="${300 + idx * 74}" font-family="Segoe UI, Arial, sans-serif" font-size="60" font-weight="800" fill="#ffffff">${escXml(ln)}</text>`).join('')}
  ${hookLines.map((ln, idx) => `<text x="120" y="${620 + idx * 46}" font-family="Segoe UI, Arial, sans-serif" font-size="34" font-weight="500" fill="#cbd5e1">${escXml(ln)}</text>`).join('')}
  <rect x="120" y="840" width="840" height="96" rx="20" fill="#ffffff" fill-opacity="0.1" />
  <text x="160" y="898" font-family="Segoe UI, Arial, sans-serif" font-size="28" font-weight="700" fill="#fbbf24">${escXml(campaign.cta.slice(0, 56))}</text>
</svg>`;
}

async function handleMarketingRoutes(req, res, pathname, { db, user }) {
  const cardMatch = pathname.match(/^\/api\/marketing\/card\/(\d+)\.svg$/);
  if (req.method === 'GET' && cardMatch) {
    const campaign = db.prepare('SELECT * FROM mdl_marketing_campaigns WHERE id = ?').get(Number(cardMatch[1]));
    if (!campaign) return sendError(res, 404, 'Campaign not found.');
    const svg = renderCampaignCardSvg(campaign);
    res.writeHead(200, { 'Content-Type': 'image/svg+xml; charset=utf-8' });
    res.end(svg);
    return true;
  }

  if (!pathname.startsWith('/api/marketing')) return false;
  if (!user) {
    sendError(res, 401, 'Please sign in to access Marketing & Instagram Studio.');
    return true;
  }

  if (req.method === 'GET' && pathname === '/api/marketing') {
    const settings = db.prepare('SELECT * FROM mdl_marketing_settings WHERE userid = ?').get(user.id);
    const campaigns = db.prepare(`
      SELECT mc.*, c.shortname AS course_shortname, c.fullname AS course_fullname
      FROM mdl_marketing_campaigns mc
      LEFT JOIN mdl_course c ON c.id = mc.courseid
      WHERE mc.userid = ? OR ? = 1
      ORDER BY mc.created_at DESC
    `).all(user.id, user.isManager ? 1 : 0).map((c) => ({ ...c }));

    const effectiveKey = settings?.anthropic_api_key || config.ANTHROPIC_API_KEY;
    return sendJson(res, 200, {
      settings: {
        hasAnthropicKey: Boolean(effectiveKey),
        claudeModel: settings?.claude_model || 'claude-sonnet-4-20250514',
        hasInstagramConfig: Boolean(settings?.ig_user_id && settings?.ig_access_token),
        igUserId: settings?.ig_user_id || '',
        igHandle: settings?.ig_handle || ''
      },
      campaigns
    });
  }

  if (req.method === 'POST' && pathname === '/api/marketing/settings') {
    const body = await readJsonBody(req);
    const existing = db.prepare('SELECT * FROM mdl_marketing_settings WHERE userid = ?').get(user.id);
    const anthropicKey = body.anthropic_api_key !== undefined && body.anthropic_api_key !== ''
      ? String(body.anthropic_api_key).trim()
      : (existing?.anthropic_api_key || '');
    const claudeModel = String(body.claude_model || existing?.claude_model || 'claude-sonnet-4-20250514').trim();
    const igUserId = body.ig_user_id !== undefined ? String(body.ig_user_id).trim() : (existing?.ig_user_id || '');
    const igAccessToken = body.ig_access_token !== undefined && body.ig_access_token !== ''
      ? String(body.ig_access_token).trim()
      : (existing?.ig_access_token || '');
    const igHandle = body.ig_handle !== undefined ? String(body.ig_handle).trim() : (existing?.ig_handle || '');

    db.prepare(`
      INSERT INTO mdl_marketing_settings (userid, anthropic_api_key, claude_model, ig_user_id, ig_access_token, ig_handle, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(userid) DO UPDATE SET
        anthropic_api_key = excluded.anthropic_api_key,
        claude_model = excluded.claude_model,
        ig_user_id = excluded.ig_user_id,
        ig_access_token = excluded.ig_access_token,
        ig_handle = excluded.ig_handle,
        updated_at = excluded.updated_at
    `).run(user.id, anthropicKey, claudeModel, igUserId, igAccessToken, igHandle, Date.now());

    return sendJson(res, 200, { ok: true });
  }

  if (req.method === 'POST' && pathname === '/api/marketing/generate') {
    const body = await readJsonBody(req);
    const courseId = body.courseid ? Number(body.courseid) : null;
    const targetAudience = String(body.target_audience || 'Consultants, Professionals & Lifelong Learners').trim();
    const tone = String(body.tone || 'Executive, Clear & Actionable').trim();
    const customPrompt = String(body.custom_prompt || '').trim();
    const imageUrl = String(body.image_url || '').trim();

    const course = courseId
      ? db.prepare(`
          SELECT c.*, cat.name AS category_name
          FROM mdl_course c
          JOIN mdl_course_categories cat ON cat.id = c.category
          WHERE c.id = ?
        `).get(courseId)
      : null;

    if (!course && !customPrompt) {
      return sendError(res, 400, 'Select a course or enter a campaign topic.');
    }

    const settings = db.prepare('SELECT * FROM mdl_marketing_settings WHERE userid = ?').get(user.id);
    const apiKey = settings?.anthropic_api_key || config.ANTHROPIC_API_KEY;
    const model = settings?.claude_model || 'claude-sonnet-4-20250514';

    let generated;
    let generatedVia = 'local_template';
    let claudeError = null;

    if (apiKey) {
      try {
        generated = await generateWithClaude({ apiKey, model, course, targetAudience, tone, customPrompt });
        generatedVia = 'claude_api';
      } catch (err) {
        claudeError = err.message;
        generated = buildLocalTemplateDraft(course, targetAudience, tone);
      }
    } else {
      generated = buildLocalTemplateDraft(course, targetAudience, tone);
    }

    const title = course ? `${course.shortname} — ${course.fullname}` : customPrompt.slice(0, 60);
    const now = Date.now();
    const ins = db.prepare(`
      INSERT INTO mdl_marketing_campaigns (
        courseid, userid, title, target_audience, tone, hook, caption, hashtags, cta,
        image_url, claude_model_used, generated_via, ig_status, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?)
    `).run(
      courseId,
      user.id,
      title,
      targetAudience,
      tone,
      generated.hook || '',
      generated.caption || '',
      generated.hashtags || '',
      generated.cta || '',
      imageUrl,
      generatedVia === 'claude_api' ? model : '',
      generatedVia,
      now
    );

    const campaignId = Number(ins.lastInsertRowid);
    const campaign = { ...db.prepare('SELECT * FROM mdl_marketing_campaigns WHERE id = ?').get(campaignId) };
    return sendJson(res, 201, { campaign, claudeError });
  }

  const pubMatch = pathname.match(/^\/api\/marketing\/(\d+)\/publish-instagram$/);
  if (req.method === 'POST' && pubMatch) {
    const campaignId = Number(pubMatch[1]);
    const campaign = db.prepare('SELECT * FROM mdl_marketing_campaigns WHERE id = ?').get(campaignId);
    if (!campaign) return sendError(res, 404, 'Campaign not found.');
    if (campaign.userid !== user.id && !user.isManager) {
      return sendError(res, 403, 'Not authorized to publish this campaign.');
    }

    const body = await readJsonBody(req);
    const settings = db.prepare('SELECT * FROM mdl_marketing_settings WHERE userid = ?').get(user.id);
    const igUserId = settings?.ig_user_id;
    const igToken = settings?.ig_access_token;
    const fullCaption = String(body.caption || `${campaign.caption}\n\n${campaign.cta}\n\n${campaign.hashtags}`).trim();
    const publicImageUrl = String(body.image_url || campaign.image_url || '').trim();

    if (!igUserId || !igToken) {
      return sendError(res, 400, 'Instagram Graph API credentials (IG User ID & Access Token) are not configured in Marketing Settings.');
    }
    if (!/^https?:\/\//i.test(publicImageUrl)) {
      return sendError(res, 400, 'Instagram Feed API requires a publicly reachable HTTPS image URL (PNG/JPEG).');
    }

    try {
      // Step 1: Create IG Media Container
      const createResp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          image_url: publicImageUrl,
          caption: fullCaption,
          access_token: igToken
        }),
        signal: AbortSignal.timeout(15000)
      });
      const createData = await createResp.json().catch(() => ({}));
      if (!createResp.ok || !createData.id) {
        throw new Error(createData?.error?.message || `Instagram container creation failed (${createResp.status})`);
      }

      // Step 2: Publish IG Media Container
      const pubResp = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(igUserId)}/media_publish`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          creation_id: createData.id,
          access_token: igToken
        }),
        signal: AbortSignal.timeout(15000)
      });
      const pubData = await pubResp.json().catch(() => ({}));
      if (!pubResp.ok || !pubData.id) {
        throw new Error(pubData?.error?.message || `Instagram publish failed (${pubResp.status})`);
      }

      const now = Date.now();
      db.prepare(`
        UPDATE mdl_marketing_campaigns
        SET ig_status = 'published', ig_media_id = ?, ig_error = '', caption = ?, image_url = ?, published_at = ?
        WHERE id = ?
      `).run(String(pubData.id), fullCaption, publicImageUrl, now, campaignId);

      return sendJson(res, 200, { ok: true, ig_media_id: pubData.id });
    } catch (err) {
      db.prepare(`
        UPDATE mdl_marketing_campaigns SET ig_status = 'failed', ig_error = ? WHERE id = ?
      `).run(err.message, campaignId);
      return sendError(res, 502, `Instagram Graph API error: ${err.message}`);
    }
  }

  return false;
}

module.exports = {
  handleMarketingRoutes
};
