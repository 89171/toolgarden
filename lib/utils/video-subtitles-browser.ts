import { transcribeAudioFile } from './audio-browser';
import { extractAudioSegments } from './audio-segments-browser';
import { loadVideoElement, type DrawVideoOverlay } from './video-reencode-browser';
import { createCaptionSegments, mapSegmentCaptions } from './video-subtitles';
import type { SubtitleCue } from './subtitle';

export async function generateVideoCaptions(file: File, language: 'auto' | 'zh' | 'en', onProgress: (percent: number) => void): Promise<{ ok: true; cues: SubtitleCue[] } | { ok: false; code: 'limit' | 'empty' | 'error' }> {
  if (!file.size || file.size > 300 * 1024 * 1024) return { ok: false, code: 'limit' };
  try {
    const loaded = await loadVideoElement(file);
    const duration = loaded.video.duration;
    loaded.video.pause();
    loaded.video.removeAttribute('src');
    loaded.video.load();
    loaded.video.remove();
    URL.revokeObjectURL(loaded.url);
    const segments = createCaptionSegments(duration);
    if (!segments.length) return { ok: false, code: 'limit' };
    const cues: SubtitleCue[] = [];
    let processed = 0;
    onProgress(0);
    for await (const audio of extractAudioSegments(file, segments, p => onProgress(p.percent * .05))) {
      if (!audio.ok) return { ok: false, code: 'error' };
      const segment = segments[audio.index];
      const result = await transcribeAudioFile(audio.file, {
        language, model: 'Xenova/whisper-base',
        onProgress: p => onProgress(5 + 95 * (processed + (p.percent / 100) * (segment.contentEnd - segment.contentStart)) / duration),
      });
      if (!result.ok) return { ok: false, code: 'error' };
      cues.push(...mapSegmentCaptions(result.chunks ?? [], segment));
      processed = segment.contentEnd;
      onProgress(5 + 95 * processed / duration);
    }
    return cues.length ? { ok: true, cues } : { ok: false, code: 'empty' };
  } catch { return { ok: false, code: 'error' }; }
}

export function createCaptionOverlay(cues: SubtitleCue[]): DrawVideoOverlay {
  return (context, time) => {
    const active = cues.filter(c => time >= c.start && time < c.end);
    if (!active.length) return;
    const { width, height } = context.canvas;
    const fontSize = Math.max(12, Math.round(height * .045));
    context.save();
    context.font = `600 ${fontSize}px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    const lines: string[] = [];
    for (const cue of active) {
      for (const paragraph of cue.text.split('\n')) {
        let line = '';
        for (const char of paragraph) {
          if (line && context.measureText(line + char).width > width * .85) { lines.push(line); line = ''; }
          line += char;
        }
        if (line) lines.push(line);
      }
    }
    lines.forEach((line, i) => {
      const y = height * .92 - (lines.length - i - 1) * fontSize * 1.3;
      const measured = context.measureText(line).width;
      context.fillStyle = 'rgba(0,0,0,.75)';
      context.fillRect((width - measured) / 2 - 8, y - fontSize * 1.1, measured + 16, fontSize * 1.3);
      context.fillStyle = '#ffffff';
      context.fillText(line, width / 2, y);
    });
    context.restore();
  };
}
