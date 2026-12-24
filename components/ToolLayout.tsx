'use client';
import React, { useEffect } from 'react';
import { recordRecentTool } from '@/lib/hooks/useRecentTools';
import Link from '@/components/ui/AppLink';
import { useTranslations, useLocale } from 'next-intl';
import { getRelatedTools, getToolById } from '@/lib/tools/registry';
import { getPillarSlugForToolPath } from '@/lib/blog/topics';
import {
  buildBreadcrumbJsonLd,
  buildToolFaqJsonLd,
  buildToolHowToJsonLd,
  buildToolJsonLd,
  mergeFaqItems,
  toJsonLd,
  type JsonLdMessages,
} from '@/lib/tools/jsonld';
import { resolveToolContent, type ToolContent } from '@/lib/tools/content';
import { ToolArticle } from './ToolArticle';
import Footer from './Footer';
import Header from './Header';

interface ToolLayoutProps {
  toolId: string;
  children: React.ReactNode;
  /**
   * 工具页正文。由工具页自己 import 对应的内容模块传入，而不是在这里按 id 查表。
   * 查表会把全部 87 个工具的正文拉进 ToolLayout 所在的共享 chunk。
   */
  content?: ToolContent;
}

interface ToolFaqItem {
  question: string;
  answer: string;
}

const TOOL_IDS_WITH_FILE_INPUT = new Set([
  'excel-to-json',
  'json-to-excel',
  'markdown-to-html',
  'markdown-to-pdf',
  'qr-code-decoder',
  'zip-compress',
  'zip-extract',
  'font-subset',
  'font-preview',
  'file-preview',
]);

function shouldShowPrivacyTrust(toolId: string, toolPath?: string): boolean {
  if (!toolPath) return false;
  return (
    toolPath.startsWith('/image/') ||
    toolPath.startsWith('/audio/') ||
    toolPath.startsWith('/video/') ||
    toolPath.startsWith('/pdf/') ||
    toolPath.startsWith('/file-merge/') ||
    TOOL_IDS_WITH_FILE_INPUT.has(toolId)
  );
}

export const ToolLayout: React.FC<ToolLayoutProps> = ({ toolId, children, content }) => {
  useEffect(() => {
    recordRecentTool(toolId);
  }, [toolId]);

  const t = useTranslations();
  const locale = useLocale();
  const tool = getToolById(toolId);
  const articleBody = resolveToolContent(content, locale);

  const toolName  = tool ? t(`tools.${toolId}.name`)        : toolId;
  const toolDesc  = tool ? t(`tools.${toolId}.description`) : '';
  const catLabel  = tool ? t(`categories.${tool.category}`) : '';
  const isImageTool = Boolean(tool?.path.startsWith('/image/'));
  const isAudioTool = Boolean(tool?.path.startsWith('/audio/'));
  const isPdfTool = Boolean(tool?.path.startsWith('/pdf/'));
  const isFileMergeTool = Boolean(tool?.path.startsWith('/file-merge/'));
  const isTextTool = Boolean(tool?.path.startsWith('/text/'));
  const isOtherTool = Boolean(tool?.path.startsWith('/other/'));
  const homeLabel = t('home.breadcrumb');
  const imageHubLabel = t('image_hub.breadcrumb');
  const audioHubLabel = t('audio_hub.breadcrumb');
  const pdfHubLabel = t('pdf_hub.breadcrumb');
  const fileMergeHubLabel = t('file_merge_hub.breadcrumb');
  const textHubLabel = t('text_hub.breadcrumb');
  const otherHubLabel = t('other_hub.breadcrumb');
  const faqKey = `tool_faq.${toolId}.items`;
  const rawFaqItems = tool && t.has(faqKey) ? t.raw(faqKey) : [];
  const messageFaqItems = Array.isArray(rawFaqItems)
    ? rawFaqItems.filter(
        (item): item is ToolFaqItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.question === 'string' &&
          typeof item.answer === 'string'
      )
    : [];
  const contentFaqItems = articleBody?.faq ?? [];
  const faqItems = mergeFaqItems(messageFaqItems, contentFaqItems);
  const jsonLdMessages: JsonLdMessages = {
    home: { title: t('home.title'), breadcrumb: homeLabel },
    image_hub: { breadcrumb: imageHubLabel },
    audio_hub: { breadcrumb: audioHubLabel },
    pdf_hub: { breadcrumb: pdfHubLabel },
    file_merge_hub: { breadcrumb: fileMergeHubLabel },
    text_hub: { breadcrumb: textHubLabel },
    other_hub: { breadcrumb: otherHubLabel },
    tools: { [toolId]: { name: toolName, description: toolDesc } },
    organic_keywords: tool ? { [toolId]: t(`organic_keywords.${toolId}`) } : {},
    tool_faq: messageFaqItems.length > 0 ? { [toolId]: { items: messageFaqItems } } : {},
  };
  const toolJsonLd = tool ? buildToolJsonLd(toolId, locale, jsonLdMessages) : null;
  const breadcrumbJsonLd = tool ? buildBreadcrumbJsonLd(toolId, locale, jsonLdMessages) : null;
  const faqJsonLd = tool ? buildToolFaqJsonLd(toolId, jsonLdMessages, contentFaqItems) : null;
  const howToJsonLd = tool && articleBody
    ? buildToolHowToJsonLd(toolId, locale, jsonLdMessages, articleBody.steps)
    : null;
  const relatedGuideSlug = tool ? getPillarSlugForToolPath(tool.path) : null;
  const relatedTools = tool ? getRelatedTools(tool.id) : [];
  const faqTitleId = `${toolId}-faq-title`;
  const relatedToolsTitleId = `${toolId}-related-tools-title`;
  const showPrivacyTrust = shouldShowPrivacyTrust(toolId, tool?.path);

  return (
    <>
      {toolJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(toolJsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(breadcrumbJsonLd) }}
        />
      )}
      {faqJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(faqJsonLd) }}
        />
      )}
      {howToJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: toJsonLd(howToJsonLd) }}
        />
      )}
      <div className="flex min-h-[100dvh] flex-col bg-background text-foreground">
        <div className="flex w-full flex-1 flex-col px-3 py-3 sm:px-4 sm:py-4 lg:min-h-0 lg:px-6 xl:px-8 2xl:px-10">
        <Header compact />
        {/* 面包屑 */}
        <nav className="mb-3 flex items-center gap-1 overflow-x-auto whitespace-nowrap pb-1 text-sm text-content-muted sm:mb-4" aria-label="breadcrumb">
          <Link href={`/${locale}`} className="shrink-0 transition-colors hover:text-content-secondary">
            {homeLabel}
          </Link>
          {tool && isImageTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/image`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {imageHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && isPdfTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/pdf`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {pdfHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && isAudioTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/audio`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {audioHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && isFileMergeTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/file-merge`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {fileMergeHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && isTextTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/text`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {textHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && isOtherTool && (
            <>
              <span className="shrink-0">/</span>
              <Link href={`/${locale}/other`} className="shrink-0 font-medium text-content-secondary hover:text-content">
                {otherHubLabel}
              </Link>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
          {tool && !isImageTool && !isAudioTool && !isPdfTool && !isFileMergeTool && !isTextTool && !isOtherTool && (
            <>
              <span className="shrink-0">/</span>
              <span className="shrink-0 rounded bg-surface-hover px-1 py-0.5 text-xs text-content-faint">
                {catLabel}
              </span>
              <span className="shrink-0">/</span>
              <span className="font-medium text-content-secondary">{toolName}</span>
            </>
          )}
        </nav>

        {/* 工具标题 */}
        {tool && (
          <div className="mb-4 min-w-0">
            <div className="flex min-w-0 flex-col gap-1 sm:flex-row sm:flex-wrap sm:items-end sm:gap-x-2">
              <h1 className="flex min-w-0 items-center gap-2 text-xl font-bold text-content sm:text-2xl">
                <span aria-hidden="true" className="shrink-0 font-mono text-content-faint">{tool.icon}</span>
                <span className="min-w-0 break-words">{toolName}</span>
              </h1>
              {toolDesc ? (
                <p className="min-w-0 text-sm leading-relaxed text-content-muted">{toolDesc}</p>
              ) : null}
            </div>
            {showPrivacyTrust ? (
            <aside className="mt-3 border-y border-border-subtle py-2.5" aria-label={t('privacy_trust.label')}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-content-secondary sm:text-sm">
                {[
                  t('privacy_trust.local'),
                  t('privacy_trust.no_upload'),
                  t('privacy_trust.no_server'),
                  t('privacy_trust.no_account'),
                ].map((item) => (
                  <span key={item} className="inline-flex items-center gap-1.5">
                    <span aria-hidden="true" className="font-bold text-syntax-boolean">✓</span>
                    {item}
                  </span>
                ))}
                <Link
                  href={`/${locale}/privacy-first-tools`}
                  className="font-semibold text-content underline decoration-border-strong underline-offset-4 hover:text-content-secondary"
                >
                  {t('privacy_trust.details')}
                </Link>
              </div>
            </aside>
            ) : null}
          </div>
        )}

        <main className="flex flex-1 flex-col lg:min-h-0">
          {/*
            桌面端让工作区使用标题下方的主要视口空间，并限制超宽屏下的最大高度。
            单一功能根节点由 globals.css 撑满工作区，正文紧接在工作区之后。
          */}
          <div
            data-clarity-mask="true"
            className={
              articleBody
                ? 'tool-workspace flex flex-1 flex-col'
                : 'flex flex-1 flex-col lg:min-h-0'
            }
          >
            {children}
          </div>
          {articleBody ? <ToolArticle toolId={toolId} body={articleBody} /> : null}
          {relatedGuideSlug ? (
            <aside className="mt-6 flex flex-col gap-3 rounded-lg border border-border-subtle bg-surface px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-content-faint">{t('blog.related_guide')}</p>
                <p className="mt-1 text-sm leading-6 text-content-secondary">{t('blog.privacy_note')}</p>
              </div>
              <Link
                href={`/${locale}/blog/${relatedGuideSlug}`}
                className="inline-flex shrink-0 items-center justify-center rounded border border-border-strong bg-surface-raised px-3 py-2 text-sm font-semibold text-content transition-colors hover:bg-surface-hover"
              >
                {t('blog.related_guide_action')}
              </Link>
            </aside>
          ) : null}
          {faqItems.length > 0 ? (
            <section className="mt-8 w-full max-w-[1080px] border-t border-border-subtle pt-6" aria-labelledby={faqTitleId}>
              <h2 id={faqTitleId} className="text-xl font-bold text-content">
                {t('blog.faq_title')}
              </h2>
              <dl className="mt-4 grid gap-3 lg:grid-cols-2">
                {faqItems.map((item) => (
                  <div key={item.question} className="rounded-lg border border-border-base bg-surface px-4 py-4">
                    <dt className="font-semibold leading-6 text-content">{item.question}</dt>
                    <dd className="mt-2 text-sm leading-6 text-content-muted">{item.answer}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ) : null}
          {relatedTools.length > 0 ? (
            <section className="mt-8 border-t border-border-subtle pt-6" aria-labelledby={relatedToolsTitleId}>
              <h2 id={relatedToolsTitleId} className="text-xl font-bold text-content">
                {t('blog.related_tools')}
              </h2>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {relatedTools.map((related) => (
                  <li key={related.id}>
                    <Link
                      href={`/${locale}${related.path}`}
                      className="flex h-full items-start gap-2 rounded-lg border border-border-base bg-surface px-4 py-3 transition-colors hover:border-border-strong hover:bg-surface-hover"
                    >
                      <span aria-hidden="true" className="mt-0.5 shrink-0 font-mono text-xs text-content-faint">
                        {related.icon}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-medium text-content">{t(`tools.${related.id}.name`)}</span>
                        <span className="mt-0.5 block text-xs leading-5 text-content-muted line-clamp-2">
                          {t(`tools.${related.id}.description`)}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </main>
        <Footer />
      </div>
      </div>
    </>
  );
};
