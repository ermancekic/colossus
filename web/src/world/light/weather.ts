import { Head } from '../../generated/layout';
import { WEATHER, type Weather } from '../../generated/types';
import type { Camera } from '../camera';
import { approach, clamp, lerp, smoothstep } from '../math';
import type { Moment } from '../scene';

type Color = readonly [number, number, number];

/** What a weather looks like. Whoever draws a part of it reads it from here. */
export interface Look {
  /** The air under it, how much of that lies before the horizon, how fast it thins out towards us and how much is left high up. */
  readonly air: Color;
  readonly thick: number;
  readonly thins: readonly [near: number, high: number];
  /** The clouds: deep within, and where light falls on them. */
  readonly deep: Color;
  readonly lit: Color;
  /** How steeply they tower where the front begins. */
  readonly steep: number;
  /** What it lays over everything, also over what stands right before us: a color, and how much of it. */
  readonly shade: readonly [...Color, number];
  /** What lies on the ground: how thick, how fast it flows against us in units per second, how long its banks are drawn out. */
  readonly mist?: { readonly dense: number; readonly flows: number; readonly grain: readonly [number, number] };
  /** Whether the ground gets wet, and whether there is lightning. */
  readonly wet: boolean;
  readonly thunder: boolean;
}

export const LOOKS: Readonly<Record<Weather, Look>> = {
  rain: {
    air: [0.56, 0.63, 0.69],
    thick: 0.8,
    thins: [2.6, 0.8],
    deep: [0.36, 0.42, 0.51],
    lit: [0.76, 0.78, 0.79],
    steep: 1.2,
    shade: [0.24, 0.31, 0.42, 0.2],
    wet: true,
    thunder: false,
  },
  storm: {
    air: [0.4, 0.45, 0.5],
    thick: 0.78,
    thins: [2.8, 0.7],
    deep: [0.17, 0.18, 0.26],
    lit: [0.55, 0.55, 0.61],
    steep: 1.5,
    shade: [0.1, 0.12, 0.22, 0.32],
    wet: true,
    thunder: true,
  },
  fog: {
    air: [0.79, 0.82, 0.81],
    thick: 1,
    thins: [0.55, 1],
    deep: [0.72, 0.76, 0.77],
    lit: [0.86, 0.87, 0.84],
    steep: 0.9,
    shade: [0.79, 0.82, 0.81, 0.12],
    mist: { dense: 1, flows: 9, grain: [96, 22] },
    wet: false,
    thunder: false,
  },
  sandstorm: {
    air: [0.8, 0.58, 0.33],
    thick: 0.96,
    thins: [1.3, 0.95],
    deep: [0.56, 0.36, 0.2],
    lit: [0.9, 0.69, 0.41],
    steep: 2.6,
    shade: [0.72, 0.45, 0.2, 0.26],
    mist: { dense: 0.75, flows: 380, grain: [230, 13] },
    wet: false,
    thunder: false,
  },
};

/** Units per second a front comes towards us, as in the rules. */
const DRIFTS = 8;
/** Units at both of its ends over which it grows and fades, as in the rules. */
const EDGE = 150;
/** It is seen on the road from so far away, as in the rules: then its clouds come up at the edge of the picture. */
const SEEN = 1800;
/**
 * Where its clouds stand when the front itself is right over us: they lean far
 * ahead of it, and the last of them follow it. Behind us they move at this
 * share of our pace, until so many units beyond the edge nothing of them is left.
 */
const CLOUDS = { ahead: -520, after: -170, clears: 700, passes: 0.9, gone: 460 } as const;
/** Milliseconds it takes to come out of the haze, and to give way to another one. */
const SHOWS_MS = 2500;

/** Milliseconds until the land has dried again. */
const DRIES_MS = 50_000;

/** Ticks before a gust in which everything already strains at its ropes. */
const WARNS = 30;
/** Units per second a gust runs over the land, always against us, and how far behind us it is forgotten. */
const RUNS = 190;
const BLOWN_OUT = -900;
/** The share of the wind that never ceases, the rest comes in gusts. */
const STEADY = 0.4;

/** A roar is heard this many ticks after the beast has opened its mouth. */
const SOUNDS = 5;
/** What it does to the fog: where it comes from, units per second, how far it gets, and milliseconds until the fog closes again. */
const ROAR = { x: 190, y: 96, runs: 520, reach: 620, holds: 10_000, closes: 3500 } as const;

/** Two places from left to right, units from the beast's centre. */
interface Span {
  from: number;
  to: number;
}

/**
 * The weather on the road, from the moment it can be seen ahead of us. The game
 * forgets a front as soon as it has passed the beast. The picture lets it drift
 * away behind us.
 */
export class WeatherView {
  /** What the game says: `null` under a clear sky, how strongly it is felt at the beast, 0..1, and the world positions of its edges. */
  kind: Weather | null = null;
  power = 0;
  from = 0;
  to = 0;
  /** -1..1, negative against the way we walk. */
  wind = 0;
  /** Ticks until the next gust, `null` if none comes. */
  gust: number | null = null;

  /** What is in the picture, which may be behind us already, and how much of it, 0..1. */
  showing: Weather | null = null;
  look: Look = LOOKS.rain;
  shown = 0;
  /** Its edges on the road and those of its clouds on the horizon. */
  readonly road: Span = { from: Infinity, to: Infinity };
  readonly sky: Span = { from: Infinity, to: Infinity };
  /** How wet the land is, 0..1, and from where on. It takes its time to dry. */
  readonly wet = { amount: 0, from: Infinity };
  /**
   * The wind that never ceases and what a gust adds to it, both -1..1, where the
   * gust begins, in units from the beast's centre, and how far its waves have run.
   */
  readonly gale = { steady: 0, gust: 0, front: 0, waves: 0 };
  /** How tightly every cloth is stretched, 0..1: three seconds before a gust nothing hangs down any more. */
  taut = 0;
  /** The hole that a roar has torn into the fog, and how open it is, 0..1. */
  readonly torn = { x: ROAR.x, y: ROAR.y, radius: 0, open: 0 };

  /** World positions of the edges of what is shown. */
  readonly #front: Span = { from: 0, to: 0 };
  #wetFrom = Infinity;
  #clock = -1;
  #roared = Infinity;
  /** Milliseconds since the latest gust was at the beast. */
  #blown = Infinity;

  /** Another journey is shown, which may already be in the middle of it. */
  reset(): void {
    this.#clock = -1;
    this.showing = null;
    this.shown = this.wet.amount = this.torn.open = this.taut = 0;
    this.#roared = this.#blown = Infinity;
  }

  /** How strongly it is felt `x` units from the beast's centre, 0..1. */
  at(x: number): number {
    const { from, to } = this.road;
    return this.shown * clamp(Math.min(x - from, to - x) / EDGE, 0, 1);
  }

  /** The wind `x` units from the beast's centre, -1..1, negative against the way we walk. */
  blows(x: number): number {
    const { steady, gust, front } = this.gale;
    return steady + gust * smoothstep(front - 10, front + 90, x) * (1 - smoothstep(front + 420, front + 760, x));
  }

  /** `calm`: whoever asked for less motion gets a steady wind. */
  update(moment: Moment, camera: Camera, calm = false): void {
    const { frame, clock, beastX } = moment;
    const { previous, current, alpha } = frame;
    const fresh = this.#clock < 0;
    const step = fresh ? 0 : clock - this.#clock;
    this.#clock = clock;

    const kind = current[Head.Weather]!;
    this.kind = WEATHER[kind - 1] ?? null;
    // What has only just come into sight has not been anywhere before.
    const before = previous[Head.Weather] === kind ? previous : current;
    const now = (slot: number) => lerp(before[slot]!, current[slot]!, alpha) / 1000;
    this.power = now(Head.WeatherPower);
    this.wind = now(Head.Wind);
    this.from = now(Head.WeatherFrom);
    this.to = now(Head.WeatherTo);

    this.#pass(step, fresh, 1 - current[Head.Cold]! / 1000);
    this.#place(beastX, camera);
    this.#soak(step, beastX);
    this.#blow(current[Head.Gust]!, alpha, step, calm);
    this.#tear(current[Head.Roar]!, step);
  }

  /** `left`: how much of it the frost has not eaten up. */
  #pass(step: number, fresh: boolean, left: number): void {
    const { kind } = this;
    if (fresh || this.shown === 0) this.showing = kind;
    const another = kind !== null && kind !== this.showing;
    if (kind !== null && !another) {
      this.#front.from = this.from;
      this.#front.to = this.to;
    } else {
      this.#front.from -= (DRIFTS * step) / 1000;
      this.#front.to -= (DRIFTS * step) / 1000;
    }
    const goal = this.showing === null || another ? 0 : left;
    this.shown = fresh ? goal : approach(this.shown, goal, step / SHOWS_MS);
    if (this.showing !== null) this.look = LOOKS[this.showing];
  }

  #place(beastX: number, { left, right }: Camera): void {
    const { road, sky } = this;
    road.from = this.#front.from - beastX;
    road.to = this.#front.to - beastX;
    const { ahead, after, clears, passes, gone } = CLOUDS;
    const along = (away: number, over: number, reach: number) =>
      over + (away > 0 ? (away * (right + 30 - over)) / reach : away * passes);
    sky.from = along(road.from, ahead, SEEN);
    sky.to = along(road.to, after, clears);
    if (this.kind === null && sky.to < left - gone) this.showing = null;
    if (this.showing === null) this.shown = 0;
  }

  /** The front has rained on everything ahead of its near edge, and that dries only once it has passed. */
  #soak(step: number, beastX: number): void {
    const { wet } = this;
    if (wet.amount === 0) this.#wetFrom = Infinity;
    if (this.look.wet && this.shown > 0 && this.road.to > 0) {
      this.#wetFrom = Math.min(this.#wetFrom, this.#front.from);
      wet.amount = Math.max(wet.amount, this.shown);
    } else wet.amount = approach(wet.amount, 0, step / DRIES_MS);
    wet.from = this.#wetFrom - beastX;
  }

  /** A gust comes down the road and is at the beast in the very moment the game says. */
  #blow(ticks: number, alpha: number, step: number, calm: boolean): void {
    const comes = this.gust;
    this.gust = ticks < 0 ? null : ticks;
    const blew = comes !== null && comes < WARNS / 3 && (this.gust === null || this.gust > comes);
    this.#blown = blew ? 0 : this.#blown + step;
    const { gale } = this;
    const away = (this.gust === null ? Infinity : this.gust - alpha) / 10;
    const passed = Math.max(BLOWN_OUT, (-RUNS * this.#blown) / 1000);
    const coming = 10 * away < WARNS + 5;
    gale.front = coming ? RUNS * away : passed;
    const rages = !calm && gale.front > BLOWN_OUT;
    gale.steady = STEADY * this.wind;
    gale.gust = rages ? (1 - STEADY) * this.wind : 0;
    gale.waves += (step / 1000) * (calm ? 0 : 1.4 + 6 * Math.abs(this.blows(0)));
    const warned = Math.abs(this.wind) * smoothstep(WARNS + 3, WARNS - 4, 10 * away);
    this.taut = calm ? Math.abs(gale.steady) : Math.max(warned, Math.abs(this.blows(0)));
  }

  #tear(roar: number, step: number): void {
    this.#roared = roar === SOUNDS ? 0 : this.#roared + step;
    const { torn } = this;
    torn.radius = Math.min(ROAR.reach, 40 + (ROAR.runs * this.#roared) / 1000);
    torn.open = 0.92 * (1 - smoothstep(ROAR.holds, ROAR.holds + ROAR.closes, this.#roared));
  }
}
