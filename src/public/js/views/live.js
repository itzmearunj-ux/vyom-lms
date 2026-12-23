import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, initials, formatDateTime, openModal, toast } from '../components.js';

let activeEventSource = null;
let localMediaStream = null;
const peerConnections = new Map();

function cleanupMeetingMedia() {
  for (const pc of peerConnections.values()) {
    try { pc.close(); } catch {}
  }
  peerConnections.clear();
  if (activeEventSource) {
    activeEventSource.close();
    activeEventSource = null;
  }
  if (localMediaStream) {
    localMediaStream.getTracks().forEach((t) => t.stop());
    localMediaStream = null;
  }
}

export async function renderLiveView(container, sessionId = null) {
  cleanupMeetingMedia();

  if (sessionId) {
    await renderLiveRoom(container, sessionId);
    return;
  }

  let modeFilter = '';

  const drawLobby = async () => {
    const qs = modeFilter ? `?mode=${modeFilter}` : '';
    const { sessions } = await api(`/api/live${qs}`);

    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <h1 class="page-title">Live Meetings, Classes &amp; 1-on-1 Advisory</h1>
            <p class="page-subtitle">Launch instant WebRTC video meetings or schedule 1-to-1 coaching &amp; 1-to-many masterclasses with screen sharing, synced whiteboard, and live Q&amp;A.</p>
          </div>
          ${store.user ? `
            <div style="display:flex;gap:10px;flex-wrap:wrap;">
              <button class="btn btn-success" id="instant-meeting-btn">⚡ Start Instant Meeting</button>
              <button class="btn btn-primary" id="new-live-btn">+ Schedule Live Class</button>
            </div>
          ` : `<button class="btn btn-primary" onclick="location.hash='#/login'">Sign In to Start / Join</button>`}
        </div>

        <div class="category-pills">
          <button class="cat-pill ${modeFilter === '' ? 'active' : ''}" data-lmode="">All Sessions</button>
          <button class="cat-pill ${modeFilter === '1on1' ? 'active' : ''}" data-lmode="1on1">👤 1-to-1 Coaching &amp; Tutoring</button>
          <button class="cat-pill ${modeFilter === '1tomany' ? 'active' : ''}" data-lmode="1tomany">👥 1-to-Many Masterclasses</button>
        </div>

        <div class="course-grid">
          ${sessions.map((s) => `
            <article class="card card-body" style="display:flex;flex-direction:column;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:10px;">
                <span class="chip ${s.session_mode === '1on1' ? 'chip-warning' : 'chip-primary'}">
                  ${s.session_mode === '1on1' ? '👤 1-to-1 Session' : '👥 1-to-Many Class'}
                </span>
                <span class="chip ${s.status === 'live' ? 'chip-danger' : s.status === 'ended' ? '' : 'chip-success'}">
                  ${s.status === 'live' ? '<span class="live-pulse"></span>LIVE NOW' : esc(s.status.toUpperCase())}
                </span>
              </div>

              <h3 style="margin:0 0 6px;font-size:1.08rem;">${esc(s.name)}</h3>
              <p style="margin:0 0 12px;font-size:0.86rem;color:var(--text-muted);flex:1;">${esc(s.intro)}</p>

              <div style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
                <div class="avatar" style="background:${esc(s.host_color)};width:28px;height:28px;font-size:0.74rem;">${initials(s.host_first, s.host_last)}</div>
                <div style="font-size:0.82rem;">
                  <strong>${esc(s.host_first)} ${esc(s.host_last)}</strong> · <span style="color:var(--text-muted);">${esc(s.host_persona)}</span>
                </div>
              </div>

              <div style="font-size:0.8rem;color:var(--text-muted);margin-bottom:14px;">
                📅 ${formatDateTime(s.scheduled_at)} · ⏱ ${s.duration_minutes}m · Room <code>${esc(s.room_code)}</code>
                ${s.course_shortname ? ` · <strong>${esc(s.course_shortname)}</strong>` : ''}
              </div>

              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" data-join-live="${s.id}">
                  ${s.status === 'live' ? 'Enter Live Classroom →' : 'Open Room'}
                </button>
                ${!s.isHost && !s.bookedByMe && s.status !== 'ended' ? `
                  <button class="btn btn-secondary btn-sm" data-book-live="${s.id}">
                    ${s.session_mode === '1on1' ? 'Book 1-on-1 Slot' : 'RSVP Seat'}
                  </button>
                ` : s.bookedByMe ? `<span class="chip chip-success">✓ Booked</span>` : ''}
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-lmode]').forEach((b) => {
      b.onclick = () => { modeFilter = b.dataset.lmode; drawLobby(); };
    });
    container.querySelectorAll('[data-join-live]').forEach((b) => {
      b.onclick = () => navigate(`#/live/${b.dataset.joinLive}`);
    });
    container.querySelectorAll('[data-book-live]').forEach((b) => {
      b.onclick = async () => {
        if (!store.user) { navigate('#/login'); return; }
        try {
          await api(`/api/live/${b.dataset.bookLive}/book`, { method: 'POST', body: { slot_label: 'Confirmed Booking' } });
          toast('Session booked!', 'success');
          drawLobby();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    });

    const newBtn = container.querySelector('#new-live-btn');
    if (newBtn) newBtn.onclick = () => openScheduleLiveModal(drawLobby);

    const instantBtn = container.querySelector('#instant-meeting-btn');
    if (instantBtn) {
      instantBtn.onclick = async () => {
        try {
          const created = await api('/api/live', {
            method: 'POST',
            body: {
              name: `${store.user.firstname}'s Instant Live Meeting`,
              session_mode: '1tomany',
              duration_minutes: 60,
              intro: 'Instant WebRTC video meeting & shared whiteboard room.'
            }
          });
          await api(`/api/live/${created.id}/status`, { method: 'POST', body: { status: 'live' } });
          toast(`Instant meeting room ${created.roomCode} is LIVE!`, 'success');
          navigate(`#/live/${created.id}`);
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  };

  await drawLobby();
}

async function openScheduleLiveModal(onDone) {
  const cRes = await api('/api/courses').catch(() => ({ courses: [] }));
  const myCourses = (cRes.courses || []).filter((c) => c.canEdit);

  openModal('Schedule Live Class (1-to-1 or 1-to-Many)', `
    <form id="new-live-form">
      <div class="form-group">
        <label class="form-label">Session Title</label>
        <input class="input" name="name" placeholder="e.g. 1-on-1 Advisory Review or Live Webinar" required />
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Classroom Mode</label>
          <select class="select" name="session_mode">
            <option value="1on1">1-to-1 Private Coaching / Tutoring</option>
            <option value="1tomany">1-to-Many Live Class / Webinar</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">Duration (Minutes)</label>
          <input class="input" type="number" name="duration_minutes" value="45" min="15" />
        </div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
        <div class="form-group">
          <label class="form-label">Scheduled Start</label>
          <input class="input" type="datetime-local" name="scheduled_at" />
        </div>
        <div class="form-group">
          <label class="form-label">Link to Course (Optional)</label>
          <select class="select" name="courseid">
            <option value="">Standalone Session</option>
            ${myCourses.map((c) => `<option value="${c.id}">${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
          </select>
        </div>
      </div>
      <div class="form-group">
        <label class="form-label">Agenda / Description</label>
        <textarea class="textarea" name="intro" style="min-height:76px;" placeholder="What will be covered live?"></textarea>
      </div>
      <button class="btn btn-primary" type="submit" style="width:100%;">Create Live Session</button>
    </form>
  `, (bodyEl, close) => {
    bodyEl.querySelector('#new-live-form').onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      try {
        const res = await api('/api/live', { method: 'POST', body: Object.fromEntries(fd.entries()) });
        close();
        toast(`Live room ${res.roomCode} created!`, 'success');
        navigate(`#/live/${res.id}`);
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  });
}

async function renderLiveRoom(container, sessionId) {
  let data;
  try {
    data = await api(`/api/live/${sessionId}`);
  } catch (err) {
    toast(err.message, 'error');
    navigate('#/live');
    return;
  }

  const { session, bookings, messages } = data;

  container.innerHTML = `
    <div class="page-wrap">
      <div class="page-header">
        <div>
          <div style="display:flex;gap:8px;align-items:center;margin-bottom:6px;">
            <span class="chip ${session.session_mode === '1on1' ? 'chip-warning' : 'chip-primary'}">
              ${session.session_mode === '1on1' ? '1-to-1 Private Room' : '1-to-Many Live Class'}
            </span>
            <span class="chip" id="room-status-chip">
              ${session.status === 'live' ? '<span class="live-pulse"></span>LIVE' : esc(session.status.toUpperCase())}
            </span>
            <span class="chip">Room: <code>${esc(session.room_code)}</code></span>
          </div>
          <h1 class="page-title">${esc(session.name)}</h1>
          <p class="page-subtitle">Host: <strong>${esc(session.host_first)} ${esc(session.host_last)}</strong> (${esc(session.host_persona)}) · ${esc(session.intro)}</p>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" id="copy-invite-btn">🔗 Copy Meeting Link</button>
          ${session.isHost ? `
            <button class="btn btn-success btn-sm" id="go-live-btn">Start / Go Live</button>
            <button class="btn btn-danger btn-sm" id="end-live-btn">End Meeting</button>
          ` : (!session.bookedByMe ? `
            <button class="btn btn-primary btn-sm" id="room-book-btn">${session.session_mode === '1on1' ? 'Book 1-on-1 Slot' : 'RSVP Seat'}</button>
          ` : '')}
          <a class="btn btn-secondary btn-sm" href="#/live">← All Live Rooms</a>
        </div>
      </div>

      <div class="live-room-grid">
        <div style="display:flex;flex-direction:column;gap:16px;">
          <div class="card card-body" style="background:#090d16;color:#fff;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;flex-wrap:wrap;gap:8px;">
              <strong>Live Video Meeting Room (WebRTC P2P)</strong>
              <div style="display:flex;gap:8px;flex-wrap:wrap;">
                <button class="btn btn-primary btn-sm" id="cam-btn">🎥 Join with Cam/Mic</button>
                <button class="btn btn-secondary btn-sm" id="mute-mic-btn" disabled>🎙 Mute</button>
                <button class="btn btn-secondary btn-sm" id="toggle-cam-btn" disabled>📷 Cam Off</button>
                <button class="btn btn-secondary btn-sm" id="screen-btn">🖥 Share Screen</button>
              </div>
            </div>
            <div class="meeting-grid" id="meeting-video-grid">
              <div class="meeting-tile">
                <video id="live-stage-video" autoplay muted playsinline></video>
                <span class="meeting-tile-label">You (${esc(store.user ? store.user.firstname : 'Guest')})</span>
              </div>
            </div>
          </div>

          <div class="card card-body">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <strong>Interactive Shared Whiteboard</strong>
              <button class="btn btn-secondary btn-sm" id="wb-clear-btn">Clear Board</button>
            </div>
            <canvas class="wb-canvas" id="wb-canvas" width="760" height="300"></canvas>
          </div>
        </div>

        <aside style="display:flex;flex-direction:column;gap:16px;">
          <div class="card card-body">
            <h3 style="margin:0 0 10px;font-size:1rem;">Participants &amp; Bookings (${bookings.length})</h3>
            ${bookings.length === 0 ? `<p style="font-size:0.84rem;color:var(--text-muted);margin:0;">No confirmed bookings yet.</p>` : bookings.map((b) => `
              <div style="display:flex;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid var(--border);">
                <div class="avatar" style="background:${esc(b.avatar_color)};width:26px;height:26px;font-size:0.72rem;">${initials(b.firstname, b.lastname)}</div>
                <span style="font-size:0.86rem;font-weight:600;">${esc(b.firstname)} ${esc(b.lastname)}</span>
                <span class="chip" style="margin-left:auto;">${esc(b.slot_label)}</span>
              </div>
            `).join('')}
          </div>

          <div class="card card-body" style="display:flex;flex-direction:column;height:420px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
              <h3 style="margin:0;font-size:1rem;">Live Chat &amp; Q&amp;A</h3>
              <button class="btn btn-secondary btn-sm" id="raise-hand-btn">✋ Raise Hand</button>
            </div>
            <div id="live-chat-feed" style="flex:1;overflow-y:auto;padding-right:4px;margin-bottom:10px;">
              ${messages.map(renderLiveMsg).join('')}
            </div>
            ${store.user ? `
              <form id="live-msg-form" style="display:flex;gap:8px;">
                <select class="select" name="msg_type" style="width:110px;">
                  <option value="chat">Chat</option>
                  <option value="question">Question</option>
                </select>
                <input class="input" name="body" placeholder="Type message or question..." required />
                <button class="btn btn-primary btn-sm" type="submit">Send</button>
              </form>
            ` : `<a class="btn btn-primary btn-sm" href="#/login">Sign in to chat</a>`}
          </div>
        </aside>
      </div>
    </div>
  `;

  // WebRTC Multi-Peer Video Meeting & Stage Media Controls
  const myPeerId = crypto.randomUUID ? crypto.randomUUID() : `peer-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const videoEl = container.querySelector('#live-stage-video');
  const videoGrid = container.querySelector('#meeting-video-grid');
  const muteBtn = container.querySelector('#mute-mic-btn');
  const camToggleBtn = container.querySelector('#toggle-cam-btn');

  container.querySelector('#copy-invite-btn').onclick = async () => {
    const shareUrl = `${window.location.origin}/#/live/${sessionId}`;
    await navigator.clipboard?.writeText(shareUrl).catch(() => {});
    toast('Meeting link copied to clipboard!', 'success');
  };

  const sendSignal = (payload) => api(`/api/live/${sessionId}/signal`, {
    method: 'POST',
    body: { ...payload, fromPeer: myPeerId }
  }).catch(() => {});

  const createPeerConnection = (remotePeerId, remoteName) => {
    if (peerConnections.has(remotePeerId)) return peerConnections.get(remotePeerId);
    const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
    peerConnections.set(remotePeerId, pc);

    if (localMediaStream) {
      localMediaStream.getTracks().forEach((track) => pc.addTrack(track, localMediaStream));
    }

    pc.onicecandidate = (e) => {
      if (e.candidate) sendSignal({ type: 'ice', toPeer: remotePeerId, candidate: e.candidate });
    };

    pc.ontrack = (e) => {
      let tile = container.querySelector(`#tile-${remotePeerId}`);
      if (!tile) {
        tile = document.createElement('div');
        tile.id = `tile-${remotePeerId}`;
        tile.className = 'meeting-tile';
        tile.innerHTML = `<video autoplay playsinline></video><span class="meeting-tile-label">${esc(remoteName || 'Participant')}</span>`;
        videoGrid.appendChild(tile);
      }
      tile.querySelector('video').srcObject = e.streams[0];
    };

    return pc;
  };

  const attachLocalTracksToPeers = () => {
    if (!localMediaStream) return;
    for (const pc of peerConnections.values()) {
      const senders = pc.getSenders();
      localMediaStream.getTracks().forEach((track) => {
        const existing = senders.find((s) => s.track && s.track.kind === track.kind);
        if (existing) existing.replaceTrack(track);
        else pc.addTrack(track, localMediaStream);
      });
    }
  };

  container.querySelector('#cam-btn').onclick = async () => {
    try {
      if (localMediaStream) localMediaStream.getTracks().forEach((t) => t.stop());
      localMediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      videoEl.srcObject = localMediaStream;
      muteBtn.disabled = false;
      camToggleBtn.disabled = false;
      attachLocalTracksToPeers();
      sendSignal({ type: 'join' });
      toast('Joined live video meeting!', 'success');
    } catch (err) {
      toast(`Camera/Mic unavailable: ${err.message}`, 'info');
    }
  };

  muteBtn.onclick = () => {
    if (!localMediaStream) return;
    const audioTracks = localMediaStream.getAudioTracks();
    if (audioTracks.length === 0) return;
    const nextEnabled = !audioTracks[0].enabled;
    audioTracks.forEach((t) => { t.enabled = nextEnabled; });
    muteBtn.textContent = nextEnabled ? '🎙 Mute' : '🔇 Unmute';
  };

  camToggleBtn.onclick = () => {
    if (!localMediaStream) return;
    const videoTracks = localMediaStream.getVideoTracks();
    if (videoTracks.length === 0) return;
    const nextEnabled = !videoTracks[0].enabled;
    videoTracks.forEach((t) => { t.enabled = nextEnabled; });
    camToggleBtn.textContent = nextEnabled ? '📷 Cam Off' : '📷 Cam On';
  };

  container.querySelector('#screen-btn').onclick = async () => {
    try {
      if (localMediaStream) localMediaStream.getTracks().forEach((t) => t.stop());
      localMediaStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
      videoEl.srcObject = localMediaStream;
      attachLocalTracksToPeers();
      sendSignal({ type: 'join' });
    } catch (err) {
      toast(`Screen share cancelled: ${err.message}`, 'info');
    }
  };

  // Whiteboard Sync
  const wbCanvas = container.querySelector('#wb-canvas');
  const wbCtx = wbCanvas.getContext('2d');
  const drawStroke = (st) => {
    if (!st) return;
    wbCtx.strokeStyle = st.color || '#3730a3';
    wbCtx.lineWidth = 3;
    wbCtx.lineCap = 'round';
    wbCtx.beginPath();
    wbCtx.moveTo(st.x1, st.y1);
    wbCtx.lineTo(st.x2, st.y2);
    wbCtx.stroke();
  };
  (session.whiteboard || []).forEach(drawStroke);

  let drawing = false;
  let lastPt = null;
  const pt = (e) => {
    const r = wbCanvas.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * wbCanvas.width, y: ((e.clientY - r.top) / r.height) * wbCanvas.height };
  };
  wbCanvas.onpointerdown = (e) => { if (!store.user) return; drawing = true; lastPt = pt(e); };
  wbCanvas.onpointermove = (e) => {
    if (!drawing || !lastPt) return;
    const cur = pt(e);
    const stroke = { x1: lastPt.x, y1: lastPt.y, x2: cur.x, y2: cur.y, color: '#3730a3' };
    drawStroke(stroke);
    lastPt = cur;
    api(`/api/live/${sessionId}/whiteboard`, { method: 'POST', body: { stroke } }).catch(() => {});
  };
  window.addEventListener('pointerup', () => { drawing = false; lastPt = null; });

  container.querySelector('#wb-clear-btn').onclick = async () => {
    if (!store.user) return;
    wbCtx.clearRect(0, 0, wbCanvas.width, wbCanvas.height);
    await api(`/api/live/${sessionId}/whiteboard`, { method: 'POST', body: { clear: true } });
  };

  // Status & Booking Actions
  const goBtn = container.querySelector('#go-live-btn');
  if (goBtn) goBtn.onclick = () => api(`/api/live/${sessionId}/status`, { method: 'POST', body: { status: 'live' } });
  const endBtn = container.querySelector('#end-live-btn');
  if (endBtn) endBtn.onclick = () => api(`/api/live/${sessionId}/status`, { method: 'POST', body: { status: 'ended' } });
  const bookBtn = container.querySelector('#room-book-btn');
  if (bookBtn) {
    bookBtn.onclick = async () => {
      try {
        await api(`/api/live/${sessionId}/book`, { method: 'POST', body: {} });
        toast('Booked!', 'success');
        renderLiveRoom(container, sessionId);
      } catch (err) {
        toast(err.message, 'error');
      }
    };
  }

  // Chat / Q&A
  const chatForm = container.querySelector('#live-msg-form');
  if (chatForm) {
    chatForm.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(chatForm);
      await api(`/api/live/${sessionId}/message`, {
        method: 'POST',
        body: { msg_type: fd.get('msg_type'), body: fd.get('body') }
      });
      chatForm.reset();
    };
  }

  const handBtn = container.querySelector('#raise-hand-btn');
  if (handBtn) {
    handBtn.onclick = async () => {
      if (!store.user) { navigate('#/login'); return; }
      await api(`/api/live/${sessionId}/message`, {
        method: 'POST',
        body: { msg_type: 'hand', body: 'raised their hand ✋' }
      });
    };
  }

  // Real-Time SSE Subscription
  const feedEl = container.querySelector('#live-chat-feed');
  feedEl.scrollTop = feedEl.scrollHeight;
  activeEventSource = new EventSource(`/api/live/${sessionId}/stream`);
  activeEventSource.addEventListener('message', (ev) => {
    const msg = JSON.parse(ev.data);
    feedEl.insertAdjacentHTML('beforeend', renderLiveMsg(msg));
    feedEl.scrollTop = feedEl.scrollHeight;
  });
  activeEventSource.addEventListener('status', (ev) => {
    const { status } = JSON.parse(ev.data);
    const chip = container.querySelector('#room-status-chip');
    if (chip) chip.innerHTML = status === 'live' ? '<span class="live-pulse"></span>LIVE' : esc(status.toUpperCase());
  });
  activeEventSource.addEventListener('whiteboard', (ev) => {
    const payload = JSON.parse(ev.data);
    if (payload.clear) wbCtx.clearRect(0, 0, wbCanvas.width, wbCanvas.height);
    else if (payload.stroke) drawStroke(payload.stroke);
  });

  activeEventSource.addEventListener('signal', async (ev) => {
    const sig = JSON.parse(ev.data);
    if (sig.fromPeer === myPeerId) return;
    if (sig.toPeer && sig.toPeer !== myPeerId) return;

    try {
      if (sig.type === 'join') {
        const pc = createPeerConnection(sig.fromPeer, sig.senderName);
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        sendSignal({ type: 'offer', toPeer: sig.fromPeer, sdp: offer });
      } else if (sig.type === 'offer' && sig.sdp) {
        const pc = createPeerConnection(sig.fromPeer, sig.senderName);
        await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal({ type: 'answer', toPeer: sig.fromPeer, sdp: answer });
      } else if (sig.type === 'answer' && sig.sdp) {
        const pc = peerConnections.get(sig.fromPeer);
        if (pc) await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
      } else if (sig.type === 'ice' && sig.candidate) {
        const pc = peerConnections.get(sig.fromPeer);
        if (pc) await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
      } else if (sig.type === 'leave') {
        const pc = peerConnections.get(sig.fromPeer);
        if (pc) pc.close();
        peerConnections.delete(sig.fromPeer);
        container.querySelector(`#tile-${sig.fromPeer}`)?.remove();
      }
    } catch {
      // Ignore transient signaling errors
    }
  });

  sendSignal({ type: 'join' });
}

function renderLiveMsg(m) {
  const badge = m.msg_type === 'question' ? '<span class="chip chip-warning">Q&amp;A</span>'
    : m.msg_type === 'hand' ? '<span class="chip chip-primary">✋</span>' : '';
  return `
    <div style="padding:8px 10px;border-radius:8px;background:var(--surface-subtle);margin-bottom:6px;font-size:0.86rem;">
      <div style="display:flex;align-items:center;gap:6px;margin-bottom:2px;">
        <strong>${esc(m.firstname)} ${esc(m.lastname)}</strong>
        ${badge}
      </div>
      <div>${esc(m.body)}</div>
    </div>
  `;
}
