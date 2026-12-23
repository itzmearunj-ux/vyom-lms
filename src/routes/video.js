'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('../config');
const { withTransaction } = require('../db/connection');
const { canEditCourse } = require('../lib/auth');
const { addVideoActivity } = require('../lib/courseBuilder');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

async function handleVideoRoutes(req, res, pathname, { db, user }) {
  // Save a browser-rendered (.webm) or uploaded video and optionally publish into a course section
  if (req.method === 'POST' && pathname === '/api/video/upload') {
    if (!user) return sendError(res, 401, 'Please sign in to render and save videos.');
    const body = await readJsonBody(req, 25 * 1024 * 1024); // up to 25MB JSON base64
    const name = String(body.name || 'Rendered Video Lecture').trim();
    const intro = String(body.intro || '').trim();
    const transcript = String(body.transcript || '').trim();
    const slides = Array.isArray(body.slides) ? body.slides : [];
    const durationSeconds = Math.max(5, Number(body.duration_seconds || 30));
    const base64Data = String(body.video_base64 || '');
    const ext = body.mime_type && body.mime_type.includes('mp4') ? 'mp4' : 'webm';
    const courseId = body.courseid ? Number(body.courseid) : null;
    const sectionId = body.sectionId ? Number(body.sectionId) : null;

    if (courseId && !canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'You can only publish videos to courses you teach or own.');
    }

    let videoUrl = String(body.video_url || '').trim();
    if (base64Data) {
      const cleaned = base64Data.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleaned, 'base64');
      fs.mkdirSync(config.MEDIA_DIR, { recursive: true });
      const filename = `video-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
      fs.writeFileSync(path.join(config.MEDIA_DIR, filename), buf);
      videoUrl = `/media/${filename}`;
    }

    if (!videoUrl && slides.length === 0) {
      return sendError(res, 400, 'Provide rendered video data, a video URL, or slide frames.');
    }

    let created = null;
    if (courseId && sectionId) {
      const maxOrder = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_modules WHERE section = ?').get(sectionId);
      created = withTransaction(db, () => addVideoActivity(db, {
        course: courseId,
        sectionId,
        name,
        intro,
        video_url: videoUrl,
        video_source: base64Data ? 'rendered' : (slides.length > 0 ? 'rendered' : 'external'),
        slides,
        transcript,
        duration_seconds: durationSeconds,
        sortorder: Number(maxOrder.m) + 1
      }));
    }

    return sendJson(res, 201, {
      ok: true,
      video_url: videoUrl,
      cmId: created ? created.cmId : null,
      instanceId: created ? created.instanceId : null
    });
  }

  if (req.method === 'GET' && pathname === '/api/video/library') {
    const videos = db.prepare(`
      SELECT v.id, v.course, v.name, v.intro, v.video_url, v.video_source, v.duration_seconds, v.timemodified,
             c.shortname AS course_shortname, c.fullname AS course_fullname,
             cm.id AS cmId
      FROM mdl_video v
      JOIN mdl_course c ON c.id = v.course
      LEFT JOIN mdl_modules m ON m.name = 'video'
      LEFT JOIN mdl_course_modules cm ON cm.module = m.id AND cm.instance = v.id
      ORDER BY v.timemodified DESC
    `).all().map((v) => ({ ...v }));
    return sendJson(res, 200, { videos });
  }

  return false;
}

module.exports = {
  handleVideoRoutes
};
