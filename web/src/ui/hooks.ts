import { useEffect, useRef, useSyncExternalStore } from 'react';
import type { Readable } from '../sim/contract';

/** Deep comparison of plain data as it comes out of the simulation. */
export function same(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => same((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
}

export const useReadable = <T>(value: Readable<T>): T => useSyncExternalStore(value.subscribe, value.get);

/** A part of an observable value. Renders again only when that part has changed. */
export function useSelect<T, S>(value: Readable<T>, select: (value: T) => S): S {
  const kept = useRef<{ part: S }>(undefined);
  return useSyncExternalStore(value.subscribe, () => {
    const part = select(value.get());
    if (!kept.current || !same(kept.current.part, part)) kept.current = { part };
    return kept.current.part;
  });
}

/** Keys that are held for something else than an answer. */
const SILENT = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'PrintScreen', 'F11', 'F12']);

/** Any key or click ends a moment that would otherwise take its time. */
export function useSkip(active: boolean, skip: () => void): void {
  useWindowEvent('keydown', (event) => {
    if (active && !event.repeat && !SILENT.has(event.key)) skip();
  });
  useWindowEvent('pointerdown', () => active && skip());
}

/** Window event listener that always sees the latest render. */
export function useWindowEvent<K extends keyof WindowEventMap>(type: K, handle: (event: WindowEventMap[K]) => void) {
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    const listen = (event: WindowEventMap[K]) => latest.current(event);
    window.addEventListener(type, listen);
    return () => window.removeEventListener(type, listen);
  }, [type]);
}
