import { t } from '../../i18n';
import { useHud } from '../game';
import { Advised, Whereabouts } from './Hush';
import type { Words } from './sky';
import { againstHosts } from './wood';

/** Those who only want to put an arm around us: where they are, and how we get rid of them without a cloud. */
export function Hosts({ told }: { told: Words | null }) {
  const { aboard, climbing, below, advice, left } = useHud((hud) => {
    const { war } = hud;
    return { aboard: war.aboard, climbing: war.climbing, below: war.on_ground + war.far, ...againstHosts(hud) };
  });
  return (
    <Advised
      advice={advice}
      ends={
        left && (
          <>
            <span className="spare">{t.war.shakesIn} </span>
            {left}
          </>
        )
      }
    >
      <Whereabouts icon="host" told={told} aboard={aboard} climbing={climbing} below={below} />
    </Advised>
  );
}
