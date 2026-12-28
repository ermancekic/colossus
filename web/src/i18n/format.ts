import type { Good, Hud } from '../generated/types';

export type Goods = Hud['stores']['amounts'];

const TICKS_PER_SECOND = 10;
/** Order of all amounts per good. */
export const GOODS: readonly Good[] = ['wood', 'stone', 'food', 'herbs'];

const plain = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });
const signed = new Intl.NumberFormat('en', { maximumFractionDigits: 0, signDisplay: 'exceptZero' });
const share = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 });
const listing = new Intl.ListFormat('en', { type: 'conjunction' });
const moment = new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
const minus = (text: string) => text.replace('-', '\u2212');

const number = (value: number) => minus(plain.format(value));
/** An amount of one good. Herbs are the only ones that anybody can count: 1 herb, 1 wood. */
const amount = (count: number, name: string) => `${number(count)} ${count === 1 ? name.replace(/s$/, '') : name}`;
const WORDS =
  'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(
    ' ',
  );

/** Numbers, times and lists the way the game writes them. */
export const format = {
  number,
  amount,
  /** Small numbers the way they are spoken. */
  words: (value: number) => WORDS[value] ?? number(value),
  /** With + or − in front, zero without. */
  signed: (value: number) => minus(signed.format(Math.round(value))),
  percent: (permille: number) => minus(share.format(permille / 1000)),
  /** Minutes and seconds of game time: 3:05. */
  clock: (ticks: number) => {
    const seconds = Math.floor(ticks / TICKS_PER_SECOND);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  },
  /** What is left of something, or how long it takes: 0:25. Never zero before it is over. */
  span: (ticks: number) => {
    const seconds = Math.ceil(ticks / TICKS_PER_SECOND);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  },
  /** Rough length of a span of game time: 25 s, 3 min. */
  duration: (ticks: number) => {
    const seconds = Math.ceil(ticks / TICKS_PER_SECOND);
    return seconds < 100 ? `${seconds}\u00a0s` : `${number(Math.round(seconds / 60))}\u00a0min`;
  },
  list: (parts: readonly string[]) => listing.format(parts),
  /** All goods that are not zero: 10 wood and 4 stone. */
  goods: (amounts: Goods, names: Record<Good, string>) =>
    listing.format(GOODS.flatMap((good, i) => (amounts[i] ? [amount(amounts[i], names[good])] : []))),
  /** Names with how often they occur: 3× tent, house. */
  counted: (names: readonly string[]): string[] => {
    const counts = new Map<string, number>();
    for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
    return [...counts].map(([name, count]) => (count > 1 ? `${number(count)}×\u00a0${name}` : name));
  },
  date: (milliseconds: number) => moment.format(milliseconds),
};
