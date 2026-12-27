import { ui } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Hud, WeatherHud } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Icon, Sprite } from '../parts/Sprite';
import { isStill } from './Hush';
import { isExposed, isNear } from './worries';

const { span } = t.format;

function factsOf({ beast, load, land, people }: Hud, { begins }: WeatherHud) {
  return {
    here: begins === 0,
    high: load.sway > 0,
    holds: beast.bracing,
    heard: land?.gauge === 'stir' && !land.over,
    down: people.on_ground > 0,
  };
}

/** What is coming or here, how long it takes, and what helps. In a storm the time until the next gust runs. */
export function WeatherLine({ level }: { level: number }) {
  const line = useHud((hud) => {
    const { weather } = hud.sky;
    if (!weather) return null;
    const { kind, begins, ends, gust, torn } = weather;
    const { name, advice } = t.skies[kind];
    const facts = factsOf(hud, weather);
    const text = !facts.here
      ? t.weather.comes(name, span(begins))
      : gust !== null && isExposed(hud)
        ? t.weather.gust(name, span(gust))
        : torn > 0
          ? t.weather.torn(name, span(torn))
          : t.weather.lasts(name, span(ends));
    // There is nothing to do about it far away, about rain once it is here, unless somebody listens for us, or about open fog.
    const quiet = !isNear(weather) || torn > 0 || (kind === 'rain' && facts.here && !facts.heard);
    return { kind, text, advice: advice(facts), quiet, now: facts.here ? t.hours.now(hud.sky.effects) : '' };
  });
  if (!line) return null;
  const { kind, text, advice, quiet, now } = line;
  return (
    <>
      <li className={`alert level-${level}`} data-tip={[advice, now].filter(Boolean).join('\n')}>
        <Icon name={kind} />
        <span>{text}</span>
      </li>
      {!quiet && <li className="alert remedy">{advice}</li>}
    </>
  );
}

/** Possible for a short time only, and nobody has to: at dusk all sit down by the fire if the beast stands still. */
export function Circle() {
  const circle = useHud(({ sky, beast }) => sky.circle !== null && { left: span(sky.circle), stands: isStill(beast) });
  if (!circle) return null;
  const { ask, gathers } = t.hours.circle;
  return (
    <li className="alert circle" data-tip={t.hours.circleAbout}>
      <Icon name="spirit" />
      <span>{circle.stands ? gathers(circle.left) : ask}</span>
    </li>
  );
}

interface FrontProps {
  weather: WeatherHud;
  width: number;
  /** Where on the belt something lies that is so many units ahead. */
  x: (ahead: number) => number;
}

/** Room for its sign, which walks in front of the beast as long as the weather is over us. */
const SIGN = 16;

/** The weather lies on the belt like another cloth, at its true place, and comes towards the beast. */
export function Front({ weather: { kind, begins, ends }, width, x }: FrontProps) {
  const { frame } = useGame().session;
  const edge = (slot: number) => x((frame.current[slot]! - frame.current[Head.BeastX]!) / 1000);
  const from = Math.max(0, edge(Head.WeatherFrom));
  const to = Math.min(width, edge(Head.WeatherTo));
  if (to - from < SIGN) return null;
  const { name, about } = t.skies[kind];
  const when = begins > 0 ? t.weather.ahead(span(begins), span(ends)) : t.weather.over(span(ends));
  const sign = Math.min(to - SIGN, Math.max(from, x(0) + SIGN));
  return (
    <span
      className="front"
      style={{ left: from, width: to - from }}
      role="img"
      aria-label={`${name}. ${when}`}
      data-tip={`${name}\n${about}\n${when}`}
    >
      <Sprite spec={ui.beltWeather} tag={kind} className="fill" />
      <Icon name={kind} style={{ left: sign - from }} />
    </span>
  );
}
