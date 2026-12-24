import type { WatermarkAnchor } from './image-watermark';

interface Size { width: number; height: number }

export const VIDEO_WATERMARK_POSITIONS = [
  'top-left', 'top-center', 'top-right',
  'middle-left', 'middle-center', 'middle-right',
  'bottom-left', 'bottom-center', 'bottom-right',
] as const satisfies readonly Exclude<WatermarkAnchor, 'custom'>[];

export interface VideoWatermarkSettings {
  position: { x: number; y: number };
  mode: 'fixed' | 'bounce';
  size: number;
  opacity: number;
  rotation: number;
  speed: number;
}

function clampUnit(value: number): number {
  return Math.max(0, Math.min(1, value));
}

/** Reflect arbitrary travel, including several edge hits between successive frames. */
export function reflectWatermarkAxis(offset: number, limit: number): number {
  if (limit <= 0) return 0;
  const period = limit * 2;
  const wrapped = ((offset % period) + period) % period;
  return Math.min(wrapped, period - wrapped);
}

export function getVideoWatermarkPlacement(
  frame: Size,
  stamp: Size,
  settings: VideoWatermarkSettings,
  timeSeconds: number,
) {
  const angle = (settings.rotation * Math.PI) / 180;
  const cosine = Math.abs(Math.cos(angle));
  const sine = Math.abs(Math.sin(angle));
  const rotatedWidth = stamp.width * cosine + stamp.height * sine;
  const rotatedHeight = stamp.width * sine + stamp.height * cosine;
  const shortSide = Math.min(frame.width, frame.height);
  const margin = settings.mode === 'fixed' ? shortSide * 0.03 : 0;
  const scale = Math.min(1, (frame.width - 2 * margin) / rotatedWidth * 0.96,
    (frame.height - 2 * margin) / rotatedHeight * 0.96);
  const halfWidth = rotatedWidth * scale / 2;
  const halfHeight = rotatedHeight * scale / 2;
  const travelX = Math.max(0, frame.width - 2 * (margin + halfWidth));
  const travelY = Math.max(0, frame.height - 2 * (margin + halfHeight));
  const startX = travelX * clampUnit(settings.position.x);
  const startY = travelY * clampUnit(settings.position.y);
  const distance = settings.mode === 'bounce' ? Math.max(0, timeSeconds) * settings.speed * shortSide : 0;

  return {
    x: margin + halfWidth + reflectWatermarkAxis(startX + distance * 0.8, travelX),
    y: margin + halfHeight + reflectWatermarkAxis(startY + distance * 0.6, travelY),
    angle,
    scale,
  };
}
