import { Container, Sprite, type Texture } from 'pixi.js';
import { war } from '../../assets/manifest';
import { BUILDINGSLOT_STRIDE, BuildingSlot, Head } from '../../generated/layout';
import type { Building } from '../life/building';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { approach, clamp } from '../math';
import { scatter } from '../life/rows';
import type { Town } from '../life/town';
import { ON_TOP } from '../red/on-top';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Glow } from './glow';

/** Fire below which a flame of its own stays small. */
const BIG = 0.5;
/** Condition above which a burnt building has been cleaned of its soot. */
const MENDED = 900;
const LIGHT = 0xff9a3c;

interface Flame {
  readonly sprite: Sprite;
  /** Fire at which it catches. */
  readonly from: number;
}

interface Fire {
  readonly building: Building;
  readonly box: Container;
  readonly soot: Sprite;
  readonly flames: readonly Flame[];
  /** Permille, follows the simulation smoothly. */
  heat: number;
  /** Hottest so far, what the soot shows. */
  scorched: number;
  due: number;
  seen: number;
}

/** Burning buildings: flames, their light on everything near, black smoke, and the soot that stays. */
export class Fires {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #bursts: Bursts;
  readonly #glow: Glow;
  readonly #box = new Container();
  readonly #small: Clip;
  readonly #big: Clip;
  readonly #burnt: readonly Texture[];
  readonly #fires = new Map<number, Fire>();
  #pass = 0;

  constructor(scene: Scene, town: Town, bursts: Bursts, glow: Glow) {
    this.#scene = scene;
    this.#town = town;
    this.#bursts = bursts;
    this.#glow = glow;
    this.#small = clipOf(scene.textures, war.flames, 'small');
    this.#big = clipOf(scene.textures, war.flames, 'big');
    this.#burnt = scene.textures.tag(war.burnt, 'kind');
    scene.layers.town.addChild(this.#box);
  }

  update({ frame: { current }, clock }: Moment, step: number): void {
    this.#pass++;
    const at = current[Head.BuildingsAt]!;
    for (let i = 0; i < current[Head.BuildingsLen]!; i++) {
      const row = at + i * BUILDINGSLOT_STRIDE;
      const id = current[row + BuildingSlot.Id]!;
      const heat = current[row + BuildingSlot.Fire]!;
      let fire = this.#fires.get(id);
      if (!fire) {
        const building = heat > 0 && this.#town.get(id);
        if (!building) continue;
        fire = this.#light(building);
      }
      fire.seen = this.#pass;
      // Under the ice it goes out.
      const left = 1 - this.#scene.freezing.taken(fire.building.root.x);
      this.#burn(fire, heat * left, current[row + BuildingSlot.Hp]!, clock, step);
    }
    for (const [id, fire] of this.#fires) {
      if (fire.seen === this.#pass && (fire.scorched > 0 || fire.heat > 0)) continue;
      fire.box.destroy({ children: true });
      this.#fires.delete(id);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #burn(fire: Fire, heat: number, condition: number, clock: number, step: number): void {
    const { building, box, soot, flames } = fire;
    const { root, width, height, id } = building;
    fire.heat = approach(fire.heat, heat, step * 1.2);
    fire.scorched =
      heat === 0 && condition > MENDED ? approach(fire.scorched, 0, step) : Math.max(fire.scorched, fire.heat);
    box.position.copyFrom(root.position);
    soot.alpha = clamp(fire.scorched / 500, 0, 1);

    const burning = fire.heat / 1000;
    for (let i = 0; i < flames.length; i++) {
      const { sprite, from } = flames[i]!;
      const own = (burning - from) / (1 - from);
      sprite.visible = own > 0;
      if (own <= 0) continue;
      sprite.texture = frameAt(own > BIG ? this.#big : this.#small, clock + scatter(id, i) * 900);
    }
    if (burning <= 0) return;

    // Two swings that never meet, so that the light has no rhythm.
    const flicker = this.#scene.calm
      ? 1
      : 0.86 + 0.09 * Math.sin(clock * 0.017 + id) + 0.08 * Math.sin(clock * 0.0071 * id);
    this.#glow.shine(
      root.x,
      root.y - height * 0.45,
      width * (0.8 + 0.9 * burning),
      LIGHT,
      flicker * (0.45 + 0.55 * burning),
    );

    fire.due += (step / 1000) * (2 + 6 * burning);
    while (fire.due >= 1) {
      fire.due--;
      const x = root.x + (Math.random() - 0.5) * width * 0.7;
      const y = root.y - height * (0.55 + 0.4 * burning) - 14 * burning;
      this.#bursts.smoke(x, y, 0.2 + burning);
      if (Math.random() < 0.4 + burning) this.#bursts.embers(x, y + 12, 10, 1);
      // Rain on the flames.
      const { weather } = this.#scene;
      if (weather.look.wet && Math.random() < weather.at(x)) this.#bursts.smoke(x, y - 8, 0);
    }
  }

  #light(building: Building): Fire {
    const { id, columns } = building;
    const box = this.#box.addChild(new Container());
    const soot = box.addChild(new Sprite(this.#burnt[id % this.#burnt.length]));
    soot.anchor.set(0.5);
    // Many buildings are open between their posts.
    soot.blendMode = ON_TOP;
    soot.y = -Math.round(building.height * 0.42);
    const count = columns + 1;
    const flames = Array.from({ length: count }, (_, i): Flame => {
      const sprite = new Sprite();
      sprite.anchor.set(0.5, 1);
      // Every other one licks up from the ground, the rest sit on the roof.
      const up = i % 2 ? 0.02 + 0.1 * scatter(id, i) : 0.3 + 0.3 * scatter(id, i);
      const place = ((i * 2 + id) % count) + 0.5;
      const across = Math.round((place / count - 0.5) * 0.85 * building.width);
      sprite.position.set(across, -building.silhouette.support(across, Math.round(up * building.height)));
      return { sprite, from: i / (count + 1) };
    });
    // Those on the roof burn behind those on the ground.
    box.addChild(...flames.map(({ sprite }) => sprite).toSorted((a, b) => a.y - b.y));
    const fire: Fire = { building, box, soot, flames, heat: 0, scorched: 0, due: 0, seen: 0 };
    this.#fires.set(id, fire);
    return fire;
  }
}
