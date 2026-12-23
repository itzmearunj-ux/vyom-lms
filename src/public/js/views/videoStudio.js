import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, toast } from '../components.js';
import { AUDIO_LANGUAGES, prepareSyncedAudioTracks, scheduleTracksOnAudioGraph } from '../audioSync.js';

export async function renderVideoStudioView(container) {
  if (!store.user) {
    navigate('#/login');
    return;
  }

  const [coursesRes, libRes] = await Promise.all([
    api('/api/courses'),
    api('/api/video/library').catch(() => ({ videos: [] }))
  ]);

  const myCourses = (coursesRes.courses || []).filter((c) => c.canEdit);
  const videos = libRes.videos || [];

  let slides = [
    { title: 'Welcome to the Lesson', subtitle: 'VYOM Video Studio', body: 'Edit slide text, pick a palette, and render real downloadable WebM video directly in your browser.', bg: '#0f172a' },
    { title: 'Key Concepts & Frameworks', subtitle: 'Module Breakdown', body: 'Use clear visual takeaways and concise bullet points so learners stay engaged.', bg: '#312e81' },
    { title: 'Action & Practice', subtitle: 'Next Steps', body: 'Head into the Interactive Lab and Quiz right after watching this rendered lecture.', bg: '#0f766e' }
  ];
  let renderedBlob = null;
  let renderedUrl = null;
  let isRendering = false;
  let audioLang = 'en';
  let autoTranslate = true;

  const draw = () => {
    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <h1 class="page-title">Video Rendering &amp; Lecture Studio</h1>
            <p class="page-subtitle">Compose multi-slide educational videos, render real WebM video in-browser via Canvas + MediaRecorder, download, or publish straight to a course topic.</p>
          </div>
        </div>

        <div class="studio-grid">
          <div class="card card-body">
            <h3 style="margin:0 0 12px;">1. Compose Video Slides (${slides.length})</h3>
            <div id="slides-editor">
              ${slides.map((s, idx) => `
                <div style="border:1px solid var(--border);border-radius:10px;padding:12px;margin-bottom:10px;background:var(--surface-subtle);">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <strong>Slide ${idx + 1}</strong>
                    <div style="display:flex;gap:8px;align-items:center;">
                      <input type="color" data-slide-bg="${idx}" value="${esc(s.bg)}" title="Slide Background" style="width:32px;height:26px;border:none;cursor:pointer;" />
                      ${slides.length > 1 ? `<button class="btn btn-secondary btn-sm" data-del-slide="${idx}">Remove</button>` : ''}
                    </div>
                  </div>
                  <div class="form-group" style="margin-bottom:8px;">
                    <input class="input" data-slide-title="${idx}" value="${esc(s.title)}" placeholder="Slide Headline" />
                  </div>
                  <div class="form-group" style="margin-bottom:8px;">
                    <input class="input" data-slide-sub="${idx}" value="${esc(s.subtitle)}" placeholder="Subtitle" />
                  </div>
                  <textarea class="textarea" data-slide-body="${idx}" style="min-height:66px;" placeholder="Slide body text...">${esc(s.body)}</textarea>
                </div>
              `).join('')}
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px;">
              <div class="form-group">
                <label class="form-label">Synced Voice Audio Language</label>
                <select class="select" id="vid-lang-sel">
                  ${AUDIO_LANGUAGES.map((l) => `<option value="${esc(l.code)}" ${audioLang === l.code ? 'selected' : ''}>${esc(l.label)}</option>`).join('')}
                </select>
              </div>
              <div class="form-group" style="display:flex;align-items:flex-end;padding-bottom:8px;">
                <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
                  <input type="checkbox" id="vid-autotrans" ${autoTranslate ? 'checked' : ''} />
                  Auto-translate voiceover
                </label>
              </div>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
              <button class="btn btn-secondary btn-sm" id="add-slide-btn">+ Add Slide</button>
              <button class="btn btn-primary" id="render-video-btn" ${isRendering ? 'disabled' : ''}>
                ${isRendering ? 'Generating Audio & Rendering...' : '🎬 Render Video + Synced Audio (WebM)'}
              </button>
            </div>
          </div>

          <div class="card card-body">
            <h3 style="margin:0 0 12px;">2. Preview, Export &amp; Publish to Course</h3>
            <canvas id="studio-preview-canvas" width="960" height="540" style="width:100%;border-radius:10px;background:#0f172a;display:block;margin-bottom:12px;"></canvas>
            <div id="render-status" style="font-size:0.86rem;color:var(--text-muted);margin-bottom:12px;">
              ${renderedUrl ? 'Rendered WebM ready! Preview below or publish into any course.' : 'Click "Render Video (WebM)" to encode your slides into a video file (2.5s per slide).'}
            </div>
            ${renderedUrl ? `
              <video src="${renderedUrl}" controls style="width:100%;border-radius:10px;margin-bottom:12px;"></video>
              <div style="display:flex;gap:10px;margin-bottom:16px;">
                <a class="btn btn-secondary btn-sm" href="${renderedUrl}" download="vyom-lecture.webm">⬇ Download .webm</a>
              </div>
            ` : ''}

            <form id="publish-video-form">
              <div class="form-group">
                <label class="form-label">Lecture Title</label>
                <input class="input" name="name" value="Rendered Video Lecture" required />
              </div>
              <div class="form-group">
                <label class="form-label">Transcript / Summary</label>
                <textarea class="textarea" name="transcript" style="min-height:66px;">${esc(slides.map((s) => `${s.title}: ${s.body}`).join('\n'))}</textarea>
              </div>
              ${myCourses.length > 0 ? `
                <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                  <div class="form-group">
                    <label class="form-label">Target Course</label>
                    <select class="select" name="courseid" id="vid-course-sel" required>
                      <option value="">Select a course...</option>
                      ${myCourses.map((c) => `<option value="${c.id}">${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="form-group">
                    <label class="form-label">Target Topic</label>
                    <select class="select" name="sectionId" id="vid-sec-sel" required disabled>
                      <option value="">Select course first</option>
                    </select>
                  </div>
                </div>
                <button class="btn btn-success" type="submit" style="width:100%;">Publish Video Activity to Course</button>
              ` : `
                <div class="card card-body" style="background:var(--surface-subtle);font-size:0.86rem;">
                  Create a course first from the Catalog to publish your rendered video directly into a topic.
                </div>
              `}
            </form>
          </div>
        </div>

        <div class="card card-body" style="margin-top:24px;">
          <h3 style="margin:0 0 12px;">Platform Video Library (${videos.length})</h3>
          <div class="course-grid">
            ${videos.map((v) => `
              <div style="border:1px solid var(--border);border-radius:10px;padding:14px;">
                <span class="chip chip-primary">${esc(v.course_shortname)}</span>
                <div style="font-weight:700;margin:8px 0 4px;">${esc(v.name)}</div>
                <div style="font-size:0.82rem;color:var(--text-muted);margin-bottom:10px;">${esc(v.intro)}</div>
                ${v.cmId ? `<button class="btn btn-secondary btn-sm" onclick="location.hash='#/activity/${v.cmId}'">Watch Lecture →</button>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#studio-preview-canvas');
    drawSlideFrame(canvas.getContext('2d'), canvas.width, canvas.height, slides[0], 0, slides.length, 1);

    container.querySelectorAll('[data-slide-title]').forEach((inp) => {
      inp.oninput = () => {
        const idx = Number(inp.dataset.slideTitle);
        slides[idx].title = inp.value;
        drawSlideFrame(canvas.getContext('2d'), canvas.width, canvas.height, slides[idx], idx, slides.length, 1);
      };
    });
    container.querySelectorAll('[data-slide-sub]').forEach((inp) => {
      inp.oninput = () => { slides[Number(inp.dataset.slideSub)].subtitle = inp.value; };
    });
    container.querySelectorAll('[data-slide-body]').forEach((inp) => {
      inp.oninput = () => { slides[Number(inp.dataset.slideBody)].body = inp.value; };
    });
    container.querySelectorAll('[data-slide-bg]').forEach((inp) => {
      inp.oninput = () => {
        const idx = Number(inp.dataset.slideBg);
        slides[idx].bg = inp.value;
        drawSlideFrame(canvas.getContext('2d'), canvas.width, canvas.height, slides[idx], idx, slides.length, 1);
      };
    });
    container.querySelectorAll('[data-del-slide]').forEach((b) => {
      b.onclick = () => { slides.splice(Number(b.dataset.delSlide), 1); draw(); };
    });

    container.querySelector('#add-slide-btn').onclick = () => {
      slides.push({ title: `Slide ${slides.length + 1}`, subtitle: 'Topic Section', body: 'Add your key teaching points here.', bg: '#1e1b4b' });
      draw();
    };

    container.querySelector('#vid-lang-sel').onchange = (e) => { audioLang = e.target.value; };
    container.querySelector('#vid-autotrans').onchange = (e) => { autoTranslate = e.target.checked; };

    container.querySelector('#render-video-btn').onclick = async () => {
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        toast('Your browser does not support MediaRecorder canvas capture.', 'error');
        return;
      }
      isRendering = true;
      const btn = container.querySelector('#render-video-btn');
      const st = container.querySelector('#render-status');
      btn.disabled = true;
      btn.textContent = 'Generating Voice & Rendering...';
      try {
        const { audioCtx, tracks } = await prepareSyncedAudioTracks(
          slides.map((s) => ({ text: `${s.title}. ${s.body}`, fallbackSec: 3 })),
          audioLang,
          autoTranslate,
          (msg) => { if (st) st.textContent = msg; }
        );
        renderedBlob = await renderSlidesToWebm(canvas, slides, audioCtx, tracks, (msg) => {
          if (st) st.textContent = msg;
        });
        await audioCtx.close().catch(() => {});
        if (renderedUrl) URL.revokeObjectURL(renderedUrl);
        renderedUrl = URL.createObjectURL(renderedBlob);
        toast(`Video rendered with synced ${audioLang.toUpperCase()} audio!`, 'success');
      } catch (err) {
        toast(`Render error: ${err.message}`, 'error');
      } finally {
        isRendering = false;
        draw();
      }
    };

    const courseSel = container.querySelector('#vid-course-sel');
    const secSel = container.querySelector('#vid-sec-sel');
    if (courseSel && secSel) {
      courseSel.onchange = async () => {
        if (!courseSel.value) { secSel.disabled = true; return; }
        const detail = await api(`/api/courses/${courseSel.value}`);
        secSel.disabled = false;
        secSel.innerHTML = detail.sections.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
      };
    }

    const pubForm = container.querySelector('#publish-video-form');
    if (pubForm) {
      pubForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(pubForm);
        let videoBase64 = '';
        if (renderedBlob) {
          videoBase64 = await blobToBase64(renderedBlob);
        }
        try {
          const res = await api('/api/video/upload', {
            method: 'POST',
            body: {
              name: fd.get('name'),
              intro: `Slide-rendered lecture (${slides.length} slides)`,
              transcript: fd.get('transcript'),
              slides,
              duration_seconds: slides.length * 3,
              video_base64: videoBase64,
              mime_type: 'video/webm',
              courseid: Number(fd.get('courseid')),
              sectionId: Number(fd.get('sectionId'))
            }
          });
          toast('Video lecture published to course!', 'success');
          if (res.cmId) navigate(`#/activity/${res.cmId}`);
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
  };

  draw();
}

export function drawSlideFrame(ctx, W, H, slide, idx, total, progress = 1) {
  ctx.fillStyle = slide.bg || '#0f172a';
  ctx.fillRect(0, 0, W, H);

  // Decorative top accent bar
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#6366f1');
  grad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 10);

  // VYOM watermark badge
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(54, 48, 170, 34);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 16px Outfit, Segoe UI, sans-serif';
  ctx.fillText('VYOM STUDIO', 68, 70);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '600 16px Plus Jakarta Sans, Segoe UI, sans-serif';
  ctx.fillText(`Slide ${idx + 1} / ${total}`, W - 140, 70);

  // Subtitle
  ctx.fillStyle = '#93c5fd';
  ctx.font = '600 22px Plus Jakarta Sans, Segoe UI, sans-serif';
  ctx.fillText(slide.subtitle || '', 54, 145);

  // Title
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 44px Outfit, Segoe UI, sans-serif';
  wrapCanvasText(ctx, slide.title || '', 54, 210, W - 108, 52);

  // Body
  ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.font = '400 24px Plus Jakarta Sans, Segoe UI, sans-serif';
  wrapCanvasText(ctx, slide.body || '', 54, 325, W - 108, 36);

  // Progress bar at bottom
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(54, H - 38, W - 108, 6);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(54, H - 38, (W - 108) * Math.min(1, ((idx + progress) / total)), 6);
}

function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = String(text).split(/\s+/);
  let line = '';
  let curY = y;
  for (const w of words) {
    const test = (line + ' ' + w).trim();
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, curY);
      line = w;
      curY += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, curY);
}

function renderSlidesToWebm(canvas, slides, audioCtx, tracks, onProgress) {
  return new Promise((resolve, reject) => {
    const videoStream = canvas.captureStream(30);
    const audioDest = audioCtx.createMediaStreamDestination();
    const sched = scheduleTracksOnAudioGraph(audioCtx, tracks, audioDest, false);
    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks()
    ]);
    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(combinedStream, { mimeType: mime, videoBitsPerSecond: 2_000_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onerror = (e) => { sched.stop(); reject(e.error || new Error('MediaRecorder error')); };
    recorder.onstop = () => { sched.stop(); resolve(new Blob(chunks, { type: mime })); };

    const ctx = canvas.getContext('2d');
    const totalMs = sched.totalMs;
    const startTime = performance.now();
    recorder.start(200);

    const frameLoop = (now) => {
      const elapsed = now - startTime;
      if (elapsed >= totalMs) {
        recorder.stop();
        return;
      }
      let acc = 0;
      let slideIdx = slides.length - 1;
      let prog = 1;
      for (let i = 0; i < tracks.length; i++) {
        const dur = tracks[i].durationMs;
        if (elapsed < acc + dur) {
          slideIdx = i;
          prog = (elapsed - acc) / dur;
          break;
        }
        acc += dur;
      }
      const slideObj = { ...slides[slideIdx], body: tracks[slideIdx]?.spokenText || slides[slideIdx].body };
      drawSlideFrame(ctx, canvas.width, canvas.height, slideObj, slideIdx, slides.length, prog);
      onProgress(`Encoding synced slide ${slideIdx + 1}/${slides.length} (${Math.round((elapsed / totalMs) * 100)}%)...`);
      requestAnimationFrame(frameLoop);
    };
    requestAnimationFrame(frameLoop);
  });
}

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result));
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}
