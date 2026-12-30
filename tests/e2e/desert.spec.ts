import { type Page } from '@playwright/test';
import { button, expect, expectCaptionsApart, hurryUntil, sign, test, voice } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs, isPeaceful, scene } from '../support/scenes.ts';
import { changed, inTheDunes, MIDNIGHT, read, type State } from '../support/states.ts';

const heat = (page: Page) => page.getByRole('meter', { name: 'How hot we are' });
const strip = (page: Page) => page.getByRole('status', { name: 'They are here' });
/** The keys that hop on their buttons, because that is the thing to do now. */
const calling = (page: Page) => page.locator('.call').allTextContents();

/** Nobody asks for anything, and everybody has come home. */
const dunes = (name: string, facts: Parameters<typeof inTheDunes>[1], more: (state: State) => void = () => {}) =>
  asItIs(
    changed(read('full-town'), (state) => {
      inTheDunes(state, facts);
      state.tales.wayside = null;
      more(state);
    }),
    name,
  );

test('rest beside the mounds, and walk out into the light when they get up', async ({ page }) => {
  await playFile(
    page,
    dunes('mounds', {
      heat: 300_000,
      ribs: [
        [90, 5],
        [900, 0],
      ],
    }),
  );
  await expect(heat(page)).toContainText(/\d+%/);
  // Who lies there is told in words as well as by the sign.
  await expect(page.getByRole('img', { name: /The ribs of a colossus: Shade. Five mounds in the sand/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /The ribs of a colossus: Shade. Nobody/ })).toBeVisible();
  await page.keyboard.press('q');
  await hurryUntil(page, strip(page));
  await expect(strip(page)).toContainText('Walk on (E), into the light.');
  await expect(strip(page)).toContainText(/Out of the shade in 0:\d\d/);
  expect(await calling(page)).toContain('E');
  // The light does it for nothing: no blow calls for it.
  await expect(page.locator('.blow.now')).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(strip(page)).toContainText('Keep walking');
  await hurryUntil(page, page.getByText('They are gone'));
  await expect(strip(page)).toBeHidden();
});

test('a rest in the sun is no rest, and the number says how far it is to the next shade', async ({ page }) => {
  await playFile(page, dunes('sun', { heat: 200_000, ribs: [[800, 0]] }));
  await expect(page.getByText('The sun is on us')).toBeVisible();
  await expect(heat(page).getByLabel(/shade in 0:\d\d/)).toBeVisible();
  await page.keyboard.press('q');
  // The hint about it is still being read, so for now it is only a sign.
  await expect(sign(page, /^This is no place to rest/)).toBeVisible();
  await page.keyboard.press('e');
  await expect(sign(page, /This is no place to rest/)).toBeHidden();
  await hurryUntil(page, sign(page, /^Nobody lies here\. Rest \(Q\)/));
  await expect(heat(page).getByLabel(/sun in 0:\d\d/)).toBeVisible();
});

test('whoever runs towards the mounds is told to walk, before they hear it and once they are up', async ({ page }) => {
  await playFile(page, dunes('hooves', { ribs: [[800, 6]] }));
  await page.keyboard.press('r');
  await expect(sign(page, /^Walk \(E\), or our hooves wake them/)).toBeVisible({ timeout: 20_000 });
  await hurryUntil(page, strip(page));
  await expect(strip(page)).toContainText('Walk (E). They catch whoever runs.');
  expect(await calling(page)).toContain('E');
  await page.keyboard.press('e');
  await expect(strip(page)).not.toContainText('whoever runs');
});

test('a beast that lies worn out in the sun is not told to take a step', async ({ page }) => {
  const worn = dunes('worn', { heat: 700_000, ribs: [[800, 0]] }, ({ beast }) => (beast.stamina = 0));
  await playFile(page, worn);
  await expect(sign(page, /must rest: \d:\d\d/)).toBeVisible();
  await expect(heat(page).getByLabel(/up in \d:\d\d/)).toBeVisible();
  await expect(sign(page, /^The heat is getting at us/)).toBeVisible();
  // One of the two speaks, and says what raises it.
  await expect(voice(page)).toContainText('Feed it (F).');
  await expect(page.getByText(/Do not stop here|Walk on/)).toHaveCount(0);
});

test('at night nobody is asked to lie down, and the time runs to the light', async ({ page }) => {
  await playFile(page, dunes('night', { time: MIDNIGHT, ribs: [[900, 6]] }));
  await expect(heat(page).getByLabel(/light in \d:\d\d/)).toBeVisible();
  await expect(sign(page, /They walk until it is light: \d:\d\d/)).toBeVisible();
  await expect(sign(page, /Last chance to sleep/)).toBeHidden();
});

test('the first light sweeps them away, and says so in big words', async ({ page }) => {
  // Twenty seconds before the end of the night.
  await playFile(page, dunes('dawn', { time: 3_000, ribs: [[900, 6]] }));
  await expect(sign(page, /^They walk until it is light: 0:\d\d/)).toBeVisible();
  await hurryUntil(page, page.getByText('There is a little sand on the stairs.'));
  await expect(page.getByText('Morning', { exact: true })).toBeVisible();
});

test('whoever comes towards us in the dunes can be asked on a small laptop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const sled = changed(read('full-town'), (state) => {
    inTheDunes(state, { ribs: [[1_800, 0]] });
    const met = { kind: 'wrong_direction', x: state.beast.x + 700_000, state: 'waiting', seen: true, age: 0 } as const;
    Object.assign(state.tales.wayside!, met);
  });
  await playFile(page, asItIs(sled, 'sled'));
  await page.keyboard.press('3');
  const card = page.getByRole('dialog', { name: 'The Wrong Direction' });
  await expect(card).toBeVisible({ timeout: 25_000 });
  // All of it can be read, and the bar below stays free.
  const [text, bar] = [
    (await card.getByRole('paragraph').boundingBox())!,
    (await page.locator('.pace').boundingBox())!,
  ];
  expect(text.y + text.height).toBeLessThanOrEqual(bar.y);
  await expect(card.getByRole('button')).toHaveCount(3);
  await page.waitForTimeout(1_400);
  await page.keyboard.press('1');
  await hurryUntil(page, button(page, 'Go on'));
  await expect(card).toContainText('what it is like in the valley');
});

test('the fork tells what the Dune Sea asks of our town and what it gives', async ({ page }) => {
  const fork = scene('fork to the dunes', 0, (events, hud) => {
    if (!events.some(({ ev }) => ev === 'fork_ahead')) return false;
    const now = hud();
    const hot = now.route.fork?.options.some((option) => option.catch?.gauge === 'heat');
    return !!hot && isPeaceful(events, now) && now.encounter === null;
  });
  await playFile(page, fork);
  await button(page, /^Fork in/).click();
  const ways = page.getByRole('region', { name: 'Which way?' });
  await expect(
    ways.getByRole('button', { name: /Dune Sea.*Frost \+0:\d\d.*(Too tired: rest \d:\d\d|Too hot: \d stop|Hot, but)/ }),
  ).toBeVisible();
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
] as const)
  test(`at ${width}x${height} nothing about the dunes lies on anything else`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playFile(
      page,
      dunes('narrow', {
        heat: 300_000,
        ribs: [
          [90, 5],
          [900, 0],
        ],
      }),
    );
    await expectCaptionsApart(page);
    await page.keyboard.press('q');
    await hurryUntil(page, strip(page));
    await expect(strip(page)).toContainText('Walk on (E), into the light.');
    await expectCaptionsApart(page);
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
    const [line, left, right] = [await box('.strip.hush'), await box('.beast-face'), await box('.stores-card')];
    expect(line.x).toBeGreaterThanOrEqual(left.x + left.width);
    expect(line.x + line.width).toBeLessThanOrEqual(right.x);
  });
