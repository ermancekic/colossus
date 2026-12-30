import type { ReactNode } from 'react';
import type { Biome, Catch, ForkOption, RoadSign } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Keyed } from '../parts/Keyed';
import { Icon, type IconName } from '../parts/Sprite';
import { Turn } from '../parts/Turn';
import { learn, seenHints } from '../settings';
import { isDeserted } from './Hints';

/** The two ways side by side, told by signs. Choosing one folds the card up. */
export function Fork({ onFold }: { onFold: () => void }) {
  const { act } = useGame();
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
        <Fact icon="fork" words={stands ? t.fork.ahead : t.fork.arrives(t.format.span(fork.ticks))}>
          {!stands && t.format.span(fork.ticks)}
        </Fact>
        {dark && (
          <span role="img" aria-label={dark} data-tip={`${dark}\n${t.fork.hoursAbout}`}>
            <Icon name={fork.part} />
          </span>
        )}
        {!explained && (
          <span className="explained">
            <Keyed text={t.hints.fork.text} />
          </span>
        )}
        <Button icon="minus" className="small fold" tip={t.fork.fold} onClick={close} />
      </header>
      <div className="ways">
        {fork.options.map((option, i) => (
          <Way
            key={i}
            option={option}
            longer={option.ticks > Math.min(one?.ticks ?? 0, other?.ticks ?? 0)}
            wanted={fork.beast_prefers === i}
            chosen={fork.choice === i}
            deserted={deserted}
            onPick={() => {
              if (act({ do: 'choose_route', option: i })) close();
            }}
          />
        ))}
      </div>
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
/** More or fewer of them than elsewhere. */
const MORE: Partial<Record<RoadSign, boolean>> = { crows: true, calm: false };

interface WayProps {
  option: ForkOption;
  /** Than the other way. */
  longer: boolean;
  wanted: boolean;
  chosen: boolean;
  /** There is a lookout, but nobody is on it. */
  deserted: boolean;
  onPick: () => void;
}

/** A sign with a number or an arrow at most. Its words come on asking. */
function Fact({ icon, words, children }: { icon: IconName; words: string; children?: ReactNode }) {
  return (
    <span className="fact" role="img" aria-label={words.split('\n')[0]} data-tip={words}>
      <Icon name={icon} />
      {children}
    </span>
  );
}

/** One of the two roads: how long and how steep, what grows there, who waits there, and the one thing that land asks of us. */
function Way({ option, longer, wanted, chosen, deserted, onPick }: WayProps) {
  const { session } = useGame();
  const { biome, ticks, steep, grass, known, signs, yields } = option;
  const gain = option.catch?.gain ?? 0;
  const { span, percent } = t.format;
  return (
    <button type="button" className="card way" aria-pressed={chosen} data-sound="ui/road" onClick={onPick}>
      <span className="way-name">
        <Icon name={biome} />
        <strong>{t.lands[biome].name}</strong>
        {chosen && <Icon name="check" />}
        {wanted && (
          <span className="wanted-way">
            <Fact icon="mood" words={`${t.fork.prefers}\n${t.fork.undecided(session.beastName)}`} />
          </span>
        )}
      </span>
      <span>
        <Fact icon={longer ? 'way_long' : 'way_short'} words={t.fork.takes(span(ticks))}>
          {span(ticks)}
        </Fact>
        <Fact
          icon={steep > 0 ? 'road_steep' : 'road_flat'}
          words={steep > 0 ? t.fork.steep(percent(steep)) : t.fork.flat}
        >
          {steep > 0 && `+${percent(steep)}`}
        </Fact>
        {gain > 0 && (
          <Fact icon="frost_falls" words={`${t.fork.gain(span(gain))}\n${t.fork.gainAbout}`}>
            <span className="good">+{span(gain)}</span>
          </Fact>
        )}
      </span>
      <span>
        {yields ? (
          GOODS.map(
            (good, i) =>
              yields[i]! > 0 && (
                <Fact key={good} icon={good} words={`${t.goods[good]}: ${t.fork.yields[yields[i]!]}`}>
                  {'+'.repeat(yields[i]!)}
                </Fact>
              ),
          )
        ) : (
          <Fact icon="unknown" words={`${t.fork.known(known)}\n${deserted ? t.fork.deserted : t.fork.unknown}`}>
            {known.map((good) => (
              <Icon key={good} name={good} />
            ))}
          </Fact>
        )}
        {signs.map((sign) => {
          const own = t.lands[biome].signs?.[sign];
          const [name, about] = own ?? [t.fork.signs[sign], t.fork.signsAbout[sign]];
          const more = MORE[sign];
          return (
            <Fact key={sign} icon={OWN_SIGNS[biome]?.[sign] ?? SIGNS[sign]} words={`${name}\n${about}`}>
              {more !== undefined && <Turn up={more} good={!more} />}
              {sign === 'no_hounds' && <span className="good">0</span>}
            </Fact>
          );
        })}
        {grass > 0 && <Fact icon="satiety" words={`${t.fork.grass(grass)}\n${t.fork.grassAbout}`} />}
      </span>
      {option.catch && <Meets {...option.catch} road={ticks} />}
    </button>
  );
}

/** What that land will ask of us, and whether our town goes with it. The only words on the card besides its name. */
function Meets({ gauge, causes, suits, road, ...halts }: Catch & { road: number }) {
  const words = t.gauges[gauge];
  const price = words.meets(halts);
  return (
    <span
      className={suits ? 'meets' : 'meets costs'}
      data-tip={`${price}\n${words.meetsAbout({ ...halts, road }, causes)}`}
    >
      <Icon name={suits ? 'check' : 'warning'} />
      {price}
    </span>
  );
}
