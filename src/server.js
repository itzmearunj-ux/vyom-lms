'use strict';

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { URL } = require('node:url');

const config = require('./config');
const { getDb } = require('./db/connection');
const { initSchema } = require('./db/schema');
const { seedDatabase } = require('./db/seed');
const { getSessionUser } = require('./lib/auth');
const { parseCookies, sendError } = require('./lib/http');

const { handleAuthRoutes } = require('./routes/auth');
const { handleCourseRoutes } = require('./routes/courses');
const { handleActivityRoutes } = require('./routes/activities');
const { handleGradebookAndDashboardRoutes } = require('./routes/gradebook');
const { handleAdminRoutes } = require('./routes/admin');
const { handleAggregatorRoutes } = require('./routes/aggregator');
const { handleVideoRoutes } = require('./routes/video');
const { handleLiveRoutes } = require('./routes/live');
const { handleMarketingRoutes } = require('./routes/marketing');
const { handleChatbotRoutes } = require('./routes/chatbot');
const { handleAnimationRoutes } = require('./routes/animation');
const { handleEditorRoutes } = require('./routes/editor');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ico': 'image/x-icon'
};

function serveMedia(res, pathname) {
  const filename = path.basename(pathname.replace(/^\/media\//, ''));
  const target = path.resolve(config.MEDIA_DIR, filename);
  if (!target.startsWith(path.resolve(config.MEDIA_DIR)) || !fs.existsSync(target)) {
    sendError(res, 404, 'Media file not found');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
  fs.createReadStream(target).pipe(res);
}

function serveStatic(res, pathname) {
  const safePath = pathname === '/' ? '/index.html' : pathname;
  const resolved = path.resolve(config.PUBLIC_DIR, `.${safePath}`);
  if (!resolved.startsWith(path.resolve(config.PUBLIC_DIR))) {
    sendError(res, 403, 'Forbidden');
    return;
  }

  let target = resolved;
  if (!fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    // SPA fallback for client routes
    if (!path.extname(safePath)) {
      target = path.join(config.PUBLIC_DIR, 'index.html');
    } else {
      sendError(res, 404, 'File not found');
      return;
    }
  }

  const ext = path.extname(target).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(target).pipe(res);
}

function createServer(db) {
  return http.createServer(async (req, res) => {
    try {
      const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
      const pathname = urlObj.pathname;

      if (pathname === '/api/health') {
        const courseCount = db.prepare('SELECT COUNT(*) AS c FROM mdl_course').get().c;
        res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ status: 'ok', engine: 'node:sqlite', courses: courseCount }));
        return;
      }

      if (pathname.startsWith('/api/')) {
        const cookies = parseCookies(req);
        const sessionId = cookies[config.SESSION_COOKIE_NAME] || null;
        const user = getSessionUser(db, sessionId);
        const ctx = { db, user, sessionId };

        if (await handleAuthRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleCourseRoutes(req, res, pathname, urlObj, ctx) !== false) return;
        if (await handleActivityRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleGradebookAndDashboardRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleAdminRoutes(req, res, pathname, urlObj, ctx) !== false) return;
        if (await handleAggregatorRoutes(req, res, pathname, urlObj, ctx) !== false) return;
        if (await handleVideoRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleLiveRoutes(req, res, pathname, urlObj, ctx) !== false) return;
        if (await handleMarketingRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleChatbotRoutes(req, res, pathname, urlObj, ctx) !== false) return;
        if (await handleAnimationRoutes(req, res, pathname, ctx) !== false) return;
        if (await handleEditorRoutes(req, res, pathname, ctx) !== false) return;

        sendError(res, 404, `API endpoint not found: ${req.method} ${pathname}`);
        return;
      }

      if (pathname.startsWith('/media/')) {
        serveMedia(res, pathname);
        return;
      }

      serveStatic(res, pathname);
    } catch (err) {
      const status = err.status || 500;
      if (status >= 500) {
        console.error('[LMS Server Error]', err);
      }
      sendError(res, status, err.message || 'Internal server error');
    }
  });
}

function startServer(port = config.PORT, host = config.HOST) {
  const db = getDb();
  initSchema(db);
  const seedInfo = seedDatabase(db);
  const server = createServer(db);
  return new Promise((resolve) => {
    server.listen(port, host, () => {
      console.log(`VYOM Universal LMS & Aggregator running at http://${host}:${port}`);
      console.log(`Inbuilt SQLite DB: ${config.DB_PATH} (${seedInfo.seeded ? `seeded ${seedInfo.courses} courses` : 'existing data loaded'})`);
      resolve({ server, db });
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = {
  createServer,
  startServer
};
