import { describe, expect, it } from 'vitest';
import {
  COMMON_SYSTEM_FONTS,
  FONT_PREVIEW_MAX_BYTES,
  buildFontStack,
  filterLocalFonts,
  inferFontStyle,
  normalizeLocalFonts,
  quoteFontFamily,
  validatePreviewFont,
} from '../lib/utils/font-preview';

describe('font preview validation', () => {
  it.each(['sample.ttf', 'sample.OTF', 'sample.woff', 'sample.WOFF2'])('accepts %s', (name) => {
    expect(validatePreviewFont({ name, size: 123 })).toEqual({ ok: true });
  });
  it('rejects empty, unsupported and oversized files', () => {
    expect(validatePreviewFont({ name: 'a.ttf', size: 0 })).toEqual({ ok: false, code: 'empty' });
    expect(validatePreviewFont({ name: 'a.ttf.exe', size: 10 })).toEqual({ ok: false, code: 'format' });
    expect(validatePreviewFont({ name: 'a.ttf', size: FONT_PREVIEW_MAX_BYTES + 1 })).toEqual({ ok: false, code: 'size' });
    expect(validatePreviewFont({ name: 'a.ttf', size: FONT_PREVIEW_MAX_BYTES })).toEqual({ ok: true });
  });
});

const localFonts = [
  { family: 'Arial', fullName: 'Arial Bold', postscriptName: 'Arial-Bold', style: 'Bold' },
  { family: 'Arial', fullName: 'Arial', postscriptName: 'ArialMT', style: 'Regular' },
  { family: 'Arial', fullName: 'Arial Bold', postscriptName: 'Arial-Bold', style: 'Bold' },
  { family: '', fullName: 'Broken', postscriptName: '', style: 'Regular' },
  { family: 'PingFang SC', fullName: 'PingFang SC Regular', postscriptName: 'PingFangSC-Regular', style: 'Regular' },
];

describe('local font normalization', () => {
  it('drops empty families, removes duplicates and keeps the original index', () => {
    const fonts = normalizeLocalFonts(localFonts);
    expect(fonts).toHaveLength(3);
    expect(fonts.map((font) => font.family)).toEqual(['Arial', 'Arial', 'PingFang SC']);
    expect(fonts.map((font) => font.sourceIndex)).toEqual([1, 0, 4]);
    expect(fonts[1].fullName).toBe('Arial Bold');
  });

  it('falls back to family when metadata is missing', () => {
    expect(normalizeLocalFonts([{ family: '  Songti SC  ' }])).toEqual([
      {
        id: '0',
        sourceIndex: 0,
        family: 'Songti SC',
        fullName: 'Songti SC',
        postscriptName: '',
        style: '',
      },
    ]);
  });
});

describe('local font filtering', () => {
  const fonts = normalizeLocalFonts(localFonts);

  it('matches family, full name, PostScript name and style case-insensitively', () => {
    expect(filterLocalFonts(fonts, 'BOLD').map((font) => font.fullName)).toEqual(['Arial Bold']);
    expect(filterLocalFonts(fonts, 'Arial-Bold').map((font) => font.fullName)).toEqual(['Arial Bold']);
    expect(filterLocalFonts(fonts, 'pingfang').map((font) => font.family)).toEqual(['PingFang SC']);
    expect(filterLocalFonts(fonts, 'regular')).toHaveLength(2);
  });

  it('caps rendered results and treats blank queries as no filter', () => {
    expect(filterLocalFonts(fonts, '  ')).toHaveLength(3);
    expect(filterLocalFonts(fonts, '', 2)).toHaveLength(2);
    expect(filterLocalFonts(fonts, '', 0)).toHaveLength(0);
  });
});

describe('font family CSS helpers', () => {
  it('quotes and escapes font names', () => {
    expect(quoteFontFamily('PingFang SC')).toBe('"PingFang SC"');
    expect(quoteFontFamily('a"b\\c')).toBe('"a\\"b\\\\c"');
    expect(buildFontStack('Arial')).toBe('"Arial", sans-serif');
    expect(buildFontStack('Arial', 'monospace')).toBe('"Arial", monospace');
  });

  it.each([
    ['Regular', { weight: 400, italic: false }],
    ['Bold', { weight: 700, italic: false }],
    ['Bold Italic', { weight: 700, italic: true }],
    ['Light', { weight: 300, italic: false }],
    ['ExtraLight', { weight: 200, italic: false }],
    ['SemiBold', { weight: 600, italic: false }],
    ['Black', { weight: 900, italic: false }],
  ])('infers %s as %o', (style, expected) => {
    expect(inferFontStyle(style)).toEqual(expected);
  });

  it('offers a non-trivial list of fallback font names', () => {
    expect(COMMON_SYSTEM_FONTS.length).toBeGreaterThan(10);
    expect(new Set(COMMON_SYSTEM_FONTS).size).toBe(COMMON_SYSTEM_FONTS.length);
  });
});
