import type { Good, Hud } from '../generated/types';

export type Goods = Hud['stores']['amounts'];

const TICKS_PER_SECOND = 10;
/** Order of all amounts per good. */
export const GOODS: readonly Good[] = ['wood', 'stone', 'food', 'herbs'];

/** Numbers, times and lists the way a language writes them. */
export function formats(locale: 'de' | 'en') {
  const plain = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 });
  const signed = new Intl.NumberFormat(locale, { maximumFractionDigits: 0, signDisplay: 'exceptZero' });
  const share = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 0 });
  const listing = new Intl.ListFormat(locale, { type: 'conjunction' });
  const moment = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' });
  const minus = (text: string) => text.replace('-', '\u2212');

  const number = (value: number) => minus(plain.format(value));

  return {
    number,
    /** With + or − in front, zero without. */
    signed: (value: number) => minus(signed.format(Math.round(value))),
    percent: (permille: number) => minus(share.format(permille / 1000)),
    /** Minutes and seconds of game time: 3:05. */
    clock: (ticks: number) => {
      const seconds = Math.floor(ticks / TICKS_PER_SECOND);
      return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    },
    /** Rough length of a span of game time: 25 s, 3 min. */
    duration: (ticks: number) => {
      const seconds = Math.ceil(ticks / TICKS_PER_SECOND);
      return seconds < 100 ? `${seconds}\u00a0s` : `${number(Math.round(seconds / 60))}\u00a0min`;
    },
    list: (parts: readonly string[]) => listing.format(parts),
    /** All goods that are not zero: 10 Holz und 4 Stein. */
    goods: (amounts: Goods, names: Record<Good, string>) =>
      listing.format(GOODS.flatMap((good, i) => (amounts[i] ? [`${number(amounts[i])} ${names[good]}`] : []))),
    /** Names with how often they occur: 3× Zelt und Haus. */
    counted: (names: readonly string[]) => {
      const counts = new Map<string, number>();
      for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1);
      return listing.format([...counts].map(([name, count]) => (count > 1 ? `${number(count)}×\u00a0${name}` : name)));
    },
    date: (milliseconds: number) => moment.format(milliseconds),
  };
}

export type Formats = ReturnType<typeof formats>;
