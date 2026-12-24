import { Observable } from './observable';

/** An observable value that the browser remembers. */
export function persistent<T>(key: string, initial: T): Observable<T> {
  const value = new Observable(read(key, initial));
  value.subscribe(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value.get()));
    } catch {
      // Private windows may refuse to store anything. The choice then lasts until the page is closed.
    }
  });
  return value;
}

function read<T>(key: string, initial: T): T {
  try {
    const text = localStorage.getItem(key);
    return text === null ? initial : (JSON.parse(text) as T);
  } catch {
    return initial;
  }
}
