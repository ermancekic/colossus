import { ui } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Hud, WeatherHud } from '../../generated/types';
import { t } from '../../i18n';
import { useGame } from '../game';
import { Icon, Sprite } from '../parts/Sprite';
import { isExposed } from './worries';

const { span } = t.format;

function factsOf({ beast, load, land, people }: Hud, { begins, gust }: WeatherHud) {
  return {
    here: begins === 0,
    still: begins === 0 && gust === null,
    high: load.sway > 0,
    holds: beast.bracing,
    heard: land?.gauge === 'stir' && !land.over,
    down: people.on_ground > 0,
  };
}

/** What is coming or here, how long it takes, and what helps. In a storm the time until the next gust runs. */
export function weatherLine(hud: Hud) {
  const { weather } = hud.sky;
  if (!weather) return null;
  const { kind, begins, ends, gust, torn } = weather;
  const { name, about, advice } = t.skies[kind];
  const facts = factsOf(hud, weather);
  const [text, left] = !facts.here
    ? [t.weather.comes(name, span(begins)), begins]
    : gust !== null && isExposed(hud)
      ? [t.weather.gust(name, span(gust)), gust]
      : torn > 0
        ? [t.weather.torn(name, span(torn)), torn]
        : [t.weather.lasts(name, span(ends)), ends];
  return { kind, text, about, advice: advice(facts), left: span(left) };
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
