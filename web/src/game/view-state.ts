/**
 * State shared by the world view (PixiJS) and the interface (React) that is
 * not part of the game itself: what is selected, what is being placed, zoom.
 * The world writes what the mouse does, the interface writes what buttons do.
 */
import type { BuildingKind } from '../generated/types';
import { Observable } from './observable';

export type Selection =
  | { type: 'beast' }
  | { type: 'building'; id: number }
  | { type: 'resident'; id: number }
  | { type: 'site'; id: number };

/** What the interface can point at in the world: also an enemy, who can never be selected. */
export type Pointed = Selection | { type: 'foe'; id: number };

/** Placing a new building, or moving an existing one if `moving` is set. */
export interface Placing {
  kind: BuildingKind;
  moving?: number;
  /** Spot under the mouse, `null` while it is not over the back. */
  col: number | null;
  level: number;
}

/**
 * What the camera is telling. `title`: wide view behind the menu. `opening`: a
 * new journey begins high in the clouds and glides down to the beast; the world
 * sets `play` when it is over, the interface sets it to skip. `arrival`: rises
 * to show the valley. `freezing`: the Frost has the beast, and whoever has seen
 * enough of that sets `play`. The interface keeps its controls away unless it is
 * `play`.
 */
export type Shot = 'title' | 'opening' | 'play' | 'arrival' | 'freezing';

/** Steps from the zoom that fits the window: farther, just right, closer. */
export type ZoomStep = -1 | 0 | 1;

export interface ViewState {
  readonly selection: Observable<Selection | null>;
  readonly placing: Observable<Placing | null>;
  /** The building cards are open, so whoever plays looks for a place on the back. Written by the interface. */
  readonly building: Observable<boolean>;
  /** The building that could be improved, while the interface tells what that would do. */
  readonly improving: Observable<number | null>;
  readonly zoom: Observable<ZoomStep>;
  /** The steps that make a difference on this screen, written by the world. `zoom` is always one of them. */
  readonly zooms: Observable<readonly ZoomStep[]>;
  /** Something the interface points at, so that the world can highlight it. */
  readonly hint: Observable<Pointed | null>;
  readonly shot: Observable<Shot>;
  /** The player wants less motion: no swaying, no shaking picture, no fades. */
  readonly calm: Observable<boolean>;
  /** CSS pixels at the lower edge that the bar of the interface hides, written by the interface: the road stands above. */
  readonly bar: Observable<number>;
  /**
   * CSS pixels at the lower edge that wide cards on the road hide together with
   * the bar, written by the interface: the face looks over it. 0 without one.
   */
  readonly road: Observable<number>;
  /** Units the picture lies lower, so that a card beside the town does not lie on the head. */
  readonly sunk: Observable<number>;
  /** The picture tells something terrible on its own and the game waits, written by the world: nothing may lie over it. */
  readonly hushed: Observable<boolean>;
  /** The whole city walks past us, written by the world: what tells of it waits until they are gone. */
  readonly parade: Observable<boolean>;
  /** The ice has closed over a beast that has frozen to death, written by the world: only now there is something to say. */
  readonly still: Observable<boolean>;
  /** A part of the picture keeps failing, written by the world. Only a fresh page helps. */
  readonly broken: Observable<boolean>;
}

export function createViewState(): ViewState {
  return {
    selection: new Observable<Selection | null>(null),
    placing: new Observable<Placing | null>(null),
    building: new Observable(false),
    improving: new Observable<number | null>(null),
    zoom: new Observable<ZoomStep>(0),
    zooms: new Observable<readonly ZoomStep[]>([0]),
    hint: new Observable<Pointed | null>(null),
    shot: new Observable<Shot>('play'),
    calm: new Observable(false),
    bar: new Observable(0),
    road: new Observable(0),
    sunk: new Observable(0),
    hushed: new Observable(false),
    parade: new Observable(false),
    still: new Observable(false),
    broken: new Observable(false),
  };
}
