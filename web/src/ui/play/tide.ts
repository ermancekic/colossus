/** What the interface reads out of the Shallow Sea: the next deep, what it will cost us, and who is in the water. */
import type { Hud } from '../../generated/types';
import { t } from '../../i18n';
import type { DeepFacts } from '../../i18n/lands';
import { isStill } from './danger';

/** Less health than this is not worth a word, permille. */
const TELLS = 10;
/** So much lead has to be left after the wait, ticks. */
const SPARE = 900;

/** The land, as long as it goes by what a deep lets pass. */
export const seaOf = ({ land }: Pick<Hud, 'land'>) => (land?.gauge === 'draft' ? land : null);

/** We are in a deep that is too much for us, and it is not over. */
export const isWashed = (hud: Pick<Hud, 'land'>): boolean => {
  const deep = seaOf(hud)?.deep;
  return !!deep && deep.ticks === 0 && deep.over > 0 && deep.waves > 0;
};

/** We are in a deep, whether it touches us or not. */
export const isWading = (hud: Pick<Hud, 'land'>): boolean => seaOf(hud)?.awake ?? false;

/** What the next deep is about, as a sentence needs it. `nameOf`: of a building. */
export function deepOf(
  hud: Pick<Hud, 'land' | 'beast' | 'frost'>,
  nameOf: (id: number) => string | null = () => null,
): DeepFacts | null {
  const deep = seaOf(hud)?.deep;
  if (!deep) return null;
  const { span, goods } = t.format;
  return {
    // Nobody is nothing at all too heavy.
    over: deep.over === 0 ? 0 : Math.max(deep.over, 10),
    time: deep.ticks > 0 ? span(deep.ticks) : null,
    waits: span(deep.waits),
    patient: hud.frost.lead > deep.waits + SPARE,
    takes: deep.takes.some((amount) => amount > 0) ? goods(deep.takes, t.goods) : '',
    pieces: deep.takes.reduce((sum, amount) => sum + amount, 0),
    hurt: deep.hurt,
    tears: deep.tears === null ? null : nameOf(deep.tears),
    chokes: deep.chokes < TELLS ? null : t.format.percent(deep.chokes),
    out: deep.out === null ? null : span(deep.out),
    wave: deep.next === null ? null : span(deep.next),
    holds: hud.beast.bracing,
    still: isStill(hud.beast),
    lies: hud.beast.motion === 'exhausted',
  };
}
