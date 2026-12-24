import { describe, expect, it } from 'vitest';
import { toolRegistry } from '@/lib/tools/registry';
import { addRecentTool, parseRecentTools, RECENT_TOOLS_LIMIT } from './recent-tools';

describe('recent tools', () => {
  it('handles malformed and unexpected stored values', () => {
    for (const value of [null, '{', '{}', 'null', '42']) {
      expect(parseRecentTools(value)).toEqual([]);
    }
  });

  it('removes stale IDs, non-string values and duplicates', () => {
    expect(parseRecentTools('["json-format",null,"removed-tool",7,"json-format","json-diff"]'))
      .toEqual(['json-format', 'json-diff']);
  });

  it('moves repeat visits to the front without duplicates', () => {
    const value = addRecentTool('["json-format","json-diff"]', 'json-diff');
    expect(parseRecentTools(value)).toEqual(['json-diff', 'json-format']);
  });

  it('bounds the history and ignores unregistered visits', () => {
    const ids = toolRegistry.slice(0, RECENT_TOOLS_LIMIT + 2).map((tool) => tool.id);
    const value = ids.reduce((history, id) => addRecentTool(history, id), '[]');
    expect(parseRecentTools(value)).toEqual(ids.toReversed().slice(0, RECENT_TOOLS_LIMIT));
    expect(addRecentTool(value, 'removed-tool')).toBe(value);
  });
});
