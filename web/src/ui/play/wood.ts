/** What the interface reads out of the Sporewood: who is in bloom, and what its edge is about. */
import type { Hud } from '../../generated/types';
import { t } from '../../i18n';

/** The land, as long as it goes by who is in bloom. */
export const woodOf = ({ land }: Pick<Hud, 'land'>) => (land?.gauge === 'bloom' ? land : null);

/** The edge calls right now. */
export const isCalled = (hud: Pick<Hud, 'land'>): boolean => woodOf(hud)?.awake ?? false;

/** Everybody among the houses only wants to put an arm around us. */
export const onlyHosts = ({ war }: Pick<Hud, 'war'>): boolean =>
  war.here.length > 0 && war.here.every(({ kind }) => kind === 'host');

/** What the edge is about, as a sentence needs it. */
export function edgeOf(hud: Pick<Hud, 'land' | 'beast'>) {
  const land = woodOf(hud);
  if (!land?.edge) return null;
  const { calls_in, out_in, tears_in, loose } = land.edge;
  const span = (ticks: number | null) => (ticks === null ? null : t.format.span(ticks));
  return {
    calls: calls_in > 0 ? span(calls_in) : null,
    out: span(out_in),
    tears: span(tears_in),
    loose,
    holds: hud.beast.bracing,
    lies: hud.beast.motion === 'exhausted',
    count: calls_in > 0 ? land.value : loose,
  };
}
