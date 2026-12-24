'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { addRecentTool, parseRecentTools } from '@/lib/utils/recent-tools';

const STORAGE_KEY = 'toolgarden:recent-tools';
const CHANGE_EVENT = 'toolgarden:recent-tools-changed';

function getSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY || event.key === null) onChange();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('pageshow', onChange);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('pageshow', onChange);
  };
}

export function recordRecentTool(toolId: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, addRecentTool(getSnapshot(), toolId));
    window.dispatchEvent(new Event(CHANGE_EVENT));
  } catch {
    // Storage may be disabled or full; tool navigation must still work.
  }
}

export function useRecentTools(): string[] {
  const value = useSyncExternalStore(subscribe, getSnapshot, () => null);
  return useMemo(() => parseRecentTools(value), [value]);
}
