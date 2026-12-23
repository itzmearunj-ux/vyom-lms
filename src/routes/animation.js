'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const config = require('../config');
const { withTransaction } = require('../db/connection');
const { canEditCourse } = require('../lib/auth');
const { addVideoActivity } = require('../lib/courseBuilder');
const { readJsonBody, sendJson, sendError } = require('../lib/http');

const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English (Global)', native: 'English' },
  { code: 'hi', label: 'Hindi', native: 'हिन्दी' },
  { code: 'ta', label: 'Tamil', native: 'தமிழ்' },
  { code: 'te', label: 'Telugu', native: 'తెలుగు' },
  { code: 'kn', label: 'Kannada', native: 'ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam', native: 'മലയാളം' },
  { code: 'mr', label: 'Marathi', native: 'मराठी' },
  { code: 'bn', label: 'Bengali', native: 'বাংলা' },
  { code: 'gu', label: 'Gujarati', native: 'ગુજરાતી' },
  { code: 'pa', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  { code: 'ur', label: 'Urdu', native: 'اردو' },
  { code: 'ne', label: 'Nepali', native: 'नेपाली' }
];

const VALID_VISUAL_TYPES = [
  'character_explainer',
  'two_characters_dialogue',
  'animal_lion',
  'animal_elephant',
  'animal_bird_flight',
  'animal_ocean_fish',
  'nature_forest',
  'classroom_scene',
  'space_rocket',
  'medical_heart',
  'orbital_diagram',
  'process_timeline',
  'bar_chart_flow',
  'kinetic_typography'
];

function inferVisualType(text, idx) {
  const lower = text.toLowerCase();
  if (/(lion|tiger|savannah|wildlife|roar|jungle king)/.test(lower)) return 'animal_lion';
  if (/(elephant|tusker|trunk|herd|safari)/.test(lower)) return 'animal_elephant';
  if (/(bird|eagle|sparrow|wing|fly|flight|sky|feather)/.test(lower)) return 'animal_bird_flight';
  if (/(fish|ocean|sea|marine|whale|dolphin|swim|coral|aquatic)/.test(lower)) return 'animal_ocean_fish';
  if (/(forest|tree|plant|nature|leaf|garden|climate|botan)/.test(lower)) return 'nature_forest';
  if (/(dialogue|conversation|interview|1-on-1|ask|reply|two people|meeting)/.test(lower)) return 'two_characters_dialogue';
  if (/(classroom|school|chalkboard|professor|lecture|blackboard|campus)/.test(lower)) return 'classroom_scene';
  if (/(rocket|space|planet|orbit|astronaut|mars|galaxy|launch)/.test(lower)) return 'space_rocket';
  if (/(heart|pulse|medical|clinic|health|sleep|circadian|glucose|blood|ecg)/.test(lower)) return 'medical_heart';
  if (/(growth|percent|%|metric|chart|revenue|score|bar|increase|roi|data)/.test(lower)) return 'bar_chart_flow';
  if (/(step|process|phase|timeline|workflow|stage|first|next|finally)/.test(lower)) return 'process_timeline';
  if (/(orbit|connect|network|system|ecosystem|cycle|node|hub)/.test(lower)) return 'orbital_diagram';
  if (/(explain|coach|mentor|tutor|story|hello|welcome|client|patient|student)/.test(lower)) return 'character_explainer';
  return VALID_VISUAL_TYPES[idx % VALID_VISUAL_TYPES.length];
}

function splitTextForTts(text, maxLen = 170) {
  const cleaned = String(text || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  const chunks = [];
  let remaining = cleaned;
  while (remaining.length > maxLen) {
    let splitIdx = remaining.lastIndexOf(' ', maxLen);
    if (splitIdx < 40) splitIdx = maxLen;
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function translateTextIfNeeded(text, targetLang) {
  if (!targetLang || targetLang === 'en') return text;
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const r = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!r.ok) return text;
    const data = await r.json();
    const translated = Array.isArray(data?.[0]) ? data[0].map((seg) => seg[0] || '').join('') : '';
    return translated.trim() || text;
  } catch {
    return text;
  }
}

async function synthesizeSpeechToFile(text, langCode) {
  const chunks = splitTextForTts(text, 170);
  if (chunks.length === 0) return null;

  const hash = crypto.createHash('sha1').update(`${langCode}:${text}`).digest('hex').slice(0, 16);
  const filename = `tts-${langCode}-${hash}.mp3`;
  const destPath = path.join(config.MEDIA_DIR, filename);
  if (fs.existsSync(destPath) && fs.statSync(destPath).size > 200) {
    return `/media/${filename}`;
  }

  fs.mkdirSync(config.MEDIA_DIR, { recursive: true });
  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(chunk)}&tl=${encodeURIComponent(langCode)}&client=tw-ob`;
    const resp = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
      signal: AbortSignal.timeout(8000)
    });
    if (!resp.ok) {
      throw new Error(`TTS provider returned ${resp.status} for language ${langCode}`);
    }
    const ab = await resp.arrayBuffer();
    buffers.push(Buffer.from(ab));
  }

  const combined = Buffer.concat(buffers);
  fs.writeFileSync(destPath, combined);
  return `/media/${filename}`;
}

function extractKeywords(text) {
  const stop = new Set(['the', 'and', 'for', 'that', 'with', 'this', 'from', 'your', 'into', 'have', 'will', 'about', 'they', 'what', 'when', 'where', 'which']);
  const words = String(text || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w.toLowerCase()));
  const unique = [];
  for (const w of words) {
    const cap = w.charAt(0).toUpperCase() + w.slice(1);
    if (!unique.includes(cap)) unique.push(cap);
    if (unique.length >= 3) break;
  }
  return unique.length > 0 ? unique : ['Insight', 'Practice', 'Mastery'];
}

function parseScriptDeterministically(scriptText, secPerScene = 4) {
  const cleaned = String(scriptText || '').trim();
  if (!cleaned) return [];

  // Split by explicit [Scene ...] markers, blank lines, or sentences/lines
  let blocks = cleaned.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
  if (blocks.length === 1) {
    const lines = cleaned.split(/\n+/).map((l) => l.trim()).filter(Boolean);
    if (lines.length > 1) {
      blocks = lines;
    } else {
      const sentences = cleaned.match(/[^.!?]+[.!?]+/g) || [cleaned];
      blocks = sentences.map((s) => s.trim()).filter(Boolean);
    }
  }

  return blocks.slice(0, 12).map((block, idx) => {
    let title = `Scene ${idx + 1}`;
    let narration = block;

    const sceneTag = block.match(/^\[(?:scene|title)\s*:?\s*([^\]]+)\]\s*([\s\S]*)$/i);
    if (sceneTag) {
      title = sceneTag[1].trim();
      narration = sceneTag[2].trim() || title;
    } else {
      const colonLine = block.match(/^([^:\n]{3,42}):\s+([\s\S]+)$/);
      if (colonLine) {
        title = colonLine[1].trim();
        narration = colonLine[2].trim();
      } else {
        const firstWords = narration.split(/\s+/).slice(0, 5).join(' ');
        title = firstWords.length > 34 ? `${firstWords.slice(0, 32)}...` : firstWords;
      }
    }

    return {
      index: idx,
      title,
      narration,
      visual_type: inferVisualType(`${title} ${narration}`, idx),
      keywords: extractKeywords(`${title} ${narration}`),
      duration_sec: Math.max(2, Math.min(12, Number(secPerScene) || 4))
    };
  });
}

async function expandWithClaudeIfConfigured(db, user, { title, scriptText, secPerScene }) {
  const settings = user
    ? db.prepare('SELECT anthropic_api_key, claude_model FROM mdl_marketing_settings WHERE userid = ?').get(user.id)
    : null;
  const apiKey = settings?.anthropic_api_key || config.ANTHROPIC_API_KEY;
  if (!apiKey) return null;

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
        max_tokens: 900,
        system: `Convert the provided educational script into a JSON array of 3 to 8 animated storyboard scenes. Each item must have: title, narration, visual_type (one of: ${VALID_VISUAL_TYPES.join(', ')}), keywords (array of 3 short labels), duration_sec.`,
        messages: [{
          role: 'user',
          content: `Title: ${title}\nDefault seconds per scene: ${secPerScene}\nScript:\n${scriptText}\n\nReturn ONLY a JSON array.`
        }]
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!resp.ok) return null;
    const data = await resp.json().catch(() => ({}));
    const raw = (data.content || []).map((c) => c.text || '').join('\n').trim();
    const arrMatch = raw.match(/\[[\s\S]*\]/);
    if (!arrMatch) return null;
    const parsed = JSON.parse(arrMatch[0]);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed.map((s, idx) => ({
      index: idx,
      title: String(s.title || `Scene ${idx + 1}`),
      narration: String(s.narration || ''),
      visual_type: VALID_VISUAL_TYPES.includes(s.visual_type)
        ? s.visual_type
        : inferVisualType(String(s.narration || ''), idx),
      keywords: Array.isArray(s.keywords) && s.keywords.length > 0 ? s.keywords.slice(0, 3).map(String) : ['Concept', 'Visual', 'Action'],
      duration_sec: Math.max(2, Math.min(12, Number(s.duration_sec || secPerScene)))
    }));
  } catch {
    return null;
  }
}

async function handleAnimationRoutes(req, res, pathname, { db, user }) {
  if (!pathname.startsWith('/api/animation')) return false;

  if (req.method === 'GET' && pathname === '/api/animation/languages') {
    return sendJson(res, 200, { languages: SUPPORTED_LANGUAGES, visualTypes: VALID_VISUAL_TYPES });
  }

  if (req.method === 'POST' && pathname === '/api/animation/tts') {
    const body = await readJsonBody(req);
    const rawText = String(body.text || '').trim();
    const lang = SUPPORTED_LANGUAGES.some((l) => l.code === body.lang) ? body.lang : 'en';
    const autoTranslate = body.translate !== false;

    if (!rawText) return sendError(res, 400, 'Narration text is required for TTS audio.');

    const spokenText = autoTranslate ? await translateTextIfNeeded(rawText, lang) : rawText;
    try {
      const audioUrl = await synthesizeSpeechToFile(spokenText, lang);
      return sendJson(res, 200, { audio_url: audioUrl, spoken_text: spokenText, lang });
    } catch (err) {
      return sendError(res, 502, err.message);
    }
  }

  if (req.method === 'GET' && pathname === '/api/animation') {
    const animations = db.prepare(`
      SELECT a.*, u.firstname, u.lastname, c.shortname AS course_shortname, c.fullname AS course_fullname
      FROM mdl_animations a
      JOIN mdl_user u ON u.id = a.userid
      LEFT JOIN mdl_course c ON c.id = a.courseid
      ORDER BY a.created_at DESC
      LIMIT 30
    `).all().map((a) => ({
      ...a,
      storyboard: JSON.parse(a.storyboard_json || '[]')
    }));
    return sendJson(res, 200, { animations });
  }

  if (req.method === 'POST' && pathname === '/api/animation/storyboard') {
    const body = await readJsonBody(req);
    const title = String(body.title || 'Animated Explainer Video').trim();
    const scriptText = String(body.script_text || '').trim();
    const secPerScene = Number(body.sec_per_scene || 4);
    const useAi = Boolean(body.use_ai);

    if (!scriptText) {
      return sendError(res, 400, 'Please enter a script to generate animation scenes.');
    }

    let scenes = null;
    let source = 'script_parser';
    if (useAi) {
      scenes = await expandWithClaudeIfConfigured(db, user, { title, scriptText, secPerScene });
      if (scenes) source = 'claude_ai';
    }
    if (!scenes) {
      scenes = parseScriptDeterministically(scriptText, secPerScene);
    }

    const totalDuration = scenes.reduce((acc, s) => acc + s.duration_sec, 0);
    return sendJson(res, 200, { scenes, totalDuration, source });
  }

  if (req.method === 'POST' && pathname === '/api/animation/save') {
    if (!user) return sendError(res, 401, 'Please sign in to save and publish animation videos.');
    const body = await readJsonBody(req, 30 * 1024 * 1024);
    const title = String(body.title || 'Animated Video').trim();
    const scriptText = String(body.script_text || '').trim();
    const storyboard = Array.isArray(body.storyboard) ? body.storyboard : [];
    const theme = String(body.theme || 'executive_midnight').trim();
    const courseId = body.courseid ? Number(body.courseid) : null;
    const sectionId = body.sectionId ? Number(body.sectionId) : null;
    const durationSeconds = Math.max(2, Number(body.duration_seconds || storyboard.reduce((a, s) => a + (s.duration_sec || 4), 0) || 12));

    if (!scriptText || storyboard.length === 0) {
      return sendError(res, 400, 'Script and storyboard scenes are required.');
    }
    if (courseId && !canEditCourse(db, user, courseId)) {
      return sendError(res, 403, 'You can only publish animations to courses you own or teach.');
    }

    let videoUrl = String(body.video_url || '').trim();
    const base64Data = String(body.video_base64 || '');
    if (base64Data) {
      const cleaned = base64Data.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(cleaned, 'base64');
      fs.mkdirSync(config.MEDIA_DIR, { recursive: true });
      const filename = `anim-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.webm`;
      fs.writeFileSync(path.join(config.MEDIA_DIR, filename), buf);
      videoUrl = `/media/${filename}`;
    }

    const now = Date.now();
    const saved = withTransaction(db, () => {
      const ins = db.prepare(`
        INSERT INTO mdl_animations (userid, courseid, title, script_text, storyboard_json, theme, video_url, duration_seconds, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(user.id, courseId, title, scriptText, JSON.stringify(storyboard), theme, videoUrl, durationSeconds, now);

      const animationId = Number(ins.lastInsertRowid);
      let cmId = null;

      if (courseId && sectionId) {
        const maxOrder = db.prepare('SELECT COALESCE(MAX(sortorder), 0) AS m FROM mdl_course_modules WHERE section = ?').get(sectionId);
        const slides = storyboard.map((sc) => ({
          title: sc.title,
          subtitle: `Animated Scene · ${sc.visual_type.replace(/_/g, ' ')}`,
          body: sc.narration,
          bg: theme === 'warm_editorial' ? '#7c2d12' : theme === 'academic_sapphire' ? '#1e3a8a' : '#0f172a'
        }));
        const added = addVideoActivity(db, {
          course: courseId,
          sectionId,
          name: `Animated Lecture: ${title}`,
          intro: `Script-generated ${storyboard.length}-scene animation (${durationSeconds}s).`,
          video_url: videoUrl,
          video_source: 'rendered',
          slides,
          transcript: scriptText,
          duration_seconds: durationSeconds,
          sortorder: Number(maxOrder.m) + 1
        });
        cmId = added.cmId;
      }

      return { animationId, videoUrl, cmId };
    });

    return sendJson(res, 201, { ok: true, ...saved });
  }

  return false;
}

module.exports = {
  handleAnimationRoutes
};
