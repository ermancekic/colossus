import type { Pace as PaceKind } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { hasteAbout, restAbout } from './dunes';
import { callsOf, deafTo, relievesWatch } from './Hush';

export const PACES: readonly { pace: PaceKind; key: string }[] = [
  { pace: 'rest', key: 'Q' },
  { pace: 'slow', key: 'W' },
  { pace: 'steady', key: 'E' },
  { pace: 'fast', key: 'R' },
];

/** How fast the beast is asked to go, what it does instead if it does, and the horn. */
export function Pace() {
  const { act, named } = useGame();
  const advised = useReadable(named);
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
  const relieves = useHud(relievesWatch);
  const deaf = useHud(deafTo);
  const gauge = useHud(({ land }) => (land && !land.over ? land.gauge : null));
  /** Permille that a rest gives more or less than usual. */
  const recovery = useHud(({ sky }) => sky.effects.find(({ what }) => what === 'recovery')?.amount ?? 0);
  /** What a rest is worth right here, where that depends on the place. */
  const here = useHud(restAbout);
  const weak = useHud(hasteAbout);
  const matters = (what: PaceKind | 'horn') =>
    gauge && (what !== 'horn' ? t.gauges[gauge].paces[what] : gauge === 'stir' && t.gauges.stir.loud);
  const about = (...lines: (string | false | null)[]) => lines.filter(Boolean).join('\n');
  const willful = motion !== 'walking' && !(motion === 'resting' && pace === 'rest');
  return (
    <div className="pace">
      {/* What is chosen has its golden edge. Only when the beast does something else that is worth a word. */}
      {willful && <span className="willful">{t.motion[motion]}</span>}
      <div className="row" role="group" aria-label={t.pace[pace]}>
        {PACES.map((entry) => (
          <Button
            key={entry.pace}
            data-teach={`pace-${entry.pace}`}
            icon={entry.pace}
            calls={
              (wanted === entry.pace ||
                calls.some((call) => call === entry.pace) ||
                (advised.includes(entry.key) && pace !== entry.pace)) &&
              entry.key
            }
            aria-pressed={pace === entry.pace}
            tip={about(
              `${t.pace[entry.pace]} (${entry.key})`,
              t.paceEffect[entry.pace],
              (entry.pace === 'rest' && here) || (entry.pace === 'fast' && weak) || matters(entry.pace),
              entry.pace === 'rest' && recovery !== 0 && t.restGives(recovery),
              entry.pace === 'rest' && t.canRest(t.format.clock(lead)),
            )}
            onClick={() => act({ do: 'set_pace', pace: entry.pace })}
          />
        ))}
        <Button
          icon="horn"
          className="apart"
          calls={(hears || calls.includes('horn') || advised.includes('H')) && 'H'}
          off={deaf !== null}
          tip={about(
            `${t.horn} (H)`,
            relieves && t.hornRelieves,
            down > 0 && `${t.hornAbout} ${t.people.onGround(down)}.`,
            hears && t.wishes.horn,
            deaf,
            !relieves && matters('horn'),
          )}
          onClick={() => act({ do: 'recall' })}
        >
          {down > 0 && <b className="crew">{down}</b>}
        </Button>
      </div>
    </div>
  );
}
