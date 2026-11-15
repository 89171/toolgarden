import {
  normalizeLocalFonts,
  type LocalFontErrorCode,
  type LocalFontInfo,
} from './font-preview';

/**
 * 浏览器适配层：封装 Local Font Access API（window.queryLocalFonts）。
 *
 * 纯数据转换在 lib/utils/font-preview.ts，这里只负责浏览器 IO：枚举本机字体、
 * 读取字体文件字节、构造 FontFace。调用方只需要处理判别联合类型的结果。
 *
 * 该 API 目前由 Chromium 系浏览器提供，且要求安全上下文与用户手势触发，
 * 因此不自动扫描，必须由按钮点击调用；不支持时页面走「字体名 + 系统字体栈」兜底。
 */

interface BrowserFontData {
  family?: string;
  fullName?: string;
  postscriptName?: string;
  style?: string;
  blob(): Promise<Blob>;
}

type QueryLocalFonts = (options?: { postscriptNames?: string[] }) => Promise<BrowserFontData[]>;

export interface LocalFontEntry extends LocalFontInfo {
  /** 读取该字体实例的原始字节，供 FontFace 精确渲染。 */
  read: () => Promise<ArrayBuffer>;
}

export type LocalFontQueryOutcome =
  | { ok: true; fonts: LocalFontEntry[] }
  | { ok: false; code: LocalFontErrorCode };

/** 用类型断言而非 global 声明，避免与未来 lib.dom 自带的定义冲突。 */
function getQueryLocalFonts(): QueryLocalFonts | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as Window & { queryLocalFonts?: QueryLocalFonts }).queryLocalFonts;
  return typeof candidate === 'function' ? candidate.bind(window) : null;
}

function isPermissionDenied(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const name = (error as { name?: unknown }).name;
  return name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError';
}

export async function queryInstalledFonts(): Promise<LocalFontQueryOutcome> {
  const query = getQueryLocalFonts();
  if (!query) return { ok: false, code: 'unsupported' };
  if (!window.isSecureContext) return { ok: false, code: 'insecure' };

  try {
    const raw = await query();
    const fonts = normalizeLocalFonts(raw).map<LocalFontEntry>((info) => {
      const data = raw[info.sourceIndex];
      return {
        ...info,
        read: async () => (await data.blob()).arrayBuffer(),
      };
    });
    return { ok: true, fonts };
  } catch (error) {
    return { ok: false, code: isPermissionDenied(error) ? 'permission' : 'failed' };
  }
}

/**
 * 用字体原始字节注册 FontFace。某些系统字体是 TTC 集合或受保护格式，
 * 读取/解析会失败，此时返回 null，由页面回退到 CSS 系统字体栈。
 */
export async function loadLocalFontFace(
  entry: LocalFontEntry,
  family: string,
): Promise<FontFace | null> {
  try {
    const buffer = await entry.read();
    if (!buffer.byteLength) return null;
    const face = new FontFace(family, buffer);
    await face.load();
    return face;
  } catch {
    return null;
  }
}
