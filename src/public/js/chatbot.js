import { api } from './api.js';
import { store, navigate } from './state.js';
import { esc, toast } from './components.js';

const STORAGE_KEY = 'vyom_chatbot_sid';

export function mountChatbot() {
  if (document.getElementById('vyom-chatbot-root')) return;

  const root = document.createElement('div');
  root.id = 'vyom-chatbot-root';
  document.body.appendChild(root);

  let isOpen = false;
  let sessionId = localStorage.getItem(STORAGE_KEY) || '';
  let messages = [];
  let isSending = false;

  const ensureLoaded = async () => {
    try {
      const res = await api(`/api/chatbot/history?sessionId=${encodeURIComponent(sessionId)}`);
      sessionId = res.sessionId;
      localStorage.setItem(STORAGE_KEY, sessionId);
      messages = res.messages || [];
    } catch {
      messages = [{
        role: 'assistant',
        text: 'Hello! Tell me what you want to learn or ask about our courses, live meetings, or custom training.'
      }];
    }
  };

  const renderPanel = () => {
    root.innerHTML = `
      <button class="chatbot-fab" id="cb-toggle-btn" title="Ask VYOM AI Advisor">
        ${isOpen ? '✕ Close' : '💬 AI Course Advisor'}
      </button>
      ${isOpen ? `
        <div class="chatbot-panel" role="dialog" aria-label="VYOM AI Course Advisor">
          <div class="chatbot-header">
            <div>
              <div style="font-weight:700;font-size:0.98rem;">VYOM AI Advisor</div>
              <div style="font-size:0.75rem;opacity:0.86;">Course Finder · Requirement Capture · Admin Mail</div>
            </div>
            <div style="display:flex;gap:6px;">
              <button class="btn btn-sm" id="cb-reset-btn" style="background:rgba(255,255,255,0.16);color:#fff;">New Chat</button>
              <button class="btn btn-sm" id="cb-close-btn" style="background:rgba(255,255,255,0.16);color:#fff;">✕</button>
            </div>
          </div>

          <div class="chatbot-messages" id="cb-messages">
            ${messages.map((m, idx) => renderMessageBubble(m, idx)).join('')}
          </div>

          <div class="chatbot-quick-prompts">
            <button class="chip" data-quick="Business consulting or strategy">Consulting</button>
            <button class="chip" data-quick="Video rendering & cinema">Video Rendering</button>
            <button class="chip" data-quick="I need custom training not listed">Request Custom Course</button>
          </div>

          <form class="chatbot-input-row" id="cb-form">
            <input class="input" id="cb-input" placeholder="Ask for a course or describe your requirement..." ${isSending ? 'disabled' : ''} required />
            <button class="btn btn-primary btn-sm" type="submit" ${isSending ? 'disabled' : ''}>Send</button>
          </form>
        </div>
      ` : ''}
    `;

    root.querySelector('#cb-toggle-btn').onclick = async () => {
      isOpen = !isOpen;
      if (isOpen && messages.length === 0) await ensureLoaded();
      renderPanel();
    };

    const closeBtn = root.querySelector('#cb-close-btn');
    if (closeBtn) closeBtn.onclick = () => { isOpen = false; renderPanel(); };

    const resetBtn = root.querySelector('#cb-reset-btn');
    if (resetBtn) {
      resetBtn.onclick = async () => {
        localStorage.removeItem(STORAGE_KEY);
        sessionId = '';
        await ensureLoaded();
        renderPanel();
      };
    }

    const msgBox = root.querySelector('#cb-messages');
    if (msgBox) msgBox.scrollTop = msgBox.scrollHeight;

    root.querySelectorAll('[data-cb-course]').forEach((el) => {
      el.onclick = () => {
        isOpen = false;
        renderPanel();
        navigate(`#/course/${el.dataset.cbCourse}`);
      };
    });

    root.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.onclick = () => sendChat(btn.dataset.quick);
    });

    root.querySelectorAll('[data-cb-custom-trigger]').forEach((btn) => {
      btn.onclick = () => sendChat('Request custom course for admin');
    });

    root.querySelectorAll('.cb-inquiry-form').forEach((form) => {
      form.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(form);
        try {
          const res = await api('/api/chatbot/inquiry', {
            method: 'POST',
            body: {
              sessionId,
              ...Object.fromEntries(fd.entries())
            }
          });
          toast(`Sent inquiry #${res.inquiryId} to Admin (${res.toEmail})!`, 'success');
          await ensureLoaded();
          renderPanel();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    });

    const form = root.querySelector('#cb-form');
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const inp = root.querySelector('#cb-input');
        const txt = inp.value.trim();
        if (!txt || isSending) return;
        inp.value = '';
        sendChat(txt);
      };
    }
  };

  const sendChat = async (text) => {
    isSending = true;
    messages.push({ role: 'user', text, ts: Date.now() });
    renderPanel();
    try {
      const res = await api('/api/chatbot/message', {
        method: 'POST',
        body: { sessionId, message: text }
      });
      sessionId = res.sessionId;
      localStorage.setItem(STORAGE_KEY, sessionId);
      messages.push(res.reply);
    } catch (err) {
      messages.push({ role: 'assistant', text: `Error: ${err.message}`, ts: Date.now() });
    } finally {
      isSending = false;
      renderPanel();
    }
  };

  renderPanel();
}

function renderMessageBubble(m) {
  const isUser = m.role === 'user';
  const pre = m.prefill || {};
  const defaultName = pre.client_name || (store.user ? `${store.user.firstname} ${store.user.lastname}` : '');
  const defaultEmail = pre.client_email || (store.user ? store.user.email : '');

  return `
    <div class="chat-bubble ${isUser ? 'user' : 'bot'}">
      <div style="white-space:pre-wrap;">${esc(m.text)}</div>

      ${m.courses && m.courses.length > 0 ? `
        <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
          ${m.courses.map((c) => `
            <div class="chat-course-card" data-cb-course="${c.id}">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
                <strong>${esc(c.shortname)}: ${esc(c.fullname)}</strong>
                <span style="font-size:0.72rem;color:var(--primary);font-weight:700;">Open →</span>
              </div>
              <div style="font-size:0.75rem;color:var(--text-muted);">${esc(c.category_name)} · ${esc(c.level)}</div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      ${m.canRequestCustom ? `
        <button class="btn btn-secondary btn-sm" data-cb-custom-trigger="1" style="margin-top:8px;width:100%;">
          Need a custom course? Send requirements to Admin →
        </button>
      ` : ''}

      ${m.showInquiryForm ? `
        <form class="cb-inquiry-form" style="margin-top:10px;padding:10px;background:#fff;border:1px solid var(--border);border-radius:8px;">
          <div style="font-weight:700;font-size:0.82rem;margin-bottom:6px;color:var(--text);">Send Requirements to Admin</div>
          <input class="input" name="requested_topic" value="${esc(pre.requested_topic || '')}" placeholder="Topic / Skill needed" required style="margin-bottom:6px;padding:6px 8px;font-size:0.82rem;" />
          <select class="select" name="preferred_format" style="margin-bottom:6px;padding:6px 8px;font-size:0.82rem;">
            <option value="1-on-1 Live Meeting / Coaching" ${String(pre.preferred_format).includes('1-on-1') ? 'selected' : ''}>1-on-1 Live Meeting / Coaching</option>
            <option value="1-to-Many Live Class / Workshop">1-to-Many Live Class / Workshop</option>
            <option value="Self-Paced Video Course">Self-Paced Video Course</option>
            <option value="Corporate / Academic Curriculum">Corporate / Academic Curriculum</option>
          </select>
          <input class="input" name="client_name" value="${esc(defaultName)}" placeholder="Your Full Name" required style="margin-bottom:6px;padding:6px 8px;font-size:0.82rem;" />
          <input class="input" type="email" name="client_email" value="${esc(defaultEmail)}" placeholder="Your Email" required style="margin-bottom:6px;padding:6px 8px;font-size:0.82rem;" />
          <textarea class="textarea" name="details" placeholder="Level, timeline, or specific questions..." style="min-height:54px;margin-bottom:6px;padding:6px 8px;font-size:0.82rem;"></textarea>
          <button class="btn btn-primary btn-sm" type="submit" style="width:100%;">📧 Email Requirements to Admin</button>
        </form>
      ` : ''}
    </div>
  `;
}
