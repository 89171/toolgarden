'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Panel } from '@/components/ui/Panel';
import { formatFileSize } from '@/lib/utils/image';
import { createImageAssetFromUrl, validateWatermarkImageDimensions, validateWatermarkImageFile } from '@/lib/utils/image-watermark';
import { createVideoWatermarkOverlay, watchVideoWatermarkPreview, type VideoWatermarkContent } from '@/lib/utils/video-add-watermark-browser';
import { VIDEO_WATERMARK_POSITIONS, type VideoWatermarkSettings } from '@/lib/utils/video-add-watermark';
import { reencodeVideoToMp4 } from '@/lib/utils/video-reencode-browser';
import {
  computeOutputSize, REENCODE_MAX_DURATION_SECONDS, REENCODE_MAX_FILE_SIZE, validateReencodeFile,
  type ReencodeQuality, type VideoReencodeProgress, type VideoReencodeSuccess,
} from '@/lib/utils/video-reencode';

const fieldClass = 'w-full rounded-md border border-border-input bg-surface-raised px-3 py-2 text-sm text-content';
const initialSettings: VideoWatermarkSettings = {
  position: { x: 1, y: 1 }, mode: 'fixed', size: 0.08, opacity: 0.8, rotation: 0, speed: 0.25,
};

function Slider({ label, value, min, max, unit, onChange }: {
  label: string;
  value: number;
  min: number;
  max: number;
  unit: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className="grid gap-1 text-sm text-content-secondary">
      <span className="flex justify-between gap-2">
        {label}<span aria-hidden="true" className="tabular-nums text-content-muted">{value}{unit}</span>
      </span>
      <input type="range" min={min} max={max} value={value} onChange={(event) => onChange(event.target.valueAsNumber)} className="w-full accent-action" />
    </label>
  );
}

export function VideoWatermarker() {
  const t = useTranslations('video_add_watermark');
  const imageText = useTranslations('image_watermark');
  const videoInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const imageRequest = useRef(0);
  const [source, setSource] = useState<{ file: File; url: string } | null>(null);
  const [metadata, setMetadata] = useState<{ width: number; height: number; duration: number } | null>(null);
  const [settings, setSettings] = useState(initialSettings);
  const [type, setType] = useState<VideoWatermarkContent['type']>('text');
  const [text, setText] = useState('');
  const [color, setColor] = useState('#ffffff');
  const [outline, setOutline] = useState(true);
  const [logo, setLogo] = useState<{ name: string; image: Extract<VideoWatermarkContent, { type: 'image' }>['image'] } | null>(null);
  const [loadingLogo, setLoadingLogo] = useState(false);
  const [quality, setQuality] = useState<ReencodeQuality>('high');
  const [progress, setProgress] = useState<VideoReencodeProgress | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<(VideoReencodeSuccess & { url: string }) | null>(null);
  const sourceUrl = source?.url;
  const resultUrl = result?.url;
  const size = metadata && computeOutputSize(metadata.width, metadata.height, null);

  useEffect(() => () => { if (sourceUrl) URL.revokeObjectURL(sourceUrl); }, [sourceUrl]);
  useEffect(() => () => { if (resultUrl) URL.revokeObjectURL(resultUrl); }, [resultUrl]);
  useEffect(() => () => {
    abortRef.current?.abort();
    abortRef.current = null;
    imageRequest.current += 1;
  }, []);

  const drawOverlay = useMemo(() => {
    if (type === 'image') return logo ? createVideoWatermarkOverlay({ type, image: logo.image }, settings) : null;
    return text.trim() ? createVideoWatermarkOverlay({ type, text: text.trim(), color, outline }, settings) : null;
  }, [type, logo, text, color, outline, settings]);

  useEffect(() => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (video && canvas) return watchVideoWatermarkPreview(video, canvas, drawOverlay, settings.mode === 'bounce');
  }, [sourceUrl, metadata, drawOverlay, settings.mode]);

  function updateSettings(update: Partial<VideoWatermarkSettings>) {
    setSettings((previous) => ({ ...previous, ...update }));
    setResult(null);
  }

  function selectVideo(file?: File) {
    if (!file || abortRef.current) return;
    const validation = validateReencodeFile(file);
    if (!validation.ok) {
      setError(validation.code === 'file_too_large'
        ? t('errors.file_too_large', { limit: formatFileSize(REENCODE_MAX_FILE_SIZE) })
        : t('errors.unsupported_input'));
      return;
    }
    setError('');
    setResult(null);
    setMetadata(null);
    setSource({ file, url: URL.createObjectURL(file) });
  }

  async function selectLogo(file?: File) {
    if (!file) return;
    const request = ++imageRequest.current;
    setLoadingLogo(false);
    if (validateWatermarkImageFile(file)) {
      setError(t('errors.invalid_logo'));
      return;
    }
    setError('');
    setLoadingLogo(true);
    const url = URL.createObjectURL(file);
    try {
      const image = await createImageAssetFromUrl(url);
      if (request !== imageRequest.current) return;
      if (validateWatermarkImageDimensions(image.width, image.height)) {
        setError(t('errors.invalid_logo'));
        return;
      }
      setLogo({ name: file.name, image });
      setResult(null);
    } catch {
      if (request === imageRequest.current) setError(t('errors.invalid_logo'));
    } finally {
      URL.revokeObjectURL(url);
      if (request === imageRequest.current) setLoadingLogo(false);
    }
  }

  async function exportVideo() {
    if (!source || !metadata || !drawOverlay || abortRef.current) return;
    const controller = new AbortController();
    abortRef.current = controller;
    videoRef.current?.pause();
    setError('');
    setResult(null);
    setProgress({ stage: 'prepare', label: 'loading', percent: 0 });
    const outcome = await reencodeVideoToMp4(source.file, {
      quality, suffix: 'watermarked', drawOverlay, signal: controller.signal,
      onProgress: (next) => { if (!controller.signal.aborted) setProgress(next); },
    });
    if (abortRef.current !== controller) return;
    abortRef.current = null;
    setProgress(null);
    if (outcome.ok && !controller.signal.aborted) {
      setResult({ ...outcome, url: URL.createObjectURL(outcome.blob) });
    } else if (!outcome.ok && outcome.code === 'unsupported_browser') {
      setError(t('errors.unsupported_browser'));
    } else if (!outcome.ok && outcome.code === 'video_load_failed') {
      setError(t('errors.video_load_failed'));
    } else {
      setError(controller.signal.aborted ? t('errors.cancelled') : t('errors.export_failed'));
    }
  }

  const processing = progress !== null;

  return (
    <div className="grid gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <Panel title={t('preview')} actions={source && (
          <Button type="button" variant="secondary" disabled={processing} onClick={() => videoInputRef.current?.click()}>{t('replace')}</Button>
        )}>
          <input ref={videoInputRef} type="file" accept="video/*,.mkv,.mov,.m4v" aria-label={t('choose_video')} className="hidden" onChange={(event) => {
            selectVideo(event.target.files?.[0]);
            event.target.value = '';
          }} />
          {!source ? (
            <button type="button" onClick={() => videoInputRef.current?.click()} onDragOver={(event) => event.preventDefault()}
              onDrop={(event) => { event.preventDefault(); selectVideo(event.dataTransfer.files[0]); }}
              className="grid min-h-64 grow place-content-center gap-2 rounded-lg border-2 border-dashed border-border-base px-5 py-8 text-center hover:border-border-strong hover:bg-surface-hover">
              <span className="font-medium text-content">{t('choose_video')}</span>
              <span className="text-sm text-content-muted">{t('file_hint')}</span>
            </button>
          ) : (
            <div className="grid gap-3">
              <div className="grid place-items-center overflow-hidden rounded-lg bg-surface-raised">
                <div className="relative w-full" style={size ? { width: `min(100%, ${size.width / size.height * 52}dvh)` } : undefined}>
                  <video key={source.url} ref={videoRef} src={source.url} controls playsInline preload="metadata" className="block w-full"
                    onLoadedMetadata={({ currentTarget: video }) => {
                      if (!Number.isFinite(video.duration) || video.duration <= 0 || !video.videoWidth || !video.videoHeight) {
                        setError(t('errors.video_load_failed'));
                      } else if (video.duration > REENCODE_MAX_DURATION_SECONDS) {
                        setError(t('errors.video_too_long'));
                      } else {
                        setMetadata({ width: video.videoWidth, height: video.videoHeight, duration: video.duration });
                      }
                    }}
                    onError={() => { setMetadata(null); setError(t('errors.video_load_failed')); }}
                  />
                  {size && <canvas ref={canvasRef} width={size.width} height={size.height} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />}
                </div>
              </div>
              <p className="break-all text-sm text-content-secondary">{source.file.name} · {formatFileSize(source.file.size)}{metadata && ` · ${metadata.width}×${metadata.height} · ${metadata.duration.toFixed(1)}s`}</p>
              {settings.mode === 'bounce' && <p className="text-sm text-content-muted">{t('bounce_hint')}</p>}
            </div>
          )}
          <p className="mt-3 text-sm text-content-muted">{t('local_note')}</p>
          {error && <p role="alert" className="mt-3 rounded-md bg-danger-surface p-3 text-sm text-danger-content">{error}</p>}
        </Panel>

        <Panel title={imageText('settings_title')}>
          <fieldset disabled={processing} className="grid gap-4">
            <div className="grid grid-cols-2 gap-2">
              {(['text', 'image'] as const).map((value) => (
                <Button key={value} type="button" variant={type === value ? 'primary' : 'secondary'} aria-pressed={type === value}
                  onClick={() => { setType(value); setResult(null); setError(''); }}>{imageText(`types.${value}`)}</Button>
              ))}
            </div>
            {type === 'text' ? (
              <div className="grid gap-3">
                <label className="grid gap-1 text-sm text-content-secondary">
                  {imageText('text_content')}
                  <input className={fieldClass} type="text" maxLength={100} value={text} placeholder={imageText('text_placeholder')}
                    onChange={(event) => { setText(event.target.value); setResult(null); }} />
                </label>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-content-secondary">
                  <label className="flex items-center gap-2">{imageText('color')}
                    <input className="h-8 w-12 cursor-pointer rounded border border-border-base bg-surface" type="color" value={color}
                      onChange={(event) => { setColor(event.target.value); setResult(null); }} />
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={outline} className="accent-action" onChange={(event) => { setOutline(event.target.checked); setResult(null); }} />
                    {t('outline')}
                  </label>
                </div>
              </div>
            ) : (
              <label className="grid gap-1 text-sm text-content-secondary">
                {imageText('upload_watermark')}
                <input className={fieldClass} type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
                  void selectLogo(event.target.files?.[0]);
                  event.target.value = '';
                }} />
                {(loadingLogo || logo) && <span className="break-all text-xs text-content-muted">{loadingLogo ? imageText('loading') : logo?.name}</span>}
              </label>
            )}
            <div className="grid gap-2">
              <Slider label={imageText('image_scale')} value={Math.round(settings.size * 100)} min={2} max={75} unit="%" onChange={(value) => updateSettings({ size: value / 100 })} />
              <Slider label={t('opacity')} value={Math.round(settings.opacity * 100)} min={1} max={100} unit="%" onChange={(value) => updateSettings({ opacity: value / 100 })} />
              <Slider label={imageText('rotation')} value={settings.rotation} min={-180} max={180} unit="°" onChange={(rotation) => updateSettings({ rotation })} />
            </div>
            <div className="grid gap-2 border-t border-border-subtle pt-3">
              <label className="grid gap-1 text-sm text-content-secondary">
                {t('movement')}
                <select className={fieldClass} value={settings.mode} onChange={(event) => updateSettings({ mode: event.target.value === 'bounce' ? 'bounce' : 'fixed' })}>
                  <option value="fixed">{t('fixed')}</option>
                  <option value="bounce">{t('bounce')}</option>
                </select>
              </label>
              <div className="grid gap-2" role="group" aria-label={settings.mode === 'fixed' ? t('position') : t('start_position')}>
                <p className="text-sm text-content-secondary">{settings.mode === 'fixed' ? t('position') : t('start_position')}</p>
                <div className="grid grid-cols-3 gap-1.5">
                  {VIDEO_WATERMARK_POSITIONS.map((anchor, index) => {
                    const x = (index % 3) / 2;
                    const y = Math.floor(index / 3) / 2;
                    const active = settings.position.x === x && settings.position.y === y;
                    return <Button key={anchor} type="button" variant={active ? 'primary' : 'secondary'} aria-pressed={active}
                      onClick={() => updateSettings({ position: { x, y } })}>{imageText(`anchors.${anchor}`)}</Button>;
                  })}
                </div>
                <details className="text-sm text-content-secondary">
                  <summary className="cursor-pointer">{t('custom_position')}</summary>
                  <div className="mt-2 grid gap-2">
                    <Slider label={t('position_x')} value={Math.round(settings.position.x * 100)} min={0} max={100} unit="%"
                      onChange={(value) => updateSettings({ position: { ...settings.position, x: value / 100 } })} />
                    <Slider label={t('position_y')} value={Math.round(settings.position.y * 100)} min={0} max={100} unit="%"
                      onChange={(value) => updateSettings({ position: { ...settings.position, y: value / 100 } })} />
                  </div>
                </details>
              </div>
              {settings.mode === 'bounce' && <Slider label={t('speed')} value={Math.round(settings.speed * 100)} min={5} max={100} unit="%/s" onChange={(value) => updateSettings({ speed: value / 100 })} />}
            </div>
            <label className="grid gap-1 text-sm text-content-secondary">
              {t('quality')}
              <select className={fieldClass} value={quality} onChange={(event) => { setQuality(event.target.value as ReencodeQuality); setResult(null); }}>
                {(['high', 'medium', 'low'] as const).map((value) => <option key={value} value={value}>{t(`quality_${value}`)}</option>)}
              </select>
            </label>
          </fieldset>
          <div className="mt-4 grid gap-2">
            <Button type="button" size="md" disabled={!metadata || !drawOverlay || processing || (type === 'image' && loadingLogo)} onClick={exportVideo}>{t('export')}</Button>
            {progress && (
              <div className="grid gap-2">
                <p role="status" className="text-sm text-content-muted">{t(`progress.${progress.stage}`)} · {Math.round(progress.percent)}%</p>
                <progress className="w-full accent-action" aria-label={t('export')} max={100} value={progress.percent} />
                <Button type="button" variant="secondary" onClick={() => abortRef.current?.abort()}>{t('cancel')}</Button>
              </div>
            )}
          </div>
        </Panel>
      </div>

      {result && (
        <Panel title={t('result')}>
          <video src={result.url} controls playsInline className="mx-auto max-h-[52dvh] max-w-full rounded-md" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p role="status" className="text-sm text-content-muted">{result.width}×{result.height} · {formatFileSize(result.outputSize)} · {t(result.hasAudio ? 'audio_kept' : 'audio_none')}</p>
            <a href={result.url} download={result.filename} className="rounded-md bg-action px-4 py-2 text-sm font-medium text-background hover:bg-action-hover">{t('download')}</a>
          </div>
        </Panel>
      )}
    </div>
  );
}
