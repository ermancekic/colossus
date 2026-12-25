import type { Sprite } from 'pixi.js';
import type { Pointed, Selection } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import { HAND, NO } from '../cursors';
import type { Moment, Scene } from '../scene';
import type { War } from '../war';
import type { BeastMoods } from './beast-moods';
import { Highlight } from './highlight';
import type { People } from './people';
import type { PlacingGhost } from './placing';
import { Reach } from './reach';
import { Ring } from './ring';
import type { Sites } from './sites';
import type { Town } from './town';

/** A press that moves further than this many screen pixels is a drag, not a click. */
const DRAG = 6;
/** Units between the mouse and somebody who is meant, before a house and in the open. */
const ON_THEM = 4;
const BESIDE_THEM = 9;

const same = (a: Pointed | null, b: Pointed | null): boolean =>
  a === b || (a !== null && b !== null && a.type === b.type && ('id' in a ? a.id : 0) === ('id' in b ? b.id : 0));

/** Turns the mouse into selections and commands, and shows what it points at. */
export class Mouse {
  readonly #scene: Scene;
  readonly #session: GameSession;
  readonly #town: Town;
  readonly #people: People;
  readonly #sites: Sites;
  readonly #placing: PlacingGhost;
  readonly #moods: BeastMoods;
  readonly #war: War;
  readonly #hovered = new Highlight([1, 0.97, 0.88]);
  readonly #selected = new Highlight([0.97, 0.7, 0.2]);
  readonly #listening = new AbortController();
  /** How far the selected post can fight. */
  readonly #reach: Reach;
  /** Around the enemy the interface points at. */
  readonly #ring: Ring;
  #reaches: { id: number; layout: number; ends: readonly [number, number] | null } | null = null;
  #press: { x: number; y: number } | null = null;

  constructor(
    scene: Scene,
    session: GameSession,
    parts: { town: Town; people: People; sites: Sites; placing: PlacingGhost; moods: BeastMoods; war: War },
  ) {
    this.#scene = scene;
    this.#session = session;
    this.#town = parts.town;
    this.#people = parts.people;
    this.#sites = parts.sites;
    this.#placing = parts.placing;
    this.#moods = parts.moods;
    this.#war = parts.war;
    this.#reach = new Reach(scene);
    this.#ring = new Ring(scene);
    const { signal } = this.#listening;
    const { canvas } = scene;
    canvas.addEventListener('pointerdown', this.#down, { signal });
    canvas.addEventListener('pointerup', this.#up, { signal });
    canvas.addEventListener('contextmenu', this.#menu, { signal });
    // Captured, so that Esc ends the placing before the interface opens its menu.
    window.addEventListener('keydown', this.#key, { signal, capture: true });
  }

  update({ realDt }: Moment): void {
    const { canvas, view } = this.#scene;
    const placing = this.#placing.active;
    const pointer = placing ? null : this.#scene.pointer();
    const wish = pointer !== null && this.#moods.grants(pointer.x, pointer.y) !== null;
    const target = pointer && !wish ? this.#pick(pointer.x, pointer.y) : null;
    this.#moods.pointed = wish;
    canvas.style.cursor = placing ? (this.#placing.blocked ? NO : HAND) : target || wish ? HAND : '';

    const hovered = target ?? view.hint.get();
    const selected = view.selection.get();
    this.#sites.pointed = hovered?.type === 'site' ? hovered.id : selected?.type === 'site' ? selected.id : 0;
    this.#hovered.follow(same(hovered, selected) ? null : this.#shape(hovered));
    this.#selected.follow(this.#shape(selected));
    this.#ring.show(hovered?.type === 'foe' ? this.#war.foe(hovered.id) : null, realDt);
    this.#reach.show(placing || selected?.type !== 'building' ? null : this.#reachOf(selected.id), realDt);
  }

  #reachOf(id: number): readonly [number, number] | null {
    const { layout } = this.#town;
    if (this.#reaches?.id !== id || this.#reaches.layout !== layout) {
      this.#reaches = { id, layout, ends: this.#session.building(id)?.reach ?? null };
    }
    return this.#reaches.ends;
  }

  destroy(): void {
    this.#listening.abort();
    this.#scene.canvas.style.cursor = '';
    this.#hovered.destroy();
    this.#selected.destroy();
    this.#reach.destroy();
    this.#ring.destroy();
  }

  #pick(x: number, y: number): Selection | null {
    // Whoever stands before a house is only meant if the mouse is right on them.
    const exactly = this.#person(x, y, ON_THEM);
    if (exactly) return exactly;
    const building = this.#town.at(x, y);
    if (building) return { type: 'building', id: building.id };
    const site = this.#sites.at(x, y);
    if (site) return { type: 'site', id: site.id };
    const nearby = this.#person(x, y, BESIDE_THEM);
    if (nearby) return nearby;
    return this.#scene.beast.partAt(x, y) ? { type: 'beast' } : null;
  }

  #person(x: number, y: number, reach: number): Selection | null {
    const person = this.#people.at(x, y, reach);
    // Travellers at their camp are in the picture, but do not belong to the town yet.
    return person && this.#session.resident(person.id) ? { type: 'resident', id: person.id } : null;
  }

  #shape(target: Pointed | null): Sprite | null {
    if (target?.type === 'building') return this.#town.get(target.id)?.shape ?? null;
    if (target?.type === 'site') return this.#sites.get(target.id)?.body ?? null;
    if (target?.type !== 'resident') return null;
    const person = this.#people.get(target.id);
    return person?.shown ? person.body : null;
  }

  #down = (event: PointerEvent): void => {
    this.#press = event.button === 0 ? { x: event.clientX, y: event.clientY } : null;
  };

  #up = (event: PointerEvent): void => {
    const press = this.#press;
    this.#press = null;
    if (event.button !== 0 || !press) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) <= DRAG) this.#click();
  };

  #menu = (event: MouseEvent): void => {
    event.preventDefault();
    if (this.#placing.active) return this.#placing.cancel();
    // The shortcut for the button in its card: marks a place or takes the mark away.
    const pointer = this.#scene.pointer();
    const target = pointer && this.#pick(pointer.x, pointer.y);
    if (target?.type === 'site') this.#mark(target.id, !this.#sites.get(target.id)!.marked);
  };

  #key = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.#placing.active) return;
    event.stopImmediatePropagation();
    this.#placing.cancel();
  };

  #mark(site: number, on: boolean): void {
    this.#session.send({ do: 'mark_site', site, on });
  }

  #click(): void {
    if (this.#placing.active) return this.#placing.confirm();
    const pointer = this.#scene.pointer();
    if (!pointer) return;
    const granted = this.#moods.grants(pointer.x, pointer.y);
    if (granted) return void this.#session.send(granted);
    const target = this.#pick(pointer.x, pointer.y);
    if (target?.type === 'site') {
      // Looking marks it, but never takes a mark away.
      if (!this.#sites.get(target.id)!.marked) this.#mark(target.id, true);
    } else if (target?.type === 'beast' && this.#scene.beast.partAt(pointer.x, pointer.y) === 'head') {
      this.#session.send({ do: 'pet' });
    }
    if (!same(target, this.#scene.view.selection.get())) this.#scene.view.selection.set(target);
  }
}
