/**
 * The line of the back: one height per strip of the trunk, made of gait,
 * load, breath and temper. The torso, the fur, the legs and the whole town
 * follow this one curve.
 */
import { BEAST_JOINTS } from '../../assets/manifest';
import { clamp, hash, lerp, TAU } from '../math';
import { STRIP, STRIPS } from './fur';
import { stanceShare, type Gait } from './gait';
import { Spring } from './spring';

const [CENTER_X] = BEAST_JOINTS.backCenter;
/** Hips and shoulders, from the beast's centre. */
const HIND = -110;
const FORE = 118;
/** The back line of the torso picture: this many pixels lower at the ends of the town. */
const BEND = 12;
const REACH = 160;

/** How far the trunk sinks until the fringe lies on the ground. */
const FLOOR = 40;
/** And how much further when it will not get up again. */
const SLUMP = 9;
/** Units per second squared: a mountain lets itself down slowly at first and then drops. */
const GRAVITY = 95;
/** Pixels the shoulders rise when it rears. */
const REAR = 30;

/** Everything that shapes the trunk in one picture. */
export interface Strain {
  gait: Gait;
  speed: number;
  /** Lie down or stand. */
  lying: boolean;
  /** Pixels the shoulders are lowered while standing, e.g. to reach the grass. */
  bow: number;
  /** -1 all weight at the tail, 1 all at the neck. */
  lean: number;
  /** Part of the comfortable load. */
  load: number;
  /** Breaths per second and how far the back rises, in pixels. */
  breathRate: number;
  breathDepth: number;
  /** Trembling before a shake and the shake itself, 0..1. */
  tremble: number;
  shake: number;
  /** How high the shoulders are reared up on the hind legs, 0..1. */
  rear: number;
  /** Pixels the body is ahead of its feet: it has to go down for that, first with the shoulders. */
  thrust: number;
  /** All strength has left the body, 0..1. */
  slump: number;
  /** -1..1, below 0 it blows towards the tail. */
  wind: number;
  /** Units from the centre up to which it is ice and does not bend any more, -Infinity while it is alive. */
  ice: number;
  calm: boolean;
}

/** Hips or shoulders letting themselves down to the ground and pushing up again. */
class Girdle {
  readonly #rise = new Spring(0, 0.55, 0.95);
  readonly #jolt = new Spring(0, 2.3, 0.4);
  #wait = 0;
  #lying = false;
  /** Speed of the last landing on the belly, only in that picture. */
  thud = 0;

  constructor(
    /** Milliseconds this end waits when lying down and when getting up. */
    readonly delayDown: number,
    readonly delayUp: number,
  ) {}

  get sunk(): number {
    return this.#rise.value;
  }

  get height(): number {
    return this.#rise.value + this.#jolt.value;
  }

  start(lying: boolean): void {
    this.#lying = lying;
    this.#rise.value = lying ? FLOOR : 0;
  }

  kick(velocity: number): void {
    this.#jolt.velocity += velocity;
  }

  update(lying: boolean, standing: number, ms: number): void {
    this.thud = 0;
    if (lying !== this.#lying) {
      this.#lying = lying;
      this.#wait = lying ? this.delayDown : this.delayUp;
    }
    this.#jolt.follow(0, ms);
    this.#wait = Math.max(0, this.#wait - ms);
    const down = this.#wait > 0 ? !lying : lying;
    if (!down) {
      this.#rise.follow(standing, ms);
      return;
    }
    if (this.#rise.value >= FLOOR && this.#rise.velocity === 0) return;
    const dt = ms / 1000;
    this.#rise.velocity += GRAVITY * dt;
    this.#rise.value += this.#rise.velocity * dt;
    if (this.#rise.value < FLOOR) return;
    this.thud = this.#rise.velocity;
    this.#rise.value = FLOOR;
    this.#rise.velocity = this.thud > 20 ? -0.16 * this.thud : 0;
  }
}

export class Trunk {
  /** Pixels down per strip, whole numbers. The fur follows a little later. */
  readonly shift = new Float32Array(STRIPS);
  readonly furShift = new Float32Array(STRIPS);
  /** Swing of the fur's lower hem in pixels. */
  readonly hang = new Float32Array(STRIPS);
  readonly hind = new Girdle(650, 0);
  readonly fore = new Girdle(0, 450);
  readonly #exact = new Float32Array(STRIPS);
  readonly #fur = new Float32Array(STRIPS);
  /** Where each strip would be if nothing held it. */
  readonly #free = new Float32Array(STRIPS);
  readonly #lean = new Spring(0, 0.35, 0.9);
  readonly #drift = new Spring(0, 0.9, 0.35);
  #breath = 0;
  #tremor = 0;
  #whip = 0;
  #gale = 0;

  start(strain: Strain): void {
    this.hind.start(strain.lying);
    this.fore.start(strain.lying);
    this.#lean.value = strain.lean;
    this.update(strain, 0);
    this.#fur.set(this.#exact);
  }

  update(strain: Strain, ms: number): void {
    const { gait, tremble } = strain;
    const { vigor } = gait;
    // The further the feet reach out, the lower the hips have to be.
    const stride = 3.5 * vigor;
    const weight = clamp((strain.load - 0.6) / 0.6, 0, 1) * 3;
    if (strain.ice < HIND) this.hind.update(strain.lying, stride + weight, ms);
    this.fore.update(strain.lying, stride + weight + strain.bow, ms);
    const lean = this.#lean.follow(strain.lean, ms) * 10;

    this.#breath += (ms / 1000) * strain.breathRate;
    this.#tremor += ms * 0.075;
    this.#whip += ms * 0.0148;
    // The waves in the fur run with the wind.
    this.#gale += strain.calm ? 0 : ms * (0.002 + 0.012 * Math.abs(strain.wind));
    const breath = Math.sin(this.#breath * TAU) * strain.breathDepth;
    const shake = strain.shake * (strain.calm ? 0.3 : 1);
    const standing = 1 - this.hind.sunk / FLOOR;

    const vault = 2.1 * vigor;
    const roll = 1.3 * vigor;
    const middle = stanceShare(strain.speed) / 2;
    this.#drift.follow(-6 * shake * Math.sin(this.#whip - 0.6) + 1.6 * vigor * Math.sin(TAU * 2 * gait.phase), ms);
    const follow = 1 - 2 ** (-ms / 55);
    /** So many strips from the tail on stay as they are. */
    const held = clamp(Math.floor((strain.ice + CENTER_X) / STRIP), 0, STRIPS);

    for (let i = 0; i < STRIPS; i++) {
      const x = (i + 0.5) * STRIP - CENTER_X;
      /** 0 at the hips, 1 at the shoulders. */
      const along = (x - HIND) / (FORE - HIND);
      const inside = clamp(along, -0.25, 1.25);
      let y = lerp(this.hind.height, this.fore.height, inside);
      // Each step lifts the body over the standing leg. The fore legs step a
      // quarter stride later, so the lift runs along the back as a wave.
      const step = gait.phase - middle - 0.25 * along;
      y -= vault * Math.cos(2 * TAU * step) + roll * Math.cos(TAU * step);
      y += (lean * x * standing) / REACH;
      y -= REAR * strain.rear * clamp(along, 0, 1.3);
      y += strain.thrust < 0 ? -0.8 * strain.thrust * along : 0.22 * strain.thrust;
      const belly = 1 - (2 * clamp(along, 0, 1) - 1) ** 2;
      y += belly * (weight * 0.8 * standing - breath);
      y += strain.slump * SLUMP * (0.6 + 0.4 * inside);
      y += tremble * 0.9 * Math.sin(this.#tremor + x * 0.35);
      // Shaking starts at the head and runs to the tail.
      const wave = this.#whip + (x - REACH) * 0.02;
      y += shake * 7.5 * Math.sin(wave);
      this.#free[i] = y;
      if (i < held) continue;
      // Whatever is still alive can only bend around what is ice.
      if (held > 0) y += this.#exact[held - 1]! - this.#free[held]!;
      this.#exact[i] = y;
      this.shift[i] = Math.round(y);

      this.#fur[i]! += (y - this.#fur[i]!) * follow;
      // In anger the fur stands up, every lock a little differently.
      this.furShift[i] = Math.round(this.#fur[i]! - tremble * 3.5 * hash(i >> 1));
      this.hang[i] =
        2.4 * vigor * Math.sin(TAU * (2 * gait.phase - 0.5 * along) - 1.1) +
        0.8 * Math.sin(this.#breath * 1.7 + x * 0.04) +
        19 * shake * Math.sin(wave - 1) +
        tremble * (2 * Math.sin(this.#tremor * 0.7 + x * 0.6) + 9 * (hash(i >> 1, 1) - 0.5)) +
        this.#drift.value * 0.4 +
        strain.wind * (9 + 3.5 * Math.sin(this.#gale + x * 0.055) + 2 * hash(i >> 1, 2));
    }
  }

  /** Phase of the shaking, so that the head whips along. */
  get whip(): number {
    return this.#whip;
  }

  /** Where the back stands at `x`, exact and as drawn. */
  height = (x: number): number => this.#exact[strip(x)]!;
  surface = (x: number): number =>
    Math.round(-BEAST_JOINTS.backHeight + BEND * (x / REACH) ** 2) + this.shift[strip(x)]!;

  /** Tilt of the town in pixels per 100 px of height. */
  lag(sway: number): number {
    const slope = (this.height(REACH) - this.height(-REACH)) / (2 * REACH);
    return slope * 100 + this.#drift.value * (1 + 2 * sway);
  }
}

const strip = (x: number): number => clamp(Math.floor((x + CENTER_X) / STRIP), 0, STRIPS - 1);
