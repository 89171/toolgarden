import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ load: vi.fn(), extract: vi.fn(), transcribe: vi.fn(), cleanup: vi.fn() }));
vi.mock('../lib/utils/audio-browser', () => ({ transcribeAudioFile: mocks.transcribe }));
vi.mock('../lib/utils/audio-segments-browser', () => ({ extractAudioSegments: mocks.extract }));
vi.mock('../lib/utils/video-reencode-browser', () => ({ loadVideoElement: mocks.load }));
import { generateVideoCaptions } from '../lib/utils/video-subtitles-browser';

describe('video caption pipeline', () => {
  const video = { duration: 10, pause: vi.fn(), removeAttribute: vi.fn(), load: vi.fn(), remove: vi.fn() };
  const file = new File(['video'], 'clip.mp4', { type: 'video/mp4' });
  beforeEach(() => {
    vi.clearAllMocks();
    video.duration = 10;
    mocks.load.mockResolvedValue({ video, url: 'blob:preview' });
    mocks.extract.mockImplementation(async function* (_file, segments) {
      try {
        for (let index = 0; index < segments.length; index++) {
          yield { ok: true, index, file: new File(['audio'], 'speech.wav', { type: 'audio/wav' }) };
        }
      } finally { mocks.cleanup(); }
    });
    mocks.transcribe.mockResolvedValue({ ok: true, text: 'Hello', chunks: [{ text: 'Hello', timestamp: [1, 3] }] });
  });
  it('extracts speech segments and retains real Whisper timing', async () => {
    const result = await generateVideoCaptions(file, 'zh', vi.fn());
    expect(result).toEqual({ ok: true, cues: [{ start: 1, end: 3, text: 'Hello' }] });
    expect(mocks.extract).toHaveBeenCalledWith(file, [{ start: 0, end: 10, contentStart: 0, contentEnd: 10 }], expect.any(Function));
    expect(mocks.transcribe).toHaveBeenCalledWith(expect.any(File), expect.objectContaining({ language: 'zh', model: 'Xenova/whisper-base' }));
    expect(video.remove).toHaveBeenCalled();
  });
  it('processes videos over five minutes sequentially with absolute timecodes', async () => {
    video.duration = 361;
    mocks.transcribe.mockImplementation(async () => {
      expect(mocks.transcribe.mock.calls.length).toBeLessThanOrEqual(7);
      return { ok: true, chunks: [{ text: 'Hello', timestamp: [5, 5.5] }] };
    });
    const progress = vi.fn();
    const result = await generateVideoCaptions(file, 'auto', progress);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.cues.at(-1)).toEqual({ start: 360, end: 360.5, text: 'Hello' });
    expect(mocks.transcribe).toHaveBeenCalledTimes(7);
    expect(progress).toHaveBeenLastCalledWith(100);
    expect(mocks.cleanup).toHaveBeenCalledOnce();
  });
  it('does not invent timing when the model has no segments', async () => {
    mocks.transcribe.mockResolvedValue({ ok: true, text: 'untimed' });
    expect(await generateVideoCaptions(file, 'auto', vi.fn())).toEqual({ ok: false, code: 'empty' });
  });
  it('cleans extraction up and stops after a transcription failure', async () => {
    video.duration = 361;
    mocks.transcribe.mockResolvedValue({ ok: false, code: 'model_failed' });
    expect(await generateVideoCaptions(file, 'en', vi.fn())).toEqual({ ok: false, code: 'error' });
    expect(mocks.transcribe).toHaveBeenCalledTimes(1);
    expect(mocks.cleanup).toHaveBeenCalledOnce();
  });
  it('returns a recoverable error for a missing audio track', async () => {
    mocks.extract.mockImplementation(async function* () { yield { ok: false }; });
    expect(await generateVideoCaptions(file, 'en', vi.fn())).toEqual({ ok: false, code: 'error' });
    expect(mocks.transcribe).not.toHaveBeenCalled();
  });
});
