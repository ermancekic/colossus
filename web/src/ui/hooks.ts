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
