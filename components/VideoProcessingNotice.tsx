'use client';
import { useTranslations } from 'next-intl';

export function VideoProcessingNotice() {
  const t = useTranslations('common');
  return <p role="note" className="rounded border border-border-base bg-surface-raised p-3 text-sm leading-relaxed text-content-secondary">{t('video_processing_warning')}</p>;
}
