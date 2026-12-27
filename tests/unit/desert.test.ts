/** The Dune Sea in the picture. */
import { beforeAll, expect, test } from 'vitest';
import { bones } from '../../web/src/assets/manifest';
import { MARK_KIND } from '../../web/src/generated/types';
import { edited, read } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';
import { stage } from '../support/stage';

let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

test('a vault of four ribs stands over the shade, and goes when nobody can see it any more', () => {
  const session = edited(read('full-town'), () => {});
  const Kind = MARK_KIND.indexOf('ribs');
  stage(session, { marks: [{ Kind, X: 0, Width: 240 }] });
  screen.show(session);
  screen.run(100);
  expect(screen.find('front', bones.ribNear).map(({ x }) => x)).toEqual([-153, -71, 5, 88]);
  // Each vertebra lies on the one left of it.
  const spine = screen.find('air', bones.ribSpine).map(({ x }) => x);
  expect(spine).toEqual([-120, -40, 40, 120]);
  stage(session, { marks: [{ Kind, X: 900, Width: 240 }] });
  screen.run(100);
  expect(screen.find('air', bones.ribSpine).filter(({ visible }) => visible)).toEqual([]);
  stage(session, {});
  screen.run(100);
  expect(screen.find('air', bones.ribSpine)).toEqual([]);
});
