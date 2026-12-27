import { t } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { sleepLine } from './hour';
import { isStill } from './danger';
import { isHot, placeOf } from './dunes';

/** Possible for a short time only, and nobody has to: at dusk all sit down by the fire if the beast stands still. */
export function Circle() {
  const circle = useHud((hud) => {
    const { sky, beast } = hud;
    const stands = isStill(beast);
    // Whoever stands in the dunes at night has visitors. Nobody is asked to.
    return sky.circle !== null && (stands || !isHot(hud)) && { left: t.format.span(sky.circle), stands };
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
  const here = useHud(placeOf);
  if (!here || !!here.wrong !== wrong) return null;
  return (
    <li className={here.wrong ? 'alert level-2' : 'alert'} data-tip={here.about}>
      <Icon name={here.icon} />
      <span>{here.text}</span>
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
