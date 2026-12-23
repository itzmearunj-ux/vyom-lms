'use strict';

const { addLiveClassActivity } = require('../lib/courseBuilder');
const { canEditCourse } = require('../lib/auth');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

// In-memory SSE subscriber registry keyed by live session ID
const roomSubscribers = new Map();

function broadcastToRoom(sessionId, eventName, payload) {
  const subs = roomSubscribers.get(sessionId);
  if (!subs || subs.size === 0) return;
  const frame = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const res of subs) {
    try {
      res.write(frame);
    } catch {
      subs.delete(res);
    }
  }
}

async function handleLiveRoutes(req, res, pathname, urlObj, { db, user }) {
  if (req.method === 'GET' && pathname === '/api/live') {
    const mode = (urlObj.searchParams.get('mode') || '').trim();
    let sql = `
      SELECT ls.*, u.firstname AS host_first, u.lastname AS host_last,
             u.persona AS host_persona, u.headline AS host_headline, u.avatar_color AS host_color,
             c.shortname AS course_shortname, c.fullname AS course_fullname,
             (SELECT COUNT(*) FROM mdl_live_bookings b WHERE b.sessionid = ls.id AND b.status = 'confirmed') AS bookings_count
      FROM mdl_live_sessions ls
      JOIN mdl_user u ON u.id = ls.host_userid
      LEFT JOIN mdl_course c ON c.id = ls.course
      WHERE 1 = 1
    `;
    const params = [];
    if (mode === '1on1' || mode === '1tomany') {
      sql += ' AND ls.session_mode = ?';
      params.push(mode);
    }
    sql += " ORDER BY CASE WHEN ls.status = 'live' THEN 0 WHEN ls.status = 'scheduled' THEN 1 ELSE 2 END, ls.scheduled_at ASC";

    const sessions = db.prepare(sql).all(...params).map((s) => {
      const myBooking = user
        ? db.prepare("SELECT id, slot_label FROM mdl_live_bookings WHERE sessionid = ? AND userid = ? AND status = 'confirmed'").get(s.id, user.id)
        : null;
      return {
        ...s,
        isHost: user ? (user.id === s.host_userid || user.isManager) : false,
        bookedByMe: Boolean(myBooking),
        myBooking: myBooking ? { ...myBooking } : null
      };
    });
    return sendJson(res, 200, { sessions });
  }

  if (req.method === 'POST' && pathname === '/api/live') {
    if (!user) return sendError(res, 401, 'Please sign in to schedule a live class.');
    const body = await readJsonBody(req);
    const name = String(body.name || '').trim();
    const intro = String(body.intro || '').trim();
    const session_mode = body.session_mode === '1on1' ? '1on1' : '1tomany';
    const scheduled_at = body.scheduled_at ? new Date(body.scheduled_at).getTime() : Date.now() + 3600000;
    const duration_minutes = Math.max(15, Number(body.duration_minutes || 45));
    const max_participants = session_mode === '1on1' ? 2 : Math.max(2, Number(body.max_participants || 50));
    const course = body.courseid ? Number(body.courseid) : null;
    const sectionId = body.sectionId ? Number(body.sectionId) : null;

    if (!name) return sendError(res, 400, 'Session title is required.');
    if (course && !canEditCourse(db, user, course)) {
      return sendError(res, 403, 'You can only attach live classes to courses you teach.');
    }

    const created = addLiveClassActivity(db, {
      course,
      sectionId,
      host_userid: user.id,
      name,
      intro,
      session_mode,
      scheduled_at,
      duration_minutes,
      max_participants
    });

    return sendJson(res, 201, { ok: true, id: created.instanceId, roomCode: created.roomCode, cmId: created.cmId });
  }

  const streamMatch = pathname.match(/^\/api\/live\/(\d+)\/stream$/);
  if (req.method === 'GET' && streamMatch) {
    const sessionId = Number(streamMatch[1]);
    res.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive'
    });
    res.write(`event: connected\ndata: ${JSON.stringify({ sessionId })}\n\n`);

    if (!roomSubscribers.has(sessionId)) roomSubscribers.set(sessionId, new Set());
    roomSubscribers.get(sessionId).add(res);

    const keepAlive = setInterval(() => {
      try { res.write(': ping\n\n'); } catch { clearInterval(keepAlive); }
    }, 25000);

    req.on('close', () => {
      clearInterval(keepAlive);
      const set = roomSubscribers.get(sessionId);
      if (set) set.delete(res);
    });
    return true;
  }

  const detailMatch = pathname.match(/^\/api\/live\/(\d+)$/);
  if (req.method === 'GET' && detailMatch) {
    const sessionId = Number(detailMatch[1]);
    const session = db.prepare(`
      SELECT ls.*, u.firstname AS host_first, u.lastname AS host_last,
             u.persona AS host_persona, u.headline AS host_headline, u.avatar_color AS host_color,
             c.shortname AS course_shortname, c.fullname AS course_fullname
      FROM mdl_live_sessions ls
      JOIN mdl_user u ON u.id = ls.host_userid
      LEFT JOIN mdl_course c ON c.id = ls.course
      WHERE ls.id = ?
    `).get(sessionId);

    if (!session) return sendError(res, 404, 'Live session not found.');

    const bookings = db.prepare(`
      SELECT b.*, u.firstname, u.lastname, u.persona, u.avatar_color
      FROM mdl_live_bookings b
      JOIN mdl_user u ON u.id = b.userid
      WHERE b.sessionid = ? AND b.status = 'confirmed'
      ORDER BY b.created_at ASC
    `).all(sessionId).map((b) => ({ ...b }));

    const messages = db.prepare(`
      SELECT m.*, u.firstname, u.lastname, u.persona, u.avatar_color
      FROM mdl_live_messages m
      JOIN mdl_user u ON u.id = m.userid
      WHERE m.sessionid = ?
      ORDER BY m.created_at ASC
      LIMIT 100
    `).all(sessionId).map((m) => ({ ...m }));

    return sendJson(res, 200, {
      session: {
        ...session,
        whiteboard: JSON.parse(session.whiteboard_json || '[]'),
        isHost: user ? (user.id === session.host_userid || user.isManager) : false,
        bookedByMe: user ? bookings.some((b) => b.userid === user.id) : false
      },
      bookings,
      messages
    });
  }

  const statusMatch = pathname.match(/^\/api\/live\/(\d+)\/status$/);
  if (req.method === 'POST' && statusMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const sessionId = Number(statusMatch[1]);
    const session = db.prepare('SELECT * FROM mdl_live_sessions WHERE id = ?').get(sessionId);
    if (!session) return sendError(res, 404, 'Live session not found.');
    if (session.host_userid !== user.id && !user.isManager) {
      return sendError(res, 403, 'Only the session host can change live status.');
    }
    const body = await readJsonBody(req);
    const status = ['scheduled', 'live', 'ended'].includes(body.status) ? body.status : 'live';
    db.prepare('UPDATE mdl_live_sessions SET status = ?, timemodified = ? WHERE id = ?').run(status, Date.now(), sessionId);
    broadcastToRoom(sessionId, 'status', { status });
    return sendJson(res, 200, { ok: true, status });
  }

  const bookMatch = pathname.match(/^\/api\/live\/(\d+)\/book$/);
  if (req.method === 'POST' && bookMatch) {
    if (!user) return sendError(res, 401, 'Please sign in to book a live session.');
    const sessionId = Number(bookMatch[1]);
    const session = db.prepare('SELECT * FROM mdl_live_sessions WHERE id = ?').get(sessionId);
    if (!session) return sendError(res, 404, 'Live session not found.');

    const existing = db.prepare("SELECT COUNT(*) AS cnt FROM mdl_live_bookings WHERE sessionid = ? AND status = 'confirmed'").get(sessionId);
    if (session.session_mode === '1on1' && Number(existing.cnt) >= 1) {
      const alreadyMine = db.prepare("SELECT id FROM mdl_live_bookings WHERE sessionid = ? AND userid = ? AND status = 'confirmed'").get(sessionId, user.id);
      if (!alreadyMine) {
        return sendError(res, 409, 'This 1-to-1 consultation slot has already been booked.');
      }
    } else if (Number(existing.cnt) >= session.max_participants) {
      return sendError(res, 409, 'This live class has reached capacity.');
    }

    const body = await readJsonBody(req);
    const slotLabel = String(body.slot_label || 'Confirmed Seat').trim();
    const notes = String(body.notes || '').trim();
    const now = Date.now();

    db.prepare(`
      INSERT INTO mdl_live_bookings (sessionid, userid, slot_label, notes, status, created_at)
      VALUES (?, ?, ?, ?, 'confirmed', ?)
      ON CONFLICT(sessionid, userid) DO UPDATE SET
        slot_label = excluded.slot_label,
        notes = excluded.notes,
        status = 'confirmed'
    `).run(sessionId, user.id, slotLabel, notes, now);

    db.prepare(`
      INSERT INTO mdl_notifications (useridfrom, useridto, subject, message, contexturl, timecreated)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(
      user.id,
      session.host_userid,
      `New ${session.session_mode === '1on1' ? '1-to-1' : 'Live Class'} Booking`,
      `${user.firstname} ${user.lastname} booked "${session.name}" (${slotLabel}).`,
      `#/live/${sessionId}`,
      now
    );

    broadcastToRoom(sessionId, 'booking', { userid: user.id, name: `${user.firstname} ${user.lastname}`, slotLabel });
    return sendJson(res, 200, { ok: true });
  }

  const msgMatch = pathname.match(/^\/api\/live\/(\d+)\/message$/);
  if (req.method === 'POST' && msgMatch) {
    if (!user) return sendError(res, 401, 'Please sign in to participate in live chat.');
    const sessionId = Number(msgMatch[1]);
    const body = await readJsonBody(req);
    const text = String(body.body || '').trim();
    const msgType = ['chat', 'question', 'hand'].includes(body.msg_type) ? body.msg_type : 'chat';
    if (!text) return sendError(res, 400, 'Message cannot be empty.');

    const now = Date.now();
    const ins = db.prepare(`
      INSERT INTO mdl_live_messages (sessionid, userid, msg_type, body, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(sessionId, user.id, msgType, text, now);

    const payload = {
      id: Number(ins.lastInsertRowid),
      sessionid: sessionId,
      userid: user.id,
      firstname: user.firstname,
      lastname: user.lastname,
      persona: user.persona,
      avatar_color: user.avatar_color,
      msg_type: msgType,
      body: text,
      created_at: now
    };
    broadcastToRoom(sessionId, 'message', payload);
    return sendJson(res, 201, { message: payload });
  }

  const wbMatch = pathname.match(/^\/api\/live\/(\d+)\/whiteboard$/);
  if (req.method === 'POST' && wbMatch) {
    if (!user) return sendError(res, 401, 'Authentication required.');
    const sessionId = Number(wbMatch[1]);
    const session = db.prepare('SELECT whiteboard_json FROM mdl_live_sessions WHERE id = ?').get(sessionId);
    if (!session) return sendError(res, 404, 'Session not found.');

    const body = await readJsonBody(req);
    let strokes = JSON.parse(session.whiteboard_json || '[]');
    if (body.clear) {
      strokes = [];
    } else if (body.stroke) {
      strokes.push(body.stroke);
      if (strokes.length > 400) strokes = strokes.slice(-400);
    }
    db.prepare('UPDATE mdl_live_sessions SET whiteboard_json = ?, timemodified = ? WHERE id = ?')
      .run(JSON.stringify(strokes), Date.now(), sessionId);

    broadcastToRoom(sessionId, 'whiteboard', { clear: Boolean(body.clear), stroke: body.stroke || null });
    return sendJson(res, 200, { ok: true });
  }

  const signalMatch = pathname.match(/^\/api\/live\/(\d+)\/signal$/);
  if (req.method === 'POST' && signalMatch) {
    const sessionId = Number(signalMatch[1]);
    const body = await readJsonBody(req);
    const signalType = String(body.type || '').trim();
    if (!['join', 'leave', 'offer', 'answer', 'ice'].includes(signalType)) {
      return sendError(res, 400, 'Invalid WebRTC signal type.');
    }
    broadcastToRoom(sessionId, 'signal', {
      type: signalType,
      fromPeer: String(body.fromPeer || ''),
      toPeer: body.toPeer ? String(body.toPeer) : null,
      senderName: user ? `${user.firstname} ${user.lastname}` : String(body.senderName || 'Guest'),
      sdp: body.sdp || null,
      candidate: body.candidate || null
    });
    return sendJson(res, 200, { ok: true });
  }

  return false;
}

module.exports = {
  handleLiveRoutes
};
