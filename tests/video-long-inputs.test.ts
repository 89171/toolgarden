import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ load: vi.fn(), seek: vi.fn(), codec: vi.fn() }));
vi.mock('../lib/utils/video-reencode-browser', () => ({
  loadVideoElement: mocks.load, seekVideoTo: mocks.seek, pickVideoCodec: mocks.codec,
}));
import { extractFramesFromVideo } from '../lib/utils/video-frames-browser';
import { mergeVideosToMp4 } from '../lib/utils/video-merge-browser';

describe('long video inputs', () => {
  const cleanup = vi.fn();
  const file = new File(['video'], 'long.mp4', { type: 'video/mp4' });
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.load.mockImplementation(async () => ({
      duration: 1200, width: 640, height: 360, url: 'blob:long',
      video: { pause: vi.fn(), removeAttribute: vi.fn(), remove: cleanup },
    }));
    vi.stubGlobal('VideoEncoder', class {});
    vi.stubGlobal('HTMLVideoElement', class {});
    vi.stubGlobal('document', { createElement: vi.fn(() => ({
      getContext: () => ({ drawImage: vi.fn() }),
      toBlob: (callback: (blob: Blob) => void) => callback(new Blob([new Uint8Array(128)])),
    })) });
  });
  afterEach(() => vi.unstubAllGlobals());
  it('extracts a requested frame beyond five minutes', async () => {
    const result = await extractFramesFromVideo(file, { times: [1100], format: 'png' });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.frames[0].timeSeconds).toBe(1100);
    expect(mocks.seek).toHaveBeenCalledWith(expect.anything(), 1100);
    expect(cleanup).toHaveBeenCalledOnce();
  });
  it('loads all long merge inputs and reaches codec setup beyond fifteen minutes total', async () => {
    // Stop deliberately at codec detection so this remains a browser-independent regression.
    mocks.codec.mockResolvedValue(null);
    const result = await mergeVideosToMp4([file, file], { quality: 'high' });
    expect(mocks.load).toHaveBeenCalledTimes(2);
    expect(mocks.codec).toHaveBeenCalledOnce();
    expect(result).toEqual({ ok: false, code: 'unsupported_browser', detail: 'no H.264 encoder' });
    expect(cleanup).toHaveBeenCalledTimes(2);
  });
});
