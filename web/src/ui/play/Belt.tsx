import { city, sites, ui, uiWar } from '../../assets/manifest';
import type { ForkHud, SiteHud, SiteInfo, SiteKind } from '../../generated/types';
import { Head } from '../../generated/layout';
import type { GameSession } from '../../sim/contract';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { layout } from '../scale';
import { lookOf, prospectOf, type SiteLook } from './prospect';

/** World units per art pixel ahead of the beast. */
const UNITS_PER_PIXEL = 7.5;
/** Where the beast walks, as a part of the belt. */
const BEAST_AT = 0.24;
const WIDEST = 460;
/** Room the cards in the upper corners need, with gaps. */
const CORNERS = 390;
/** Frost this far behind is still off the belt. */
const FROST_IN_SIGHT = 2400;
/** An attack that is this far away stands at the end of the belt. */
const RAID_TICKS = 200;

export const SITE_ICONS: Record<SiteKind, IconName> = {
  grove: 'wood',
  berries: 'food',
  rock: 'stone',
  herbs: 'herbs',
  travellers: 'people',
};

/** Ticks until the beast has walked this far at its current speed, `null` while it stands. */
export function ticksTo(session: GameSession, units: number): number | null {
  const speed = session.frame.current[Head.Speed]! / 1000;
  return speed > 0 ? Math.max(0, units / speed) : null;
}

/** The way ahead: the beast, sites at their true distance, the fork, the frost behind and the goal. */
export function Belt({ onFork }: { onFork: () => void }) {
  const { session } = useGame();
  const width = Math.min(WIDEST, useReadable(layout).width - CORNERS) & ~1;
  const beastAt = Math.round(width * BEAST_AT);
  const { route, frost, raid, hounds, tale } = useHud((hud) => ({
    route: hud.route,
    frost: hud.frost,
    raid: hud.war.coming,
    hounds: hud.hounds.distance,
    tale: hud.encounter?.state === 'over' ? null : (hud.encounter?.ahead ?? null),
  }));
  const speed = useReadable(session.speed);
  const walking = speed > 0 && session.frame.current[Head.Speed]! > 0;

  const x = (ahead: number) => beastAt + Math.round(ahead / UNITS_PER_PIXEL);
  const frostX = Math.round((beastAt - 12) * (1 - Math.min(1, frost.distance / FROST_IN_SIGHT)));
  const goalInSight = x(route.journey_left) < width - 14;
  const last = route.leg + 1 >= route.legs;
  // An attack comes closer with the time that is left, hounds are where they are.
  const near = raid ? Math.min(1, raid.ticks / RAID_TICKS) : 0;
  const pennant = raid
    ? raid.ahead
      ? beastAt + 18 + near * (width - beastAt - 50)
      : (beastAt - 18) * (1 - near)
    : hounds === null
      ? null
      : Math.max(8, x(-hounds) - 18);
  return (
    <nav className="belt" aria-label={t.belt.title} style={{ width }}>
      <div className="cloth">
        <Sprite spec={ui.band} tag="left" />
        <Sprite spec={ui.band} tag="middle" className="fill" />
        <Sprite spec={ui.band} tag="right" />
      </div>
      <div className="frost" style={{ width: frostX }}>
        <Sprite spec={ui.bandFrost} tag="cover" className="fill" />
        <Sprite spec={ui.bandFrost} tag="edge" />
      </div>
      <Sprite
        spec={ui.walker}
        tag="walk"
        round={900 / Math.max(1, speed)}
        className={walking ? 'walker' : 'walker still'}
        style={{ left: beastAt - 16 }}
      />
      {route.sites
        .filter((site) => x(site.ahead) < width - 34 && x(site.ahead) > 8)
        .map((site) => (
          <Site key={site.id} site={site} left={x(site.ahead)} />
        ))}
      {!last && x(route.leg_left) < width - 34 && (
        <button
          type="button"
          className="token"
          style={{ left: x(route.leg_left) - 11 }}
          data-tip={forkText(route.fork)}
          aria-label={forkText(route.fork)}
          onClick={onFork}
        >
          <Sprite spec={ui.medal} tag="plain" />
          <Icon name="fork" />
        </button>
      )}
      {tale !== null && x(tale) < width - 34 && x(tale) > 8 && (
        <span
          className="token"
          style={{ left: x(tale) - 11 }}
          data-tip={t.belt.tale}
          role="img"
          aria-label={t.belt.tale}
        >
          <Sprite spec={ui.medal} tag="plain" />
          <Icon name="tale" />
        </span>
      )}
      {pennant !== null && (
        <Sprite
          spec={uiWar.bandDanger}
          tag="wave"
          round={600}
          className="pennant"
          style={{ left: Math.round(pennant) - 8 }}
        />
      )}
      <span
        className="token goal"
        style={{ left: (goalInSight ? x(route.journey_left) : width - 14) - 11 }}
        data-tip={goalText(ticksTo(session, route.journey_left))}
      >
        <Sprite spec={ui.medal} tag="plain" />
        <Icon name="goal" />
      </span>
      <p className="belt-captions">
        <span
          data-tip={
            frost.lead === 0
              ? undefined
              : `${t.belt.frostBehind(t.format.clock(frost.lead))}\n${t.belt.frostTrend[frost.trend + 1]} ${t.belt.frostAbout}`
          }
        >
          <Icon name={(['frost_falls', 'frost', 'frost_gains'] as const)[frost.trend + 1]!} />
          {frost.lead === 0 ? t.belt.frostHere : t.belt.frostBehind(t.format.clock(frost.lead))}
        </span>
        <span>
          <Icon name={route.biome} />
          {t.belt.legs(route.leg + 1, route.legs)}
        </span>
      </p>
    </nav>
  );
}

/** At the steady pace, so that it does not jump. Before it is in sight nobody can say. */
const forkText = (fork: ForkHud | null) => (fork ? t.fork.arrives(t.format.span(fork.ticks)) : t.fork.ahead);

const goalText = (ticks: number | null) =>
  ticks === null ? t.belt.goalResting : t.belt.goal(t.format.duration(ticks));

/** A place as it is shown on the belt and on its own card: a token, with a rope while it is within reach and a flag once a crew is to go there. */
export function SiteToken({ kind, look }: { kind: SiteKind; look: SiteLook }) {
  return (
    <>
      {look === 'reach' && <Sprite spec={city.rope} className="rope" />}
      <Sprite spec={ui.medal} tag={look} className="ring" />
      <Icon name={SITE_ICONS[kind]} />
      {look === 'marked' && <Sprite spec={sites.mark} tag="wave" round={700} className="flag" />}
    </>
  );
}

export const amountOf = ({ kind, amount }: Pick<SiteInfo, 'kind' | 'amount'>): string =>
  kind === 'travellers' ? t.site.waiting(amount) : t.stores.amount(amount, SITE_GOODS[kind]);

const SITE_GOODS = { grove: 'wood', berries: 'food', rock: 'stone', herbs: 'herbs' } as const;

function Site({ site, left }: { site: SiteHud; left: number }) {
  const { session, view, act } = useGame();
  const info = session.site(site.id);
  const prospect = info && prospectOf(info);
  const facts = [amountOf(site), prospect?.text].filter(Boolean);
  const look = lookOf(site);
  const point = (on: boolean) => () => view.hint.set(on ? { type: 'site', id: site.id } : null);
  const mark = (on: boolean) => act({ do: 'mark_site', site: site.id, on });
  return (
    <button
      type="button"
      className={`token ${look}`}
      style={{ left: left - 11 }}
      aria-pressed={site.marked}
      aria-label={`${t.sites[site.kind]}: ${facts.join(', ')}`}
      data-tip={[t.sites[site.kind], ...facts, t.site.byToken(site.marked)].join('\n')}
      onPointerEnter={point(true)}
      onPointerLeave={point(false)}
      onFocus={point(true)}
      onBlur={point(false)}
      // Looking at a place never calls anybody off.
      onClick={() => {
        view.selection.set({ type: 'site', id: site.id });
        if (!site.marked && look !== 'spent') mark(true);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        mark(!site.marked);
      }}
    >
      <SiteToken kind={site.kind} look={look} />
      {/* A flag that nobody follows. */}
      {look === 'marked' && prospect?.tone === 'bad' && <Icon name="warning" className="held" />}
      {site.crew > 0 && <b className="crew">{site.crew}</b>}
    </button>
  );
}
