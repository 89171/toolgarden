import { getToolById } from '@/lib/tools/registry';

export const RECENT_TOOLS_LIMIT = 8;

/** Treat browser storage as untrusted and discard removed or duplicate tools. */
export function parseRecentTools(value: string | null): string[] {
  try {
    const parsed: unknown = JSON.parse(value ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return [...new Set(parsed.filter(
      (id): id is string => typeof id === 'string' && Boolean(getToolById(id)),
    ))].slice(0, RECENT_TOOLS_LIMIT);
  } catch {
    return [];
  }
}

export function addRecentTool(value: string | null, toolId: string): string {
  const previous = parseRecentTools(value);
  return JSON.stringify(
    getToolById(toolId)
      ? [toolId, ...previous.filter((id) => id !== toolId)].slice(0, RECENT_TOOLS_LIMIT)
      : previous,
  );
}
