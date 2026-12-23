'use strict';

const { withTransaction } = require('../db/connection');
const { canEditCourse } = require('../lib/auth');
const { addPageActivity, addResourceActivity, addVideoActivity } = require('../lib/courseBuilder');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

function parseFeedOrHtml(rawText, fallbackTitle, sourceUrl) {
  const items = [];
  const itemRegex = /<(item|entry)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let match;
  while ((match = itemRegex.exec(rawText)) !== null && items.length < 8) {
    const block = match[2];
    const titleMatch = block.match(/<title[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i);
    const linkMatch = block.match(/<link[^>]*href=["']([^"']+)["']/i) || block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);
    const descMatch = block.match(/<(?:description|summary|content)[^>]*>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/(?:description|summary|content)>/i);
    const title = (titleMatch ? titleMatch[1] : fallbackTitle).replace(/<[^>]+>/g, '').trim();
    const link = (linkMatch ? linkMatch[1] : sourceUrl).trim();
    const summary = (descMatch ? descMatch[1] : '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 320);
    if (title) items.push({ title, link, summary });
  }

  if (items.length === 0) {
    const htmlTitle = rawText.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDesc = rawText.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    items.push({
      title: (htmlTitle ? htmlTitle[1] : fallbackTitle).replace(/\s+/g, ' ').trim(),
      link: sourceUrl,
      summary: (metaDesc ? metaDesc[1] : 'Aggregated external knowledge resource.').trim()
    });
  }
  return items;
}

async function handleAggregatorRoutes(req, res, pathname, urlObj, { db, user }) {
  if (req.method === 'GET' && pathname === '/api/aggregator') {
    const domain = (urlObj.searchParams.get('domain') || '').trim().toLowerCase();
    const mediaType = (urlObj.searchParams.get('media_type') || '').trim().toLowerCase();
    const search = (urlObj.searchParams.get('search') || '').trim().toLowerCase();

    let sql = `
      SELECT ai.*, c.shortname AS course_shortname, c.fullname AS course_fullname,
             s.source_type, s.source_url
      FROM mdl_aggregated_items ai
      LEFT JOIN mdl_course c ON c.id = ai.courseid
      LEFT JOIN mdl_aggregator_sources s ON s.id = ai.sourceid
      WHERE 1 = 1
    `;
    const params = [];
    if (domain) {
      sql += ' AND lower(ai.domain_tag) = ?';
      params.push(domain);
    }
    if (mediaType) {
      sql += ' AND lower(ai.media_type) = ?';
      params.push(mediaType);
    }
    if (search) {
      sql += ' AND (lower(ai.title) LIKE ? OR lower(ai.summary) LIKE ? OR lower(ai.domain_tag) LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    sql += ' ORDER BY ai.published_at DESC, ai.id DESC LIMIT 60';

    const items = db.prepare(sql).all(...params).map((r) => ({ ...r }));
    const domains = db.prepare(
      'SELECT DISTINCT domain_tag FROM mdl_aggregated_items ORDER BY domain_tag ASC'
    ).all().map((d) => d.domain_tag);

    return sendJson(res, 200, { items, domains });
  }

  if (req.method === 'POST' && pathname === '/api/aggregator/import') {
    if (!user) return sendError(res, 401, 'Please sign in to aggregate content.');
    const body = await readJsonBody(req);
    const title = String(body.title || '').trim();
    const sourceUrl = String(body.source_url || '').trim();
    const sourceType = String(body.source_type || 'article').trim();
    const domainTag = String(body.domain_tag || 'General').trim();
    const mediaType = String(body.media_type || (sourceType === 'video' || sourceType === 'youtube' ? 'video' : 'article')).trim();
    const summaryInput = String(body.summary || '').trim();
    const rawContentInput = String(body.raw_content || '').trim();
    const courseId = body.courseid ? Number(body.courseid) : null;
    const sectionId = body.sectionId ? Number(body.sectionId) : null;
    const fetchLive = Boolean(body.fetch_live);

    if (!title && !sourceUrl) {
      return sendError(res, 400, 'Provide a title or source URL.');
    }
    if (courseId && !canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'You can only attach items to courses you own or teach.');
    }

    let importedEntries = [{
      title: title || sourceUrl,
      link: sourceUrl,
      summary: summaryInput || 'Curated knowledge resource added via VYOM Aggregator.'
    }];

    if (fetchLive && sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
      try {
        const resp = await fetch(sourceUrl, { signal: AbortSignal.timeout(5000) });
        if (resp.ok) {
          const text = await resp.text();
          importedEntries = parseFeedOrHtml(text, title || sourceUrl, sourceUrl);
        }
      } catch {
        // Keep manual fallback entry if remote host is unreachable
      }
    }

    const now = Date.now();
    const result = withTransaction(db, () => {
      const srcRes = db.prepare(`
        INSERT INTO mdl_aggregator_sources (courseid, owner_userid, title, source_type, source_url, domain_tag, status, last_synced, created_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', ?, ?)
      `).run(courseId, user.id, title || importedEntries[0].title, sourceType, sourceUrl || 'manual://entry', domainTag, now, now);
      const sourceId = Number(srcRes.lastInsertRowid);

      const createdIds = [];
      for (const entry of importedEntries) {
        const itemRes = db.prepare(`
          INSERT INTO mdl_aggregated_items (
            sourceid, courseid, title, summary, domain_tag, media_type, content_url, raw_content, author_name, duration_minutes, published_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          sourceId,
          courseId,
          entry.title,
          entry.summary || summaryInput,
          domainTag,
          mediaType,
          entry.link || sourceUrl,
          rawContentInput || entry.summary,
          `${user.firstname} ${user.lastname}`,
          Number(body.duration_minutes || 15),
          now
        );
        createdIds.push(Number(itemRes.lastInsertRowid));
      }

      // Optionally attach the primary aggregated item straight into a Course Topic
      let attachedCm = null;
      if (courseId && sectionId) {
        const first = importedEntries[0];
        const maxOrder = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_modules WHERE section = ?').get(sectionId);
        const sortorder = Number(maxOrder.m) + 1;

        if (mediaType === 'video') {
          attachedCm = addVideoActivity(db, {
            course: courseId,
            sectionId,
            name: first.title,
            intro: first.summary,
            video_url: first.link || sourceUrl,
            video_source: 'external',
            transcript: rawContentInput || first.summary,
            sortorder
          });
        } else if (rawContentInput) {
          attachedCm = addPageActivity(db, {
            course: courseId,
            sectionId,
            name: first.title,
            intro: first.summary,
            content: rawContentInput,
            sortorder
          });
        } else {
          attachedCm = addResourceActivity(db, {
            course: courseId,
            sectionId,
            name: first.title,
            intro: first.summary,
            resource_type: mediaType,
            external_url: first.link || sourceUrl,
            content_body: first.summary,
            sortorder
          });
        }
      }

      return { sourceId, count: createdIds.length, attachedCm };
    });

    return sendJson(res, 201, { ok: true, ...result });
  }

  const delMatch = pathname.match(/^\/api\/aggregator\/items\/(\d+)$/);
  if (req.method === 'DELETE' && delMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const itemId = Number(delMatch[1]);
    const item = db.prepare(`
      SELECT ai.id, s.owner_userid
      FROM mdl_aggregated_items ai
      LEFT JOIN mdl_aggregator_sources s ON s.id = ai.sourceid
      WHERE ai.id = ?
    `).get(itemId);
    if (!item) return sendError(res, 404, 'Aggregated item not found.');
    if (!user.isManager && item.owner_userid !== user.id) {
      return sendError(res, 403, 'Only the creator or site manager can delete this item.');
    }
    db.prepare('DELETE FROM mdl_aggregated_items WHERE id = ?').run(itemId);
    return sendJson(res, 200, { ok: true });
  }

  return false;
}

module.exports = {
  handleAggregatorRoutes
};
