import type { ForkOption, RoadSign } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Icon, type IconName } from '../parts/Sprite';
import { learn, seenHints } from '../settings';

/** The two ways side by side. Choosing one folds the card up. */
export function Fork({ onFold }: { onFold: () => void }) {
  const { session, act } = useGame();
  const fork = useHud((hud) => hud.route.fork);
  // Somebody has built a lookout and wonders why it does not tell anything.
  const deserted = useHud(({ people }) =>
    people.jobs.some(({ job, slots, filled }) => job === 'scout' && slots > 0 && filled === 0),
  );
  const explained = useReadable(seenHints).includes('fork');
  if (!fork) return null;
  const close = () => {
    learn('fork');
    onFold();
  };
  const [one, other] = fork.options;
  return (
    <section className="panel fork" aria-label={t.fork.title}>
      <header>
        <strong>{t.fork.title}</strong>
        <span className="soft">{t.fork.arrives(t.format.span(fork.ticks))}</span>
        <span className="soft undecided">{fork.choice === null && t.fork.undecided(session.beastName)}</span>
        <Button icon="minus" className="small" tip={t.fork.fold} onClick={close} />
      </header>
      <div className="ways">
        {fork.options.map((option, i) => (
          <Way
            key={i}
            option={option}
            longer={option.ticks > Math.min(one?.ticks ?? 0, other?.ticks ?? 0)}
            deserted={deserted}
            wanted={fork.beast_prefers === i}
            chosen={fork.choice === i}
            onPick={() => {
              if (act({ do: 'choose_route', option: i })) close();
            }}
          />
        ))}
      </div>
      {!explained && <p>{t.hints.fork.text}</p>}
    </section>
  );
}

const SIGNS: Record<RoadSign, IconName> = { smoke: 'people', calm: 'calm', crows: 'crow' };

interface WayProps {
  option: ForkOption;
  /** Than the other way. */
  longer: boolean;
  /** There is a lookout, but nobody is on it. */
  deserted: boolean;
  wanted: boolean;
  chosen: boolean;
  onPick: () => void;
}

function Way({ option, longer, deserted, wanted, chosen, onPick }: WayProps) {
  const { session } = useGame();
  const { biome, ticks, steep, known, signs, yields, travellers } = option;
  return (
    <button type="button" className="card way" aria-pressed={chosen} onClick={onPick}>
      <span className="way-name">
        <Icon name={biome} />
        <strong>{t.biomes[biome]}</strong>
        {chosen && <Icon name="check" />}
        {wanted && (
          <span className="wanted-way">
            <Icon name="mood" />
            {t.fork.prefers(session.beastName)}
          </span>
        )}
      </span>
      <span>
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
        <span data-tip={deserted ? t.fork.deserted : t.fork.unknown}>
          <Icon name="unknown" />
          {t.fork.known(known)}
        </span>
      )}
      <span className="signs">
        {travellers && (
          <span>
            <Icon name="people" />
            {t.fork.travellers}
          </span>
        )}
        {signs
          .filter((sign) => sign !== 'smoke' || !travellers)
          .map((sign) => (
            <span key={sign}>
              <Icon name={SIGNS[sign]} />
              {t.fork.signs[sign]}
            </span>
          ))}
      </span>
      {!yields && <span className="soft">{deserted ? t.fork.deserted : t.fork.unknown}</span>}
    </button>
  );
}
