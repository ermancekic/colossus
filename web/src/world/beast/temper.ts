/**
 * What goes on in the beast's head: which face it shows, where it looks, how
 * it carries head, ears and tail. Reads the frame and the events, decides
 * nothing about the game.
 */
import { FOESLOT_STRIDE, FoeSlot, Head, ResidentSlot, RESIDENTSLOT_STRIDE } from '../../generated/layout';
import type { Event } from '../../generated/types';
import { clamp, ease, lerp } from '../math';
import type { Moment, Point } from '../scene';
import type { Throes } from './freezing';

/** Same order as `BeastMotion` and `Place`. */
const MOTIONS = ['walking', 'resting', 'grazing', 'exhausted', 'bristling', 'shaking', 'dead'] as const;
export type Motion = (typeof MOTIONS)[number];
const PLACE_GROUND = 2;

/** The last two only when it dies of the cold: with wide open jaws, and with its eye open to the end. */
export type Face =
  'calm' | 'happy' | 'tired' | 'sleep' | 'angry' | 'pain' | 'chew' | 'call' | 'pant' | 'scream' | 'gasp';

const DEGREE = Math.PI / 180;
/** How far the beast turns its head to look at something. */
const LOOK_UP = -16 * DEGREE;
const LOOK_DOWN = 20 * DEGREE;
/** Below these the mood shows: gloomy, and then miserable. Its face is angry only while the beast is. */
const GLOOMY = 0.4;
const MISERABLE = 0.2;
/** A fresh wound is felt for so long. */
const SMARTS_MS = 6000;
/** While it hurts, it winces this often and for so long: eyes pressed shut, teeth bared. */
const WINCES = { every: 2300, lasts: 620 } as const;
/** Permille of darkness from which on it sleeps when it lies down, and does not only doze off. */
const NIGHT = 500;
/** Permille of heat from which on it hangs its head and pants, and at which it could not be worse. */
const SWELTERS = [350, 850] as const;
/** The mouse is interesting this close to the eye, people on the ground this far ahead. */
const MOUSE_NEAR = 110;
const PEOPLE_AHEAD = 260;

export class Temper {
  motion: Motion = 'walking';
  /** Milliseconds of game time since the motion began. */
  motionAge = 0;
  face: Face = 'calm';
  blinking = false;
  /** Angles in radians, clockwise from the pose the parts are drawn in. */
  neck = 0;
  head = 0;
  /** Ear: positive hangs lower. Tail: how restless it is, 0..1. */
  ear = 0;
  tail = 0.2;
  bow = 0;
  breathRate = 0.28;
  breathDepth = 0.6;
  tremble = 0;
  shake = 0;
  /** Scrapes the ground with a fore hoof, 0..1. */
  scrape = 0;
  /** Spares the leg on the side of its open wounds. */
  limps = false;
  /** What the frame does not tell: it remembers what was done to it, it is angry enough for a warning. */
  wronged = false;
  enraged = false;
  /** Something terrible happens on its back: somebody is on the way to the altar, or the town burns. */
  appalled = false;
  /** The cold is killing it, and nothing else is on its mind. */
  throes: Throes | null = null;

  /** Milliseconds left of a passing expression. */
  #chewing = 0;
  #pleased = 0;
  #cross = 0;
  #calling = 0;
  #smarting = 0;
  /** Somebody has just died at the altar. */
  #shocked = 0;
  #blinkIn = 2000;
  #twitchIn = 1500;
  #twitch = 0;
  #glanceIn = 0;
  #glance = 0;
  #look = 0;
  #bite = 0;

  /** Lies down or is about to, once it has come to a halt. */
  lying = false;
  /** Lies there and has closed its eyes, for this once with nothing on its mind. */
  get asleep(): boolean {
    return this.face === 'sleep' && this.motion !== 'dead';
  }

  hear(event: Event): void {
    switch (event.ev) {
      case 'fed':
        this.#chewing = 4500;
        break;
      case 'petted':
      case 'wish_granted':
      case 'shake_averted':
        this.#pleased = 4000;
        this.#cross = 0;
        break;
      case 'restless':
      case 'wish_ignored':
        this.#cross = 3500;
        break;
      case 'wish_made':
      case 'leg_begins':
      case 'ended':
        this.#calling = 1300;
        break;
      case 'bled':
      case 'beast_struck':
        this.#smarting = SMARTS_MS;
        this.#pleased = this.#chewing = 0;
        break;
      case 'offering_made':
        this.#shocked = SMARTS_MS;
        break;
      case 'horn':
        this.#twitch = 1;
        this.#blinkIn = 0;
        break;
    }
  }

  update(moment: Moment, ms: number, eye: Point, mouse: Point | null): void {
    const frame = moment.frame.current;
    const motion = MOTIONS[frame[Head.Motion]!]!;
    this.motionAge = motion === this.motion ? this.motionAge + ms : 0;
    this.motion = motion;
    this.lying = (motion === 'resting' || motion === 'exhausted' || motion === 'dead') && moment.speed < 2;
    // Once the valley is reached, nothing that happened on the way matters any more.
    const arrived = frame[Head.Outcome]! !== 0;
    this.#chewing = Math.max(0, this.#chewing - ms);
    this.#pleased = Math.max(0, this.#pleased - ms);
    this.#cross = Math.max(0, this.#cross - ms);
    this.#calling = Math.max(0, this.#calling - ms);
    this.#smarting = arrived ? 0 : Math.max(0, this.#smarting - ms);
    this.#shocked = arrived ? 0 : Math.max(0, this.#shocked - ms);

    const mood = frame[Head.Mood]! / 1000;
    const tired = 1 - clamp(frame[Head.Stamina]! / 350, 0, 1);
    const attacked = !arrived && isAttacked(frame);
    const duel = frame[Head.Wyrm]! > 0;
    const chained = frame[Head.ChainsLen]! > 0;
    const goaded = frame[Head.Goaded]! > 0;
    const angry = Math.max(
      clamp((frame[Head.Anger]! - 350) / 400, 0, 1),
      this.#cross > 0 || this.enraged ? 0.8 : 0,
      mood < MISERABLE ? 0.45 : 0,
      duel || chained || goaded ? 1 : attacked || this.#smarting > 0 ? 0.6 : 0,
    );
    const appalled = !arrived && (this.appalled || this.#shocked > 0);
    /** Nothing it feels right now leaves room for a smile. */
    const grim =
      duel || chained || goaded || attacked || appalled || this.enraged || this.#smarting > 0 || mood < MISERABLE;
    const wounded = !arrived && frame[Head.Wounds]! !== 0;
    this.limps = wounded && motion === 'walking';
    this.#twitches(ms, angry);
    this.#watch(moment, ms, eye, mouse);
    const look = this.#look;

    // Head carried low when sad or tired, stretched forward in a hurry, high when content.
    const hurry = clamp((moment.speed - 20) / 12, 0, 1);
    this.neck =
      (4 + 12 * tired + 10 * clamp((0.45 - mood) / 0.45, 0, 1) + 9 * hurry - 7 * clamp((mood - 0.6) / 0.4, 0, 1)) *
        DEGREE +
      look * 0.35;
    this.head = (2 + 6 * tired - 6 * hurry) * DEGREE + look;
    this.bow = 0;
    this.tremble = 0;
    this.shake = 0;
    this.scrape = 0;
    this.breathRate = 0.3 + 0.12 * hurry + 0.15 * tired;
    this.breathDepth = 0.7 + 0.5 * tired;
    this.tail = 0.25 + 0.15 * hurry + 0.6 * angry;
    this.ear = (14 * tired + 26 * angry) * DEGREE;
    // The everyday face has a smile in it, so gloom and open wounds need another one.
    this.face =
      angry > 0.5
        ? 'angry'
        : tired > 0.55 || mood < GLOOMY || wounded || appalled || (this.wronged && !arrived)
          ? 'tired'
          : mood > 0.82
            ? 'happy'
            : 'calm';
    const smarts = this.#smarting > 0 || goaded;
    if (smarts && moment.clock % WINCES.every < WINCES.lasts) this.face = 'pain';

    switch (motion) {
      case 'resting':
      case 'exhausted':
        this.#rest(motion === 'exhausted', frame[Head.Night]! > NIGHT, attacked, grim || wounded, look);
        if (smarts && moment.clock % WINCES.every < WINCES.lasts) this.face = 'pain';
        break;
      case 'grazing':
        this.#graze(ms);
        break;
      case 'bristling':
        this.#bristle(frame[Head.MotionLen]! * 100);
        break;
      case 'shaking':
        this.#shake(frame[Head.MotionLen]! * 100);
        break;
      case 'dead':
        if (this.throes) return this.#suffer(this.throes);
        this.face = 'sleep';
        // The head lies flat on the ground and does not follow anything any more.
        this.neck = 48 * DEGREE;
        this.head = 18 * DEGREE;
        this.ear = 52 * DEGREE;
        this.breathDepth = 0;
        this.breathRate = 0;
        this.tail = 0;
        return;
    }
    if (duel) this.#faceOff(moment.clock);
    // Throws its weight against the chains.
    else if (chained) this.neck += 9 * DEGREE;
    else if (goaded && motion === 'walking') this.#storm(moment.clock);
    else this.#pant(clamp((frame[Head.Heat]! - SWELTERS[0]) / (SWELTERS[1] - SWELTERS[0]), 0, 1));
    this.#express(grim);
  }

  /** It does not lie down for this end. */
  #suffer({ face, neck, head, ear, tremble, breathRate }: Throes): void {
    this.lying = false;
    this.face = face;
    this.neck = neck;
    this.head = head;
    this.ear = ear;
    this.tremble = tremble;
    this.breathRate = breathRate;
    this.breathDepth = breathRate === 0 ? 0 : 1.7;
    this.tail = 0;
  }

  /** Too long in the sun: head, ears and tongue hang down, and its flanks go like bellows. */
  #pant(heat: number): void {
    if (heat === 0 || this.motion === 'shaking' || this.motion === 'bristling') return;
    const upright = this.lying ? 0.3 : 1;
    this.neck += 16 * heat * upright * DEGREE;
    this.head += 6 * heat * upright * DEGREE;
    this.ear += 18 * heat * DEGREE;
    this.breathRate = lerp(this.breathRate, 1.5, heat);
    this.breathDepth = lerp(this.breathDepth, 1.7, heat);
    if (this.face !== 'angry' && this.face !== 'pain') this.face = 'pant';
  }

  /** Driven on with open wounds: head low and forward, snorting, ears flat, tail lashing. */
  #storm(clock: number): void {
    this.neck += (13 + 2 * Math.sin(clock * 0.009)) * DEGREE;
    this.head += (-4 + 3 * Math.sin(clock * 0.013)) * DEGREE;
    this.ear = 36 * DEGREE;
    this.tail = 1;
    this.breathRate = 1.1;
    this.breathDepth = 1.8;
  }

  /** Eye to eye with the wyrm: head up, horns forward, swaying from side to side as it does. */
  #faceOff(clock: number): void {
    const sway = Math.sin(clock * 0.0015);
    this.neck -= (9 + 4 * sway) * DEGREE;
    this.head += (7 + 5 * Math.sin(clock * 0.0015 - 0.9)) * DEGREE;
    this.breathRate = 0.6;
    this.breathDepth = 1.3;
    this.tail = 1;
  }

  #express(grim: boolean): void {
    if (this.motion === 'shaking' || this.motion === 'bristling') return;
    if (this.#pleased > 0) {
      // In pain or in a fight a kind hand only makes it easier.
      this.face = grim ? 'tired' : 'happy';
      this.head -= 7 * DEGREE;
      this.neck -= 4 * DEGREE;
      this.ear -= 8 * DEGREE;
    }
    if (this.#chewing > 0) this.face = 'chew';
    if (this.#calling > 0 && !this.enraged && this.face !== 'sleep') {
      this.face = 'call';
      this.head -= 16 * DEGREE;
      this.neck -= 10 * DEGREE;
    }
  }

  /**
   * With enemies around it keeps its head up, unless it is too tired for that. `grim`: in its sleep it
   * smiles, so as long as something is wrong it lies there with its eyes half open.
   */
  #rest(exhausted: boolean, night: boolean, alarmed: boolean, grim: boolean, look: number): void {
    // First it only lies there, then the head goes down and the eyes close.
    const asleep = exhausted || night ? 2600 : 5200;
    const drowsy = this.motionAge > asleep && (exhausted || !alarmed);
    this.neck = (drowsy ? 43 : exhausted ? 34 : 14) * DEGREE + (drowsy ? 0 : look * 0.4);
    this.head = (drowsy ? 8 : exhausted ? 12 : 3) * DEGREE + (drowsy ? 0 : look);
    if (alarmed && !exhausted) this.face = 'angry';
    else if (grim || (exhausted && !drowsy)) this.face = 'tired';
    else this.face = drowsy ? 'sleep' : this.motionAge > 2600 ? 'chew' : 'calm';
    this.ear = (drowsy ? 24 : alarmed ? 20 : 8) * DEGREE;
    this.breathRate = exhausted ? lerp(0.75, 0.3, clamp(this.motionAge / 12000, 0, 1)) : drowsy ? 0.19 : 0.25;
    this.breathDepth = exhausted ? 1.8 : drowsy ? 1.9 : 1.2;
    this.tail = alarmed && !drowsy ? 0.8 : 0.1;
  }

  #graze(ms: number): void {
    // Tears a few mouthfuls, then lifts the head a little and chews.
    this.#bite = (this.#bite + ms / 5200) % 1;
    const up = this.#bite > 0.72;
    const tug = up ? 0 : Math.max(0, Math.sin(this.#bite * 40)) ** 4;
    this.bow = 12;
    this.neck = (up ? 38 : 46 - 5 * tug) * DEGREE;
    this.head = (up ? 40 : 50 + 6 * tug) * DEGREE;
    this.face = 'chew';
    this.breathDepth = 0.9;
  }

  #bristle(length: number): void {
    const rise = clamp(this.motionAge / Math.max(length, 1500), 0, 1);
    this.face = 'angry';
    this.tremble = 0.35 + 0.65 * rise;
    this.neck = (20 + 6 * rise) * DEGREE;
    this.head = (30 + 6 * Math.sin(this.motionAge / 260)) * DEGREE;
    this.bow = 6;
    this.ear = 34 * DEGREE;
    this.breathRate = 0.9;
    this.breathDepth = 1.6;
    this.tail = 1;
    this.scrape = 1;
  }

  #shake(length: number): void {
    const total = Math.max(length, 1200);
    const age = this.motionAge;
    this.shake = clamp(age / 260, 0, 1) * clamp((total - age) / 500, 0, 1);
    this.face = 'angry';
    this.neck = 8 * DEGREE;
    this.head = 6 * DEGREE;
    this.tail = 1;
  }

  /** Blinks and flicks an ear now and then. */
  #twitches(ms: number, angry: number): void {
    this.#blinkIn -= ms;
    this.blinking = this.#blinkIn < 0;
    if (this.#blinkIn < -130) this.#blinkIn = Math.random() < 0.2 ? 180 : 1800 + Math.random() * 4200;
    this.#twitchIn -= ms;
    if (this.#twitchIn < 0) {
      this.#twitch = 1;
      this.#twitchIn = (Math.random() < 0.35 ? 240 : 2200 + Math.random() * 5000) * (1 - 0.6 * angry);
    }
    this.#twitch *= 0.5 ** (ms / 70);
  }

  /** A quick kick for the ear, fades by itself. */
  get twitch(): number {
    return this.#twitch;
  }

  /** The mouse near the head comes first, then people working ahead, then just the way. */
  #watch(moment: Moment, ms: number, eye: Point, mouse: Point | null): void {
    let target = this.#glance;
    if (mouse && Math.hypot(mouse.x - eye.x, mouse.y - eye.y) < MOUSE_NEAR) {
      target = angleTo(eye, mouse.x, mouse.y);
    } else {
      const person = nearestAhead(moment, eye.x);
      if (person !== null) target = angleTo(eye, person, -8);
    }
    this.#glanceIn -= ms;
    if (this.#glanceIn < 0) {
      this.#glanceIn = 2500 + Math.random() * 5000;
      this.#glance = (Math.random() * 14 - 6) * DEGREE;
    }
    this.#look += (clamp(target, LOOK_UP, LOOK_DOWN) - this.#look) * ease(ms, 260);
  }
}

/** Whether anybody is here who means harm. */
function isAttacked(frame: Int32Array): boolean {
  const start = frame[Head.FoesAt]!;
  for (let i = 0; i < frame[Head.FoesLen]!; i++) {
    if (frame[start + i * FOESLOT_STRIDE + FoeSlot.Hostile] !== 0) return true;
  }
  return false;
}

/** Direction from the eye, compared to its gaze straight ahead. Things behind count as above or below. */
const angleTo = (eye: Point, x: number, y: number): number => Math.atan2(y - eye.y, Math.max(24, Math.abs(x - eye.x)));

/** Someone working on the ground in front of the beast, relative to its centre. */
function nearestAhead(moment: Moment, from: number): number | null {
  const { current } = moment.frame;
  const start = current[Head.ResidentsAt]!;
  let best: number | null = null;
  for (let n = 0; n < current[Head.ResidentsLen]!; n++) {
    const at = start + n * RESIDENTSLOT_STRIDE;
    if (current[at + ResidentSlot.Place] !== PLACE_GROUND) continue;
    const x = current[at + ResidentSlot.X]! / 1000 - moment.beastX;
    if (x > from && x < from + PEOPLE_AHEAD && (best === null || x < best)) best = x;
  }
  return best;
}
