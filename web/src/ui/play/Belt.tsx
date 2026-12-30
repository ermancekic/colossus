import { city, sites, ui, uiWar } from '../../assets/manifest';
import type { Biome, ForkHud, MarkHud, SiteHud, SiteInfo, SiteKind } from '../../generated/types';
import { Head } from '../../generated/layout';
import { isRisky } from '../../game/risk';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { layout } from '../scale';
import { inDanger } from './danger';
import { areUp, isFree, signAt, signOf } from './dunes';
import { LandNumber } from './Land';
import { awaits, lookOf, prospectOf, type SiteLook } from './prospect';
import { Front } from './Weather';

/** World units per art pixel ahead of the beast. */
const UNITS_PER_PIXEL = 7.5;
/** Half of the walking beast, in units of the road. */
const WALKER = 75;
/** Where the beast walks, as a part of the belt. */
const BEAST_AT = 0.24;
const WIDEST = 460;
/** Room the cards in the upper corners need, with gaps. */
const CORNERS = 390;
/** Frost this far behind is still off the belt. */
const FROST_IN_SIGHT = 2400;
/** An attack that is this far away stands at the end of the belt. */
const RAID_TICKS = 200;

/** Where so much is hidden the belt is as dark as it gets, permille. */
const DARKEST = 300;

export const SITE_ICONS: Record<SiteKind, IconName> = {
  grove: 'wood',
  berries: 'food',
  rock: 'stone',
  herbs: 'herbs',
  travellers: 'people',
};

/** The way ahead: the beast, sites at their true distance, the fork, the frost behind and the goal. */
export function Belt({ onFork, onTale }: { onFork: () => void; onTale: () => void }) {
  const { session } = useGame();
  const width = Math.min(WIDEST, useReadable(layout).width - CORNERS) & ~1;
  const beastAt = Math.round(width * BEAST_AT);
  const { route, frost, cold, raid, hounds, tale, told, empty, limit, up, weather, hidden } = useHud((hud) => ({
    route: hud.route,
    empty: hud.land?.over ?? false,
    limit: hud.land?.ringer?.limit ?? null,
    up: areUp(hud),
    frost: hud.frost,
    /** How much of a worry the Frost is. */
    cold: hud.alerts.find(({ code }) => code === 'frost_near')?.level ?? 0,
    raid: hud.war.coming,
    hounds: hud.hounds.distance,
    tale: hud.encounter?.state === 'over' ? null : (hud.encounter?.ahead ?? null),
    told: hud.encounter && awaits(hud.encounter, inDanger(hud)),
    weather: hud.sky.weather,
    /** Permille of what is usually in sight that night or fog hides. */
    hidden: -(hud.sky.effects.find(({ what }) => what === 'sight')?.amount ?? 0),
  }));
  const speed = useReadable(session.speed);
  const walking = speed > 0 && session.frame.current[Head.Speed]! > 0;

  const x = (ahead: number) => beastAt + Math.round(ahead / UNITS_PER_PIXEL);
  const isOnIt = ({ ahead }: { ahead: number }) => x(ahead) < width - 34 && x(ahead) > 8;
  /** Middles of the tokens a sign on the cloth would be hidden by. */
  const tokens = [
    ...route.sites.map(({ ahead }) => ahead),
    ...(tale === null ? [] : [tale]),
    route.leg_left,
    -WALKER,
    WALKER,
  ].map(x);
  const frostX = Math.round((beastAt - 12) * (1 - Math.min(1, frost.distance / FROST_IN_SIGHT)));
  const chosen = route.fork && route.fork.choice !== null ? route.fork.options[route.fork.choice]!.biome : null;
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
      {hidden > 0 && (
        <div className="unseen" style={{ left: x(route.sight), opacity: Math.min(1, hidden / DARKEST) * 0.55 }} />
      )}
      {weather && <Front weather={weather} width={width} x={x} />}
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
      {route.marks
        .filter(isOnIt)
        .map((mark, i) =>
          mark.kind === 'deep' ? (
            <Deep key={i} mark={mark} left={x(mark.ahead)} tokens={tokens} />
          ) : mark.width > 0 ? (
            <Shade key={i} mark={mark} up={up} left={x(mark.ahead)} tokens={tokens} />
          ) : (
            <Mark key={i} mark={mark} last={last} empty={empty} limit={limit} left={x(mark.ahead)} />
          ),
        )}
      {route.sites.filter(isOnIt).map((site) => (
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
          <Sprite spec={ui.medal} tag={chosen ? 'marked' : 'plain'} />
          {/* Once the way is chosen it leads into that land. */}
          <Icon name={chosen ?? 'fork'} />
        </button>
      )}
      {tale !== null && told !== null && x(tale) < width - 34 && x(tale) > 8 && (
        <button
          type="button"
          className="token"
          style={{ left: x(tale) - 11 }}
          data-tip={told}
          aria-label={told}
          onClick={onTale}
        >
          <Sprite spec={ui.medal} tag="plain" />
          <Icon name="tale" />
        </button>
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
        data-tip={t.belt.goal(t.format.span(route.journey_ticks))}
      >
        <Sprite spec={ui.medal} tag="plain" />
        <Icon name="goal" />
      </span>
      <p className="belt-captions">
        <span
          className={`lead level-${cold}`}
          aria-label={frost.lead === 0 ? t.belt.frostHere : t.belt.frostBehind(t.format.clock(frost.lead))}
          data-tip={
            frost.lead === 0
              ? t.belt.frostHere
              : `${t.belt.frostBehind(t.format.clock(frost.lead))}\n${t.belt.frostTrend[frost.trend + 1]} ${t.belt.frostAbout}`
          }
        >
          <Icon name={(['frost_falls', 'frost', 'frost_gains'] as const)[frost.trend + 1]!} />
          <strong>{t.format.clock(frost.lead)}</strong>
        </span>
        <LandNumber />
        <Stretches leg={route.leg} legs={route.legs} biome={route.biome} />
      </p>
    </nav>
  );
}

/** How far we have come: a notch for every stretch, and the land we are in. */
function Stretches({ leg, legs, biome }: { leg: number; legs: number; biome: Biome }) {
  const { lesson, about } = t.lands[biome];
  const count = t.belt.legs(leg + 1, legs);
  return (
    <span className="stretches" aria-label={count} data-tip={`${t.legTitle(biome)}\n${count}\n${lesson}\n${about}`}>
      <Icon name={biome} />
      {Array.from({ length: legs }, (_, i) => (
        <i key={i} className={i < leg ? 'notch done' : i === leg ? 'notch here' : 'notch'} />
      ))}
    </span>
  );
}

/** At the steady pace, so that it does not jump. Before it is in sight nobody can say. */
function forkText(fork: ForkHud | null): string {
  if (!fork) return t.fork.ahead;
  const chosen = fork.choice === null ? null : `${t.fork.chosen}: ${t.lands[fork.options[fork.choice]!.biome].name}`;
  return [t.fork.arrives(t.format.span(fork.ticks)), chosen].filter(Boolean).join('\n');
}

/** A place as it is shown on the belt and on its own card: a token, with a rope while it is within reach and a flag once a crew is to go there. */
export function SiteToken({ kind, look, ill }: { kind: SiteKind; look: SiteLook; ill: number }) {
  return (
    <>
      {look === 'reach' && <Sprite spec={city.rope} className="rope" />}
      <Sprite spec={ui.medal} tag={look} className="ring" />
      {/* Whoever coughs can be seen from here. */}
      <Icon name={ill > 0 ? 'ill' : SITE_ICONS[kind]} />
      {look === 'marked' && <Sprite spec={sites.mark} tag="wave" round={700} className="flag" />}
    </>
  );
}

export const amountOf = ({ kind, amount }: Pick<SiteInfo, 'kind' | 'amount'>): string =>
  kind === 'travellers' ? t.site.waiting(amount) : t.stores.amount(amount, SITE_GOODS[kind]);

const SITE_GOODS = { grove: 'wood', berries: 'food', rock: 'stone', herbs: 'herbs' } as const;

interface MarkProps {
  mark: MarkHud;
  last: boolean;
  empty: boolean;
  /** Permille, once he is in sight. */
  limit: number | null;
  left: number;
}

/** A place that is no site: nobody climbs down there, but it is good to know of it. */
function Mark({ mark: { kind, state, ...mark }, last, empty, limit, left }: MarkProps) {
  const { name, about } = t.marks[kind];
  const told = about({ ...mark, limit: limit === null ? null : t.format.percent(limit), state, last, empty });
  return (
    <span
      className={`token mark ${state}`}
      style={{ left: left - 11 }}
      role="img"
      aria-label={`${name}: ${told}`}
      data-tip={`${name}\n${told}`}
    >
      <Sprite spec={ui.medal} tag={state === 'over' ? 'spent' : 'plain'} />
      <Icon name="ringer" />
    </span>
  );
}

interface StretchProps {
  mark: MarkHud;
  left: number;
  tokens: readonly number[];
}

/** A stretch of the road below the water, with what it lets pass: red as long as that is less than we weigh. */
function Deep({ mark, left, tokens }: StretchProps) {
  const { kind, width, holds, over } = mark;
  const { name, about } = t.marks[kind];
  const told = about({ ...mark, limit: null, last: false, empty: false });
  const wide = Math.round(width / UNITS_PER_PIXEL);
  const from = left - (wide >> 1);
  const at = signAt(from, wide, tokens);
  return (
    <span
      className={`shade deep ${holds === null ? 'over' : over ? 'heavy' : ''}`}
      style={{ left: from, width: wide }}
      role="img"
      aria-label={`${name}: ${told}`}
      data-tip={`${name}\n${told}`}
    >
      {/* Half a number would be a wrong one. */}
      {holds !== null && isFree(at, tokens) && <b style={{ left: at - from }}>{Math.round(holds / 10)}</b>}
    </span>
  );
}

/** A stretch of the road in the shade, with a sign of who lies there, that nobody does, or that nobody knows yet. */
function Shade({
  mark,
  up,
  left,
  tokens,
}: StretchProps & { /** Whoever lay there has not had enough yet. */ up: boolean }) {
  const { kind, width } = mark;
  // Once they are gone it is a shade like any other.
  const state = mark.state === 'active' && !up ? 'idle' : mark.state;
  const { name, about } = t.marks[kind];
  const told = about({ ...mark, limit: null, state, last: false, empty: false });
  const wide = Math.round(width / UNITS_PER_PIXEL);
  const from = left - (wide >> 1);
  return (
    <span
      className={`shade ${state}`}
      style={{ left: from, width: wide }}
      role="img"
      aria-label={`${name}: ${told}`}
      data-tip={`${name}\n${told}`}
    >
      {state !== 'over' && (
        <Icon
          name={state === 'active' ? 'dry' : signOf(mark.sleepers)}
          style={{ left: signAt(from, wide, tokens) - from }}
        />
      )}
    </span>
  );
}

function Site({ site, left }: { site: SiteHud; left: number }) {
  const { session, view, act } = useGame();
  const info = session.site(site.id);
  const lies = useHud(({ beast }) => beast.motion === 'exhausted');
  const prospect = info && prospectOf(info, lies);
  const facts = [
    amountOf(site),
    site.mirage && t.site.shimmers,
    prospect?.text,
    site.wakes && t.site.wakes(site.wakes),
  ].filter(Boolean);
  const look = lookOf(site);
  const point = (on: boolean) => () => view.hint.set(on ? { type: 'site', id: site.id } : null);
  const mark = (on: boolean) => act({ do: 'mark_site', site: site.id, on });
  return (
    <button
      type="button"
      className={`token ${look} ${site.mirage ? 'mirage' : ''}`}
      style={{ left: left - 11 }}
      data-teach={`site-${site.id}`}
      aria-pressed={site.marked}
      aria-label={`${t.siteName(site)}: ${facts.join(', ')}`}
      data-tip={[t.siteName(site), ...facts, t.site.byToken(site.marked, isRisky(site))].join('\n')}
      onPointerEnter={point(true)}
      onPointerLeave={point(false)}
      onFocus={point(true)}
      onBlur={point(false)}
      // Looking at a place never calls anybody off.
      onClick={() => {
        view.selection.set({ type: 'site', id: site.id });
        if (!site.marked && look !== 'spent' && !isRisky(site)) mark(true);
      }}
      onContextMenu={(event) => {
        event.preventDefault();
        mark(!site.marked);
      }}
    >
      <SiteToken kind={site.kind} look={look} ill={site.ill} />
      {/* A flag that nobody follows. */}
      {look === 'marked' && prospect?.tone === 'bad' && <Icon name="warning" className="held" />}
      {site.crew > 0 && <b className="crew">{site.crew}</b>}
    </button>
  );
}
