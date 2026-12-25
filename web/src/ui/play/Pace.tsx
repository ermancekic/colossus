import type { Pace as PaceKind } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { callsOf } from './Hush';

export const PACES: readonly { pace: PaceKind; key: string }[] = [
  { pace: 'rest', key: 'Q' },
  { pace: 'slow', key: 'W' },
  { pace: 'steady', key: 'E' },
  { pace: 'fast', key: 'R' },
];

/** How fast the beast is asked to go, what it does instead, and the horn. */
export function Pace() {
  const { act } = useGame();
  const { pace, motion, down } = useHud((hud) => ({
    pace: hud.beast.pace,
    motion: hud.beast.motion,
    down: hud.people.on_ground,
  }));
  /** So long it could stand still. */
  const lead = useHud(({ frost }) => Math.floor(frost.lead / 50) * 50);
  const wish = useHud(({ beast }) => beast.wish?.wish);
  const wanted: PaceKind | null = wish === 'rest' ? 'rest' : wish === 'stroll' ? 'slow' : null;
  const hears = wish === 'horn';
  const calls = useHud(callsOf);
  const relieves = calls.includes('horn');
  const gauge = useHud(({ land }) => (land && !land.over ? land.gauge : null));
  const loudness = (what: PaceKind | 'horn') =>
    gauge && (what === 'horn' ? t.gauges[gauge].loud : t.gauges[gauge].paces[what]);
  const about = (...lines: (string | false | null)[]) => lines.filter(Boolean).join('\n');
  const willful = motion !== 'walking' && !(motion === 'resting' && pace === 'rest');
  return (
    <div className="pace">
      <div className="row" role="group" aria-label={t.pace[pace]}>
        {PACES.map((entry) => (
          <Button
            key={entry.pace}
            icon={entry.pace}
            className={wanted === entry.pace || (entry.pace === 'rest' && calls.includes('rest')) ? 'wanted' : ''}
            aria-pressed={pace === entry.pace}
            tip={about(
              `${t.pace[entry.pace]} (${entry.key})`,
              t.paceEffect[entry.pace],
              loudness(entry.pace),
              entry.pace === 'rest' && t.canRest(t.format.clock(lead)),
            )}
            onClick={() => act({ do: 'set_pace', pace: entry.pace })}
          />
        ))}
        <Button
          icon="horn"
          className={hears || relieves ? 'apart wanted' : 'apart'}
          off={down === 0 && !hears && !relieves}
          tip={about(
            `${t.horn} (H)`,
            relieves && t.hornRelieves,
            down > 0 && `${t.hornAbout} ${t.people.onGround(down)}.`,
            hears && t.wishes.horn,
            down === 0 && !hears && !relieves && t.nobodyDown,
            !relieves && loudness('horn'),
          )}
          onClick={() => act({ do: 'recall' })}
        >
          {down > 0 && <b className="crew">{down}</b>}
        </Button>
      </div>
      <span className="caption">
        <span className={willful ? 'willful' : ''}>{willful ? t.motion[motion] : t.pace[pace]}</span>
      </span>
    </div>
  );
}
