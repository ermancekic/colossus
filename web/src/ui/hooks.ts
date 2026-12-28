import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Readable } from '../sim/contract';
import { sounds, type SoundName } from '../sound';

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

/** The value from the last render for as long as it says the same. */
export function useSame<T>(value: T): T {
  const kept = useRef(value);
  if (!same(kept.current, value)) kept.current = value;
  return kept.current;
}

/** The height an element has right now, in art pixels. */
export function useHeight(): [React.RefObject<HTMLDivElement | null>, number] {
  const element = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const measure = () => setHeight(element.current?.offsetHeight ?? 0);
    const watcher = new ResizeObserver(measure);
    watcher.observe(element.current!);
    return () => watcher.disconnect();
  }, []);
  return [element, height];
}

/** Keys that are pressed for something else than an answer. N is for silence. */
const SILENT = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'PrintScreen', 'F5', 'F11', 'F12', 'n', 'N']);
/** Nobody commands the beast with these: whoever presses one means the picture. */
const DELIBERATE = new Set([' ', 'Enter', 'Escape']);

/**
 * Whether a key, or a click if it is `null`, ends a moment that has lasted for
 * `passed`. Without `firstMs` anything does. Otherwise nothing does for so long,
 * because it was still meant for the game, and after that no command does.
 */
export const endsMoment = (key: string | null, passed: number, firstMs: number | null): boolean =>
  firstMs === null || (passed >= firstMs && (key === null || DELIBERATE.has(key)));

/** A key or click ends a moment that would otherwise take its time, and does nothing else. `firstMs`: see above. */
export function useSkip(active: boolean, skip: () => void, firstMs: number | null = null): void {
  const latest = useRef(skip);
  useEffect(() => {
    latest.current = skip;
  });
  useEffect(() => {
    if (!active) return;
    const since = performance.now();
    const end = (event: KeyboardEvent | PointerEvent) => {
      const key = event instanceof KeyboardEvent ? event.key : null;
      if (event instanceof KeyboardEvent && (event.repeat || SILENT.has(event.key))) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.stopPropagation();
      event.preventDefault();
      if (endsMoment(key, performance.now() - since, firstMs)) latest.current();
    };
    window.addEventListener('keydown', end, { capture: true });
    window.addEventListener('pointerdown', end, { capture: true });
    return () => {
      window.removeEventListener('keydown', end, { capture: true });
      window.removeEventListener('pointerdown', end, { capture: true });
    };
  }, [active, firstMs]);
}

/** A panel that opens and closes can be heard. */
export function useUnfolding(): void {
  useEffect(() => {
    sounds.play('ui/open');
    return () => sounds.play('ui/close');
  }, []);
}

const told = new Set<string>();
/** Whether it has not been told before. From now on it has. */
export const isNews = (what: string): boolean => !told.has(what) && !!told.add(what);
/** Whoever wants to be told again hears it again. */
export const forgetNews = (): void => told.clear();
/** A card says that it is there, once. When it had to make room and comes back that is no news. */
export function useNews(what: string, sound: SoundName): void {
  useEffect(() => {
    if (isNews(what)) sounds.play(sound);
  }, [what, sound]);
}

/** Window event listener that always sees the latest render. */
export function useWindowEvent<K extends keyof WindowEventMap>(
  type: K,
  handle: (event: WindowEventMap[K]) => void,
  { capture = false } = {},
) {
  const latest = useRef(handle);
  useEffect(() => {
    latest.current = handle;
  });
  useEffect(() => {
    const listen = (event: WindowEventMap[K]) => latest.current(event);
    window.addEventListener(type, listen, { capture });
    return () => window.removeEventListener(type, listen, { capture });
  }, [type, capture]);
}
