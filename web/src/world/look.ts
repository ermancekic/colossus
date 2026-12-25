/**
 * Looking around: the mouse near an edge leads the camera a little that way,
 * holding A or D or dragging the landscape leads it far back or ahead. Let
 * go, and it returns by itself.
 */
import type { ViewState } from '../game/view-state';
import { Spring } from './beast/spring';
import type { Camera } from './camera';
import { clamp, smoothstep } from './math';

/**
 * Units the camera follows the mouse to the side and up. In the game only so
 * far that the depth can be felt: what one aims at must not slide away.
 */
const LEAN = { play: 18, else: 36 } as const;
const LEAN_UP = 7;
/** The middle of the screen, as a part of its half, where the mouse leaves the camera alone. */
const QUIET = 0.3;
/** Units the camera looks back or ahead at most. */
const FAR = 420;
/** Looking far rises the camera a little, so that more of the land opens up. */
const RISE = 14;
/** A press that moves further than this many CSS pixels drags the landscape. */
const DRAG = 6;

/** Whoever has asked for one side sees it for so long. */
const CALLED_MS = 3200;

const KEYS: Readonly<Record<string, -1 | 1>> = { KeyA: -1, KeyD: 1 };

export class Look {
  /** Where to look, in units from the resting place of the camera. */
  x = 0;
  y = 0;
  readonly #canvas: HTMLCanvasElement;
  readonly #view: ViewState;
  readonly #camera: Camera;
  readonly #leanX = new Spring(0, 0.34, 1);
  readonly #leanY = new Spring(0, 0.34, 1);
  readonly #glance = new Spring(0, 0.5, 1);
  readonly #held = new Set<string>();
  /** The mouse as a part of the window, from -1 to 1 in both directions. */
  #mouseX = 0;
  #mouseY = 0;
  /** Where the landscape was taken hold of, and how far the camera had looked then. */
  #grip: { x: number; from: number; dragging: boolean } | null = null;
  #dragged = 0;
  #called: { side: -1 | 1; left: number } | null = null;

  constructor(canvas: HTMLCanvasElement, view: ViewState, camera: Camera, signal: AbortSignal) {
    this.#canvas = canvas;
    this.#view = view;
    this.#camera = camera;
    canvas.addEventListener('pointerdown', this.#grab, { signal });
    addEventListener('pointermove', this.#move, { signal });
    addEventListener('pointerup', this.#release, { signal });
    addEventListener('pointercancel', this.#release, { signal });
    document.documentElement.addEventListener('pointerleave', this.#leave, { signal });
    addEventListener('keydown', this.#press, { signal });
    addEventListener('keyup', (event) => this.#held.delete(event.code), { signal });
    addEventListener('blur', this.#letGo, { signal });
  }

  /** The player looks around, and nobody else leads the camera. */
  get active(): boolean {
    return this.#wanted() !== 0 || this.#grip?.dragging === true;
  }

  /** Shows what lies back or ahead for a while. */
  towards(side: -1 | 1): void {
    this.#called = { side, left: CALLED_MS };
  }

  /** `steady`: the player aims at something or reads, so the mouse leaves the camera where it is. */
  update(ms: number, steady: boolean): void {
    if (this.#called && (this.#called.left -= ms) <= 0) this.#called = null;
    if (this.#view.calm.get()) {
      // Whoever wants less motion still gets to see what lies ahead, at once and without gliding.
      this.x = this.#glance.value = this.#wanted();
      this.y = this.#glance.velocity = this.#leanX.value = this.#leanY.value = 0;
      return;
    }
    if (steady) this.#leanX.velocity = this.#leanY.velocity = 0;
    else {
      this.#leanX.follow(LEAN[this.#view.shot.get() === 'play' ? 'play' : 'else'] * lean(this.#mouseX), ms);
      // Never down: below the grass before our eyes there is nothing to see.
      this.#leanY.follow(LEAN_UP * lean(Math.max(0, -this.#mouseY)), ms);
    }
    this.#glance.follow(this.#wanted(), ms);
    this.x = this.#leanX.value + this.#glance.value;
    this.y = this.#leanY.value + RISE * smoothstep(0, FAR, Math.abs(this.#glance.value));
  }

  /** How far the player wants to look back or ahead. */
  #wanted(): number {
    if (this.#view.shot.get() !== 'play') return 0;
    if (this.#grip?.dragging) return this.#dragged;
    let side = 0;
    for (const key of this.#held) side += KEYS[key]!;
    return (this.#held.size > 0 ? side : (this.#called?.side ?? 0)) * FAR;
  }

  #grab = (event: PointerEvent): void => {
    if (event.button !== 0 || this.#view.placing.get()) return;
    this.#grip = { x: event.clientX, from: this.#glance.value, dragging: false };
  };

  #move = (event: PointerEvent): void => {
    // Over the interface it does not look around. Nothing moves while somebody reads or presses buttons.
    if (event.target === this.#canvas || this.#view.shot.get() !== 'play') {
      this.#mouseX = (event.clientX / innerWidth) * 2 - 1;
      this.#mouseY = (event.clientY / innerHeight) * 2 - 1;
    }
    const grip = this.#grip;
    if (!grip) return;
    const moved = event.clientX - grip.x;
    if (!grip.dragging && Math.abs(moved) > DRAG) {
      grip.dragging = true;
      this.#called = null;
      // The interface must not take the mouse away in the middle of it.
      this.#canvas.setPointerCapture(event.pointerId);
    }
    const unit = (this.#camera.zoom * this.#canvas.clientWidth) / this.#camera.width;
    this.#dragged = clamp(grip.from - (1.4 * moved) / unit, -FAR, FAR);
  };

  #release = (): void => {
    this.#grip = null;
  };

  #leave = (): void => {
    this.#mouseX = this.#mouseY = 0;
  };

  #letGo = (): void => {
    this.#held.clear();
    this.#release();
    this.#leave();
  };

  #press = (event: KeyboardEvent): void => {
    if (!(event.code in KEYS) || event.ctrlKey || event.metaKey || event.altKey) return;
    const { target } = event;
    if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
    this.#held.add(event.code);
    this.#called = null;
  };
}

/** Nothing in the middle, everything at the edge. */
const lean = (at: number): number => Math.sign(at) * smoothstep(QUIET, 1, Math.abs(at));
