import type { SubtitleCue } from './subtitle';

export function whisperChunksToCues(chunks: { text: string; timestamp: [number, number | null] }[], duration: number): SubtitleCue[] {
  return chunks.flatMap(({ text, timestamp: [start, end] }) => {
    const stop = Math.min(end ?? duration, duration);
    return Number.isFinite(start) && Number.isFinite(stop) && start >= 0 && stop > start && text.trim()
      ? [{ start, end: stop, text: text.trim() }] : [];
  }).sort((a, b) => a.start - b.start);
}

export function validateVideoCaptions(cues: SubtitleCue[]): boolean {
  return cues.length > 0 && cues.every(c => Number.isFinite(c.start) && Number.isFinite(c.end) && c.start >= 0 && c.end > c.start && c.text.trim().length > 0);
}

export interface CaptionSegment {
  start: number;
  end: number;
  contentStart: number;
  contentEnd: number;
}

/** One minute of captions per pass, with context on both sides of each seam. */
export function createCaptionSegments(duration: number): CaptionSegment[] {
  if (!Number.isFinite(duration) || duration <= 0) return [];
  const segments: CaptionSegment[] = [];
  for (let start = 0; start < duration; start += 60) {
    const end = Math.min(start + 60, duration);
    segments.push({ start: Math.max(0, start - 5), end: Math.min(duration, end + 5), contentStart: start, contentEnd: end });
  }
  return segments;
}

/** Assign overlapping context to just one segment and restore source timecodes. */
export function mapSegmentCaptions(chunks: Parameters<typeof whisperChunksToCues>[0], segment: CaptionSegment): SubtitleCue[] {
  return whisperChunksToCues(chunks, segment.end - segment.start)
    .map(cue => ({ ...cue, start: cue.start + segment.start, end: cue.end + segment.start }))
    .filter(cue => {
      const middle = (cue.start + cue.end) / 2;
      return middle >= segment.contentStart && middle < segment.contentEnd;
    });
}
