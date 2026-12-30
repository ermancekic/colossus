import { Fragment } from 'react';

/** A key as our texts name it: one capital letter, or F1, in brackets. */
const KEY = /\(([A-Z]|F1)\)/;

/** The keys somebody is told to press, in the order they come. */
export const keysIn = (text: string): string => [...text.matchAll(new RegExp(KEY, 'g'))].map(([, key]) => key).join('');

/** A sentence in which every key looks like one, so that the eye finds it first. Whoever has it read aloud hears the brackets. */
export function Keyed({ text }: { text: string }) {
  return text.split(KEY).map((part, i) =>
    // Every second part is what stood in the brackets.
    i % 2 === 1 ? (
      <kbd key={i} className="key">
        <i>(</i>
        {part}
        <i>)</i>
      </kbd>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}
