import { useEffect, useRef } from 'react';
import { ui } from '../../assets/manifest';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useNews, useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Keyed } from '../parts/Keyed';
import { Icon, Sprite } from '../parts/Sprite';
import { layout } from '../scale';
import { learnedSteps, STEPS } from '../settings';
import { learnAll, STEP_ICONS, targetsOf, wordsOf, type Busy, type Told } from './steps';

/** One of the first steps: what to do now, and why. Once it has been done there is a kind word for it. */
export function Step({ id, done, asks, busy }: Told & { busy: Busy }) {
  const { session } = useGame();
  const homeless = useHud(({ people }) => Math.max(0, people.count - people.beds));
  const left = useHud(({ route }) => route.legs - route.leg);
  const known = useReadable(learnedSteps);
  useNews(`${id} ${done}`, done ? 'ui/learned' : 'ui/hint');
  const [title, text] = wordsOf({ id, done, asks }, busy, { homeless, beast: session.beastName, left });
  const at = Math.min(known.length + (done ? 0 : 1), STEPS.length);
  return (
    <aside className={`cloth-panel hint step ${done ? 'done' : ''}`} role="status">
      <Icon name={done ? 'check' : STEP_ICONS[id]} className="twice" />
      <p>
        <strong>{title}</strong>
        <Keyed text={text} />
      </p>
      <span className="step-side">
        <span className="notches" role="img" aria-label={t.steps.count(at, STEPS.length)}>
          {STEPS.map((step, i) => (
            <i key={step} className={i + 1 < at ? 'notch done' : i + 1 === at ? 'notch here' : 'notch'} />
          ))}
        </span>
        {id === 'end' ? (
          <Button onClick={learnAll}>{t.understood}</Button>
        ) : (
          !done && (
            <Button className="small" tip={`${t.steps.skip}\n${t.steps.skipAbout}`} onClick={learnAll}>
              {t.steps.skip}
            </Button>
          )
        )}
      </span>
    </aside>
  );
}

/** How often the arrow looks where its goal is by now, in milliseconds: a place by the road comes closer all the time. */
const LOOKS_MS = 80;
/** So far below its upper edge the arrow stands on the card of a building, in art pixels. */
const INSIDE = 20;

/** An arrow that hops beside whatever a step speaks of. */
export function Pointer({ id, asks, busy }: Told & { busy: Busy }) {
  const targets = useHud((hud) => targetsOf(id, hud, busy, asks));
  const arrow = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let before: Element | undefined;
    const look = () => {
      const there = targets.map((name) => document.querySelector(`[data-teach="${name}"]`));
      const target = there.find((element) => element !== null) ?? undefined;
      if (target !== before) {
        // Nothing hides it, see play.css.
        before?.removeAttribute('data-taught');
        target?.setAttribute('data-taught', '');
        before = target;
      }
      arrow.current!.hidden = !target;
      if (!target) return;
      const { style, dataset } = arrow.current!;
      const { scale, height } = layout.get();
      const { left, width, top, bottom } = target.getBoundingClientRect();
      // It never lies on what it points at, nor on its neighbor, nor beyond the edge. Only the card of a
      // building has room for it.
      const from = target.matches('.groups > *') ? 'right' : top / scale < height / 2 ? 'below' : 'above';
      const inside = target.classList.contains('card') ? INSIDE : 0;
      dataset.from = from;
      style.left = `${Math.round((from === 'right' ? left + width : left + width / 2) / scale)}px`;
      const y = { right: (top + bottom) / 2, below: bottom, above: top }[from];
      style.top = `${Math.round(y / scale) + inside}px`;
    };
    look();
    const timer = setInterval(look, LOOKS_MS);
    return () => {
      clearInterval(timer);
      before?.removeAttribute('data-taught');
    };
  }, [targets]);
  return (
    <span className="pointer" ref={arrow} hidden aria-hidden>
      <Sprite spec={ui.pointer} tag="down" />
      <Sprite spec={ui.pointer} tag="up" />
    </span>
  );
}
