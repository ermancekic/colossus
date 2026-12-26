/** Things far away that nobody forgets: a wonder in the hills, another colossus on its way. */
import type { Container, Texture } from 'pixi.js';
import { landExtras, type SpriteSpec } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash, smoothstep } from '../math';
import type { TextureStore } from '../scene';
import type { Color } from './backdrop';
import { Distant } from './distant';
import type { Passage } from './passage';

const PARALLAX = 0.09;
const SINK = 0.47;
/** Where they stand above the walking line: on the hills behind the front ones. */
const FOOT = 80;

/** Every stretch of the way this long has one wonder: 105 seconds at a steady pace. */
const STRETCH = 2100;
/** Units into the stretch at which it comes out of the haze and is gone again. */
const COMES = 420;
const GOES = 1780;
/** Units it takes to come and to go. */
const CLEARS = 300;
/** Where it stands halfway, in units from the beast's resting place: before its head or behind its tail. */
const AHEAD = 405;
const BEHIND = -300;
/** Share of them that show up behind the tail. */
const BEHINDS = 0.3;

export class Wonders {
  readonly #picture: Distant;
  readonly #kinds: readonly (readonly Texture[])[];
  /** Containers of the landscapes, in the same order as the kinds. */
  readonly #places: readonly Container[];
  readonly #airs: readonly Color[];

  constructor(
    textures: TextureStore,
    lands: readonly { wonders: readonly SpriteSpec[]; place: Container; air: Color }[],
  ) {
    this.#kinds = lands.map(({ wonders }) => wonders.filter(textures.has).map(textures.one));
    this.#places = lands.map(({ place }) => place);
    this.#airs = lands.map(({ air }) => air);
    this.#picture = new Distant(textures.one(lands[0]!.wonders[0]!), 0.5, 1, PARALLAX);
  }

  /** World position in the middle of the stretch that the beast is on: the wonder belongs to the landscape there. */
  middle(beastX: number): number {
    return (Math.floor(beastX / STRETCH) + 0.5) * STRETCH;
  }

  /** `land`: which landscape it stands in, -1 if there must be no wonder. */
  update(beastX: number, frost: number, camera: Camera, passage: Passage, land: number): void {
    const stretch = Math.floor(beastX / STRETCH);
    const into = beastX - stretch * STRETCH;
    const shown = smoothstep(COMES, COMES + CLEARS, into) * (1 - smoothstep(GOES - CLEARS, GOES, into));
    const kinds = shown > 0 ? this.#kinds[land] : undefined;
    const { view } = this.#picture;
    if (!kinds?.length) {
      view.visible = false;
      return;
    }
    const place = this.#places[land]!;
    if (view.parent !== place) place.addChildAt(view, 0);
    this.#picture.crop(passage.from(land), passage.to(land));
    this.#picture.show(kinds[pick(stretch, kinds.length)]!);
    this.#picture.haze(this.#airs[land]!, 0.02, 0.4, 30);
    // On a narrow screen it has to stand a little closer.
    const room = Math.min(AHEAD, (camera.width - camera.homeX) / camera.zoom - 90);
    const middle = hash(stretch, 71) < BEHINDS ? BEHIND : room;
    const x = middle + 40 * (hash(stretch, 72) - 0.5) + (STRETCH / 2 - into) * PARALLAX;
    this.#picture.place(x, -FOOT, PARALLAX, SINK, shown, frost, camera);
  }
}

/** Goes through all kinds before one comes again. */
function pick(stretch: number, count: number): number {
  const round = Math.floor(stretch / count);
  return (stretch - round * count + Math.floor(hash(round, 73) * count)) % count;
}

/** Milliseconds between two giants and how long one can be seen. */
const REST = [70_000, 170_000] as const;
const FIRST = 38_000;
const SEEN = 105_000;
const FADE = 9000;
/** Their own speed on their plane, units per second. We cover about 1.8 there at a steady pace. */
const SPEEDS = [3.1, 0.8] as const;

/** Now and then another colossus walks along the far hills, a little faster or slower than ours. */
export class Giants {
  readonly #kinds;
  #kind = 0;
  #x = 0;
  #speed = 0;
  /** Milliseconds since it came out of the haze, negative while none is there. */
  #age = -FIRST;
  #walked = 0;
  #count = 0;

  constructor(textures: TextureStore, place: Container, air: Color) {
    this.#kinds = [landExtras['giant-0'], landExtras['giant-1']].filter(textures.has).map((spec) => {
      const picture = new Distant(textures.one(spec), 0.5, 1, PARALLAX);
      picture.haze(air, 0.08, 0.45, 16);
      picture.view.visible = false;
      place.addChild(picture.view);
      return { picture, frames: textures.tag(spec, 'walk'), times: textures.times(spec, 'walk') };
    });
  }

  /** `walked`: units our beast has come since the last picture. `welcome`: false lets none appear or stay. */
  update(walked: number, ms: number, frost: number, camera: Camera, welcome: boolean): void {
    if (!this.#kinds.length) return;
    this.#age += ms;
    if (this.#age < 0) return;
    if (this.#age - ms < 0) {
      if (!welcome) {
        this.#age = -20_000;
        return;
      }
      this.#appear(camera);
    }
    // Goes back into the haze before the clouds between two landscapes come over it.
    if (!welcome) this.#age = Math.max(this.#age, SEEN - FADE);
    const { picture, frames, times } = this.#kinds[this.#kind]!;
    this.#walked += ms;
    this.#x += (this.#speed * ms) / 1000 - walked * PARALLAX;
    const shown = smoothstep(0, FADE, this.#age) * (1 - smoothstep(SEEN - FADE, SEEN, this.#age));
    if (this.#age >= SEEN) this.#age = -(REST[0] + (REST[1] - REST[0]) * Math.random());
    picture.show(frames[frameAt(times, this.#walked)]!);
    picture.place(this.#x, -FOOT, PARALLAX, SINK, shown, frost, camera);
  }

  #appear(camera: Camera): void {
    this.#count++;
    this.#kind = this.#count % this.#kinds.length;
    const fast = Math.random() < 0.5;
    this.#speed = SPEEDS[fast ? 0 : 1];
    const right = (camera.width - camera.homeX) / camera.zoom;
    // Clear of our own beast: one comes out from behind its head, the other lets itself be caught up with.
    this.#x = fast ? Math.min(330, right - 150) : right - 90;
  }
}

function frameAt(times: readonly number[], clock: number): number {
  let total = 0;
  for (const time of times) total += time;
  let left = clock % total;
  for (let i = 0; i < times.length; i++) {
    left -= times[i]!;
    if (left < 0) return i;
  }
  return 0;
}
