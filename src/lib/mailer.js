'use strict';

const net = require('node:net');
const tls = require('node:tls');
const config = require('../config');

function getEmailSettings(db) {
  const row = db.prepare('SELECT * FROM mdl_email_settings WHERE id = 1').get();
  return {
    admin_email: row?.admin_email || process.env.ADMIN_EMAIL || 'admin@vyom.edu',
    smtp_host: row?.smtp_host || process.env.SMTP_HOST || '',
    smtp_port: Number(row?.smtp_port || process.env.SMTP_PORT || 587),
    smtp_secure: Boolean(row ? row.smtp_secure : process.env.SMTP_SECURE === '1'),
    smtp_user: row?.smtp_user || process.env.SMTP_USER || '',
    smtp_pass: row?.smtp_pass || process.env.SMTP_PASS || '',
    from_email: row?.from_email || process.env.SMTP_FROM || 'noreply@vyom.edu'
  };
}

function sendRawSmtp({ host, port, secure, user, pass, from, to, replyTo, subject, body }) {
  return new Promise((resolve, reject) => {
    const connectOpts = { host, port, rejectUnauthorized: true };
    let socket = secure ? tls.connect(connectOpts) : net.connect(connectOpts);
    socket.setTimeout(10000);

    let buffer = '';
    let step = 0;
    let upgraded = secure;
    let settled = false;

    const finish = (err, info) => {
      if (settled) return;
      settled = true;
      try { socket.destroy(); } catch {}
      if (err) reject(err);
      else resolve(info);
    };

    const sendLine = (line) => {
      socket.write(`${line}\r\n`);
    };

    const handleLines = (lines) => {
      const last = lines[lines.length - 1];
      if (!last || last.length < 3) return;
      if (last[3] === '-') return; // multiline SMTP response continues
      const code = Number(last.slice(0, 3));
      if (code >= 400) {
        return finish(new Error(`SMTP error ${code}: ${last}`));
      }

      if (step === 0 && code === 220) {
        step = 1;
        sendLine('EHLO vyom.local');
      } else if (step === 1 && code === 250) {
        if (!upgraded && last.toUpperCase().includes('STARTTLS') || (!upgraded && lines.some((l) => l.toUpperCase().includes('STARTTLS')))) {
          step = 2;
          sendLine('STARTTLS');
        } else if (user && pass) {
          step = 4;
          const token = Buffer.from(`\u0000${user}\u0000${pass}`).toString('base64');
          sendLine(`AUTH PLAIN ${token}`);
        } else {
          step = 5;
          sendLine(`MAIL FROM:<${from}>`);
        }
      } else if (step === 2 && code === 220) {
        upgraded = true;
        const tlsSock = tls.connect({ socket, servername: host, rejectUnauthorized: true }, () => {
          step = 3;
          sendLine('EHLO vyom.local');
        });
        tlsSock.on('data', onData);
        tlsSock.on('error', (e) => finish(e));
        tlsSock.on('timeout', () => finish(new Error('SMTP TLS timeout')));
        socket = tlsSock;
      } else if (step === 3 && code === 250) {
        if (user && pass) {
          step = 4;
          const token = Buffer.from(`\u0000${user}\u0000${pass}`).toString('base64');
          sendLine(`AUTH PLAIN ${token}`);
        } else {
          step = 5;
          sendLine(`MAIL FROM:<${from}>`);
        }
      } else if (step === 4 && code === 235) {
        step = 5;
        sendLine(`MAIL FROM:<${from}>`);
      } else if (step === 5 && code === 250) {
        step = 6;
        sendLine(`RCPT TO:<${to}>`);
      } else if (step === 6 && (code === 250 || code === 251)) {
        step = 7;
        sendLine('DATA');
      } else if (step === 7 && code === 354) {
        step = 8;
        const headers = [
          `From: VYOM AI Concierge <${from}>`,
          `To: ${to}`,
          replyTo ? `Reply-To: ${replyTo}` : null,
          `Subject: ${subject}`,
          `Date: ${new Date().toUTCString()}`,
          'MIME-Version: 1.0',
          'Content-Type: text/plain; charset=utf-8'
        ].filter(Boolean).join('\r\n');
        const safeBody = String(body).replace(/^\./gm, '..').replace(/\r?\n/g, '\r\n');
        socket.write(`${headers}\r\n\r\n${safeBody}\r\n.\r\n`);
      } else if (step === 8 && code === 250) {
        step = 9;
        sendLine('QUIT');
        finish(null, { delivered: true });
      }
    };

    const onData = (chunk) => {
      buffer += chunk.toString('utf8');
      if (!buffer.endsWith('\n')) return;
      const lines = buffer.split(/\r?\n/).filter(Boolean);
      buffer = '';
      handleLines(lines);
    };

    socket.on('data', onData);
    socket.on('error', (e) => finish(e));
    socket.on('timeout', () => finish(new Error('SMTP connection timeout')));
  });
}

async function dispatchAdminEmail(db, { inquiryId = null, replyTo = '', subject, bodyText, fromUserId = null }) {
  const settings = getEmailSettings(db);
  const now = Date.now();
  let deliveryStatus = 'queued';
  let errorMessage = '';

  if (settings.smtp_host && settings.smtp_user && settings.smtp_pass) {
    try {
      await sendRawSmtp({
        host: settings.smtp_host,
        port: settings.smtp_port,
        secure: settings.smtp_secure,
        user: settings.smtp_user,
        pass: settings.smtp_pass,
        from: settings.from_email,
        to: settings.admin_email,
        replyTo,
        subject,
        body: bodyText
      });
      deliveryStatus = 'sent_smtp';
    } catch (err) {
      deliveryStatus = 'failed';
      errorMessage = err.message;
    }
  }

  const outboxRes = db.prepare(`
    INSERT INTO mdl_outbox_emails (inquiry_id, to_email, from_email, reply_to, subject, body_text, delivery_status, error_message, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(inquiryId, settings.admin_email, settings.from_email, replyTo, subject, bodyText, deliveryStatus, errorMessage, now);

  // Also create in-app notification for all Site Managers
  const managers = db.prepare(`
    SELECT DISTINCT ra.userid
    FROM mdl_role_assignments ra
    JOIN mdl_role r ON r.id = ra.roleid
    JOIN mdl_context ctx ON ctx.id = ra.contextid
    WHERE r.shortname = ? AND ctx.contextlevel = ?
  `).all(config.ROLES.MANAGER, config.CONTEXT_LEVELS.SYSTEM);

  for (const m of managers) {
    db.prepare(`
      INSERT INTO mdl_notifications (useridfrom, useridto, subject, message, contexturl, timecreated)
      VALUES (?, ?, ?, ?, '#/admin', ?)
    `).run(fromUserId, m.userid, subject, bodyText.slice(0, 260), now);
  }

  return {
    outboxId: Number(outboxRes.lastInsertRowid),
    toEmail: settings.admin_email,
    deliveryStatus,
    errorMessage
  };
}

module.exports = {
  getEmailSettings,
  dispatchAdminEmail
};
