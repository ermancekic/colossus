import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { sleepLine } from './hour';
import { isStill } from './danger';
import { isRestful, placeOf } from './dunes';
import { isWading } from './tide';
import { woodOf } from './wood';

/**
 * Possible for a short time only, and nobody has to: at dusk all sit down by the
 * fire if the beast stands still. Nobody is asked to where that would be a mistake.
 */
export function Circle() {
  const circle = useHud((hud) => {
    const { sky, beast, land } = hud;
    const stands = isStill(beast);
    // Whoever stops before the edge of the wood loses somebody there, and in a deep the waves find us.
    const may = (stands || isRestful(hud)) && !woodOf({ land })?.edge && !isWading(hud);
    return sky.circle !== null && may && { left: t.format.span(sky.circle), stands };
  });
  if (!circle) return null;
  const { ask, gathers } = t.hours.circle;
  return (
    <li className="alert circle" data-tip={t.hours.circleAbout}>
      <Icon name="spirit" />
      <span>{circle.stands ? gathers(circle.left) : ask}</span>
    </li>
  );
}

/** Whether this is a place to rest, where that is not the same everywhere. `wrong`: only if we do the wrong thing here, otherwise only if not. */
export function Here({ wrong = false }: { wrong?: boolean }) {
  const { act } = useGame();
  const here = useHud(placeOf);
  if (!here || !!here.wrong !== wrong) return null;
  const { icon, text, about, does } = here;
  const level = wrong ? 'alert level-2' : 'alert';
  const line = (
    <>
      <Icon name={icon} />
      <span>{text}</span>
    </>
  );
  if (does)
    return (
      <li>
        <button type="button" className={level} data-tip={about} onClick={() => act(does)}>
          {line}
        </button>
      </li>
    );
  return (
    <li className={level} data-tip={about}>
      {line}
    </li>
  );
}

/** How long the beast has to lie tonight, and until when it has to lie down. */
export function Sleep() {
  const line = useHud(sleepLine);
  if (!line) return null;
  return (
    <li className="alert" data-tip={t.hours.sleep.about}>
      <Icon name="rest" />
      <span>{line}</span>
    </li>
  );
}
