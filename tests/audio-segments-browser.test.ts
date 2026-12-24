import { beforeEach, describe, expect, it, vi } from 'vitest';
const ffmpeg = vi.hoisted(() => ({ writeFile: vi.fn(), exec: vi.fn(), readFile: vi.fn(), deleteFile: vi.fn() }));
vi.mock('../lib/utils/audio-browser', () => ({ loadFfmpeg: vi.fn(async () => ffmpeg) }));
vi.mock('@ffmpeg/util', () => ({ fetchFile: vi.fn(async () => new Uint8Array([1])) }));
import { extractAudioSegments } from '../lib/utils/audio-segments-browser';

describe('bounded audio extraction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ffmpeg.exec.mockResolvedValue(0);
    ffmpeg.readFile.mockResolvedValue(new Uint8Array([1, 2]));
    ffmpeg.deleteFile.mockResolvedValue(undefined);
  });
  it('loads the source once, seeks per segment and releases each WAV before yielding', async () => {
    let count = 0;
    for await (const result of extractAudioSegments(new File(['v'], 'source.mp4'), [{ start: 0, end: 65 }, { start: 55, end: 120 }])) {
      expect(result.ok).toBe(true);
      count++;
      // The next segment cannot start until the consumer completes recognition.
      expect(ffmpeg.exec).toHaveBeenCalledTimes(count);
      expect(ffmpeg.deleteFile).toHaveBeenCalledTimes(count);
    }
    expect(count).toBe(2);
    expect(ffmpeg.writeFile).toHaveBeenCalledTimes(1);
    expect(ffmpeg.exec.mock.calls[1][0]).toEqual(expect.arrayContaining(['-ss', '55', '-t', '65', '-ar', '16000', '-ac', '1']));
    expect(ffmpeg.deleteFile).toHaveBeenCalledTimes(4);
  });
  it('releases the source when the consumer stops early', async () => {
    for await (const result of extractAudioSegments(new File(['v'], 'source.mp4'), [{ start: 0, end: 60 }, { start: 60, end: 120 }])) {
      expect(result.ok).toBe(true);
      break;
    }
    expect(ffmpeg.exec).toHaveBeenCalledTimes(1);
    expect(ffmpeg.deleteFile).toHaveBeenCalledTimes(3);
  });
  it('returns extraction failures and cleans up virtual files', async () => {
    ffmpeg.exec.mockResolvedValue(1);
    const results = [];
    for await (const result of extractAudioSegments(new File(['v'], 'source.mp4'), [{ start: 0, end: 60 }])) results.push(result);
    expect(results).toEqual([{ ok: false }]);
    expect(ffmpeg.deleteFile).toHaveBeenCalledTimes(2);
  });
});
