import { Fragment } from 'react';

/** A key as our texts name it: one capital letter, or F1, in brackets. */
const KEY = /\(([A-Z]|F1)\)/;

/** The keys somebody is told to press, in the order they come. */
export const keysIn = (text: string): string => [...text.matchAll(new RegExp(KEY, 'g'))].map(([, key]) => key).join('');

/** Whatever is shown as a key: several in one pair of brackets as well, and the space bar. */
const SHOWN = /\(((?:[A-Z\d]|F1|Space)(?: [A-Z\d])*)\)/;

/** A sentence in which every key looks like one, so that the eye finds it first. Whoever has it read aloud hears the brackets. */
export function Keyed({ text }: { text: string }) {
  return text.split(SHOWN).map((part, i) =>
    // Every second part is what stood in the brackets.
    i % 2 === 1 ? (
      part.split(' ').map((key) => (
        <kbd key={`${i} ${key}`} className="key">
          <i>(</i>
          {key}
          <i>)</i>
        </kbd>
      ))
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
