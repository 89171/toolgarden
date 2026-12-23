'use client';

import { useId, useState, useSyncExternalStore } from 'react';
import { useTranslations } from 'next-intl';
import { SITE_CONTACT_EMAIL } from '@/lib/site/registry';

type CopyStatus = 'idle' | 'copied' | 'failed';

const DISMISSAL_KEY = 'toolgarden-feedback-hidden-until';
const DISMISSAL_EVENT = 'toolgarden-feedback-dismissed';
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000;
let memoryHiddenUntil = 0;

function getHiddenUntil() {
  try {
    const saved = Number(window.localStorage.getItem(DISMISSAL_KEY));
    return Number.isFinite(saved) ? Math.max(saved, memoryHiddenUntil) : memoryHiddenUntil;
  } catch {
    return memoryHiddenUntil;
  }
}

function isFeedbackHidden() {
  return getHiddenUntil() > Date.now();
}

function getServerHidden() {
  return true;
}

function subscribeToDismissal(onChange: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const update = () => {
    clearTimeout(timer);
    onChange();
    const remaining = getHiddenUntil() - Date.now();
    if (remaining > 0) timer = setTimeout(update, Math.min(remaining, ONE_WEEK_MS));
  };
  window.addEventListener('storage', update);
  window.addEventListener('focus', update);
  window.addEventListener(DISMISSAL_EVENT, update);
  update();
  return () => {
    clearTimeout(timer);
    window.removeEventListener('storage', update);
    window.removeEventListener('focus', update);
    window.removeEventListener(DISMISSAL_EVENT, update);
  };
}

function fallbackCopy(text: string) {
  const textArea = document.createElement('textarea');
  textArea.value = text;
  textArea.setAttribute('readonly', '');
  textArea.style.position = 'fixed';
  textArea.style.left = '-9999px';
  document.body.appendChild(textArea);
  textArea.select();

  try {
    return document.execCommand('copy');
  } finally {
    document.body.removeChild(textArea);
  }
}

async function copyEmailToClipboard() {
  if (fallbackCopy(SITE_CONTACT_EMAIL)) return true;

  try {
    await navigator.clipboard.writeText(SITE_CONTACT_EMAIL);
    return true;
  } catch {
    return false;
  }
}

export function FeedbackButton() {
  const t = useTranslations('feedback');
  const dialogTitleId = useId();
  const dialogDescriptionId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  const [isPaused, setIsPaused] = useState(false);
  const isHidden = useSyncExternalStore(subscribeToDismissal, isFeedbackHidden, getServerHidden);
  const prompts = [t('missing_tool'), t('tool_not_working'), t('suggestion')];

  function dismissForOneWeek() {
    memoryHiddenUntil = Date.now() + ONE_WEEK_MS;
    try {
      window.localStorage.setItem(DISMISSAL_KEY, String(memoryHiddenUntil));
    } catch {
      // Storage may be disabled; still dismiss for the current page session.
    }
    window.dispatchEvent(new Event(DISMISSAL_EVENT));
  }

  async function openFeedbackDialog() {
    setIsOpen(true);
    setCopyStatus((await copyEmailToClipboard()) ? 'copied' : 'failed');
  }

  function closeDialog() {
    setIsOpen(false);
  }

  if (isHidden) return null;

  return (
    <>
      <div
        className="feedback-entry group/feedback fixed bottom-4 right-4 z-40 inline-flex max-w-[calc(100vw-2rem)] items-center rounded-lg border border-brand-border bg-brand-bg text-brand-fg shadow-lg sm:bottom-6 sm:right-6"
        data-paused={isPaused || isOpen}
      >
        <button
          type="button"
          aria-label={t('button_aria')}
          className="inline-flex h-11 items-center gap-2 rounded-l-lg px-3 text-sm font-medium transition-colors hover:bg-brand-bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
          onClick={openFeedbackDialog}
        >
          <span aria-hidden="true" className="font-mono text-xs font-semibold text-brand-tld">
            @
          </span>
          <span aria-hidden="true" className="block h-5 overflow-hidden">
            <span className="feedback-prompt-track grid">
              {[...prompts, prompts[0]].map((prompt, index) => (
                <span key={index} className="col-start-1 h-5 whitespace-nowrap leading-5">
                  {prompt}
                </span>
              ))}
            </span>
          </span>
        </button>
        <button
          type="button"
          aria-label={isPaused ? t('resume') : t('pause')}
          aria-pressed={isPaused}
          className="feedback-motion-control flex h-11 w-8 shrink-0 items-center justify-center rounded-r-lg border-l border-brand-border text-xs transition-colors hover:bg-brand-bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
          onClick={() => setIsPaused((paused) => !paused)}
        >
          <span aria-hidden="true">{isPaused ? '▶' : 'Ⅱ'}</span>
        </button>
        <button
          type="button"
          aria-label={t('dismiss_week')}
          title={t('dismiss_week')}
          className="pointer-events-none absolute -top-px -right-px z-10 flex h-6 w-6 translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-border-base bg-surface-raised text-content-muted opacity-0 shadow-sm transition-colors group-hover/feedback:pointer-events-auto group-hover/feedback:opacity-100 hover:bg-surface-hover hover:text-content focus-visible:pointer-events-auto focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
          onClick={dismissForOneWeek}
        >
          <svg aria-hidden="true" width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="m3 3 6 6M9 3l-6 6" />
          </svg>
        </button>
      </div>

      {isOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-background/80 px-4 py-4 backdrop-blur-sm sm:items-center"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeDialog();
          }}
        >
          <section
            aria-describedby={dialogDescriptionId}
            aria-labelledby={dialogTitleId}
            aria-modal="true"
            className="w-full max-w-sm rounded-lg border border-border-base bg-surface-raised p-5 shadow-xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id={dialogTitleId} className="text-lg font-semibold text-content">
                  {copyStatus === 'copied' ? t('copied_title') : t('title')}
                </h2>
                <p id={dialogDescriptionId} className="mt-1 text-sm leading-relaxed text-content-muted">
                  {copyStatus === 'failed' ? t('copy_failed') : t('description')}
                </p>
              </div>
              <button
                type="button"
                aria-label={t('close')}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-border-subtle bg-surface text-content-muted transition-colors hover:border-border-base hover:bg-surface-hover hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
                onClick={closeDialog}
              >
                <span aria-hidden="true" className="font-mono text-base leading-none">
                  x
                </span>
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-border-base bg-surface p-3">
              <p className="text-xs font-medium uppercase tracking-normal text-content-faint">
                {t('email_label')}
              </p>
              <a
                href={`mailto:${SITE_CONTACT_EMAIL}`}
                className="mt-1 block break-all font-mono text-sm font-semibold text-content-secondary underline-offset-4 hover:text-content hover:underline"
              >
                {SITE_CONTACT_EMAIL}
              </a>
            </div>

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="rounded border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-content-secondary transition-colors hover:border-border-base hover:bg-surface-hover hover:text-content focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
                onClick={openFeedbackDialog}
              >
                {copyStatus === 'copied' ? t('copied') : t('copy_email')}
              </button>
              <button
                type="button"
                className="rounded bg-brand-bg px-4 py-2 text-sm font-medium text-brand-fg transition-colors hover:bg-brand-bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-border-strong"
                onClick={closeDialog}
              >
                {t('close_action')}
              </button>
            </div>
          </section>
        </div>
      ) : null}
    </>
  );
}
