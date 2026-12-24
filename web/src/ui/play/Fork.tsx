import type { ForkOption } from '../../generated/types';
import { GOODS, useTexts } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Sprite';
import { learn, seenHints } from '../settings';
import { ticksTo } from './Belt';

/** The two ways side by side. Choosing one folds the card up. */
export function Fork({ open, onOpen }: { open: boolean; onOpen: (open: boolean) => void }) {
  const t = useTexts();
  const { session, act } = useGame();
  const fork = useHud((hud) => hud.route.fork);
  const explained = useReadable(seenHints).includes('fork');
  if (!fork) return null;
  const ticks = ticksTo(session, fork.ahead);
  const arrives = ticks === null ? t.belt.forkResting : t.fork.arrives(t.format.duration(ticks));
  const chosen = fork.choice === null ? null : fork.options[fork.choice]!;
  if (!open) {
    return (
      <Button
        icon={chosen ? chosen.biome : 'fork'}
        className="fork-chip"
        tip={t.fork.unfold}
        onClick={() => onOpen(true)}
      >
        {chosen ? `${t.fork.chosen}: ${t.biomes[chosen.biome]}` : arrives}
      </Button>
    );
  }
  const close = () => {
    learn('fork');
    onOpen(false);
  };
  const lengths = fork.options.map((option) => option.length);
  return (
    <section className="panel fork" aria-label={t.fork.title}>
      <header>
        <strong>{t.fork.title}</strong>
        <span className="soft" data-tip={t.fork.undecided(session.beastName)}>
          {arrives}
        </span>
        <Button icon="minus" className="small" tip={t.fork.fold} onClick={close} />
      </header>
      <div className="ways">
        {fork.options.map((option, i) => (
          <Way
            key={i}
            option={option}
            length={
              option.length > Math.min(...lengths) ? 'long' : option.length < Math.max(...lengths) ? 'short' : 'same'
            }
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

interface WayProps {
  option: ForkOption;
  /** Compared with the other way. */
  length: 'short' | 'long' | 'same';
  wanted: boolean;
  chosen: boolean;
  onPick: () => void;
}

function Way({ option, length, wanted, chosen, onPick }: WayProps) {
  const t = useTexts();
  const { session } = useGame();
  const ticks = ticksTo(session, option.length);
  return (
    <button type="button" className="card way" aria-pressed={chosen} onClick={onPick}>
      <span className="way-name">
        <Icon name={option.biome} />
        <strong>{t.biomes[option.biome]}</strong>
        {chosen && <Icon name="check" />}
      </span>
      <span className="pair">
        <span>
          <Icon name="length" />
          {ticks === null ? t.fork.lengths[length] : t.format.duration(ticks)}
        </span>
        <span>
          <Icon name="steep" />
          {t.fork.strain(option.steep > 0 ? t.format.signed(option.steep / 10) : '')}
        </span>
      </span>
      {option.yields ? (
        <span className="yields">
          {GOODS.map((good, i) => (
            <span key={good} data-tip={`${t.goods[good]}: ${t.fork.yields[option.yields![i]!]}`}>
              <Icon name={good} />
              {'+'.repeat(option.yields![i]!) || '\u2212'}
            </span>
          ))}
        </span>
      ) : (
        <span className="soft">
          <Icon name="unknown" />
          {t.fork.unknown}
        </span>
      )}
      <span className="pair">
        {option.travellers && (
          <span>
            <Icon name="people" />
            {t.fork.travellers}
          </span>
        )}
        {wanted && (
          <span className="wanted-way">
            <Icon name="mood" />
            {t.fork.prefers(session.beastName)}
          </span>
        )}
      </span>
    </button>
  );
}
