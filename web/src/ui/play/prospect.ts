import type { Absence, EncounterHud, SiteHud, SiteInfo } from '../../generated/types';
import { t } from '../../i18n';

/** Whoever does this will soon be back at the rope: everything goes as it should. */
const RETURNS: ReadonlySet<Absence> = new Set(['brings', 'away']);

export interface Prospect {
  text: string;
  tone: 'good' | 'open' | 'bad';
  /** Something else keeps all the gatherers for now. */
  kept?: boolean;
}

/** The one thing to know about a place by the road: who goes there and when, or why nobody does. `lies`: the beast is worn out. */
export function prospectOf(info: SiteInfo, lies: boolean): Prospect {
  const { chance, hindrance, marked, hands, absent, bed, amount, crew, comes_in, leaves_in } = info;
  const travellers = info.kind === 'travellers';
  const bad = (text: string): Prospect => ({ text, tone: 'bad' });
  const time = (ticks: number | null) => (ticks === null ? null : t.format.span(ticks));
  if (amount <= 0) return bad(travellers ? t.site.nobodyLeft : t.site.nothingLeft);
  if (crew.length > 0) return { text: t.site.busy(crew.length), tone: 'good' };
  if (chance === 'gone') return bad(t.site.gone);
  if (hindrance === 'danger' && marked) return { text: t.site.waits, tone: 'open' };
  // Nobody can tell it to stop or to slow down now.
  if (lies && (chance === 'late' || hindrance === 'too_fast')) return bad(t.site.beyond);
  if (hindrance && hindrance !== 'no_hands') return bad(t.site.hindrances[hindrance]);
  // Until a place comes within reach they may well be free again.
  if (hindrance && chance !== 'coming') {
    const tone = absent.some(({ why }) => RETURNS.has(why)) ? 'open' : 'bad';
    return { text: t.site.absent(absent), tone, kept: true };
  }
  // Whoever has been there has brought something: no reason for an alarm.
  if (chance === 'late') return { text: t.site.late, tone: amount < info.max ? 'open' : 'bad' };
  if (!marked) {
    return { text: chance === 'now' ? t.site.within(time(leaves_in)) : t.site.comes(time(comes_in)), tone: 'open' };
  }
  const when = chance === 'now' ? 'now' : time(comes_in);
  const text = travellers ? t.site.climb(when, Math.min(hands, amount), amount, bed) : t.site.crew(when, hands);
  return { text, tone: 'good' };
}

export type SiteLook = 'plain' | 'reach' | 'marked' | 'spent';

/** How its token looks. Chosen, within reach and out of reach differ in more than the color. */
export const lookOf = ({ amount, chance, marked }: Pick<SiteHud, 'amount' | 'chance' | 'marked'>): SiteLook =>
  amount <= 0 || chance === 'gone' ? 'spent' : marked ? 'marked' : chance === 'now' ? 'reach' : 'plain';

/** Close enough to be asked, but there is nothing we could do but walk on. Then no card comes. */
export const isBeyondUs = ({ state, arrives, choices }: EncounterHud): boolean =>
  state === 'waiting' && arrives === 0 && choices.slice(0, -1).every(({ blocked }) => blocked !== null);

/** What waits there and when, or why nobody asks us anything. */
export function awaits(encounter: EncounterHud, danger: boolean): string {
  const { kind, state, arrives, choices } = encounter;
  const { title } = t.tales[kind];
  if (state === 'busy') return t.tale.stopping(title);
  if (state !== 'waiting') return title;
  if (arrives > 0) return t.tale.there(title, t.format.span(arrives));
  if (danger) return t.tale.fighting(title);
  if (!isBeyondUs(encounter)) return title;
  const missing = choices.flatMap(({ blocked }) => (blocked?.why === 'not_enough' ? [blocked.missing] : []));
  return missing.length > 0 ? t.tale.lacks(title, missing) : t.tale.useless(title);
}
