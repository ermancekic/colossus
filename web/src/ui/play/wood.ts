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

/** The Hosts are here and nobody else. Nobody should fight them once they are up. */
export const isHosted = (hud: Pick<Hud, 'war'>): boolean => !hud.war.coming && onlyHosts(hud);

/** They sit among us, or are about to. */
export const areAmongUs = (hud: Pick<Hud, 'war'>): boolean => isHosted(hud) && hud.war.aboard + hud.war.climbing > 0;

/** What helps against them, and until when that has to wait. `calls`: everybody has to hold on for it, and does not yet. */
export function againstHosts(hud: Pick<Hud, 'war' | 'beast'>) {
  const { blows, arms } = hud.war;
  const near = areAmongUs(hud);
  const shakes = blows.shake_off === 0 && !blows.refused[3];
  const holds = hud.beast.bracing;
  return {
    advice: t.war.hosts({ near, arms, shakes, holds }),
    left: near && !arms && blows.shake_off > 0 ? t.format.span(blows.shake_off) : null,
    calls: near && !arms && shakes && !holds,
  };
}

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
    drops: hud.beast.pace === 'fast' && out_in !== null && hud.beast.haste < out_in,
    count: calls_in > 0 ? land.value : loose,
  };
}
