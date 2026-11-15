export const FONT_PREVIEW_ACCEPT = '.ttf,.otf,.woff,.woff2';
export const FONT_PREVIEW_MAX_BYTES = 30 * 1024 * 1024;
export type FontPreviewError = 'empty' | 'format' | 'size' | 'load';

/** 读取本机已安装字体时可能遇到的失败原因。 */
export type LocalFontErrorCode = 'unsupported' | 'insecure' | 'permission' | 'failed';

export function validatePreviewFont(file: { name: string; size: number }):
  { ok: true } | { ok: false; code: FontPreviewError } {
  if (!file.size) return { ok: false, code: 'empty' };
  if (file.size > FONT_PREVIEW_MAX_BYTES) return { ok: false, code: 'size' };
  if (!/\.(ttf|otf|woff2?)$/i.test(file.name)) return { ok: false, code: 'format' };
  return { ok: true };
}

/** Local Font Access API 的 FontData 中本工具需要的字段。字段按可选处理，兼容旧版实现。 */
export interface LocalFontLike {
  family?: string;
  fullName?: string;
  postscriptName?: string;
  style?: string;
}

/** 归一化后的字体描述，纯数据，可安全地放进 React state。 */
export interface LocalFontInfo {
  /** 原始枚举结果的下标，供适配层回查 FontData.blob()。 */
  id: string;
  sourceIndex: number;
  family: string;
  fullName: string;
  postscriptName: string;
  style: string;
}

/**
 * 归一化系统字体枚举结果：丢弃无 family 的条目、按 family + fullName + style 去重，
 * 并按 family / fullName 排序。保留 sourceIndex 以便后续读取对应字体文件。
 */
export function normalizeLocalFonts(entries: readonly LocalFontLike[]): LocalFontInfo[] {
  const seen = new Set<string>();
  const fonts: LocalFontInfo[] = [];

  entries.forEach((entry, index) => {
    const family = (entry.family ?? '').trim();
    if (!family) return;
    const fullName = (entry.fullName ?? '').trim() || family;
    const postscriptName = (entry.postscriptName ?? '').trim();
    const style = (entry.style ?? '').trim();
    const key = `${family}\u0000${fullName}\u0000${style}`;
    if (seen.has(key)) return;
    seen.add(key);
    fonts.push({ id: String(index), sourceIndex: index, family, fullName, postscriptName, style });
  });

  return fonts.sort(
    (a, b) =>
      a.family.localeCompare(b.family) ||
      a.fullName.localeCompare(b.fullName) ||
      a.sourceIndex - b.sourceIndex,
  );
}

/** 按 family / fullName / PostScript 名 / 样式搜索，并限制一次渲染的条目数。 */
export function filterLocalFonts<T extends LocalFontInfo>(
  fonts: readonly T[],
  query: string,
  limit = 120,
): T[] {
  const needle = query.trim().toLocaleLowerCase();
  const matched = needle
    ? fonts.filter((font) =>
        [font.family, font.fullName, font.postscriptName, font.style].some((field) =>
          field.toLocaleLowerCase().includes(needle),
        ),
      )
    : fonts;
  return matched.slice(0, Math.max(0, limit));
}

/** 把字体名转成可安全嵌入 CSS 的带引号字符串。 */
export function quoteFontFamily(family: string): string {
  return `"${family.replace(/["\\]/g, '\\$&')}"`;
}

/** 生成预览用的 font-family 栈。 */
export function buildFontStack(family: string, fallback = 'sans-serif'): string {
  return `${quoteFontFamily(family)}, ${fallback}`;
}

export interface FontStyleGuess {
  weight: number;
  italic: boolean;
}

/** 从字体的 style 描述推断字重与斜体，用于无法读取字体文件时的 CSS 回退。 */
export function inferFontStyle(style: string): FontStyleGuess {
  const value = style.toLocaleLowerCase();
  const italic = /italic|oblique|kursiv/.test(value);
  let weight = 400;
  if (/extra\s?light|ultra\s?light/.test(value)) weight = 200;
  else if (/hairline|thin/.test(value)) weight = 100;
  else if (/light/.test(value)) weight = 300;
  else if (/medium/.test(value)) weight = 500;
  else if (/semi\s?bold|demi\s?bold/.test(value)) weight = 600;
  else if (/extra\s?bold|ultra\s?bold/.test(value)) weight = 800;
  else if (/black|heavy/.test(value)) weight = 900;
  else if (/bold/.test(value)) weight = 700;
  return { weight, italic };
}

/**
 * 跨浏览器通用的常见字体名候选。浏览器不支持 Local Font Access API 时，
 * 仍可用这些名称或手动输入的名称调用系统字体栈；未安装的名称会自然回退。
 */
export const COMMON_SYSTEM_FONTS = [
  'Arial',
  'Helvetica',
  'Helvetica Neue',
  'Times New Roman',
  'Georgia',
  'Verdana',
  'Trebuchet MS',
  'Courier New',
  'Consolas',
  'Menlo',
  'Monaco',
  'Impact',
  'PingFang SC',
  'Hiragino Sans GB',
  'Heiti SC',
  'Songti SC',
  'STKaiti',
  'Microsoft YaHei',
  'SimSun',
  'KaiTi',
  'Noto Sans CJK SC',
  'Source Han Sans SC',
] as const;
