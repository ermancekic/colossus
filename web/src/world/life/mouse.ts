import type { Sprite } from 'pixi.js';
import type { Selection } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import type { Scene } from '../scene';
import { Highlight } from './highlight';
import type { People } from './people';
import type { PlacingGhost } from './placing';
import type { Sites } from './sites';
import type { Town } from './town';

/** Drawn pointers that the interface publishes to CSS, with a plain one in case they are missing. */
const cursor = (tag: string, plain: string) => `var(--art-ui-cursor-${tag}, url("")) 2 2, ${plain}`;
const HAND = cursor('grab', 'pointer');
const NO = cursor('no', 'not-allowed');

/** A press that moves further than this many screen pixels is a drag, not a click. */
const DRAG = 6;

const same = (a: Selection | null, b: Selection | null): boolean =>
  a === b || (a !== null && b !== null && a.type === b.type && ('id' in a ? a.id : 0) === ('id' in b ? b.id : 0));

/** Turns the mouse into selections and commands, and shows what it points at. */
export class Mouse {
  readonly #scene: Scene;
  readonly #session: GameSession;
  readonly #town: Town;
  readonly #people: People;
  readonly #sites: Sites;
  readonly #placing: PlacingGhost;
  readonly #hovered = new Highlight([1, 0.97, 0.88]);
  readonly #selected = new Highlight([0.97, 0.7, 0.2]);
  readonly #listening = new AbortController();
  #press: { x: number; y: number } | null = null;

  constructor(
    scene: Scene,
    session: GameSession,
    parts: { town: Town; people: People; sites: Sites; placing: PlacingGhost },
  ) {
    this.#scene = scene;
    this.#session = session;
    this.#town = parts.town;
    this.#people = parts.people;
    this.#sites = parts.sites;
    this.#placing = parts.placing;
    const { signal } = this.#listening;
    const { canvas } = scene;
    canvas.addEventListener('pointerdown', this.#down, { signal });
    canvas.addEventListener('pointerup', this.#up, { signal });
    canvas.addEventListener('contextmenu', this.#menu, { signal });
    // Captured, so that Esc ends the placing before the interface opens its menu.
    window.addEventListener('keydown', this.#key, { signal, capture: true });
  }

  update(): void {
    const { canvas, view } = this.#scene;
    const placing = this.#placing.active;
    const pointer = placing ? null : this.#scene.pointer();
    const target = pointer && this.#pick(pointer.x, pointer.y);
    canvas.style.cursor = placing ? (this.#placing.blocked ? NO : HAND) : target ? HAND : '';

    const hovered = target ?? view.hint.get();
    const selected = view.selection.get();
    this.#sites.pointed = hovered?.type === 'site' ? hovered.id : selected?.type === 'site' ? selected.id : 0;
    this.#hovered.follow(same(hovered, selected) ? null : this.#shape(hovered));
    this.#selected.follow(this.#shape(selected));
  }

  destroy(): void {
    this.#listening.abort();
    this.#scene.canvas.style.cursor = '';
    this.#hovered.destroy();
    this.#selected.destroy();
  }

  #pick(x: number, y: number): Selection | null {
    const person = this.#people.at(x, y);
    // Travellers at their camp are in the picture, but do not belong to the town yet.
    if (person && this.#session.resident(person.id)) return { type: 'resident', id: person.id };
    const building = this.#town.at(x, y);
    if (building) return { type: 'building', id: building.id };
    const site = this.#sites.at(x, y);
    if (site) return { type: 'site', id: site.id };
    return this.#scene.beast.partAt(x, y) ? { type: 'beast' } : null;
  }

  #shape(target: Selection | null): Sprite | null {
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
    if (this.#placing.active) this.#placing.cancel();
  };

  #key = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape' || !this.#placing.active) return;
    event.stopImmediatePropagation();
    this.#placing.cancel();
  };

  #click(): void {
    if (this.#placing.active) return this.#placing.confirm();
    const pointer = this.#scene.pointer();
    if (!pointer) return;
    const target = this.#pick(pointer.x, pointer.y);
    if (target?.type === 'site') {
      this.#session.send({ do: 'mark_site', site: target.id, on: !this.#sites.get(target.id)!.marked });
    } else if (target?.type === 'beast' && this.#scene.beast.partAt(pointer.x, pointer.y) === 'head') {
      this.#session.send({ do: 'pet' });
    }
    if (!same(target, this.#scene.view.selection.get())) this.#scene.view.selection.set(target);
  }
}
