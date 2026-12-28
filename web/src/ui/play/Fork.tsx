import type { Biome, Catch, ForkOption, RoadSign } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Icon, type IconName } from '../parts/Sprite';
import { learn, seenHints } from '../settings';
import { isDeserted } from './Hints';

/** The two ways side by side. Choosing one folds the card up. */
export function Fork({ onFold }: { onFold: () => void }) {
  const { session, act } = useGame();
  const fork = useHud((hud) => hud.route.fork);
  const deserted = useHud(({ people }) => isDeserted(people));
  const stands = useHud(({ beast }) => beast.motion !== 'walking');
  const explained = useReadable(seenHints).includes('fork');
  if (!fork) return null;
  const dark = t.fork.hours[fork.part];
  const close = () => {
    learn('fork');
    onFold();
  };
  const [one, other] = fork.options;
  return (
    <section className="panel fork" aria-label={t.fork.title}>
      <header>
        <strong>{t.fork.title}</strong>
        <span className="soft" data-tip={dark && t.fork.hoursAbout}>
          {stands ? t.fork.ahead : t.fork.arrives(t.format.span(fork.ticks))}
          {dark}
        </span>
        <span className="soft undecided">{fork.choice === null && t.fork.undecided(session.beastName)}</span>
        <Button icon="minus" className="small" tip={t.fork.fold} onClick={close} />
      </header>
      <div className="ways">
        {fork.options.map((option, i) => (
          <Way
            key={i}
            option={option}
            longer={option.ticks > Math.min(one?.ticks ?? 0, other?.ticks ?? 0)}
            wanted={fork.beast_prefers === i}
            chosen={fork.choice === i}
            onPick={() => {
              if (act({ do: 'choose_route', option: i })) close();
            }}
          />
        ))}
      </div>
      <footer>
        {!explained && <p>{t.hints.fork.text}</p>}
        {one?.yields === null && <p className="soft">{deserted ? t.fork.deserted : t.fork.unknown}</p>}
      </footer>
    </section>
  );
}

const SIGNS: Record<RoadSign, IconName> = {
  smoke: 'people',
  calm: 'reaver',
  crows: 'reaver',
  clouds: 'rain',
  no_hounds: 'hound',
};
/** Who lives in a land instead of those who attack us elsewhere, and what else comes from the sky there. */
const OWN_SIGNS: Partial<Record<Biome, Partial<Record<RoadSign, IconName>>>> = {
  ruins: { calm: 'hushed', crows: 'hushed' },
  desert: { calm: 'dry', crows: 'dry', clouds: 'sandstorm' },
};

interface WayProps {
  option: ForkOption;
  /** Than the other way. */
  longer: boolean;
  wanted: boolean;
  chosen: boolean;
  onPick: () => void;
}

function Way({ option, longer, wanted, chosen, onPick }: WayProps) {
  const { biome, ticks, steep, grass, known, signs, yields } = option;
  const gain = option.catch?.gain ?? 0;
  return (
    <button type="button" className="card way" aria-pressed={chosen} data-sound="ui/road" onClick={onPick}>
      <span className="way-name">
        <Icon name={biome} />
        <strong>{t.lands[biome].name}</strong>
        {chosen && <Icon name="check" />}
        {wanted && (
          <span className="wanted-way">
            <Icon name="mood" />
            {t.fork.prefers}
          </span>
        )}
      </span>
      <span className="road">
        <Icon name={longer ? 'way_long' : 'way_short'} />
        {t.format.span(ticks)}
        <Icon name={steep > 0 ? 'road_steep' : 'road_flat'} className="next" />
        {steep > 0 ? t.fork.steep(t.format.percent(steep)) : t.fork.flat}
      </span>
      {yields ? (
        <span className="yields">
          {GOODS.map((good, i) => (
            <span key={good} data-tip={`${t.goods[good]}: ${t.fork.yields[yields[i]!]}`}>
              <Icon name={good} />
              {'+'.repeat(yields[i]!) || '\u2212'}
            </span>
          ))}
        </span>
      ) : (
        <span>
          <Icon name="unknown" />
          {t.fork.known(known)}
        </span>
      )}
      <span className="signs">
        {gain > 0 && (
          <span className="good" data-tip={`${t.fork.gain(t.format.span(gain))}\n${t.fork.gainAbout}`}>
            <Icon name="frost_falls" />
            {t.fork.gain(t.format.span(gain))}
          </span>
        )}
        {signs.map((sign) => {
          const own = t.lands[biome].signs?.[sign];
          const [name, about] = own ?? [t.fork.signs[sign], t.fork.signsAbout[sign]];
          return (
            <span key={sign} data-tip={`${name}\n${about}`}>
              <Icon name={OWN_SIGNS[biome]?.[sign] ?? SIGNS[sign]} />
              {name}
            </span>
          );
        })}
        {grass > 0 && (
          <span data-tip={`${t.fork.grass(grass)}\n${t.fork.grassAbout}`}>
            <Icon name="satiety" />
            {t.fork.grass(grass)}
          </span>
        )}
      </span>
      {option.catch && <Meets {...option.catch} road={ticks} />}
    </button>
  );
}

/** What that land will ask of us, and whether our town goes with it. */
function Meets({ gauge, causes, suits, road, ...halts }: Catch & { road: number }) {
  const words = t.gauges[gauge];
  const price = words.meets(halts);
  return (
    <span className="meets" data-tip={`${price}\n${words.meetsAbout({ ...halts, road }, causes)}`}>
      <Icon name={suits ? 'check' : 'warning'} />
      {price}{' '}
    </span>
  );
}
