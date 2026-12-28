/** What we say of the Gray Fever: who has it, what helps, and what that costs. */
import type { Care, FeverHud, IllInfo, RagInfo } from '../generated/types';
import { format as f } from './format';
import { capital } from './lands';

const Words = (count: number) => capital(f.words(count));

const cares: Record<Care, string> = {
  nobody: 'Nobody looks after them.',
  herbs: 'Has just had herbs.',
  friend: 'A friend sits by the bed.',
  rag: 'Lies under the yellow rag.',
  ward: 'Lies in the Infirmary.',
};

export const fever = {
  name: 'The Gray Fever',
  /** Beside the number of our people. */
  count: (ill: number) => (ill === 0 ? 'Nobody coughs' : `${Words(ill)} of us ${ill === 1 ? 'coughs' : 'cough'}`),
  countAbout: 'It goes from one to the next. For more than a minute whoever has caught it does not know it.',
  /** Among the worries. `who`: the worst off. */
  alert: ({ ill, more, dies_in, leaves_in }: FeverHud, who: string | null): string => {
    if (leaves_in !== null) return `${who} has folded the blanket: ${f.span(leaves_in)}`;
    if (dies_in !== null) return `${who} is dying of the fever: ${f.span(dies_in)}`;
    if (ill === 0) return 'Nobody coughs, but it is not over';
    return `Fever: ${f.number(ill)} sick${more > 0 ? `, soon ${f.number(ill + more)}` : ''}`;
  },
  /**
   * The one thing that helps most now. `house`: where the yellow rag costs least
   * and helps most. There are many tents, so it is known by the `sick` who sleep there.
   * `cured`: a keeper is at work, and there are herbs for all of them.
   */
  remedy: (fever: FeverHud, house: string | null, sick: readonly string[], cured: boolean): string => {
    const { ill, apart, room, dies_in, leaves_in } = fever;
    if (house !== null) {
      const there = sick.length > 0 ? ` where ${f.list(sick)} ${sick.length === 1 ? 'sleeps' : 'sleep'}` : '';
      const rag = `ang ${apart > 0 ? 'another' : 'the'} yellow rag on ${house}${there}.`;
      return cured ? `Our keepers have herbs for it. If it spreads, h${rag}` : `H${rag}`;
    }
    if (leaves_in !== null) return 'Herbs or a bed under a yellow rag would change that.';
    if (dies_in !== null) return 'Only a keeper with herbs can still help.';
    if (ill === 0) return 'Somebody has it and does not know yet. A yellow rag comes down by itself once it is over.';
    if (apart === ill) return 'All of them lie apart. It has to burn itself out.';
    if (room) return 'There is a bed apart for each of them. Herbs would help even sooner.';
    return 'No house is left for a yellow rag. Keepers with herbs help, the sooner the better.';
  },

  rag: {
    hang: 'Hang the yellow rag',
    take: 'Take down the rag',
    about:
      'Only the sick lie in there then, and nobody outside catches it. One of us has to sit before the door, and no travelers climb up while it hangs.',
    takeAbout: 'The sick go back to their own beds, among the healthy.',
    /** What it costs and brings at once. */
    costs: ({ leave, come }: RagInfo): string => {
      const beds =
        leave === 0
          ? 'nobody loses a bed'
          : leave === 1
            ? 'one of us loses a bed'
            : `${f.words(leave)} of us lose their beds`;
      return come === 0
        ? `${capital(beds)}.`
        : `${Words(come)} of the sick ${come === 1 ? 'moves' : 'move'} in, ${beds}.`;
    },
    watched: (name: string) => `${name} sits before the door.`,
    unwatched: 'Nobody sits before the door. Without that nobody in here gets well.',
  },
  /** Those who lie apart from the healthy in a building. */
  patients: 'Lying here',

  person: {
    name: 'Fever',
    about: 'From 60% on one has to lie down. At 100% it takes life.',
    from: (name: string) => `Has it from ${name}.`,
    lies: 'lying ill',
    ill: (severity: string) => `ill, ${severity}`,
    immune: 'Has had the fever. It does not come back so soon.',
    /** How it goes on as things are now, the most important first. */
    course: ({ care, lies, well_in, lies_in, height_in, dies_in, leaves_in, herbs }: IllInfo): string[] =>
      [
        leaves_in !== null && `Goes down the rope alone in ${f.span(leaves_in)}, so that nobody else catches it.`,
        lies || care !== 'nobody' ? cares[care] : null,
        dies_in !== null && `Dead in ${f.span(dies_in)}.`,
        dies_in === null && well_in !== null && `Well again in ${f.span(well_in)}.`,
        lies_in !== null && `Has to lie down in ${f.span(lies_in)}.`,
        lies && well_in === null && height_in !== null && `At its worst in ${f.span(height_in)}.`,
        care !== 'rag' && care !== 'ward' && `${Words(herbs)} ${herbs === 1 ? 'herb' : 'herbs'} would cure it now.`,
      ].filter((line): line is string => typeof line === 'string'),
  },

  /** On the card of a camp, before anybody is called. */
  camp: 'One of them coughs.',
} as const;
