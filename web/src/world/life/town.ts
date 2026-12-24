import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { DECK_HEIGHT, buildings as buildingArt, city, type SpriteSpec } from '../../assets/manifest';
import { BUILDINGSLOT_STRIDE, BuildingSlot, Head } from '../../generated/layout';
import { BEAST_MOTION, BUILDING_KIND, type BuildingKind, type Catalog } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import type { Effects } from './effects';
import { mix, scatter } from './rows';

const WORKING = 1;
const IN_PROGRESS = 2;
const ROPE_DOWN = 8;

const SHAKING = BEAST_MOTION.indexOf('shaking');
const BRISTLING = BEAST_MOTION.indexOf('bristling');

const COLUMN = 16;
const HALF_BACK = 160;

/** Where smoke leaves, as in the notes of the manifest, and milliseconds between two puffs. */
const CHIMNEYS: Partial<Record<BuildingKind, { x: number; y: number; every: number }>> = {
  hearth: { x: 24, y: 10, every: 420 },
  house: { x: 36, y: 2, every: 620 },
  kitchen: { x: 10, y: 4, every: 360 },
};

/** Where a bird can sit. Tents are too small, a bird would hide the pennant. */
const RIDGE: Partial<Record<BuildingKind, { x: number; y: number }>> = {
  hearth: { x: 3, y: 3 },
  house: { x: 18, y: 7 },
  store: { x: 24, y: 2 },
  lift: { x: 12, y: 1 },
  garden: { x: 31, y: 1 },
  kitchen: { x: 33, y: 11 },
  lodge: { x: 22, y: 7 },
  drum: { x: 16, y: 1 },
  lookout: { x: 18, y: 1 },
};

/**
 * Buildings full of gaps get only the nailed boards of the damage picture,
 * here, so that no crack hangs in the air. The others get all of it.
 */
const BOARDS: Partial<Record<BuildingKind, { x: number; y: number }>> = {
  hearth: { x: 33, y: 24 },
  tent: { x: 17, y: 21 },
  lift: { x: 16, y: 38 },
  garden: { x: 42, y: 22 },
  drum: { x: 16, y: 40 },
  lookout: { x: 18, y: 16 },
  deck: { x: 34, y: 12 },
};
const BOARDS_IN_PICTURE = { light: new Rectangle(13, 7, 17, 7), heavy: new Rectangle(0, 3, 19, 16) } as const;
type Wear = keyof typeof BOARDS_IN_PICTURE;
/** Below these permille of condition. */
const LIGHT_WEAR = 700;
const HEAVY_WEAR = 350;

export interface Building {
  readonly id: number;
  readonly kind: BuildingKind;
  readonly width: number;
  readonly height: number;
  /** Middle of its foot, whole pixels. */
  readonly root: Container;
  readonly body: Sprite;
  col: number;
  level: number;
  flags: number;
  progress: number;
  readonly finished: boolean;
}

class View implements Building {
  readonly root = new Container();
  readonly body = new Sprite();
  readonly clips: ReadonlyMap<string, Clip>;
  readonly still: Texture;
  scaffold: Sprite | null = null;
  damage: Sprite | null = null;
  wear: Wear | null = null;
  /** The lower part of the picture that already stands. */
  grown: Texture | null = null;
  grownRows = -1;
  col = -1;
  level = 0;
  flags = 0;
  progress = 0;
  hp = 1000;
  smokeAge: number;
  /** Counts down after it was finished, while it springs into place. */
  spring = 0;
  seen = 0;

  constructor(
    readonly id: number,
    readonly kind: BuildingKind,
    readonly width: number,
    readonly height: number,
    scene: Scene,
  ) {
    const spec: SpriteSpec = buildingArt[kind];
    this.clips = new Map(Object.keys(spec.tags ?? {}).map((tag) => [tag, clipOf(scene.textures, spec, tag)] as const));
    this.still = scene.textures.one(spec);
    this.body.texture = this.still;
    this.body.anchor.set(0.5, 1);
    this.root.addChild(this.body);
    this.smokeAge = scatter(id) * 600;
  }

  get finished(): boolean {
    return this.progress >= 1000 && !(this.flags & IN_PROGRESS);
  }
}

const SPRING_MS = 320;
const SLOW_BEAT_MS = 2400;

export class Town {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #widths: Record<BuildingKind, number>;
  readonly #views = new Map<number, View>();
  /** Back to front: houses on the back, houses on decks, then the decks with their posts and rails. */
  readonly #rows: readonly [Container, Container, Container];
  /** y of the floor above each column, NaN without a deck. */
  readonly #floors = new Float64Array(HALF_BACK / 8).fill(NaN);
  readonly #damage: Readonly<Record<Wear, { all: Texture; boards: Texture }>>;
  #pass = 0;
  /** Runs with the wind: faster when the beast is faster. */
  #wind = 0;
  /** Footfalls of the beast so far, and milliseconds since the drum was last struck. */
  #footfalls = 0;
  #sinceBeat = 0;
  /** Changes whenever a building comes, goes, moves or gets finished. */
  layout = 0;

  constructor(scene: Scene, effects: Effects, catalog: Catalog, parent: Container) {
    this.#scene = scene;
    this.#effects = effects;
    this.#widths = Object.fromEntries(catalog.buildings.map((b) => [b.kind, b.width])) as Record<BuildingKind, number>;
    this.#rows = [new Container(), new Container(), new Container()];
    parent.addChild(...this.#rows);
    const damage = (wear: Wear) => {
      const all = scene.textures.tag(city.damage, wear)[0]!;
      const { x, y, width, height } = BOARDS_IN_PICTURE[wear];
      const frame = new Rectangle(all.frame.x + x, all.frame.y + y, width, height);
      return { all, boards: new Texture({ source: all.source, frame }) };
    };
    this.#damage = { light: damage('light'), heavy: damage('heavy') };
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const at = current[Head.BuildingsAt]!;
    const count = current[Head.BuildingsLen]!;
    this.#pass++;
    this.#wind += step * (0.6 + moment.speed / 25);
    this.#keepTime(step);
    // Decks first, because the others may stand on them.
    this.#floors.fill(NaN);
    for (let i = 0; i < count; i++) {
      const row = at + i * BUILDINGSLOT_STRIDE;
      if (BUILDING_KIND[current[row + BuildingSlot.Kind]!] === 'deck') this.#place(moment, step, row);
    }
    for (let i = 0; i < count; i++) {
      const row = at + i * BUILDINGSLOT_STRIDE;
      if (BUILDING_KIND[current[row + BuildingSlot.Kind]!] !== 'deck') this.#place(moment, step, row);
    }
    if (this.#views.size > count) {
      for (const view of this.#views.values()) if (view.seen !== this.#pass) this.#remove(view);
    }
  }

  get(id: number): Building | undefined {
    return this.#views.get(id);
  }

  all(): IterableIterator<Building> {
    return this.#views.values();
  }

  /** Floor of the deck at `x`, or the back itself where there is none. */
  floor(x: number): number {
    const y = this.#floors[Math.floor((x + HALF_BACK) / COLUMN)];
    return y === undefined || Number.isNaN(y) ? this.#scene.back.surface(x) : y;
  }

  /** How far the floor of a deck is shifted sideways right now. */
  get deckShift(): number {
    return Math.round((this.#scene.back.lag * DECK_HEIGHT) / 100);
  }

  /** The frontmost building at a point, decks last so that one can reach what stands below. */
  at(x: number, y: number): Building | null {
    let found: View | null = null;
    for (const view of this.#views.values()) {
      const { root } = view;
      if (Math.abs(x - root.x) > view.width * 8 || y > root.y + 2 || y < root.y - view.height) continue;
      if (view.kind === 'deck' && (found || y > root.y - DECK_HEIGHT + 4)) continue;
      if (!found || found.kind === 'deck' || view.level > found.level) found = view;
    }
    return found;
  }

  /** Writes the place on the roof where a bird can sit. False if the building is gone or unfinished. */
  ridge(id: number, out: { x: number; y: number }): boolean {
    const view = this.#views.get(id);
    const spot = view && RIDGE[view.kind];
    if (!view?.finished || !spot) return false;
    out.x = view.root.x + spot.x - view.width * 8;
    out.y = view.root.y + spot.y - view.height;
    return true;
  }

  #place(moment: Moment, step: number, row: number): void {
    const { current } = moment.frame;
    const { back } = this.#scene;
    const id = current[row + BuildingSlot.Id]!;
    let view = this.#views.get(id);
    if (!view) view = this.#add(id, BUILDING_KIND[current[row + BuildingSlot.Kind]!]!);
    view.seen = this.#pass;

    const col = current[row + BuildingSlot.Col]!;
    const level = current[row + BuildingSlot.Level]!;
    if (col !== view.col || level !== view.level) {
      if (view.col >= 0) this.#cloud(view);
      if (level !== view.level || view.col < 0) this.#rows[view.kind === 'deck' ? 2 : level]!.addChild(view.root);
      view.col = col;
      view.level = level;
      this.layout++;
    }

    const wasFinished = view.finished;
    const first = view.hp < 0;
    view.flags = current[row + BuildingSlot.Flags]!;
    view.progress = current[row + BuildingSlot.Progress]!;
    view.hp = current[row + BuildingSlot.Hp]!;
    if (view.finished !== wasFinished) {
      this.layout++;
      if (view.finished && !first) this.#celebrate(view);
    }

    const x = (col + view.width / 2) * COLUMN - HALF_BACK;
    // On a slope the lower side counts, so that no corner hangs in the air.
    const slope = Math.max(back.surface(x - view.width * 6), back.surface(x + view.width * 6));
    const ground = level ? this.floor(x) : Math.round((back.surface(x) + slope) / 2);
    if (view.kind === 'deck') this.#floors.fill(ground - DECK_HEIGHT, col, col + view.width);

    let rattleX = 0;
    let rattleY = 0;
    const motion = current[Head.Motion]!;
    if (!this.#scene.calm && step > 0 && (motion === SHAKING || motion === BRISTLING)) {
      const strength = (motion === SHAKING ? 2.4 : 0.8) * (level ? 1.6 : 1) * (current[Head.Bracing] ? 0.4 : 1);
      rattleX = Math.round((Math.random() * 2 - 1) * strength);
      rattleY = -Math.round(Math.random() * strength * 0.7);
      if (motion === SHAKING && Math.random() < step / 900) this.#effects.dust(x, ground, view.width * 14, 1);
    }
    view.root.position.set(x + (level ? this.deckShift : 0) + rattleX, ground + rattleY);
    this.#pose(view, moment, step);
    this.#dress(view, moment, current[row + BuildingSlot.Fill]!);
    this.#smoke(view, step, current[Head.Cold]!);
  }

  /** Leaning, swaying and springing. Shearing keeps rows of pixels whole, turning would not. */
  #pose(view: View, moment: Moment, step: number): void {
    const { body, height } = view;
    const sway = (this.#scene.back.lag * height) / 100;
    let shift = sway * (view.level ? 1 + moment.frame.current[Head.Sway]! / 500 : 1);
    if (view.finished && view.hp < LIGHT_WEAR)
      shift += (scatter(view.id) < 0.5 ? -1 : 1) * mix(4, 1, view.hp / LIGHT_WEAR);
    body.skew.x = -Math.round(shift) / height;
    if (view.spring > 0) {
      view.spring = Math.max(0, view.spring - step);
      const part = view.spring / SPRING_MS;
      body.scale.set(1 - 0.1 * part * Math.cos(part * 9), 1 + 0.16 * part * Math.cos(part * 9));
    }
  }

  #dress(view: View, moment: Moment, fill: number): void {
    const { body, clips } = view;
    if (!view.finished) {
      this.#grow(view);
    } else {
      if (view.grown) this.#standUp(view);
      const working = (view.flags & WORKING) !== 0;
      let texture = view.still;
      switch (view.kind) {
        case 'hearth':
          texture = frameAt(clips.get('burn')!, moment.clock);
          break;
        case 'tent':
        case 'lookout':
        case 'lodge':
          texture = frameAt(clips.get('idle')!, this.#wind + view.id * 370);
          break;
        case 'store':
          texture = clips.get(fill < 60 ? 'empty' : fill < 400 ? 'some' : fill < 850 ? 'much' : 'full')!.frames[0]!;
          break;
        case 'garden':
          texture = clips.get(fill < 200 ? 'sown' : fill < 500 ? 'sprout' : fill < 850 ? 'grown' : 'ripe')!.frames[0]!;
          break;
        case 'lift':
          if (view.flags & ROPE_DOWN && working) texture = frameAt(clips.get('turn')!, moment.clock);
          break;
        case 'kitchen':
          if (working) texture = frameAt(clips.get('cook')!, moment.clock);
          break;
        case 'drum':
          texture = this.#drum(view, working);
          break;
      }
      body.texture = texture;
    }

    this.#wear(view);
  }

  #wear(view: View): void {
    const wear: Wear | null =
      !view.finished || view.hp >= LIGHT_WEAR ? null : view.hp >= HEAVY_WEAR ? 'light' : 'heavy';
    if (wear === view.wear) return;
    view.wear = wear;
    view.body.tint = wear === 'heavy' ? 0xcbb8bd : 0xffffff;
    view.damage?.destroy();
    view.damage = null;
    if (!wear) return;
    const spot = BOARDS[view.kind];
    view.damage = view.root.addChild(new Sprite(this.#damage[wear][spot ? 'boards' : 'all']));
    view.damage.anchor.set(0.5);
    view.damage.position.set(
      spot ? spot.x - view.width * 8 : 0,
      Math.round(spot ? spot.y - view.height : -view.height * 0.4),
    );
  }

  /** The drum sounds with every foot that lands. While the beast rests it taps slowly. */
  #keepTime(step: number): void {
    const footfalls = Math.floor(this.#scene.beast.strides * 4);
    const struck = footfalls !== this.#footfalls || this.#sinceBeat > SLOW_BEAT_MS;
    this.#footfalls = footfalls;
    this.#sinceBeat = struck ? 0 : this.#sinceBeat + step;
  }

  #drum({ clips, root, height }: View, working: boolean): Texture {
    const beat = clips.get('beat')!;
    if (!working || this.#sinceBeat >= beat.length) return clips.get('rest')!.frames[0]!;
    if (this.#sinceBeat === 0) this.#effects.note(root.x, root.y - height + 14);
    return frameAt(beat, this.#sinceBeat);
  }

  /** Shows as many rows of the picture as are built, from the ground up. */
  #grow(view: View): void {
    if (!view.scaffold) {
      const spec = view.width === 2 ? city.scaffold2 : view.width === 3 ? city.scaffold3 : city.scaffold4;
      view.scaffold = view.root.addChild(new Sprite(this.#scene.textures.one(spec)));
      view.scaffold.anchor.set(0.5, 1);
    }
    view.scaffold.visible = true;
    view.grown ??= new Texture({ source: view.still.source, frame: view.still.frame.clone(), dynamic: true });
    const rows = Math.max(1, Math.round((view.height * view.progress) / 1000));
    if (rows !== view.grownRows) {
      const { frame } = view.still;
      view.grownRows = rows;
      view.grown.frame.copyFrom(new Rectangle(frame.x, frame.y + frame.height - rows, frame.width, rows));
      view.grown.update();
    }
    view.body.texture = view.grown;
  }

  #standUp(view: View): void {
    view.grown?.destroy();
    view.grown = null;
    view.grownRows = -1;
    if (view.scaffold) view.scaffold.visible = false;
  }

  #smoke(view: View, step: number, cold: number): void {
    const chimney = CHIMNEYS[view.kind];
    if (!chimney || !view.finished || (view.kind === 'kitchen' && !(view.flags & WORKING))) return;
    view.smokeAge += step * (1 + cold / 1000);
    if (view.smokeAge < chimney.every) return;
    view.smokeAge = Math.random() * 0.3 * chimney.every;
    this.#effects.smoke(view.root.x + chimney.x - view.width * 8, view.root.y + chimney.y - view.height);
    if (view.kind === 'hearth') this.#effects.ember(view.root.x + 4, view.root.y - 14);
  }

  #celebrate(view: View): void {
    view.spring = SPRING_MS;
    this.#cloud(view);
    this.#effects.confetti(view.root.x, view.root.y - view.height * 0.7, view.width * 10);
  }

  #cloud(view: View): void {
    this.#effects.dust(view.root.x, view.root.y, view.width * COLUMN, view.width * 3);
  }

  #add(id: number, kind: BuildingKind): View {
    const view = new View(id, kind, this.#widths[kind], buildingArt[kind].h, this.#scene);
    view.hp = -1;
    this.#views.set(id, view);
    return view;
  }

  #remove(view: View): void {
    this.#views.delete(view.id);
    this.#standUp(view);
    view.root.destroy({ children: true });
    this.layout++;
  }

  destroy(): void {
    for (const view of this.#views.values()) this.#remove(view);
    for (const row of this.#rows) row.destroy({ children: true });
    for (const { boards } of Object.values(this.#damage)) boards.destroy();
  }
}
