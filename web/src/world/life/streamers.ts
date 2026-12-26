import { Container, Sprite, Texture } from 'pixi.js';
import { mixColor } from '../math';
import type { Moment, Scene } from '../scene';
import type { Building } from './building';
import type { PicturePoint } from './building-points';
import { approach } from './rows';
import type { Town } from './town';

/** Links of a ribbon, and pixels from one to the next. */
const LINKS = 9;
const LINK = 2;
/** It hangs from a pole of this height on the rail of a deck. */
const POLE = 10;
const RAIL: PicturePoint = { x: 12, y: 1 };
const WOOD = 0x64473f;
/** A lit side and one in the shade. */
const CLOTHS = [
  [0xf7b733, 0xc77f2e],
  [0xe8785a, 0xbd3f43],
  [0x76c1ae, 0x3a7f86],
] as const;
const RAG = 0x3b2b36;
/** Milliseconds until the wind has straightened it. */
const RISES_MS = 420;

interface Streamer {
  readonly building: Building;
  readonly box: Container;
  readonly links: readonly Sprite[];
  /** How far the wind has straightened it, 0..1, and how far the waves have run through it. */
  pull: number;
  phase: number;
}

/**
 * A ribbon on every deck, where a storm does its harm. It hangs down by the
 * pole, and stands out straight three seconds before a gust is here.
 */
export class Streamers {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  #streamers: Streamer[] = [];
  #layout = -1;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
    scene.layers.town.addChild(this.#box);
  }

  update(_: Moment, step: number): void {
    if (this.#layout !== this.#town.layout) this.#hoist();
    const { weather, tide } = this.#scene;
    for (const streamer of this.#streamers) {
      const { building, box, links } = streamer;
      box.position.set(Math.round(building.x(RAIL)), building.y(RAIL) - POLE);
      const wind = Math.min(1, 1.15 * weather.taut);
      streamer.pull = approach(streamer.pull, wind, step / RISES_MS);
      const { pull } = streamer;
      streamer.phase += (step / 1000) * (1.5 + 17 * pull);
      const cloth = CLOTHS[building.id % CLOTHS.length]!;
      let [x, y] = [0, 0];
      links.forEach((link, i) => {
        // It flaps most in a middling wind. When it is taut only the end still trembles.
        const wave = Math.sin(streamer.phase - 0.9 * i) * (0.12 + pull * (1.1 - pull) * (0.6 + 0.1 * i));
        const angle = (Math.PI / 2) * pull ** 0.6 + wave;
        x -= LINK * Math.sin(angle);
        y += LINK * Math.cos(angle);
        link.position.set(Math.round(x), Math.round(y));
        link.tint = mixColor(cloth[Math.cos(streamer.phase - 0.9 * i) > -0.2 ? 0 : 1], RAG, 0.8 * tide.crimson);
      });
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #hoist(): void {
    this.#layout = this.#town.layout;
    const decks = [...this.#town.all()].filter(({ kind, finished }) => kind === 'deck' && finished);
    const before = this.#streamers;
    this.#streamers = decks.map((building) => before.find((old) => old.building === building) ?? this.#make(building));
    for (const old of before) if (!this.#streamers.includes(old)) old.box.destroy({ children: true });
  }

  #make(building: Building): Streamer {
    const box = this.#box.addChild(new Container());
    const pole = box.addChild(new Sprite({ texture: Texture.WHITE, tint: WOOD }));
    pole.setSize(1, POLE + 1);
    const links = Array.from({ length: LINKS }, (_, i) => {
      const link = box.addChild(new Sprite(Texture.WHITE));
      // Its end is narrower.
      link.setSize(LINK, i < LINKS - 3 ? 3 : 2);
      return link;
    });
    return { building, box, links, pull: 0, phase: building.id * 1.7 };
  }
}
