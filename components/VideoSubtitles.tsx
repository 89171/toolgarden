'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { saveAs } from 'file-saver';
import { ToolLayout } from '@/components/ToolLayout';
import { Button } from '@/components/ui/Button';
import { exportSubtitle, type SubtitleCue } from '@/lib/utils/subtitle';
import { validateVideoCaptions } from '@/lib/utils/video-subtitles';
import { generateVideoCaptions, createCaptionOverlay } from '@/lib/utils/video-subtitles-browser';
import { reencodeVideoToMp4 } from '@/lib/utils/video-reencode-browser';
import { videoSubtitlesContent } from '@/lib/tools/content/video-subtitles';

export default function VideoSubtitles() {
  const t = useTranslations('video_subtitles');
  const [file, setFile] = useState<File | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackRef = useRef<HTMLTrackElement>(null);
  const [cues, setCues] = useState<SubtitleCue[]>([]);
  const [language, setLanguage] = useState<'auto' | 'zh' | 'en'>('auto');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  useEffect(() => {
    if (!file) return;
    const next = URL.createObjectURL(file);
    if (videoRef.current) videoRef.current.src = next;
    return () => URL.revokeObjectURL(next);
  }, [file]);
  useEffect(() => {
    const result = exportSubtitle(cues, 'vtt');
    if (!result.ok) { trackRef.current?.removeAttribute('src'); return; }
    const next = URL.createObjectURL(new Blob([result.output], { type: 'text/vtt' }));
    if (trackRef.current) {
      trackRef.current.src = next;
      trackRef.current.track.mode = 'showing';
    }
    return () => URL.revokeObjectURL(next);
  }, [cues]);
  async function generate() {
    if (!file || busy) return;
    setBusy(true); setError(''); setCues([]); setProgress(0);
    try {
      const result = await generateVideoCaptions(file, language, p => { if (mounted.current) setProgress(p); });
      if (!mounted.current) return;
      if (result.ok) setCues(result.cues); else setError(t(result.code));
    } catch { if (mounted.current) setError(t('error')); }
    finally { if (mounted.current) setBusy(false); }
  }
  async function render() {
    if (!file || busy || !validateVideoCaptions(cues)) return;
    setBusy(true); setError(''); setProgress(0);
    try {
      const result = await reencodeVideoToMp4(file, { quality: 'high', suffix: 'subtitled', drawOverlay: createCaptionOverlay(cues), onProgress: p => { if (mounted.current) setProgress(p.percent); } });
      if (!mounted.current) return;
      if (result.ok) saveAs(result.blob, result.filename); else setError(t('error'));
    } catch { if (mounted.current) setError(t('error')); }
    finally { if (mounted.current) setBusy(false); }
  }
  function download(format: 'srt' | 'vtt') {
    const result = exportSubtitle(cues, format);
    if (result.ok) saveAs(new Blob([result.output], { type: 'text/plain;charset=utf-8' }), `${file?.name.replace(/\.[^.]+$/, '') ?? 'subtitles'}.${format}`);
  }
  const valid = validateVideoCaptions(cues);
  return <ToolLayout toolId="video-subtitles" content={videoSubtitlesContent}>
    <div className="space-y-5">
      <p className="text-content-muted">{t('notice')}</p>
      <label className="block text-content">{t('choose')}<input className="mt-2 block w-full rounded border border-border-input bg-surface p-3" type="file" accept="video/*" disabled={busy} onChange={e => { setFile(e.target.files?.[0] ?? null); setCues([]); setError(''); }} /></label>
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-content">{t('language')}<select className="ml-2 rounded border border-border-input bg-surface p-2" value={language} disabled={busy} onChange={e => setLanguage(e.target.value as typeof language)}>{(['auto', 'zh', 'en'] as const).map(l => <option key={l} value={l}>{t(l)}</option>)}</select></label>
        <Button disabled={!file || busy} onClick={generate}>{t(busy ? 'busy' : 'generate')}</Button>
      </div>
      {busy && <div role="status" className="text-content-secondary">{t('progress')}<progress className="ml-3" max={100} value={progress} /> {Math.round(progress)}%</div>}
      {error && <p role="alert" className="rounded bg-danger-surface p-3 text-content">{error}</p>}
      {file && <video ref={videoRef} controls className="max-h-[60vh] w-full rounded bg-surface-raised"><track ref={trackRef} kind="subtitles" default /></video>}
      {cues.length > 0 && <>
        <h2 className="text-lg font-semibold text-content">{t('captions')}</h2>
        <div className="max-h-96 space-y-3 overflow-y-auto">{cues.map((cue, i) => <div key={i} className="grid gap-2 rounded border border-border-base p-3 sm:grid-cols-[8rem_8rem_1fr]">
          {(['start', 'end'] as const).map(field => <label key={field} className="text-sm text-content-muted">{t(field)}<input type="number" min="0" step="0.1" disabled={busy} value={Number.isNaN(cue[field]) ? '' : cue[field]} onChange={e => setCues(cs => cs.map((c, n) => n === i ? { ...c, [field]: e.target.valueAsNumber } : c))} className="block w-full rounded border border-border-input bg-surface p-2 text-content" /></label>)}
          <label className="text-sm text-content-muted">{t('text')}<textarea disabled={busy} value={cue.text} onChange={e => setCues(cs => cs.map((c, n) => n === i ? { ...c, text: e.target.value } : c))} className="block w-full rounded border border-border-input bg-surface p-2 text-content" /></label>
        </div>)}</div>
        <p role="note" className="rounded border border-border-base bg-surface-raised p-3 text-content-secondary">{t('export_warning')}</p>
        <div className="flex flex-wrap gap-3"><Button disabled={busy || !valid} onClick={render}>{t('export')}</Button>{(['srt', 'vtt'] as const).map(format => <Button key={format} variant="secondary" disabled={busy || !valid} onClick={() => download(format)}>{t(format)}</Button>)}</div>
      </>}
    </div>
  </ToolLayout>;
}
