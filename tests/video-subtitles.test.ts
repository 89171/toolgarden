import { describe, expect, it } from 'vitest';
import { formatSrtTime, formatVttTime } from '../lib/utils/subtitle';
import { createCaptionSegments, mapSegmentCaptions, whisperChunksToCues, validateVideoCaptions } from '../lib/utils/video-subtitles';

describe('Whisper video captions', () => {
  it('covers a long clip with bounded context and a short final segment', () => {
    const segments = createCaptionSegments(361);
    expect(segments).toHaveLength(7);
    expect(segments[0]).toEqual({ start: 0, end: 65, contentStart: 0, contentEnd: 60 });
    expect(segments.at(-1)).toEqual({ start: 355, end: 361, contentStart: 360, contentEnd: 361 });
    expect(segments.every(s => s.end - s.start <= 70)).toBe(true);
    expect(createCaptionSegments(Infinity)).toEqual([]);
  });
  it('retains overlapping boundary speech only in its owning segment', () => {
    const [first, second] = createCaptionSegments(120);
    expect(mapSegmentCaptions([{ text: 'boundary', timestamp: [59, 61] }], first)).toEqual([]);
    expect(mapSegmentCaptions([{ text: 'boundary', timestamp: [4, 6] }], second)).toEqual([{ start: 59, end: 61, text: 'boundary' }]);
  });
  it('carries rounded timestamps into the next minute', () => {
    expect(formatSrtTime(59.9998)).toBe('00:01:00,000');
    expect(formatVttTime(3599.9998)).toBe('01:00:00.000');
  });
  it('uses clip duration for an open final timestamp and removes invalid segments', () => {
    expect(whisperChunksToCues([
      { text: ' hello ', timestamp: [1, 3] },
      { text: 'final', timestamp: [4, null] },
      { text: 'outside', timestamp: [12, null] },
      { text: ' ', timestamp: [0, 1] },
      { text: 'invalid', timestamp: [-1, 2] },
    ], 10)).toEqual([{ start: 1, end: 3, text: 'hello' }, { start: 4, end: 10, text: 'final' }]);
  });
  it('rejects invalid user timing and blank captions', () => {
    expect(validateVideoCaptions([{ start: 2, end: 1, text: 'x' }])).toBe(false);
    expect(validateVideoCaptions([{ start: NaN, end: 3, text: 'x' }])).toBe(false);
    expect(validateVideoCaptions([{ start: 0, end: 1, text: ' ' }])).toBe(false);
    expect(validateVideoCaptions([{ start: 0, end: 1, text: 'Hello' }])).toBe(true);
  });
});
