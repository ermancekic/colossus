import { t } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { sleepLine } from './hour';
import { isStill } from './Hush';

/** Possible for a short time only, and nobody has to: at dusk all sit down by the fire if the beast stands still. */
export function Circle() {
  const circle = useHud(
    ({ sky, beast }) => sky.circle !== null && { left: t.format.span(sky.circle), stands: isStill(beast) },
  );
  if (!circle) return null;
  const { ask, gathers } = t.hours.circle;
  return (
    <li className="alert circle" data-tip={t.hours.circleAbout}>
      <Icon name="spirit" />
      <span>{circle.stands ? gathers(circle.left) : ask}</span>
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
