import { api } from './api.js';

export const AUDIO_LANGUAGES = [
  { code: 'en', label: 'English (Global)' },
  { code: 'hi', label: 'Hindi — हिन्दी' },
  { code: 'ta', label: 'Tamil — தமிழ்' },
  { code: 'te', label: 'Telugu — తెలుగు' },
  { code: 'kn', label: 'Kannada — ಕನ್ನಡ' },
  { code: 'ml', label: 'Malayalam — മലയാളം' },
  { code: 'mr', label: 'Marathi — मराठी' },
  { code: 'bn', label: 'Bengali — বাংলা' },
  { code: 'gu', label: 'Gujarati — ગુજરાતી' },
  { code: 'pa', label: 'Punjabi — ਪੰਜਾਬੀ' },
  { code: 'ur', label: 'Urdu — اردو' },
  { code: 'ne', label: 'Nepali — नेपाली' }
];

/**
 * Generates real TTS audio tracks for each scene/slide, decodes them via Web Audio API,
 * and returns exact synced durations so animations & captions match speech 1:1.
 */
export async function prepareSyncedAudioTracks(items, langCode, autoTranslate = true, onStatus = () => {}) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  const tracks = [];
  for (let i = 0; i < items.length; i++) {
    const text = String(items[i].text || '').trim();
    onStatus(`Generating ${langCode.toUpperCase()} voice audio for scene ${i + 1}/${items.length}...`);
    if (!text) {
      tracks.push({ audioBuffer: null, spokenText: '', durationMs: (items[i].fallbackSec || 4) * 1000, audioUrl: '' });
      continue;
    }

    try {
      const ttsRes = await api('/api/animation/tts', {
        method: 'POST',
        body: { text, lang: langCode, translate: autoTranslate }
      });
      const audioResp = await fetch(ttsRes.audio_url);
      if (!audioResp.ok) throw new Error('Audio fetch failed');
      const arrBuf = await audioResp.arrayBuffer();
      const audioBuffer = await audioCtx.decodeAudioData(arrBuf);
      const durationMs = Math.max(2400, Math.round(audioBuffer.duration * 1000) + 450);
      tracks.push({
        audioBuffer,
        spokenText: ttsRes.spoken_text || text,
        durationMs,
        audioUrl: ttsRes.audio_url
      });
    } catch {
      tracks.push({
        audioBuffer: null,
        spokenText: text,
        durationMs: (items[i].fallbackSec || 4) * 1000,
        audioUrl: ''
      });
    }
  }

  return { audioCtx, tracks };
}

/**
 * Schedules decoded voice AudioBuffers onto a Web Audio target node (speakers or MediaStreamDestination)
 * with optional gentle ambient background pad.
 */
export function scheduleTracksOnAudioGraph(audioCtx, tracks, destinationNode, includeAmbient = true) {
  const sources = [];
  let cursorSec = 0.05;
  const totalSec = tracks.reduce((acc, t) => acc + t.durationMs / 1000, 0);

  for (const t of tracks) {
    if (t.audioBuffer) {
      const src = audioCtx.createBufferSource();
      src.buffer = t.audioBuffer;
      const voiceGain = audioCtx.createGain();
      voiceGain.gain.value = 1.0;
      src.connect(voiceGain);
      voiceGain.connect(destinationNode);
      src.start(audioCtx.currentTime + cursorSec);
      sources.push(src);
    }
    cursorSec += t.durationMs / 1000;
  }

  if (includeAmbient && totalSec > 0.5) {
    const osc = audioCtx.createOscillator();
    const padGain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 220;
    padGain.gain.value = 0.025;
    osc.connect(padGain);
    padGain.connect(destinationNode);
    osc.start(audioCtx.currentTime);
    osc.stop(audioCtx.currentTime + totalSec + 0.2);
    sources.push(osc);
  }

  return {
    totalMs: Math.round(totalSec * 1000),
    stop: () => {
      for (const s of sources) {
        try { s.stop(); } catch {}
      }
    }
  };
}
