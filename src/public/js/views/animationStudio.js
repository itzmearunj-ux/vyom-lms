import { api } from '../api.js';
import { store, navigate } from '../state.js';
import { esc, formatDateTime, toast } from '../components.js';
import { AUDIO_LANGUAGES, prepareSyncedAudioTracks, scheduleTracksOnAudioGraph } from '../audioSync.js';

const SAMPLE_SCRIPTS = {
  wildlife: `[Scene: The Lion of the Savannah]
Across the golden savannah, the lion protects its pride and balances the grassland ecosystem.

[Scene: Gentle Giants]
Nearby, a herd of elephants uses memory and teamwork to guide calves toward fresh water holes.

[Scene: Soaring Skyward]
High above the forest canopy, migratory birds navigate thousands of kilometers using magnetic cues.

[Scene: Beneath the Ocean Waves]
Below the surface, vibrant coral reefs shelter schools of fish in a delicate marine food web.`,
  dialogue: `[Scene: 1-on-1 Coaching Greeting]
Welcome to your executive strategy dialogue! Let us break down your client challenge together.

[Scene: Classroom Breakdown]
Inside the workshop classroom, we map every stakeholder goal clearly on the board.

[Scene: Quantified Growth]
Applying structured sprints raises customer retention by 35 percent within one quarter.`,
  consulting: `[Scene: The Advisory Challenge]
Every client brief starts messy, with overlapping symptoms and competing executive priorities.

[Scene: MECE Decomposition]
By breaking the problem into Mutually Exclusive, Collectively Exhaustive branches, consultants eliminate blind spots.

[Scene: Quantified Impact]
Focusing on the top 20 percent of margin drivers lifts operating ROI by 35 percent within two quarters.`,
  science: `[Scene: Space Exploration Launch]
Modern rockets ignite multi-stage propulsion to escape Earth's gravity and enter orbital trajectories.

[Scene: Circadian & Heart Health]
Meanwhile, healthy sleep and morning sunlight stabilize your heart rate variability and daily energy.`
};

export const THEMES = {
  executive_midnight: { bg1: '#111B35', bg2: '#243B65', accent: '#F2B84B', secondary: '#16B8A6', text: '#ffffff' },
  academic_sapphire: { bg1: '#071a3d', bg2: '#1e3a8a', accent: '#38bdf8', secondary: '#a78bfa', text: '#ffffff' },
  emerald_science: { bg1: '#042f2e', bg2: '#0f766e', accent: '#34d399', secondary: '#fde047', text: '#ffffff' },
  warm_editorial: { bg1: '#431407', bg2: '#9a3412', accent: '#fdba74', secondary: '#fde047', text: '#ffffff' },
  teal_innovation: { bg1: '#071E26', bg2: '#113A44', accent: '#16B8A6', secondary: '#F2B84B', text: '#ffffff' },
  champagne_editorial: { bg1: '#111B35', bg2: '#2B3A67', accent: '#F2B84B', secondary: '#16B8A6', text: '#ffffff' },
  violet_studio: { bg1: '#1e1b4b', bg2: '#4c1d95', accent: '#c084fc', secondary: '#34d399', text: '#ffffff' }
};

let previewRafId = null;
let activeAudioCleanup = null;

export async function renderAnimationStudioView(container) {
  if (previewRafId) {
    cancelAnimationFrame(previewRafId);
    previewRafId = null;
  }
  if (activeAudioCleanup) {
    activeAudioCleanup();
    activeAudioCleanup = null;
  }

  let title = 'Wildlife & Ecosystem Animated Story';
  let scriptText = SAMPLE_SCRIPTS.wildlife;
  let theme = 'executive_midnight';
  let audioLang = 'hi';
  let autoTranslate = true;
  let includeAmbient = true;
  let secPerScene = 4;
  let scenes = [];
  let renderedBlob = null;
  let renderedUrl = null;
  let isPlaying = false;
  let isRendering = false;
  let savedAnimations = [];
  let myCourses = [];

  const loadInitial = async () => {
    const [animRes, coursesRes] = await Promise.all([
      api('/api/animation').catch(() => ({ animations: [] })),
      api('/api/courses').catch(() => ({ courses: [] }))
    ]);
    savedAnimations = animRes.animations || [];
    myCourses = (coursesRes.courses || []).filter((c) => c.canEdit);

    if (scenes.length === 0) {
      const sb = await api('/api/animation/storyboard', {
        method: 'POST',
        body: { title, script_text: scriptText, sec_per_scene: secPerScene }
      }).catch(() => ({ scenes: [] }));
      scenes = sb.scenes || [];
    }
  };

  await loadInitial();

  const draw = () => {
    if (previewRafId) {
      cancelAnimationFrame(previewRafId);
      previewRafId = null;
    }
    if (activeAudioCleanup) {
      activeAudioCleanup();
      activeAudioCleanup = null;
    }
    const totalSec = scenes.reduce((a, s) => a + Number(s.duration_sec || 4), 0);

    container.innerHTML = `
      <div class="page-wrap">
        <div class="page-header">
          <div>
            <span class="chip chip-primary" style="margin-bottom:6px;">Dedicated Animation Pipeline · Synced Audio in 12 Languages</span>
            <h1 class="page-title">Script-to-Animation Video Studio</h1>
            <p class="page-subtitle">Write any script, pick characters, animals, nature, or science scenes, automatically synthesize &amp; sync voice audio in English or 11 Indian languages, and export a WebM video.</p>
          </div>
        </div>

        <div class="studio-grid">
          <div class="card card-body">
            <h3 style="margin:0 0 12px;">1. Script, Language &amp; Scene Storyboard</h3>

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
              <span style="font-size:0.8rem;color:var(--text-muted);align-self:center;">Sample Scripts:</span>
              <button class="chip" data-sample="wildlife" style="cursor:pointer;">🦁 Wildlife &amp; Animals</button>
              <button class="chip" data-sample="dialogue" style="cursor:pointer;">🗣️ Coaching Dialogue</button>
              <button class="chip" data-sample="consulting" style="cursor:pointer;">📊 Consulting Case</button>
              <button class="chip" data-sample="science" style="cursor:pointer;">🚀 Space &amp; Health</button>
            </div>

            <div class="form-group">
              <label class="form-label">Animation Title</label>
              <input class="input" id="anim-title" value="${esc(title)}" required />
            </div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
              <div class="form-group">
                <label class="form-label">Audio Voice Language (Auto-Synced)</label>
                <select class="select" id="anim-lang">
                  ${AUDIO_LANGUAGES.map((l) => `
                    <option value="${esc(l.code)}" ${audioLang === l.code ? 'selected' : ''}>${esc(l.label)}</option>
                  `).join('')}
                </select>
              </div>
              <div class="form-group">
                <label class="form-label">Visual Theme</label>
                <select class="select" id="anim-theme">
                  <option value="executive_midnight" ${theme === 'executive_midnight' ? 'selected' : ''}>Midnight Indigo + Teal</option>
                  <option value="academic_sapphire" ${theme === 'academic_sapphire' ? 'selected' : ''}>Academic Sapphire</option>
                  <option value="emerald_science" ${theme === 'emerald_science' ? 'selected' : ''}>Emerald Nature</option>
                  <option value="warm_editorial" ${theme === 'warm_editorial' ? 'selected' : ''}>Warm Editorial</option>
                </select>
              </div>
            </div>

            <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:center;margin-bottom:12px;">
              <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
                <input type="checkbox" id="anim-autotrans" ${autoTranslate ? 'checked' : ''} />
                Auto-translate script to selected audio language
              </label>
              <label style="display:flex;align-items:center;gap:6px;font-size:0.84rem;cursor:pointer;">
                <input type="checkbox" id="anim-ambient" ${includeAmbient ? 'checked' : ''} />
                Soft ambient background pad
              </label>
            </div>

            <div class="form-group">
              <label class="form-label">Animation Script (Separate scenes by blank lines or <code>[Scene: Title]</code>)</label>
              <textarea class="textarea" id="anim-script" style="min-height:155px;">${esc(scriptText)}</textarea>
            </div>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:18px;">
              <button class="btn btn-primary" id="parse-script-btn">⚡ Generate Animated Storyboard</button>
              <button class="btn btn-secondary" id="ai-script-btn">✨ Expand with Claude AI</button>
            </div>

            <h4 style="margin:0 0 10px;">Storyboard Scenes (${scenes.length} scenes · ~${totalSec}s base)</h4>
            <div style="display:flex;flex-direction:column;gap:8px;max-height:290px;overflow-y:auto;">
              ${scenes.map((sc, idx) => `
                <div style="border:1px solid var(--border);border-radius:8px;padding:10px;background:var(--surface-subtle);">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">
                    <strong>Scene ${idx + 1}: ${esc(sc.title)}</strong>
                    <select class="select" data-scene-type="${idx}" style="width:225px;padding:4px 8px;font-size:0.78rem;">
                      <optgroup label="Characters &amp; People">
                        <option value="character_explainer" ${sc.visual_type === 'character_explainer' ? 'selected' : ''}>Character Explainer (Tutor)</option>
                        <option value="two_characters_dialogue" ${sc.visual_type === 'two_characters_dialogue' ? 'selected' : ''}>Two Characters Dialogue</option>
                        <option value="classroom_scene" ${sc.visual_type === 'classroom_scene' ? 'selected' : ''}>Classroom &amp; Chalkboard</option>
                      </optgroup>
                      <optgroup label="Animals &amp; Nature">
                        <option value="animal_lion" ${sc.visual_type === 'animal_lion' ? 'selected' : ''}>Animal: Animated Lion</option>
                        <option value="animal_elephant" ${sc.visual_type === 'animal_elephant' ? 'selected' : ''}>Animal: Animated Elephant</option>
                        <option value="animal_bird_flight" ${sc.visual_type === 'animal_bird_flight' ? 'selected' : ''}>Animal: Flying Birds &amp; Sky</option>
                        <option value="animal_ocean_fish" ${sc.visual_type === 'animal_ocean_fish' ? 'selected' : ''}>Animal: Ocean Fish &amp; Reef</option>
                        <option value="nature_forest" ${sc.visual_type === 'nature_forest' ? 'selected' : ''}>Nature: Blooming Forest</option>
                      </optgroup>
                      <optgroup label="Science, Business &amp; Diagrams">
                        <option value="space_rocket" ${sc.visual_type === 'space_rocket' ? 'selected' : ''}>Space Rocket &amp; Planets</option>
                        <option value="medical_heart" ${sc.visual_type === 'medical_heart' ? 'selected' : ''}>Medical &amp; Heartbeat Monitor</option>
                        <option value="orbital_diagram" ${sc.visual_type === 'orbital_diagram' ? 'selected' : ''}>Orbital Concept Diagram</option>
                        <option value="process_timeline" ${sc.visual_type === 'process_timeline' ? 'selected' : ''}>Process Timeline</option>
                        <option value="bar_chart_flow" ${sc.visual_type === 'bar_chart_flow' ? 'selected' : ''}>Animated Bar Chart</option>
                        <option value="kinetic_typography" ${sc.visual_type === 'kinetic_typography' ? 'selected' : ''}>Kinetic Typography</option>
                      </optgroup>
                    </select>
                  </div>
                  <div style="font-size:0.82rem;color:var(--text-muted);">${esc(sc.narration)}</div>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="card card-body">
            <h3 style="margin:0 0 12px;">2. Synced Audio + Animation Stage</h3>
            <canvas id="anim-canvas" width="960" height="540" style="width:100%;border-radius:12px;background:#111B35;display:block;margin-bottom:12px;"></canvas>

            <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
              <button class="btn btn-secondary" id="play-anim-btn">${isPlaying ? '⏹ Stop Preview' : '▶ Play Preview with Synced Voice'}</button>
              <button class="btn btn-primary" id="render-anim-btn" ${isRendering ? 'disabled' : ''}>
                ${isRendering ? 'Rendering Video + Audio...' : '🎬 Render Video with Synced Audio (.webm)'}
              </button>
            </div>

            <div id="anim-status" style="font-size:0.85rem;color:var(--text-muted);margin-bottom:12px;">
              ${renderedUrl ? 'Animation video with synced voice audio rendered! Watch or download below.' : 'Audio is automatically synthesized in your selected language and synced 1:1 to each scene.'}
            </div>

            ${renderedUrl ? `
              <video src="${renderedUrl}" controls style="width:100%;border-radius:10px;margin-bottom:10px;"></video>
              <div style="margin-bottom:16px;">
                <a class="btn btn-secondary btn-sm" href="${renderedUrl}" download="vyom-animation-${esc(audioLang)}.webm">⬇ Download Animation (.webm)</a>
              </div>
            ` : ''}

            ${store.user ? `
              <form id="save-anim-form" style="border-top:1px solid var(--border);padding-top:14px;">
                <h4 style="margin:0 0 10px;">3. Save &amp; Publish Animation</h4>
                ${myCourses.length > 0 ? `
                  <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px;">
                    <div>
                      <label class="form-label">Attach to Course (Optional)</label>
                      <select class="select" name="courseid" id="anim-course-sel">
                        <option value="">Animation Library Only</option>
                        ${myCourses.map((c) => `<option value="${c.id}">${esc(c.shortname)}: ${esc(c.fullname)}</option>`).join('')}
                      </select>
                    </div>
                    <div>
                      <label class="form-label">Target Topic</label>
                      <select class="select" name="sectionId" id="anim-sec-sel" disabled>
                        <option value="">Select course first</option>
                      </select>
                    </div>
                  </div>
                ` : ''}
                <button class="btn btn-success" type="submit" style="width:100%;">Save Animation to Library${myCourses.length > 0 ? ' / Course' : ''}</button>
              </form>
            ` : `<a class="btn btn-primary" href="#/login" style="width:100%;">Sign In to Save &amp; Publish Animation</a>`}
          </div>
        </div>

        <div class="card card-body" style="margin-top:24px;">
          <h3 style="margin:0 0 12px;">Saved Script Animations (${savedAnimations.length})</h3>
          ${savedAnimations.length === 0 ? `<p style="color:var(--text-muted);margin:0;">No saved animations yet. Render and save your first script animation above!</p>` : `
            <div class="course-grid">
              ${savedAnimations.map((a) => `
                <article style="border:1px solid var(--border);border-radius:10px;padding:14px;background:#fff;">
                  <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                    <span class="chip chip-primary">${a.storyboard.length} scenes · ${a.duration_seconds}s</span>
                    <span style="font-size:0.76rem;color:var(--text-muted);">${formatDateTime(a.created_at)}</span>
                  </div>
                  <h4 style="margin:0 0 6px;">${esc(a.title)}</h4>
                  <p style="font-size:0.82rem;color:var(--text-muted);margin:0 0 10px;">By ${esc(a.firstname)} ${esc(a.lastname)}${a.course_shortname ? ` · ${esc(a.course_shortname)}` : ''}</p>
                  ${a.video_url ? `<video src="${esc(a.video_url)}" controls style="width:100%;border-radius:8px;margin-bottom:10px;"></video>` : ''}
                  <button class="btn btn-secondary btn-sm" data-load-anim="${a.id}">Load Script into Studio</button>
                </article>
              `).join('')}
            </div>
          `}
        </div>
      </div>
    `;

    const canvas = container.querySelector('#anim-canvas');
    const ctx = canvas.getContext('2d');
    if (scenes.length > 0) {
      renderAnimatedSceneFrame(ctx, canvas.width, canvas.height, scenes[0], 0.65, THEMES[theme]);
    }

    container.querySelector('#anim-title').oninput = (e) => { title = e.target.value; };
    container.querySelector('#anim-lang').onchange = (e) => { audioLang = e.target.value; };
    container.querySelector('#anim-autotrans').onchange = (e) => { autoTranslate = e.target.checked; };
    container.querySelector('#anim-ambient').onchange = (e) => { includeAmbient = e.target.checked; };
    container.querySelector('#anim-theme').onchange = (e) => {
      theme = e.target.value;
      if (scenes.length > 0) renderAnimatedSceneFrame(ctx, canvas.width, canvas.height, scenes[0], 0.65, THEMES[theme]);
    };
    container.querySelector('#anim-script').oninput = (e) => { scriptText = e.target.value; };

    container.querySelectorAll('[data-sample]').forEach((btn) => {
      btn.onclick = async () => {
        scriptText = SAMPLE_SCRIPTS[btn.dataset.sample];
        title = btn.textContent.replace(/^[^\w]+/, '') + ' Explainer';
        const sb = await api('/api/animation/storyboard', {
          method: 'POST',
          body: { title, script_text: scriptText, sec_per_scene: secPerScene }
        });
        scenes = sb.scenes;
        draw();
      };
    });

    const runStoryboard = async (useAi) => {
      try {
        const sb = await api('/api/animation/storyboard', {
          method: 'POST',
          body: { title, script_text: scriptText, sec_per_scene: secPerScene, use_ai: useAi }
        });
        scenes = sb.scenes;
        toast(sb.source === 'claude_ai' ? 'Storyboard expanded with Claude AI!' : `Parsed ${scenes.length} animated scenes!`, 'success');
        draw();
      } catch (err) {
        toast(err.message, 'error');
      }
    };
    container.querySelector('#parse-script-btn').onclick = () => runStoryboard(false);
    container.querySelector('#ai-script-btn').onclick = () => runStoryboard(true);

    container.querySelectorAll('[data-scene-type]').forEach((sel) => {
      sel.onchange = () => {
        const idx = Number(sel.dataset.sceneType);
        scenes[idx].visual_type = sel.value;
        renderAnimatedSceneFrame(ctx, canvas.width, canvas.height, scenes[idx], 0.65, THEMES[theme]);
      };
    });

    // Live Preview with Synced Voice Audio
    container.querySelector('#play-anim-btn').onclick = async () => {
      if (isPlaying) {
        isPlaying = false;
        if (previewRafId) cancelAnimationFrame(previewRafId);
        if (activeAudioCleanup) activeAudioCleanup();
        draw();
        return;
      }
      if (scenes.length === 0) return;

      const playBtn = container.querySelector('#play-anim-btn');
      const statusEl = container.querySelector('#anim-status');
      playBtn.disabled = true;
      playBtn.textContent = 'Preparing Voice Audio...';

      try {
        const { audioCtx, tracks } = await prepareSyncedAudioTracks(
          scenes.map((s) => ({ text: s.narration, fallbackSec: s.duration_sec })),
          audioLang,
          autoTranslate,
          (msg) => { if (statusEl) statusEl.textContent = msg; }
        );

        const syncedScenes = scenes.map((sc, idx) => ({
          ...sc,
          spoken_text: tracks[idx].spokenText || sc.narration,
          duration_ms: tracks[idx].durationMs
        }));

        const sched = scheduleTracksOnAudioGraph(audioCtx, tracks, audioCtx.destination, includeAmbient);
        activeAudioCleanup = () => {
          sched.stop();
          audioCtx.close().catch(() => {});
        };

        isPlaying = true;
        playBtn.disabled = false;
        playBtn.textContent = '⏹ Stop Preview';
        if (statusEl) statusEl.textContent = `Playing synced ${audioLang.toUpperCase()} audio + animation (${Math.round(sched.totalMs / 1000)}s)...`;

        const start = performance.now();
        const stepFrame = (now) => {
          if (!isPlaying || !document.body.contains(canvas)) return;
          const elapsed = now - start;
          if (elapsed >= sched.totalMs) {
            isPlaying = false;
            if (activeAudioCleanup) activeAudioCleanup();
            activeAudioCleanup = null;
            playBtn.textContent = '▶ Play Preview with Synced Voice';
            return;
          }
          const { scene, progress } = resolveSceneAtTimeMs(syncedScenes, elapsed);
          renderAnimatedSceneFrame(ctx, canvas.width, canvas.height, scene, progress, THEMES[theme]);
          previewRafId = requestAnimationFrame(stepFrame);
        };
        previewRafId = requestAnimationFrame(stepFrame);
      } catch (err) {
        playBtn.disabled = false;
        playBtn.textContent = '▶ Play Preview with Synced Voice';
        toast(`Preview error: ${err.message}`, 'error');
      }
    };

    // Render Combined Video + Synced Multilingual Audio (.webm)
    container.querySelector('#render-anim-btn').onclick = async () => {
      if (scenes.length === 0) { toast('Generate a storyboard first.', 'info'); return; }
      if (typeof MediaRecorder === 'undefined' || !canvas.captureStream) {
        toast('Your browser does not support Canvas MediaRecorder.', 'error');
        return;
      }
      isPlaying = false;
      isRendering = true;
      const btn = container.querySelector('#render-anim-btn');
      const statusEl = container.querySelector('#anim-status');
      btn.disabled = true;
      btn.textContent = 'Generating Voice & Rendering...';

      try {
        const { audioCtx, tracks } = await prepareSyncedAudioTracks(
          scenes.map((s) => ({ text: s.narration, fallbackSec: s.duration_sec })),
          audioLang,
          autoTranslate,
          (msg) => { if (statusEl) statusEl.textContent = msg; }
        );

        const syncedScenes = scenes.map((sc, idx) => ({
          ...sc,
          spoken_text: tracks[idx].spokenText || sc.narration,
          duration_ms: tracks[idx].durationMs,
          duration_sec: Math.round(tracks[idx].durationMs / 1000)
        }));
        scenes = syncedScenes;

        renderedBlob = await encodeSyncedAnimationToWebm(
          canvas,
          syncedScenes,
          THEMES[theme],
          audioCtx,
          tracks,
          includeAmbient,
          (pct) => { if (statusEl) statusEl.textContent = `Rendering synced audio + 30fps animation: ${pct}%`; }
        );
        await audioCtx.close().catch(() => {});

        if (renderedUrl) URL.revokeObjectURL(renderedUrl);
        renderedUrl = URL.createObjectURL(renderedBlob);
        toast(`Rendered video with synced ${audioLang.toUpperCase()} audio!`, 'success');
      } catch (err) {
        toast(`Render error: ${err.message}`, 'error');
      } finally {
        isRendering = false;
        draw();
      }
    };

    const courseSel = container.querySelector('#anim-course-sel');
    const secSel = container.querySelector('#anim-sec-sel');
    if (courseSel && secSel) {
      courseSel.onchange = async () => {
        if (!courseSel.value) { secSel.disabled = true; return; }
        const detail = await api(`/api/courses/${courseSel.value}`);
        secSel.disabled = false;
        secSel.innerHTML = detail.sections.map((s) => `<option value="${s.id}">${esc(s.name)}</option>`).join('');
      };
    }

    const saveForm = container.querySelector('#save-anim-form');
    if (saveForm) {
      saveForm.onsubmit = async (e) => {
        e.preventDefault();
        const fd = new FormData(saveForm);
        const videoBase64 = renderedBlob ? await blobToDataUrl(renderedBlob) : '';
        const durSec = scenes.reduce((a, s) => a + Number(s.duration_sec || 4), 0);
        try {
          const res = await api('/api/animation/save', {
            method: 'POST',
            body: {
              title,
              script_text: scriptText,
              storyboard: scenes,
              theme,
              duration_seconds: durSec,
              video_base64: videoBase64,
              courseid: fd.get('courseid') ? Number(fd.get('courseid')) : null,
              sectionId: fd.get('sectionId') ? Number(fd.get('sectionId')) : null
            }
          });
          toast('Animation saved & published!', 'success');
          if (res.cmId) {
            navigate(`#/activity/${res.cmId}`);
            return;
          }
          await loadInitial();
          draw();
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }

    container.querySelectorAll('[data-load-anim]').forEach((b) => {
      b.onclick = () => {
        const found = savedAnimations.find((a) => a.id === Number(b.dataset.loadAnim));
        if (!found) return;
        title = found.title;
        scriptText = found.script_text;
        scenes = found.storyboard;
        theme = found.theme || 'executive_midnight';
        renderedUrl = found.video_url || null;
        renderedBlob = null;
        draw();
      };
    });
  };

  draw();
}

function resolveSceneAtTimeMs(scenes, elapsedMs) {
  let acc = 0;
  for (const sc of scenes) {
    const dur = sc.duration_ms || (sc.duration_sec || 4) * 1000;
    if (elapsedMs < acc + dur) {
      return { scene: sc, progress: Math.min(1, (elapsedMs - acc) / dur) };
    }
    acc += dur;
  }
  return { scene: scenes[scenes.length - 1], progress: 1 };
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - Math.max(0, Math.min(1, t)), 3);
}

export function renderAnimatedSceneFrame(ctx, W, H, scene, p, pal) {
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  // Subtle architectural grid
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx < W; gx += 60) {
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, H); ctx.stroke();
  }

  // Header & Scene Title
  const titleAlpha = easeOutCubic(Math.min(1, p * 4));
  ctx.save();
  ctx.globalAlpha = titleAlpha;
  ctx.fillStyle = pal.accent;
  ctx.font = 'bold 14px Space Grotesk, Sora, sans-serif';
  ctx.fillText(`VYOM ANIMATION · SCENE ${scene.index + 1}`, 56, 48);
  ctx.fillStyle = pal.text;
  ctx.font = '800 32px Sora, sans-serif';
  ctx.fillText(scene.title, 56, 88);
  ctx.restore();

  const keywords = scene.keywords || ['Concept', 'Story', 'Mastery'];
  const type = scene.visual_type || 'character_explainer';

  if (type === 'animal_lion') {
    drawLionScene(ctx, W, H, p, pal);
  } else if (type === 'animal_elephant') {
    drawElephantScene(ctx, W, H, p, pal);
  } else if (type === 'animal_bird_flight') {
    drawBirdsScene(ctx, W, H, p, pal);
  } else if (type === 'animal_ocean_fish') {
    drawOceanFishScene(ctx, W, H, p, pal);
  } else if (type === 'nature_forest') {
    drawNatureForestScene(ctx, W, H, p, pal);
  } else if (type === 'two_characters_dialogue') {
    drawTwoCharactersDialogue(ctx, W, H, p, pal, keywords);
  } else if (type === 'classroom_scene') {
    drawClassroomScene(ctx, W, H, p, pal, keywords);
  } else if (type === 'space_rocket') {
    drawSpaceRocketScene(ctx, W, H, p, pal);
  } else if (type === 'medical_heart') {
    drawMedicalHeartScene(ctx, W, H, p, pal);
  } else if (type === 'orbital_diagram') {
    drawOrbitalScene(ctx, W, H, p, pal, keywords);
  } else if (type === 'bar_chart_flow') {
    drawBarChartScene(ctx, W, H, p, pal, keywords);
  } else if (type === 'process_timeline') {
    drawTimelineScene(ctx, W, H, p, pal, keywords);
  } else if (type === 'kinetic_typography') {
    const scale = 0.86 + 0.14 * easeOutCubic(Math.min(1, p * 2));
    ctx.save();
    ctx.translate(W / 2, H * 0.48);
    ctx.scale(scale, scale);
    ctx.fillStyle = pal.accent;
    ctx.font = '800 48px Sora, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(keywords.join('  •  '), 0, 0);
    ctx.restore();
    ctx.textAlign = 'left';
  } else {
    drawTutorExplainerScene(ctx, W, H, p, pal, keywords);
  }

  // Synced Bottom Subtitles (shows translated/spoken text if generated)
  const captionText = scene.spoken_text || scene.narration || '';
  ctx.fillStyle = 'rgba(11, 18, 36, 0.84)';
  ctx.fillRect(42, H - 114, W - 84, 78);
  const words = String(captionText).split(/\s+/);
  const visibleCount = Math.max(1, Math.ceil(words.length * Math.min(1, p * 1.08)));
  const snippet = words.slice(0, visibleCount).join(' ');

  ctx.fillStyle = '#F4F7FB';
  ctx.font = '500 19px "DM Sans", "Segoe UI", sans-serif';
  wrapText(ctx, snippet, 64, H - 82, W - 128, 27);

  ctx.fillStyle = pal.accent;
  ctx.fillRect(42, H - 36, (W - 84) * p, 4);
}

// --- Rich Animated Scene Drawers (Characters, Animals, Nature, Science, Data) ---

function drawPerson(ctx, cx, cy, p, shirtColor, accentColor, flipMouthPhase = 0) {
  const bob = Math.sin(p * Math.PI * 4 + flipMouthPhase) * 4;
  // Body
  ctx.fillStyle = shirtColor;
  ctx.beginPath(); ctx.arc(cx, cy + 56 + bob, 44, Math.PI, 0); ctx.fill();
  // Head
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath(); ctx.arc(cx, cy - 8 + bob, 32, 0, Math.PI * 2); ctx.fill();
  // Eyes (periodic blink)
  const blink = (p * 5) % 1 > 0.93 ? 1 : 4;
  ctx.fillStyle = '#111B35';
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 12 + bob, 3.5, blink, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + 10, cy - 12 + bob, 3.5, blink, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lip-synced talking mouth
  const mouthOpen = 2 + Math.abs(Math.sin(p * Math.PI * 14 + flipMouthPhase)) * 6;
  ctx.fillStyle = '#7C2D12';
  ctx.beginPath(); ctx.ellipse(cx, cy + 4 + bob, 8, mouthOpen, 0, 0, Math.PI * 2); ctx.fill();
  // Audio voice ring
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy + bob, 50 + Math.sin(p * Math.PI * 10) * 6, 0, Math.PI * 2); ctx.stroke();
}

function drawTutorExplainerScene(ctx, W, H, p, pal, keywords) {
  drawPerson(ctx, 230, 260, p, pal.secondary, pal.accent, 0);
  keywords.forEach((kw, i) => {
    const rev = easeOutCubic(Math.max(0, Math.min(1, p * 2.4 - i * 0.3)));
    ctx.save();
    ctx.globalAlpha = rev;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(390, 165 + i * 62, 460, 46);
    ctx.fillStyle = pal.accent;
    ctx.fillRect(390, 165 + i * 62, 8, 46);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px "DM Sans", sans-serif';
    ctx.fillText(kw, 418, 195 + i * 62);
    ctx.restore();
  });
}

function drawTwoCharactersDialogue(ctx, W, H, p, pal, keywords) {
  drawPerson(ctx, 250, 275, p, pal.secondary, pal.accent, 0);
  drawPerson(ctx, W - 250, 275, p, '#635BDA', pal.secondary, 1.8);
  // Alternating speech bubbles
  const leftActive = Math.sin(p * Math.PI * 3) >= 0;
  ctx.fillStyle = leftActive ? pal.accent : 'rgba(255,255,255,0.18)';
  ctx.fillRect(160, 128, 250, 44);
  ctx.fillStyle = leftActive ? '#111B35' : '#fff';
  ctx.font = 'bold 16px "DM Sans", sans-serif';
  ctx.fillText(keywords[0] || 'Question & Goal', 180, 155);

  ctx.fillStyle = !leftActive ? pal.secondary : 'rgba(255,255,255,0.18)';
  ctx.fillRect(W - 410, 128, 250, 44);
  ctx.fillStyle = !leftActive ? '#062E2B' : '#fff';
  ctx.fillText(keywords[1] || 'Guided Solution', W - 390, 155);
}

function drawClassroomScene(ctx, W, H, p, pal, keywords) {
  // Chalkboard
  ctx.fillStyle = '#064E3B';
  ctx.fillRect(260, 120, 560, 210);
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 6;
  ctx.strokeRect(260, 120, 560, 210);
  keywords.forEach((kw, i) => {
    const rev = easeOutCubic(Math.max(0, Math.min(1, p * 2.5 - i * 0.35)));
    ctx.save();
    ctx.globalAlpha = rev;
    ctx.fillStyle = '#ECFDF5';
    ctx.font = '600 22px "DM Sans", sans-serif';
    ctx.fillText(`• ${kw}`, 295, 175 + i * 48);
    ctx.restore();
  });
  drawPerson(ctx, 165, 285, p, pal.secondary, pal.accent, 0);
}

function drawLionScene(ctx, W, H, p, pal) {
  // Savannah Sun & Horizon
  ctx.fillStyle = 'rgba(242, 184, 75, 0.25)';
  ctx.beginPath(); ctx.arc(W * 0.78, 170, 55 + Math.sin(p * 6) * 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1E293B';
  ctx.fillRect(42, 345, W - 84, 45);

  const lx = 340 + p * 220;
  const ly = 285 + Math.abs(Math.sin(p * Math.PI * 6)) * -6;
  // Tail swish
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(lx - 70, ly);
  ctx.quadraticCurveTo(lx - 115, ly - 35 + Math.sin(p * 12) * 18, lx - 105, ly - 55);
  ctx.stroke();
  // Lion body & legs
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(lx - 70, ly - 15, 110, 56);
  const legSwing = Math.sin(p * Math.PI * 8) * 10;
  ctx.fillRect(lx - 60 + legSwing, ly + 35, 16, 36);
  ctx.fillRect(lx + 10 - legSwing, ly + 35, 16, 36);
  // Golden Mane
  ctx.fillStyle = '#B45309';
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI * 2) / 10 + Math.sin(p * 6) * 0.08;
    ctx.beginPath(); ctx.arc(lx + 52 + Math.cos(a) * 32, ly - 15 + Math.sin(a) * 32, 16, 0, Math.PI * 2); ctx.fill();
  }
  // Lion Face
  ctx.fillStyle = '#FBBF24';
  ctx.beginPath(); ctx.arc(lx + 52, ly - 15, 28, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#111B35';
  ctx.beginPath(); ctx.arc(lx + 44, ly - 22, 3.5, 0, Math.PI * 2); ctx.arc(lx + 62, ly - 22, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7C2D12';
  ctx.beginPath(); ctx.arc(lx + 54, ly - 10, 6, 0, Math.PI * 2); ctx.fill();
}

function drawElephantScene(ctx, W, H, p, pal) {
  const ex = 300 + p * 210;
  const ey = 275 + Math.sin(p * Math.PI * 6) * 4;
  // Body
  ctx.fillStyle = '#94A3B8';
  ctx.beginPath(); ctx.ellipse(ex, ey, 76, 52, 0, 0, Math.PI * 2); ctx.fill();
  // Legs
  const step = Math.sin(p * Math.PI * 6) * 8;
  ctx.fillRect(ex - 54 + step, ey + 34, 22, 42);
  ctx.fillRect(ex + 22 - step, ey + 34, 22, 42);
  // Head & Flapping Ear
  ctx.beginPath(); ctx.arc(ex + 74, ey - 18, 36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath(); ctx.ellipse(ex + 46, ey - 20, 22 + Math.sin(p * 10) * 5, 30, -0.2, 0, Math.PI * 2); ctx.fill();
  // Swinging Trunk
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ex + 102, ey - 10);
  ctx.quadraticCurveTo(ex + 132, ey + 15, ex + 115 + Math.sin(p * 10) * 14, ey + 42);
  ctx.stroke();
  // Eye & Tusk
  ctx.fillStyle = '#111B35';
  ctx.beginPath(); ctx.arc(ex + 86, ey - 26, 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#FFFBEB';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(ex + 96, ey + 4); ctx.quadraticCurveTo(ex + 124, ey + 10, ex + 132, ey - 4); ctx.stroke();
}

function drawBirdsScene(ctx, W, H, p, pal) {
  // Drifting clouds
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  [0, 1, 2].forEach((c) => {
    const cx = ((200 + c * 280 - p * 120) % (W + 100));
    ctx.beginPath(); ctx.ellipse(cx, 150 + c * 42, 70, 22, 0, 0, Math.PI * 2); ctx.fill();
  });
  // Animated flapping birds
  [0, 1, 2, 3].forEach((b) => {
    const bx = 140 + b * 170 + p * 220;
    const by = 180 + (b % 2) * 55 + Math.sin(p * 10 + b) * 16;
    const flap = Math.sin(p * Math.PI * 12 + b) * 18;
    ctx.strokeStyle = b === 0 ? pal.accent : '#E2E8F0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(bx - 28, by - flap);
    ctx.quadraticCurveTo(bx - 10, by - 8, bx, by);
    ctx.quadraticCurveTo(bx + 10, by - 8, bx + 28, by - flap);
    ctx.stroke();
  });
}

function drawOceanFishScene(ctx, W, H, p, pal) {
  // Water waves
  ctx.fillStyle = 'rgba(22, 184, 166, 0.14)';
  ctx.fillRect(42, 125, W - 84, 270);
  // Swimming Fish
  [0, 1, 2].forEach((f) => {
    const fx = 160 + f * 220 + p * 260;
    const fy = 200 + f * 58 + Math.sin(p * 10 + f * 2) * 14;
    const colors = ['#F2B84B', '#16B8A6', '#F18478'];
    ctx.fillStyle = colors[f];
    ctx.beginPath(); ctx.ellipse(fx, fy, 38, 20, 0, 0, Math.PI * 2); ctx.fill();
    // Tail fin
    const tailWag = Math.sin(p * 16 + f) * 6;
    ctx.beginPath();
    ctx.moveTo(fx - 34, fy);
    ctx.lineTo(fx - 56, fy - 16 + tailWag);
    ctx.lineTo(fx - 56, fy + 16 + tailWag);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#111B35';
    ctx.beginPath(); ctx.arc(fx + 20, fy - 5, 3.5, 0, Math.PI * 2); ctx.fill();
    // Bubbles
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(fx + 44, fy - 18 - (p * 50) % 45, 5, 0, Math.PI * 2); ctx.stroke();
  });
}

function drawNatureForestScene(ctx, W, H, p, pal) {
  // Trunk & Swaying Canopy
  ctx.fillStyle = '#78350F';
  ctx.fillRect(W * 0.48, 240, 34, 140);
  const sway = Math.sin(p * Math.PI * 4) * 8;
  ctx.fillStyle = '#10B981';
  ctx.beginPath(); ctx.arc(W * 0.5 + sway, 210, 74, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#34D399';
  ctx.beginPath(); ctx.arc(W * 0.44 + sway, 235, 52, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.56 + sway, 235, 52, 0, Math.PI * 2); ctx.fill();
  // Fluttering Butterflies
  [0, 1].forEach((i) => {
    const bx = 240 + i * 420 + Math.cos(p * 6 + i) * 45;
    const by = 180 + Math.sin(p * 8 + i) * 28;
    const wing = 10 + Math.abs(Math.sin(p * 18)) * 10;
    ctx.fillStyle = i === 0 ? pal.accent : '#F18478';
    ctx.beginPath(); ctx.ellipse(bx - 8, by, wing, 8, -0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(bx + 8, by, wing, 8, 0.3, 0, Math.PI * 2); ctx.fill();
  });
}

function drawSpaceRocketScene(ctx, W, H, p, pal) {
  // Twinkling stars & Ringed Planet
  ctx.fillStyle = '#fff';
  for (let i = 0; i < 18; i++) {
    ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(p * 8 + i));
    ctx.fillRect((i * 97) % W, 110 + (i * 53) % 240, 3, 3);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#635BDA';
  ctx.beginPath(); ctx.arc(W * 0.75, 200, 46, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.ellipse(W * 0.75, 200, 82, 18, -0.25, 0, Math.PI * 2); ctx.stroke();

  // Launching Rocket
  const rx = 260 + p * 260;
  const ry = 340 - p * 165;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.rotate(0.75);
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath(); ctx.moveTo(-10, 36); ctx.lineTo(0, 68 + Math.sin(p * 30) * 10); ctx.lineTo(10, 36); ctx.fill();
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(-14, -22, 28, 58);
  ctx.fillStyle = pal.secondary;
  ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(0, -48); ctx.lineTo(14, -22); ctx.fill();
  ctx.restore();
}

function drawMedicalHeartScene(ctx, W, H, p, pal) {
  const beat = 1 + 0.14 * Math.pow(Math.abs(Math.sin(p * Math.PI * 5)), 4);
  ctx.save();
  ctx.translate(250, 260);
  ctx.scale(beat, beat);
  ctx.fillStyle = '#F18478';
  ctx.beginPath();
  ctx.arc(-22, -16, 26, 0, Math.PI * 2);
  ctx.arc(22, -16, 26, 0, Math.PI * 2);
  ctx.moveTo(-46, -6);
  ctx.lineTo(0, 48);
  ctx.lineTo(46, -6);
  ctx.fill();
  ctx.restore();

  // Live sweeping ECG waveform
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 4;
  ctx.beginPath();
  const maxX = 400 + easeOutCubic(p) * 440;
  for (let x = 400; x <= maxX; x += 4) {
    const phase = (x - 400) % 110;
    let y = 260;
    if (phase > 36 && phase < 46) y -= 22;
    else if (phase >= 46 && phase < 56) y -= 70;
    else if (phase >= 56 && phase < 66) y += 30;
    if (x === 400) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function drawOrbitalScene(ctx, W, H, p, pal, keywords) {
  const cx = W * 0.5;
  const cy = H * 0.49;
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, 108, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.arc(cx, cy, 22 + 4 * Math.sin(p * Math.PI * 4), 0, Math.PI * 2); ctx.fill();

  keywords.forEach((kw, i) => {
    const ang = p * Math.PI * 2 + (i * Math.PI * 2) / keywords.length;
    const nx = cx + Math.cos(ang) * 108;
    const ny = cy + Math.sin(ang) * 108;
    ctx.strokeStyle = pal.secondary;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.fillStyle = '#111B35';
    ctx.beginPath(); ctx.arc(nx, ny, 38, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.accent;
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(kw.slice(0, 11), nx, ny + 5);
  });
  ctx.textAlign = 'left';
}

function drawBarChartScene(ctx, W, H, p, pal, keywords) {
  const baseX = 185;
  const baseY = 365;
  const vals = [0.45, 0.72, 0.94];
  const barRise = easeOutCubic(Math.min(1, p * 1.8));
  keywords.forEach((kw, i) => {
    const bh = vals[i % 3] * 170 * barRise;
    const bx = baseX + i * 210;
    ctx.fillStyle = i === 2 ? pal.accent : pal.secondary;
    ctx.fillRect(bx, baseY - bh, 110, bh);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px "DM Sans", sans-serif';
    ctx.fillText(kw, bx, baseY + 26);
    ctx.fillText(`${Math.round(vals[i % 3] * 100 * barRise)}%`, bx + 32, baseY - bh - 12);
  });
}

function drawTimelineScene(ctx, W, H, p, pal, keywords) {
  const y = 260;
  const lineProg = easeOutCubic(Math.min(1, p * 1.5));
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 6;
  ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(W - 150, y); ctx.stroke();
  ctx.strokeStyle = pal.accent;
  ctx.beginPath(); ctx.moveTo(150, y); ctx.lineTo(150 + (W - 300) * lineProg, y); ctx.stroke();
  keywords.forEach((kw, i) => {
    const x = 150 + i * ((W - 300) / Math.max(1, keywords.length - 1));
    const active = lineProg >= i / Math.max(1, keywords.length - 1);
    ctx.fillStyle = active ? pal.accent : '#334155';
    ctx.beginPath(); ctx.arc(x, y, active ? 24 : 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${i + 1}. ${kw}`, x, y + 52);
  });
  ctx.textAlign = 'left';
}

function wrapText(ctx, text, x, y, maxW, lh) {
  const words = String(text).split(/\s+/);
  let line = '';
  let cy = y;
  let rows = 0;
  for (const w of words) {
    const test = (line + ' ' + w).trim();
    if (ctx.measureText(test).width > maxW && line) {
      ctx.fillText(line, x, cy);
      line = w;
      cy += lh;
      rows++;
      if (rows >= 2) break;
    } else {
      line = test;
    }
  }
  if (line && rows < 2) ctx.fillText(line, x, cy);
}

function encodeSyncedAnimationToWebm(canvas, syncedScenes, themePal, audioCtx, tracks, includeAmbient, onPct) {
  return new Promise((resolve, reject) => {
    const videoStream = canvas.captureStream(30);
    const audioDest = audioCtx.createMediaStreamDestination();
    const sched = scheduleTracksOnAudioGraph(audioCtx, tracks, audioDest, includeAmbient);

    const combinedStream = new MediaStream([
      ...videoStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks()
    ]);

    const mime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
      ? 'video/webm;codecs=vp9,opus'
      : 'video/webm';
    const recorder = new MediaRecorder(combinedStream, { mimeType: mime, videoBitsPerSecond: 2_400_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data.size > 0) chunks.push(e.data); };
    recorder.onerror = (e) => { sched.stop(); reject(e.error || new Error('MediaRecorder error')); };
    recorder.onstop = () => { sched.stop(); resolve(new Blob(chunks, { type: mime })); };

    const ctx = canvas.getContext('2d');
    const totalMs = sched.totalMs;
    const start = performance.now();
    recorder.start(200);

    const loop = (now) => {
      const elapsed = now - start;
      if (elapsed >= totalMs) {
        recorder.stop();
        return;
      }
      const { scene, progress } = resolveSceneAtTimeMs(syncedScenes, elapsed);
      renderAnimatedSceneFrame(ctx, canvas.width, canvas.height, scene, progress, themePal);
      onPct(Math.min(99, Math.round((elapsed / totalMs) * 100)));
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}
