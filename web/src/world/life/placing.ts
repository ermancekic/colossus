import { Container, Sprite, Texture } from 'pixi.js';
import { DECK_HEIGHT, artOf, sheetOf } from '../../assets/manifest';
import type { BuildingKind, Hud, Placement, Spot } from '../../generated/types';
import type { Placing } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import type { Moment, Scene } from '../scene';
import { freeColumns, nearest, snug, wasted } from './plots';
import { Reach } from './reach';
import { approach, clamp } from '../math';
import type { Town } from './town';

/** Units beyond the back where the mouse still counts as being over it. */
const MARGIN = 40;
/** Above this the mouse points at what is up on a deck. */
const PLANKS = DECK_HEIGHT - 6;
/** Free ground reads as a bright plot, blocked ground as short dark stubs. */
const FREE = 0xfff3cf;
/** Ground that is free glows like straw, which stands out from moss as well as from the sky. */
const GLOW = 0xf7bd4a;
/** Beside somebody who helps it, or whom it helps, the ground is as green as fresh moss. */
const FRIENDLY = 0xe4f0a0;
const FRIENDLY_GLOW = 0x7fbf4a;
const BLOCKED = 0x7a2439;
const CHOSEN = 0xf7b733;
/** Room that would be lost beside the building. */
const WASTED = 0xe8785a;
const INK = 0x231a2b;
const GHOST_BLOCKED = 0xe8785a;
/** Height of the plots above the ground and of the pegs at their ends. */
const PLOT = 10;
const PEG = 13;
const PULSE_MS = 1500;
/** One at each end. */
const MOST_NEIGHBOURS = 2;
/** So high above the ground the hearts are. */
const HEART_ABOVE = 22;

interface Mark {
  /** What rises above the ground, the line at its foot and the shadow below that. */
  readonly plot: Sprite;
  readonly line: Sprite;
  readonly edge: Sprite;
  /** The line at the top of a free place, and the shadow above that. */
  readonly lid: Sprite;
  readonly brim: Sprite;
  readonly pegs: readonly [Peg, Peg];
}

/** A post at the end of a place, with a shadow all around it. */
interface Peg {
  readonly shadow: Sprite;
  readonly post: Sprite;
}

/** The see-through building under the mouse while the player looks for a place. */
export class PlacingGhost {
  readonly #scene: Scene;
  readonly #session: GameSession;
  readonly #town: Town;
  readonly #box = new Container({ visible: false });
  readonly #ghost = new Sprite();
  readonly #marks: readonly Mark[];
  readonly #columns: number;
  /** Every column of every level: whether the building could cover it. */
  #free: readonly (readonly boolean[])[] = [];
  /** The same for ground where it would have a good neighbour. */
  #friendly: readonly (readonly boolean[])[] = [];
  /** One heart on each wall between good neighbours. */
  readonly #hearts: readonly Sprite[];
  readonly #reach: Reach;
  #pulse = 0;
  /** Only on the back itself, whatever height the mouse has. */
  #groundOnly = false;
  #placement: Placement | null = null;
  #hud: Hud | null = null;
  #kind: BuildingKind | null = null;
  #moving: number | undefined;
  #width = 1;
  /** Shakes its head when the click was refused, 1 fading to 0. */
  #refused = 0;
  #blocked = false;

  constructor(scene: Scene, session: GameSession, town: Town) {
    this.#scene = scene;
    this.#session = session;
    this.#town = town;
    const { columns, levels } = session.catalog;
    this.#columns = columns;
    const block = (tint: number) => this.#box.addChild(new Sprite({ texture: Texture.WHITE, tint }));
    const peg = (): Peg => ({ shadow: block(INK), post: block(CHOSEN) });
    this.#marks = Array.from({ length: columns * levels }, () => ({
      plot: block(FREE),
      edge: block(INK),
      line: block(FREE),
      brim: block(INK),
      lid: block(FREE),
      pegs: [peg(), peg()],
    }));
    this.#reach = new Reach(scene);
    this.#ghost.anchor.set(0.5, 1);
    this.#box.addChild(this.#ghost);
    const heart = scene.textures.tag(sheetOf('health'), 'health')[0]!;
    this.#hearts = Array.from({ length: MOST_NEIGHBOURS }, () => {
      const sprite = this.#box.addChild(new Sprite(heart));
      sprite.anchor.set(0.5, 1);
      return sprite;
    });
    scene.layers.aboveTown.addChild(this.#box);
  }

  get active(): boolean {
    return this.#scene.view.placing.get() !== null;
  }

  /** Whether a click right now would be refused. */
  get blocked(): boolean {
    return this.#blocked;
  }

  update(moment: Moment): void {
    const placing = this.#scene.view.placing.get();
    this.#box.visible = placing !== null;
    if (!placing) {
      this.#placement = null;
      this.#reach.show(null, [], 0);
      return;
    }
    this.#refresh(placing);
    const spot = this.#choose(placing);
    if ((spot?.col ?? null) !== placing.col || (spot && spot.level !== placing.level)) {
      this.#scene.view.placing.set({ ...placing, col: spot?.col ?? null, level: spot?.level ?? placing.level });
    }
    this.#blocked = !spot || spot.blocked !== null;
    this.#pulse = this.#scene.calm ? 0 : (this.#pulse + moment.realDt / PULSE_MS) % 1;
    this.#mark(spot);
    this.#show(spot, moment);
    this.#reach.show(spot?.reach ?? null, this.#placement!.weak_spots, moment.realDt);
  }

  /** Builds or moves at the chosen spot. */
  confirm(): void {
    const { placing } = this.#scene.view;
    const now = placing.get();
    if (now?.col == null) return;
    const { kind, moving, col, level } = now;
    const { ok } = this.#session.send(
      moving === undefined ? { do: 'build', kind, col, level } : { do: 'move', building: moving, col, level },
    );
    if (ok) placing.set(null);
    else this.#refused = 1;
  }

  cancel(): void {
    this.#scene.view.placing.set(null);
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#reach.destroy();
  }

  /** Asks the simulation again whenever the situation may have changed. */
  #refresh({ kind, moving }: Placing): void {
    const hud = this.#session.hud.get();
    if (this.#placement && hud === this.#hud && kind === this.#kind && moving === this.#moving) return;
    this.#hud = hud;
    this.#kind = kind;
    this.#moving = moving;
    this.#placement = this.#session.placement(kind, moving);
    const { width, ground_only } = this.#session.catalog.buildings.find((b) => b.kind === kind)!;
    this.#width = width;
    this.#groundOnly = ground_only;
    const levels = this.#marks.length / this.#columns;
    const { spots } = this.#placement;
    const columnsOf = (some: readonly Spot[]) =>
      Array.from({ length: levels }, (_, level) => freeColumns(some, this.#columns, level, width));
    this.#free = columnsOf(spots);
    this.#friendly = columnsOf(spots.filter(({ bonds }) => bonds.length > 0));
    const grade = moving === undefined ? 0 : (this.#town.get(moving)?.grade ?? 0);
    this.#ghost.texture = this.#scene.textures.one(artOf(kind, grade));
  }

  #spot(col: number, level: number): Spot | undefined {
    return this.#placement!.spots[level * this.#columns + col];
  }

  #choose(placing: Placing): Spot | null {
    const pointer = this.#scene.pointer();
    // While the mouse is over the interface the last spot stays, so that its effect can be read there.
    if (!pointer) return placing.col === null ? null : (this.#spot(placing.col, placing.level) ?? null);
    const height = this.#scene.back.surface(pointer.x) - pointer.y;
    if (Math.abs(pointer.x) > MARGIN - this.#town.left(0) || height < -MARGIN) return null;
    const wanted = this.#town.column(pointer.x) - this.#width / 2;
    const meant = nearest(this.#placement!.spots, wanted, height / PLANKS);
    // Moves up to its neighbor if that saves the room between them.
    if (meant) return this.#spot(snug(this.#free[meant.level]!, meant.col, this.#width), meant.level) ?? meant;
    // Nothing is free around here. The place itself tells why.
    const col = clamp(Math.round(wanted), 0, this.#columns - this.#width);
    const upstairs = !this.#groundOnly && height > PLANKS && this.#hasFloor(col);
    return this.#spot(col, upstairs ? 1 : 0) ?? null;
  }

  /** Whether the upper level is worth aiming at: there is a floor for a part of the building at least. */
  #hasFloor(col: number): boolean {
    for (let c = col; c < col + this.#width; c++) if (this.#spot(c, 1)?.blocked?.why !== 'needs_deck') return true;
    return false;
  }

  /**
   * One mark per column: a bright plot where the building could stand, a
   * short stub where not. Free places are framed, so that they stand out from
   * roofs, rails and sky as well. The chosen one has a peg at both ends, so
   * that its width can be seen, and room it would waste is marked beside it.
   */
  #mark(chosen: Spot | null): void {
    const { back } = this.#scene;
    const fits = chosen !== null && !chosen.blocked;
    const lost = fits ? wasted(this.#free[chosen.level]!, chosen.col, this.#width) : [];
    const glow = 0.46 + 0.14 * Math.cos(this.#pulse * 2 * Math.PI);
    for (let i = 0; i < this.#marks.length; i++) {
      const { plot, edge, line, lid, brim, pegs } = this.#marks[i]!;
      const col = i % this.#columns;
      const level = Math.floor(i / this.#columns);
      const free = this.#free[level]![col]!;
      const here = chosen?.level === level;
      const under = here && col >= chosen.col && col < chosen.col + this.#width;
      const spare = here && lost.includes(col);
      const shown = level === 0 || free || (under && !this.#groundOnly);
      plot.visible = shown && (free || under);
      edge.visible = line.visible = shown;
      lid.visible = brim.visible = free;
      // Pegs stand at both ends of the building, and where a stretch of free ground begins and ends.
      const first = under ? col === chosen.col : free && !this.#free[level]![col - 1];
      const last = under ? col === chosen.col + this.#width - 1 : free && !this.#free[level]![col + 1];
      for (const [end, there] of [first, last].entries()) {
        const { shadow, post } = pegs[end]!;
        shadow.visible = post.visible = shown && there;
      }
      if (!shown) continue;
      const x = this.#town.left(col);
      const column = this.#town.left(col + 1) - x;
      const y = 2 + (level ? this.#town.floor(x + column / 2) : back.surface(x + column / 2));
      const wide = free || under;
      const length = wide ? column : 4;
      const from = x + (column - length) / 2;
      const open = this.#friendly[level]![col] ? FRIENDLY : FREE;
      const tint = under ? (fits ? CHOSEN : BLOCKED) : spare ? WASTED : wide ? open : BLOCKED;
      line.setSize(length, under ? 3 : 2);
      line.position.set(from, y);
      line.tint = tint;
      edge.setSize(length, 1);
      edge.position.set(from, y + line.height);
      plot.setSize(column - 1, PLOT);
      plot.position.set(x, y - PLOT);
      plot.tint = tint === FREE ? GLOW : tint === FRIENDLY ? FRIENDLY_GLOW : tint;
      plot.alpha = under || spare ? 0.7 : glow;
      lid.setSize(column, 1);
      lid.position.set(x, y - PLOT);
      lid.tint = tint;
      brim.setSize(column, 1);
      brim.position.set(x, y - PLOT - 1);
      for (const [end, { shadow, post }] of pegs.entries()) {
        const at = end === 0 ? x : x + column - 2;
        shadow.setSize(4, PEG + 2);
        shadow.position.set(at - 1, y - PEG - 1);
        post.setSize(2, PEG + line.height);
        post.position.set(at, y - PEG);
        post.tint = tint;
      }
    }
  }

  /** A heart beats on every wall that it would share with a good neighbour. */
  #greet(spot: Spot | null): void {
    const walls = new Set<number>();
    for (const { with: id } of (!spot?.blocked && spot?.bonds) || []) {
      const other = this.#town.get(id);
      if (other) walls.add(other.col < spot!.col ? spot!.col : spot!.col + this.#width);
    }
    const at = [...walls];
    this.#hearts.forEach((heart, i) => {
      heart.visible = i < at.length;
      if (!heart.visible) return;
      const x = this.#town.left(at[i]!);
      const y = spot!.level ? this.#town.floor(x) : this.#scene.back.surface(x);
      heart.position.set(x, y - HEART_ABOVE - Math.round(2 * Math.sin(this.#pulse * 2 * Math.PI)));
    });
  }

  #show(spot: Spot | null, moment: Moment): void {
    const ghost = this.#ghost;
    ghost.visible = spot !== null;
    this.#greet(spot);
    if (!spot) return;
    this.#refused = approach(this.#refused, 0, moment.realDt / 400);
    const x = this.#town.left(spot.col + this.#width / 2);
    const y = spot.level ? this.#town.floor(x) : this.#scene.back.surface(x);
    ghost.position.set(x + Math.round(Math.sin(this.#refused * 20) * 4 * this.#refused), y);
    ghost.tint = spot.blocked ? GHOST_BLOCKED : 0xffffff;
    ghost.alpha = spot.blocked ? 0.45 : 0.75;
  }
}
