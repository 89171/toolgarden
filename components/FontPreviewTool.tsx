'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ToolLayout } from '@/components/ToolLayout';
import { Panel } from '@/components/ui/Panel';
import { Button } from '@/components/ui/Button';
import {
  COMMON_SYSTEM_FONTS,
  FONT_PREVIEW_ACCEPT,
  buildFontStack,
  filterLocalFonts,
  inferFontStyle,
  validatePreviewFont,
  type FontPreviewError,
  type FontStyleGuess,
  type LocalFontErrorCode,
} from '@/lib/utils/font-preview';
import {
  loadLocalFontFace,
  queryInstalledFonts,
  type LocalFontEntry,
} from '@/lib/utils/local-fonts-browser';
import { fontPreviewContent } from '@/lib/tools/content/font-preview';

type FontSource = 'system' | 'upload';
type ActiveMode = 'none' | 'system' | 'fallback' | 'manual' | 'upload';
type ScanState = 'idle' | 'scanning' | 'ready';

const DEFAULT_STYLE: FontStyleGuess = { weight: 400, italic: false };
const VISIBLE_FONT_LIMIT = 120;

export function FontPreviewTool() {
  const t = useTranslations('font_preview');
  const input = useRef<HTMLInputElement>(null);
  const activeFace = useRef<FontFace | null>(null);
  const generation = useRef(0);
  const scanGeneration = useRef(0);

  const [source, setSource] = useState<FontSource>('system');
  const [scanState, setScanState] = useState<ScanState>('idle');
  const [scanError, setScanError] = useState<LocalFontErrorCode | null>(null);
  const [fonts, setFonts] = useState<LocalFontEntry[]>([]);
  const [query, setQuery] = useState('');
  const [customFamily, setCustomFamily] = useState('');

  const [activeFamily, setActiveFamily] = useState('');
  const [activeLabel, setActiveLabel] = useState('');
  const [activeMode, setActiveMode] = useState<ActiveMode>('none');
  const [activeStyle, setActiveStyle] = useState<FontStyleGuess>(DEFAULT_STYLE);
  const [selectedFontId, setSelectedFontId] = useState<string | null>(null);
  const [filename, setFilename] = useState('');

  const [text, setText] = useState(() => t('sample'));
  const [size, setSize] = useState(48);
  const [lineHeight, setLineHeight] = useState(1.5);
  const [spacing, setSpacing] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<FontPreviewError | null>(null);

  const visibleFonts = useMemo(
    () => filterLocalFonts(fonts, query, VISIBLE_FONT_LIMIT),
    [fonts, query],
  );

  useEffect(() => () => {
    generation.current += 1;
    scanGeneration.current += 1;
    if (activeFace.current) document.fonts.delete(activeFace.current);
  }, []);

  function releaseFont() {
    if (activeFace.current) document.fonts.delete(activeFace.current);
    activeFace.current = null;
    setActiveFamily('');
    setActiveLabel('');
    setActiveMode('none');
    setActiveStyle(DEFAULT_STYLE);
    setSelectedFontId(null);
    setFilename('');
  }

  /** Local Font Access API 要求用户手势触发，不能放进 useEffect 自动扫描。 */
  async function scan() {
    const request = ++scanGeneration.current;
    setScanState('scanning');
    setScanError(null);
    const outcome = await queryInstalledFonts();
    if (request !== scanGeneration.current) return;
    if (outcome.ok) {
      setFonts(outcome.fonts);
      setScanState('ready');
    } else {
      setFonts([]);
      setScanState('idle');
      setScanError(outcome.code);
    }
  }

  /** 优先用字体原始字节注册 FontFace；TTC 等无法读取的格式回退到系统字体栈。 */
  async function applySystemFont(entry: LocalFontEntry) {
    const request = ++generation.current;
    releaseFont();
    setError(null);
    setLoading(true);
    setSelectedFontId(entry.id);
    setActiveLabel(entry.fullName || entry.family);

    const name = `preview-${crypto.randomUUID()}`;
    const face = await loadLocalFontFace(entry, name);
    if (request !== generation.current) return;
    if (face) {
      document.fonts.add(face);
      activeFace.current = face;
      setActiveFamily(name);
      setActiveMode('system');
    } else {
      setActiveFamily(entry.family);
      setActiveMode('fallback');
      setActiveStyle(inferFontStyle(entry.style));
    }
    setLoading(false);
  }

  /** 兜底路径：浏览器不支持枚举时，直接按名字调用系统字体栈。 */
  function applyCustomFamily(value: string) {
    const family = value.trim();
    if (!family) return;
    generation.current += 1;
    releaseFont();
    setError(null);
    setLoading(false);
    setActiveFamily(family);
    setActiveLabel(family);
    setActiveMode('manual');
  }

  async function selectFont(file?: File) {
    if (!file) return;
    const request = ++generation.current;
    releaseFont();
    setError(null);
    setLoading(false);
    const validation = validatePreviewFont(file);
    if (!validation.ok) { setError(validation.code); return; }
    setLoading(true);
    try {
      const name = `preview-${crypto.randomUUID()}`;
      const face = new FontFace(name, await file.arrayBuffer());
      await face.load();
      if (request !== generation.current) return;
      document.fonts.add(face);
      activeFace.current = face;
      setActiveFamily(name);
      setActiveLabel(file.name);
      setActiveMode('upload');
      setFilename(file.name);
    } catch {
      if (request === generation.current) setError('load');
    } finally {
      if (request === generation.current) setLoading(false);
    }
  }

  function clear() {
    generation.current += 1;
    releaseFont();
    setLoading(false);
    setError(null);
    if (input.current) input.current.value = '';
  }

  function switchSource(next: FontSource) {
    if (next === source) return;
    generation.current += 1;
    releaseFont();
    setLoading(false);
    setError(null);
    setSource(next);
  }

  const field = 'w-full rounded border border-border-input bg-surface-raised p-3 text-content focus:outline focus:outline-2 focus:outline-border-strong';

  return (
    <ToolLayout toolId="font-preview" content={fontPreviewContent}>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
        <Panel title={t('settings')} actions={<Button variant="secondary" onClick={clear} disabled={!activeFamily && !loading && !error}>{t('clear')}</Button>}>
          <div role="group" aria-label={t('source_label')} className="flex flex-wrap gap-2">
            <Button variant={source === 'system' ? 'primary' : 'secondary'} onClick={() => switchSource('system')}>{t('source_system')}</Button>
            <Button variant={source === 'upload' ? 'primary' : 'secondary'} onClick={() => switchSource('upload')}>{t('source_upload')}</Button>
          </div>

          {source === 'system' ? (
            <>
              <p className="mt-3 text-xs leading-relaxed text-content-muted">{t('system_hint')}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button variant="primary" onClick={() => { void scan(); }} disabled={scanState === 'scanning'}>
                  {scanState === 'ready' ? t('scan_again') : t('scan')}
                </Button>
                <span role="status" aria-live="polite" className="text-xs text-content-secondary">
                  {scanState === 'scanning'
                    ? t('scanning')
                    : scanState === 'ready'
                      ? t('scan_ready', { count: fonts.length })
                      : t('scan_idle')}
                </span>
              </div>
              {scanError && <p role="alert" className="mt-2 text-sm text-danger-content">{t(`local_errors.${scanError}`)}</p>}

              {scanState === 'ready' && fonts.length > 0 && (
                <>
                  <label htmlFor="font-search" className="mb-2 mt-4 block text-sm text-content-secondary">{t('search')}</label>
                  <input id="font-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('search_placeholder')} className={field} />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-content-muted">
                    <span>{t('font_count', { shown: visibleFonts.length, total: fonts.length })}</span>
                    {query && <Button variant="secondary" size="sm" onClick={() => setQuery('')}>{t('search_clear')}</Button>}
                  </div>
                  <ul role="listbox" aria-label={t('font_list_label')}
                    className="mt-2 max-h-72 overflow-y-auto rounded border border-border-base bg-surface-raised">
                    {visibleFonts.map((font) => (
                      <li key={font.id}>
                        <button type="button" role="option" aria-selected={selectedFontId === font.id}
                          onClick={() => { void applySystemFont(font); }}
                          className={`flex w-full flex-col items-start gap-0.5 border-b border-border-subtle px-3 py-2 text-left last:border-b-0 ${selectedFontId === font.id ? 'bg-action-muted' : 'hover:bg-surface-hover'}`}>
                          <span className="block w-full truncate text-sm text-content" style={{ fontFamily: buildFontStack(font.family) }}>
                            {font.family}
                          </span>
                          <span className="block w-full truncate text-xs text-content-muted">{font.style || font.fullName}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {scanState === 'ready' && fonts.length === 0 && (
                <p className="mt-3 text-sm text-content-muted">{t('scan_empty')}</p>
              )}

              <label htmlFor="common-font" className="mb-2 mt-5 block text-sm text-content-secondary">{t('common_label')}</label>
              <select id="common-font" value="" className={field}
                onChange={(event) => {
                  if (!event.target.value) return;
                  setCustomFamily(event.target.value);
                  applyCustomFamily(event.target.value);
                }}>
                <option value="">{t('common_placeholder')}</option>
                {COMMON_SYSTEM_FONTS.map((name) => <option key={name} value={name}>{name}</option>)}
              </select>
              <label htmlFor="custom-font" className="mb-2 mt-4 block text-sm text-content-secondary">{t('custom_label')}</label>
              <div className="flex gap-2">
                <input id="custom-font" value={customFamily} className={`${field} min-w-0 flex-1`}
                  onChange={(event) => setCustomFamily(event.target.value)}
                  onKeyDown={(event) => { if (event.key === 'Enter') applyCustomFamily(customFamily); }}
                  placeholder={t('custom_placeholder')} />
                <Button variant="secondary" onClick={() => applyCustomFamily(customFamily)} disabled={!customFamily.trim()}>{t('custom_apply')}</Button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-content-muted">{t('common_hint')}</p>
            </>
          ) : (
            <>
              <label className="mb-2 mt-4 block text-sm text-content-secondary" htmlFor="preview-font-file">{t('upload')}</label>
              <input ref={input} id="preview-font-file" type="file" accept={FONT_PREVIEW_ACCEPT}
                className={field} onChange={(event) => { void selectFont(event.target.files?.[0]); event.target.value = ''; }} />
              <p className="mt-2 text-xs text-content-muted">{t('formats')}</p>
            </>
          )}

          <div role="status" aria-live="polite" className="mt-4 break-all text-sm text-content-secondary">
            {loading ? t('loading') : activeLabel ? t('loaded', { name: activeLabel }) : t('no_font')}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-danger-content">{t(`errors.${error}`)}</p>}
          {activeMode === 'fallback' && <p className="mt-2 text-xs leading-relaxed text-content-muted">{t('fallback_note')}</p>}

          <label htmlFor="preview-text" className="mb-2 mt-6 block text-sm text-content-secondary">{t('text')}</label>
          <textarea id="preview-text" value={text} onChange={(event) => setText(event.target.value)} rows={6}
            className={`${field} min-h-36 resize-y`} placeholder={t('placeholder')} />
          <div className="mt-2"><Button variant="secondary" onClick={() => setText(t('sample'))}>{t('reset_text')}</Button></div>
          <label className="mt-6 block text-sm text-content-secondary" htmlFor="preview-size">{t('size', { value: size })}</label>
          <input id="preview-size" type="range" min={12} max={144} value={size} onChange={(event) => setSize(Number(event.target.value))} className="mt-3 w-full" />
          <label className="mt-5 block text-sm text-content-secondary" htmlFor="preview-line-height">{t('line_height', { value: lineHeight })}</label>
          <input id="preview-line-height" type="range" min={1} max={2.5} step={0.1} value={lineHeight} onChange={(event) => setLineHeight(Number(event.target.value))} className="mt-3 w-full" />
          <label className="mt-5 block text-sm text-content-secondary" htmlFor="preview-spacing">{t('spacing', { value: spacing })}</label>
          <input id="preview-spacing" type="range" min={-2} max={12} step={0.5} value={spacing} onChange={(event) => setSpacing(Number(event.target.value))} className="mt-3 w-full" />
          <p className="mt-6 text-xs leading-relaxed text-content-muted">{t('privacy')}</p>
        </Panel>

        <Panel title={t('preview')}>
          <p className="mb-3 text-xs text-content-muted">{t('fallback')}</p>
          {activeLabel && (
            <div className="mb-4 flex flex-wrap items-center gap-2 rounded border border-border-subtle bg-surface-raised px-3 py-2 text-sm">
              <span className="min-w-0 break-all text-content-secondary">{t('current_font', { name: activeLabel })}</span>
              {activeMode !== 'none' && (
                <span className="shrink-0 rounded border border-border-base bg-surface-hover px-2 py-0.5 text-xs text-content-muted">
                  {t(`source_badge.${activeMode}`)}
                </span>
              )}
            </div>
          )}
          {activeFamily ? (
            <div data-testid="font-preview" dir="auto"
              className="min-h-80 flex-1 whitespace-pre-wrap break-words rounded border border-border-subtle bg-surface-raised p-5 text-content sm:p-8 [overflow-wrap:anywhere]"
              style={{
                fontFamily: buildFontStack(activeFamily),
                fontSize: size,
                lineHeight,
                letterSpacing: spacing,
                fontWeight: activeStyle.weight,
                fontStyle: activeStyle.italic ? 'italic' : 'normal',
                fontSynthesis: 'none',
              }}>{text}</div>
          ) : (
            <div className="flex min-h-80 flex-1 items-center justify-center rounded border border-border-subtle bg-surface-raised p-8 text-center text-content-muted">
              {loading ? t('loading') : t('empty_preview')}
            </div>
          )}
          {filename && <p className="mt-3 truncate text-xs text-content-muted">{t('file_label', { name: filename })}</p>}
        </Panel>
      </div>
    </ToolLayout>
  );
}
