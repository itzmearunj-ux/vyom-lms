'use strict';

const crypto = require('node:crypto');
const config = require('../config');
const { dispatchAdminEmail } = require('../lib/mailer');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

const STOP_WORDS = new Set([
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'is', 'are', 'am', 'do', 'does', 'did',
  'want', 'need', 'looking', 'look', 'find', 'search', 'for', 'to', 'learn', 'teach',
  'course', 'courses', 'class', 'classes', 'training', 'about', 'on', 'in', 'with',
  'any', 'have', 'has', 'please', 'can', 'could', 'would', 'hello', 'hi', 'hey',
  'there', 'available', 'show', 'list', 'give', 'tell', 'knowtria', 'vyom', 'help'
]);

const SYNONYM_EXPANSIONS = {
  video: ['film', 'cinema', 'rendering', 'webm', 'codec'],
  rendering: ['video', 'film', 'cinema', 'codec'],
  consulting: ['biz', 'advisory', 'strategy', 'management', 'client'],
  business: ['consulting', 'strategy', 'management', 'product', 'law'],
  health: ['nutrition', 'wellness', 'clinical', 'sleep', 'metabolic'],
  nutrition: ['health', 'wellness', 'clinical', 'diet'],
  law: ['legal', 'contract', 'trademark', 'ip', 'privacy'],
  legal: ['law', 'contract', 'trademark', 'compliance'],
  ai: ['ml', 'machine', 'neural', 'llm', 'generative', 'agentic'],
  coding: ['python', 'algorithms', 'web', 'node', 'sql'],
  cloud: ['docker', 'kubernetes', 'devops'],
  finance: ['quant', 'portfolio', 'sharpe', 'risk']
};

function tokenizeQuery(text) {
  const raw = String(text || '').toLowerCase().replace(/[^a-z0-9+\-\s]/g, ' ').split(/\s+/).filter(Boolean);
  const tokens = new Set();
  for (const w of raw) {
    if (w.length < 2 || STOP_WORDS.has(w)) continue;
    tokens.add(w);
    if (SYNONYM_EXPANSIONS[w]) {
      for (const syn of SYNONYM_EXPANSIONS[w]) tokens.add(syn);
    }
  }
  return [...tokens];
}

const BROAD_WORDS = new Set(['engineering', 'science', 'management', 'systems', 'fundamentals', 'basics', 'guide', 'strategy']);

function searchCoursesAndResources(db, queryText) {
  const tokens = tokenizeQuery(queryText);
  if (tokens.length === 0) return { courses: [], aggregated: [], tokens };

  const allCourses = db.prepare(`
    SELECT c.id, c.shortname, c.fullname, c.summary, c.level, c.course_type,
           c.estimated_hours, c.accent_color, cat.name AS category_name
    FROM mdl_course c
    JOIN mdl_course_categories cat ON cat.id = c.category
    WHERE c.visible = 1
  `).all().map((c) => ({ ...c }));

  const scored = [];
  for (const c of allCourses) {
    const haystack = `${c.shortname} ${c.fullname} ${c.summary} ${c.category_name} ${c.level} ${c.course_type}`.toLowerCase();
    let score = 0;
    let specificHits = 0;
    for (const tok of tokens) {
      if (BROAD_WORDS.has(tok)) {
        if (haystack.includes(tok)) score += 1;
        continue;
      }
      if (c.shortname.toLowerCase() === tok) { score += 6; specificHits++; }
      else if (c.fullname.toLowerCase().includes(tok)) { score += 4; specificHits++; }
      else if (c.category_name.toLowerCase().includes(tok)) { score += 3; specificHits++; }
      else if (haystack.includes(tok)) { score += 2; specificHits++; }
    }
    if (specificHits > 0 && score >= 3) scored.push({ ...c, score });
  }
  scored.sort((a, b) => b.score - a.score);

  const allAgg = db.prepare('SELECT id, courseid, title, summary, domain_tag, media_type, content_url FROM mdl_aggregated_items').all();
  const aggMatches = [];
  for (const a of allAgg) {
    const hay = `${a.title} ${a.summary} ${a.domain_tag}`.toLowerCase();
    let score = 0;
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 1;
    }
    if (score >= 1) aggMatches.push({ ...a, score });
  }
  aggMatches.sort((x, y) => y.score - x.score);

  return { courses: scored.slice(0, 4), aggregated: aggMatches.slice(0, 3), tokens };
}

async function maybeClaudeReply(db, user, { userMessage, matchedCourses }) {
  const settings = user
    ? db.prepare('SELECT anthropic_api_key, claude_model FROM mdl_marketing_settings WHERE userid = ?').get(user.id)
    : db.prepare("SELECT anthropic_api_key, claude_model FROM mdl_marketing_settings WHERE anthropic_api_key != '' LIMIT 1").get();
  const apiKey = settings?.anthropic_api_key || config.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

  const courseContext = matchedCourses.length > 0
    ? `Matched courses in catalog:\n${matchedCourses.map((c) => `- ${c.shortname}: ${c.fullname} (${c.level}, ${c.course_type})`).join('\n')}`
    : 'No existing course matched this request in the catalog.';

  try {
    const resp = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: settings?.claude_model || 'claude-sonnet-4-20250514',
        max_tokens: 260,
        system: 'You are the VYOM AI Course Concierge. Be concise (2-3 sentences). Only mention courses explicitly listed in the context. If no courses matched, politely ask clarifying questions about their goal, preferred format (1-on-1 coaching, live cohort, or self-paced video), and email so we can send their requirement to our Admin team.',
        messages: [{ role: 'user', content: `${courseContext}\n\nClient message: ${userMessage}` }]
      }),
      signal: AbortSignal.timeout(10000)
    });
    if (!resp.ok) return null;
    const data = await resp.json().catch(() => ({}));
    const text = (data.content || []).map((c) => c.text || '').join('\n').trim();
    return text || null;
  } catch {
    return null;
  }
}

async function saveAndNotifyInquiry(db, user, { sessionId, clientName, clientEmail, requestedTopic, preferredFormat, timelineLevel, details }) {
  const now = Date.now();
  const ins = db.prepare(`
    INSERT INTO mdl_client_inquiries (
      userid, session_id, client_name, client_email, requested_topic,
      preferred_format, timeline_level, details, email_status, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued_in_outbox', ?)
  `).run(
    user ? user.id : null,
    sessionId || '',
    clientName,
    clientEmail,
    requestedTopic,
    preferredFormat || 'Flexible',
    timelineLevel || 'Not specified',
    details || '',
    now
  );
  const inquiryId = Number(ins.lastInsertRowid);

  const subject = `[VYOM Course Inquiry #${inquiryId}] ${requestedTopic}`;
  const bodyText = [
    `New Client Course / Training Requirement received via VYOM AI Chatbot:`,
    ``,
    `Inquiry ID: #${inquiryId}`,
    `Client Name: ${clientName}`,
    `Client Email: ${clientEmail}`,
    `Requested Topic: ${requestedTopic}`,
    `Preferred Format: ${preferredFormat || 'Flexible'}`,
    `Level / Timeline: ${timelineLevel || 'Not specified'}`,
    `Additional Details:`,
    details || '(None provided)',
    ``,
    `Submitted at: ${new Date(now).toISOString()}`
  ].join('\n');

  const emailResult = await dispatchAdminEmail(db, {
    inquiryId,
    replyTo: clientEmail,
    subject,
    bodyText,
    fromUserId: user ? user.id : null
  });

  const finalStatus = emailResult.deliveryStatus === 'sent_smtp'
    ? 'sent_smtp'
    : (emailResult.deliveryStatus === 'failed' ? 'smtp_failed' : 'queued_in_outbox');

  db.prepare('UPDATE mdl_client_inquiries SET email_status = ?, email_error = ? WHERE id = ?')
    .run(finalStatus, emailResult.errorMessage || '', inquiryId);

  return { inquiryId, emailResult };
}

function getOrCreateChatSession(db, sessionId, user) {
  const id = sessionId && String(sessionId).trim() ? String(sessionId).trim() : crypto.randomUUID();
  const row = db.prepare('SELECT * FROM mdl_chatbot_sessions WHERE id = ?').get(id);
  if (row) {
    return {
      id: row.id,
      stage: row.stage,
      draft: JSON.parse(row.draft_json || '{}'),
      messages: JSON.parse(row.messages_json || '[]')
    };
  }
  const welcome = {
    role: 'assistant',
    text: 'Hello! I am the VYOM AI Advisor. Tell me what skill or topic you want to learn (across Business, Consulting, Health, Film/Video, Law, Tech, or Arts), and I will match available courses—or capture your custom requirements for our Admin team.',
    courses: [],
    ts: Date.now()
  };
  db.prepare(`
    INSERT INTO mdl_chatbot_sessions (id, userid, stage, draft_json, messages_json, updated_at)
    VALUES (?, ?, 'discovery', '{}', ?, ?)
  `).run(id, user ? user.id : null, JSON.stringify([welcome]), Date.now());
  return { id, stage: 'discovery', draft: {}, messages: [welcome] };
}

function persistChatSession(db, sess, user) {
  db.prepare(`
    UPDATE mdl_chatbot_sessions
    SET userid = COALESCE(userid, ?), stage = ?, draft_json = ?, messages_json = ?, updated_at = ?
    WHERE id = ?
  `).run(user ? user.id : null, sess.stage, JSON.stringify(sess.draft), JSON.stringify(sess.messages.slice(-30)), Date.now(), sess.id);
}

async function handleChatbotRoutes(req, res, pathname, urlObj, { db, user }) {
  if (req.method === 'GET' && pathname === '/api/chatbot/history') {
    const sid = urlObj.searchParams.get('sessionId') || '';
    const sess = getOrCreateChatSession(db, sid, user);
    return sendJson(res, 200, { sessionId: sess.id, stage: sess.stage, draft: sess.draft, messages: sess.messages });
  }

  if (req.method === 'POST' && pathname === '/api/chatbot/message') {
    const body = await readJsonBody(req);
    const message = String(body.message || '').trim();
    if (!message) return sendError(res, 400, 'Message cannot be empty.');

    const sess = getOrCreateChatSession(db, body.sessionId, user);
    sess.messages.push({ role: 'user', text: message, ts: Date.now() });

    const lower = message.toLowerCase();
    const wantsCustom = /(custom|request|not found|contact admin|send.*admin|talk to|tutor for|none of these)/.test(lower);

    let replyObj;

    if (sess.stage === 'gather_format' && !wantsCustom) {
      sess.draft.preferred_format = message;
      sess.stage = 'gather_contact';

      const suggestedName = user ? `${user.firstname} ${user.lastname}` : '';
      const suggestedEmail = user ? user.email : '';
      replyObj = {
        role: 'assistant',
        text: `Got it — noted your format & timeline preference ("${message}"). Please share your Name and Email (or submit the requirement card below) so I can email our Admin team right away.`,
        showInquiryForm: true,
        prefill: {
          requested_topic: sess.draft.requested_topic || 'Custom Course Request',
          preferred_format: sess.draft.preferred_format,
          client_name: suggestedName,
          client_email: suggestedEmail
        },
        ts: Date.now()
      };
    } else if (sess.stage === 'gather_contact') {
      const emailMatch = message.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
      if (emailMatch) {
        const clientEmail = emailMatch[0];
        const clientName = message.replace(clientEmail, '').replace(/[,;:\-]+/g, ' ').trim()
          || (user ? `${user.firstname} ${user.lastname}` : 'Prospective Client');

        const saved = await saveAndNotifyInquiry(db, user, {
          sessionId: sess.id,
          clientName,
          clientEmail,
          requestedTopic: sess.draft.requested_topic || 'Custom Course Request',
          preferredFormat: sess.draft.preferred_format || 'Flexible',
          timelineLevel: 'Submitted via chat',
          details: `Chat transcript topic: ${sess.draft.requested_topic || ''}`
        });
        sess.stage = 'discovery';
        sess.draft = {};
        const deliveryNote = saved.emailResult.deliveryStatus === 'sent_smtp'
          ? `Email sent via SMTP to ${saved.emailResult.toEmail}.`
          : `Requirement logged & queued for Admin (${saved.emailResult.toEmail}) in the Admin Outbox.`;
        replyObj = {
          role: 'assistant',
          text: `Thank you, ${clientName}! Your custom inquiry (#${saved.inquiryId}) has been recorded. ${deliveryNote} Our team will follow up at ${clientEmail}.`,
          inquiryId: saved.inquiryId,
          ts: Date.now()
        };
      } else {
        replyObj = {
          role: 'assistant',
          text: 'Please include a valid email address (or fill out the quick requirement card below) so our Admin can reply to you.',
          showInquiryForm: true,
          prefill: {
            requested_topic: sess.draft.requested_topic || '',
            preferred_format: sess.draft.preferred_format || 'Flexible',
            client_name: user ? `${user.firstname} ${user.lastname}` : '',
            client_email: user ? user.email : ''
          },
          ts: Date.now()
        };
      }
    } else if (/^(list|all courses|show all|catalog)$/i.test(message)) {
      const topCourses = db.prepare(`
        SELECT c.id, c.shortname, c.fullname, c.level, c.course_type, cat.name AS category_name
        FROM mdl_course c JOIN mdl_course_categories cat ON cat.id = c.category
        WHERE c.visible = 1 ORDER BY c.id ASC LIMIT 6
      `).all().map((c) => ({ ...c }));
      replyObj = {
        role: 'assistant',
        text: `Here are ${topCourses.length} featured courses currently available on VYOM. Tell me any specific topic you want!`,
        courses: topCourses,
        ts: Date.now()
      };
    } else {
      const { courses, aggregated } = searchCoursesAndResources(db, message);

      if (courses.length > 0 && !wantsCustom) {
        sess.stage = 'discovery';
        const claudeText = await maybeClaudeReply(db, user, { userMessage: message, matchedCourses: courses });
        replyObj = {
          role: 'assistant',
          text: claudeText || `I found ${courses.length} matching course(s) available on VYOM! Click any course below to view the syllabus and enrol, or let me know if you need a custom program instead.`,
          courses,
          aggregated,
          canRequestCustom: true,
          ts: Date.now()
        };
      } else {
        sess.stage = 'gather_format';
        sess.draft = {
          requested_topic: wantsCustom ? (sess.draft.requested_topic || message) : message
        };
        const claudeText = await maybeClaudeReply(db, user, { userMessage: message, matchedCourses: [] });
        replyObj = {
          role: 'assistant',
          text: claudeText || `I couldn't find an exact existing course for "${sess.draft.requested_topic}". I'd love to understand your requirements and send them directly to our Admin team! What format do you prefer (1-on-1 Coaching, 1-to-Many Live Class, or Self-Paced Video) and what is your goal or timeline? (Or fill the quick card below.)`,
          courses: [],
          aggregated,
          showInquiryForm: true,
          prefill: {
            requested_topic: sess.draft.requested_topic,
            preferred_format: '1-on-1 Coaching / Consulting',
            client_name: user ? `${user.firstname} ${user.lastname}` : '',
            client_email: user ? user.email : ''
          },
          ts: Date.now()
        };
      }
    }

    sess.messages.push(replyObj);
    persistChatSession(db, sess, user);
    return sendJson(res, 200, { sessionId: sess.id, stage: sess.stage, reply: replyObj });
  }

  if (req.method === 'POST' && pathname === '/api/chatbot/inquiry') {
    const body = await readJsonBody(req);
    const clientName = String(body.client_name || (user ? `${user.firstname} ${user.lastname}` : '')).trim();
    const clientEmail = String(body.client_email || (user ? user.email : '')).trim();
    const requestedTopic = String(body.requested_topic || '').trim();
    const preferredFormat = String(body.preferred_format || 'Flexible').trim();
    const timelineLevel = String(body.timeline_level || 'Not specified').trim();
    const details = String(body.details || '').trim();

    if (!clientName || !clientEmail || !requestedTopic) {
      return sendError(res, 400, 'Your name, email, and requested topic are required.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clientEmail)) {
      return sendError(res, 400, 'Please enter a valid email address.');
    }

    const saved = await saveAndNotifyInquiry(db, user, {
      sessionId: body.sessionId,
      clientName,
      clientEmail,
      requestedTopic,
      preferredFormat,
      timelineLevel,
      details
    });

    if (body.sessionId) {
      const sess = getOrCreateChatSession(db, body.sessionId, user);
      sess.stage = 'discovery';
      sess.draft = {};
      const statusMsg = saved.emailResult.deliveryStatus === 'sent_smtp'
        ? `Sent email via SMTP to ${saved.emailResult.toEmail}.`
        : `Saved & queued email for Admin (${saved.emailResult.toEmail}) in Admin Outbox.`;
      sess.messages.push({
        role: 'assistant',
        text: `Inquiry #${saved.inquiryId} submitted! ${statusMsg}`,
        inquiryId: saved.inquiryId,
        ts: Date.now()
      });
      persistChatSession(db, sess, user);
    }

    return sendJson(res, 201, {
      ok: true,
      inquiryId: saved.inquiryId,
      deliveryStatus: saved.emailResult.deliveryStatus,
      toEmail: saved.emailResult.toEmail,
      errorMessage: saved.emailResult.errorMessage
    });
  }

  return false;
}

module.exports = {
  handleChatbotRoutes
};
