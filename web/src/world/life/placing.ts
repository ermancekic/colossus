import { Container, Sprite, Texture } from 'pixi.js';
import { DECK_HEIGHT, buildings as buildingArt } from '../../assets/manifest';
import type { BuildingKind, Hud, Placement, Spot } from '../../generated/types';
import type { Placing } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import type { Moment, Scene } from '../scene';
import { approach, clamp } from './rows';
import type { Town } from './town';

/** Units beyond the back where the mouse still counts as being over it. */
const MARGIN = 40;
/** Free ground reads as a bright line, blocked ground as short dark stubs. */
const FREE = 0xf0deb4;
const BLOCKED = 0x7a2439;
const CHOSEN = 0xf7b733;
const GHOST_BLOCKED = 0xe8785a;

/** The see-through building under the mouse while the player looks for a place. */
export class PlacingGhost {
  readonly #scene: Scene;
  readonly #session: GameSession;
  readonly #town: Town;
  readonly #box = new Container({ visible: false });
  readonly #ghost = new Sprite();
  readonly #marks: Sprite[];
  readonly #columns: number;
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
    this.#marks = Array.from({ length: columns * levels }, () =>
      this.#box.addChild(new Sprite({ texture: Texture.WHITE })),
    );
    this.#ghost.anchor.set(0.5, 1);
    this.#box.addChild(this.#ghost);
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
      return;
    }
    this.#refresh(placing);
    const spot = this.#choose(placing);
    if ((spot?.col ?? null) !== placing.col || (spot && spot.level !== placing.level)) {
      this.#scene.view.placing.set({ ...placing, col: spot?.col ?? null, level: spot?.level ?? placing.level });
    }
    this.#blocked = !spot || spot.blocked !== null;
    this.#mark(spot);
    this.#show(spot, moment);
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
  }

  /** Asks the simulation again whenever the situation may have changed. */
  #refresh({ kind, moving }: Placing): void {
    const hud = this.#session.hud.get();
    if (this.#placement && hud === this.#hud && kind === this.#kind && moving === this.#moving) return;
    this.#hud = hud;
    this.#kind = kind;
    this.#moving = moving;
    this.#placement = this.#session.placement(kind, moving);
    this.#width = this.#session.catalog.buildings.find((b) => b.kind === kind)!.width;
    this.#ghost.texture = this.#scene.textures.one(buildingArt[kind]);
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
    const col = clamp(Math.round(wanted), 0, this.#columns - this.#width);
    const upstairs = height > DECK_HEIGHT - 6 && this.#hasFloor(col);
    const level = upstairs ? 1 : 0;
    const here = this.#spot(col, level);
    if (!here?.blocked) return here ?? null;
    // Slides over to a free spot right beside it.
    const side = wanted > col ? 1 : -1;
    const beside = this.#spot(col + side, level) ?? null;
    if (beside && !beside.blocked && beside.col + this.#width <= this.#columns) return beside;
    const other = this.#spot(col - side, level) ?? null;
    return other && !other.blocked && other.col >= 0 ? other : here;
  }

  /** Whether the upper level is worth aiming at: a deck is there, or one is being placed. */
  #hasFloor(col: number): boolean {
    for (let c = col; c < col + this.#width; c++) if (this.#spot(c, 1)?.blocked?.why !== 'needs_deck') return true;
    return false;
  }

  /** One line per column: long and bright where the building could stand, a short stub where not. */
  #mark(chosen: Spot | null): void {
    const { back } = this.#scene;
    for (let i = 0; i < this.#marks.length; i++) {
      const mark = this.#marks[i]!;
      const col = i % this.#columns;
      const level = Math.floor(i / this.#columns);
      let free = false;
      let reachable = false;
      for (let left = Math.max(0, col - this.#width + 1); left <= col; left++) {
        const spot = this.#spot(left, level);
        if (!spot) continue;
        free ||= !spot.blocked;
        reachable ||= spot.blocked?.why !== 'needs_deck' && spot.blocked?.why !== 'out_of_bounds';
      }
      const under = chosen?.level === level && col >= chosen.col && col < chosen.col + this.#width;
      mark.visible = level === 0 || reachable;
      if (!mark.visible) continue;
      const x = this.#town.left(col);
      const column = this.#town.left(col + 1) - x;
      const y = level ? this.#town.floor(x + column / 2) : back.surface(x + column / 2);
      const wide = free || (under && !chosen.blocked);
      const length = wide ? column - 2 : 4;
      mark.setSize(length, under ? 3 : 2);
      mark.position.set(x + (column - length) / 2, y + 2);
      mark.tint = under && !chosen.blocked ? CHOSEN : wide ? FREE : BLOCKED;
    }
  }

  #show(spot: Spot | null, moment: Moment): void {
    const ghost = this.#ghost;
    ghost.visible = spot !== null;
    if (!spot) return;
    this.#refused = approach(this.#refused, 0, moment.realDt / 400);
    const x = this.#town.left(spot.col + this.#width / 2);
    const y = spot.level ? this.#town.floor(x) : this.#scene.back.surface(x);
    ghost.position.set(x + Math.round(Math.sin(this.#refused * 20) * 4 * this.#refused), y);
    ghost.tint = spot.blocked ? GHOST_BLOCKED : 0xffffff;
    ghost.alpha = spot.blocked ? 0.45 : 0.75;
  }
}
