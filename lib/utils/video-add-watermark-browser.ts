import type { ImageWatermarkAsset } from './image-watermark';
import { getVideoWatermarkPlacement, type VideoWatermarkSettings } from './video-add-watermark';
import type { DrawVideoOverlay } from './video-reencode-browser';

export type VideoWatermarkContent =
  | { type: 'text'; text: string; color: string; outline: boolean }
  | { type: 'image'; image: ImageWatermarkAsset };

function prepareStamp(
  context: CanvasRenderingContext2D,
  content: VideoWatermarkContent,
  size: number,
  shortSide: number,
) {
  if (content.type === 'image') {
    const { image } = content;
    const scale = shortSide * size / Math.max(image.width, image.height);
    const width = image.width * scale;
    const height = image.height * scale;
    return { width, height, draw: () => context.drawImage(image.element, -width / 2, -height / 2, width, height) };
  }

  const fontSize = Math.max(1, shortSide * size);
  const font = `bold ${fontSize}px system-ui, sans-serif`;
  context.save();
  context.font = font;
  context.textAlign = 'left';
  context.textBaseline = 'alphabetic';
  const metrics = context.measureText(content.text);
  context.restore();
  const ascent = metrics.actualBoundingBoxAscent ?? fontSize * 0.8;
  const descent = metrics.actualBoundingBoxDescent ?? fontSize * 0.2;
  const left = metrics.actualBoundingBoxLeft ?? 0;
  const right = metrics.actualBoundingBoxRight ?? metrics.width;
  const stroke = content.outline ? Math.max(1, fontSize * 0.08) : 0;
  const width = Math.max(1, left + right + stroke);
  const height = Math.max(1, ascent + descent + stroke);

  return {
    width,
    height,
    draw() {
      const x = (left - right) / 2;
      const y = (ascent - descent) / 2;
      context.font = font;
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
      if (stroke) {
        context.strokeStyle = '#000000';
        context.lineWidth = stroke;
        context.lineJoin = 'round';
        context.strokeText(content.text, x, y);
      }
      context.fillStyle = content.color;
      context.fillText(content.text, x, y);
    },
  };
}

/** A prepared overlay can be shared by preview and export. Cache measurements per canvas. */
export function createVideoWatermarkOverlay(
  content: VideoWatermarkContent,
  settings: VideoWatermarkSettings,
): DrawVideoOverlay {
  const stamps = new WeakMap<CanvasRenderingContext2D, {
    shortSide: number;
    stamp: ReturnType<typeof prepareStamp>;
  }>();

  return (context, timeSeconds) => {
    const { width, height } = context.canvas;
    const shortSide = Math.min(width, height);
    let prepared = stamps.get(context);
    if (!prepared || prepared.shortSide !== shortSide) {
      prepared = { shortSide, stamp: prepareStamp(context, content, settings.size, shortSide) };
      stamps.set(context, prepared);
    }
    const { stamp } = prepared;
    const { x, y, scale, angle } = getVideoWatermarkPlacement({ width, height }, stamp, settings, timeSeconds);
    context.save();
    try {
      context.globalAlpha = settings.opacity;
      context.translate(x, y);
      context.rotate(angle);
      context.scale(scale, scale);
      stamp.draw();
    } finally {
      context.restore();
    }
  };
}

export function watchVideoWatermarkPreview(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
  drawOverlay: DrawVideoOverlay | null,
  animate: boolean,
): () => void {
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  const draw = (time: number) => {
    context.clearRect(0, 0, canvas.width, canvas.height);
    drawOverlay?.(context, time);
  };
  const useVideoFrames = typeof video.requestVideoFrameCallback === 'function';
  let frame: number | undefined;
  const schedule = () => {
    if (!animate || !drawOverlay || video.paused || video.ended || frame !== undefined) return;
    const next = (time: number) => {
      frame = undefined;
      draw(time);
      schedule();
    };
    frame = useVideoFrames
      ? video.requestVideoFrameCallback((_, metadata) => next(metadata.mediaTime))
      : requestAnimationFrame(() => next(video.currentTime));
  };
  const cancel = () => {
    if (frame === undefined) return;
    if (useVideoFrames) video.cancelVideoFrameCallback(frame);
    else cancelAnimationFrame(frame);
    frame = undefined;
  };
  const sync = () => draw(video.currentTime);
  video.addEventListener('play', schedule);
  video.addEventListener('pause', cancel);
  video.addEventListener('seeked', sync);
  sync();
  schedule();

  return () => {
    cancel();
    video.removeEventListener('play', schedule);
    video.removeEventListener('pause', cancel);
    video.removeEventListener('seeked', sync);
  };
}
