import { describe, expect, it } from 'vitest';
import { getVideoWatermarkPlacement, type VideoWatermarkSettings } from '../lib/utils/video-add-watermark';

const frame = { width: 320, height: 180 };
const stamp = { width: 80, height: 20 };
const settings: VideoWatermarkSettings = {
  position: { x: 0.5, y: 0.5 }, mode: 'bounce', speed: 0.5, size: 0.1, opacity: 1, rotation: 0,
};

describe('video watermark placement', () => {
  it('reflects one axis at a time when the outer edge reaches the frame', () => {
    const nearEdge = { ...settings, position: { x: 0.75, y: 0.5 } };
    const horizontalHitAt = 60 / (frame.height * settings.speed * 0.8);
    const before = getVideoWatermarkPlacement(frame, stamp, nearEdge, horizontalHitAt - 0.1);
    const hit = getVideoWatermarkPlacement(frame, stamp, nearEdge, horizontalHitAt);
    const after = getVideoWatermarkPlacement(frame, stamp, nearEdge, horizontalHitAt + 0.1);
    expect(hit.x + stamp.width / 2).toBeCloseTo(frame.width);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeGreaterThan(hit.y);
  });

  it('keeps an oversized, rotated watermark inside a portrait frame at any playback time', () => {
    const portrait = { width: 180, height: 320 };
    const longStamp = { width: 4000, height: 120 };
    const rotated = { ...settings, rotation: 37, position: { x: 1, y: 1 } };
    for (const time of [0, 0.1, 10, 88.41, 299]) {
      const { x, y, scale, angle } = getVideoWatermarkPlacement(portrait, longStamp, rotated, time);
      const halfWidth = scale * (longStamp.width * Math.cos(angle) + longStamp.height * Math.sin(angle)) / 2;
      const halfHeight = scale * (longStamp.width * Math.sin(angle) + longStamp.height * Math.cos(angle)) / 2;
      expect(x - halfWidth).toBeGreaterThanOrEqual(-1e-8);
      expect(x + halfWidth).toBeLessThanOrEqual(portrait.width + 1e-8);
      expect(y - halfHeight).toBeGreaterThanOrEqual(-1e-8);
      expect(y + halfHeight).toBeLessThanOrEqual(portrait.height + 1e-8);
    }
  });

  it('preserves a fixed corner position when seeking', () => {
    const fixed = { ...settings, mode: 'fixed' as const, position: { x: 1, y: 0 } };
    const start = getVideoWatermarkPlacement(frame, stamp, fixed, 0);
    expect(start.x + stamp.width / 2).toBeCloseTo(frame.width - frame.height * 0.03);
    expect(start.y - stamp.height / 2).toBeCloseTo(frame.height * 0.03);
    expect(getVideoWatermarkPlacement(frame, stamp, fixed, 60)).toEqual(start);
  });
});
