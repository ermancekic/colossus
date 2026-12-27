import { t } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { againstDry } from './dunes';
import { Advised } from './Hush';
import type { Words } from './sky';

/**
 * Those who lay in the shade: where they are, and how far it is into the light.
 * `told`: what they have just done, where the sky has no room for it.
 */
export function Dry({ told }: { told: Words | null }) {
  const { aboard, climbing, below, advice, until, left, twice } = useHud((hud) => {
    const { war } = hud;
    return { aboard: war.aboard, climbing: war.climbing, below: war.on_ground + war.far, ...againstDry(hud) };
  });
  return (
    <Advised
      advice={advice}
      ends={
        left && (
          <>
            <span className="spare">{until} </span>
            <span className={twice ? 'spare' : undefined}>{left}</span>
          </>
        )
      }
    >
      <Icon name="dry" />
      {told ? (
        <strong className={told.dark ? 'lacking' : undefined}>{told.line}</strong>
      ) : (
        <>
          {aboard > 0 && <strong className="lacking">{t.war.aboard(aboard)}</strong>}
          {climbing > 0 && <strong>{t.war.climbing(climbing)}</strong>}
          {below > 0 && <span className="away">{t.war.below(below)}</span>}
        </>
      )}
    </Advised>
  );
}
