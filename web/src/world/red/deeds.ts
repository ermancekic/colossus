/**
 * The deeds of the Red Way and what the Red Colossus takes for itself, each
 * as a short scene. Only tells what the simulation has already decided.
 */
import { Sprite, type Texture } from 'pixi.js';
import { people as peopleArt } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Boon, Event } from '../../generated/types';
import type { Arrivals } from '../life/arrivals';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import type { People } from '../life/people';
import { approach, between } from '../life/rows';
import type { Town } from '../life/town';
import { clamp, lerp } from '../math';
import { TAKING } from '../beast/acts';
import type { Moment, Scene } from '../scene';
import type { Blood } from './blood';
import { Butchers } from './butchers';
import type { Fumes } from './fumes';
import type { Sparks } from './sparks';
import { Timeline } from './timeline';
import type { Wounds } from './wounds';

/** Letting blood: he is let down, cuts, and is gone again. All in milliseconds of game time. */
const CUT = { strike: 640, dry: 2500, end: 2700 } as const;
/** Goading: two thrusts, then the cry. */
const GOAD = { strike: 380, gap: 170, cry: 560, end: 1250 } as const;
/** Where the two of them can stand between the houses, best first. If all of it is built up, they climb on the neck. */
const SHOULDERS = [128, 120, 112, 104, 136, 144] as const;
const NECK = 174;
/** Units they need behind and before that spot. */
const STANCE = { behind: 24, ahead: 8 } as const;
/** The offering: fire, silence, and then what it was given for. */
const OFFER = { fire: 950, effect: 1500, end: 2600 } as const;
/** The beast takes a life: when the jaws reach for somebody, how long everything holds its breath, and blood runs from the muzzle. */
const DEVOUR = { reach: 720, waits: 3150, silence: 3500, end: 9000 } as const;
/** While they hang between its teeth its heart can be heard, at these times. */
const BEATS = [1320, 1700, 2050] as const;

/** How quickly it falls silent around the altar, and how quickly the world breathes again. */
const HUSH_MS = 1500;
const BEAT_FADES_MS = 170;
/** Milliseconds between two heartbeats when the beast demands a life, at the end and at the beginning. */
const HEART = [430, 1250] as const;

interface Cast {
  readonly town: Town;
  readonly people: People;
  readonly effects: Effects;
  readonly arrivals: Arrivals;
  readonly blood: Blood;
  readonly fumes: Fumes;
  readonly sparks: Sparks;
  readonly wounds: Wounds;
  /** Everything with wings takes off. */
  scare(): void;
}

export class Deeds {
  /** Place on the flank whose cut is not to be seen yet, -1 if there is none. */
  spared = -1;
  readonly #scene: Scene;
  readonly #cast: Cast;
  readonly #butchers: Butchers;
  readonly #victim = new Sprite({ visible: false });
  readonly #falling: Clip;

  readonly #cut = new Timeline();
  readonly #goad = new Timeline();
  readonly #offer = new Timeline();
  readonly #devour = new Timeline();
  readonly #cry = new Timeline();
  #goadX: number = SHOULDERS[0];
  #wound = 0;
  #food = 0;
  /** Who walks to the altar. */
  #chosen: number | null = null;
  #boon: Boon = 'calm';
  #altarX = 0;
  #from = { x: 0, y: 0 };
  /** Whom the beast has taken, as they were seen last. `null` if nobody saw them. */
  #taken: Texture | null = null;
  /** Ticks it waits for a life in all. */
  #patience = 1;
  #sinceHeart = 0;
  #sinceDrop = 0;
  readonly #at = { x: 0, y: 0 };

  constructor(scene: Scene, cast: Cast) {
    this.#scene = scene;
    this.#cast = cast;
    this.#butchers = new Butchers(scene);
    this.#falling = clipOf(scene.textures, peopleArt['idle-0']!, 'fall');
    this.#victim.anchor.set(0.5);
    scene.layers.aboveTown.addChild(this.#victim);
  }

  hear(event: Event): void {
    const { blood } = this.#cast;
    switch (event.ev) {
      case 'bled':
        this.#wound = event.wound;
        this.#food = event.food;
        this.spared = event.wound;
        this.#cut.start();
        break;
      case 'goaded':
        this.#goad.start();
        this.#goadX = SHOULDERS.find((x) => this.#cast.town.isFree(x - STANCE.behind, x + STANCE.ahead)) ?? NECK;
        break;
      case 'offering_begins':
        this.#chosen = event.resident;
        this.#boon = event.boon;
        break;
      case 'offering_broken':
        this.#chosen = null;
        break;
      case 'offering_made':
        this.#chosen = null;
        this.#boon = event.boon;
        this.#altarX = event.x / 1000;
        this.#offer.start();
        break;
      case 'demands_life':
        this.#patience = event.ticks;
        this.#cry.start();
        break;
      case 'devoured':
        this.#seize(event.x / 1000);
        break;
      case 'red_rises':
        this.#flash(1);
        if (event.stage === 3) this.#cry.start();
        break;
      case 'bitten':
        blood.splash(event.x / 1000, -8, 0.45);
        blood.pool(event.x / 1000, 4, 'drops');
        break;
      case 'person_lost':
        if (event.loss !== 'torn') break;
        blood.splash(event.x / 1000, -5, 1);
        blood.pool(event.x / 1000, 4, 'large');
        break;
      case 'hounds_coming':
        this.#cast.scare();
        break;
    }
  }

  update(moment: Moment, step: number): void {
    const { gloom } = this.#scene.omens;
    gloom.beat *= 0.5 ** (step / BEAT_FADES_MS);
    this.#sinceDrop += step;
    this.#letBlood(step);
    this.#drive(moment, step);
    this.#give(step);
    this.#take(step);
    this.#demand(moment, step);
    this.#fallSilent(step);
  }

  destroy(): void {
    this.#butchers.destroy();
    this.#victim.destroy();
  }

  // ------------------------------------------------------------ let blood

  #letBlood(step: number): void {
    const cut = this.#cut;
    if (!cut.advance(step, CUT.end)) return;
    const { blood, fumes, wounds, arrivals, scare } = this.#cast;
    const { back, beast } = this.#scene;
    wounds.at(this.#wound, this.#at);
    const { x, y } = this.#at;
    this.#butchers.cut(x, y, cut.age, CUT.strike, CUT.end);
    if (cut.passes(CUT.strike)) {
      this.spared = -1;
      this.#scene.sound('war/stab', x);
      blood.splash(x, y, 0.8, 0.3);
      beast.perform('hurt');
      this.#scene.jolt(0.45);
      scare();
    }
    if (cut.passes(CUT.strike + 300)) arrivals.show('food', this.#food, x, back.surface(x) - 24);
    if (cut.passes(CUT.strike + 450)) blood.pool(x, 3, 'large');
    if (cut.passes(CUT.strike + 1200)) blood.pool(x + 6, 6, 'large');
    if (cut.age > CUT.strike && cut.age < CUT.dry) {
      // It gushes with the heart, weaker and weaker.
      const left = 1 - (cut.age - CUT.strike) / (CUT.dry - CUT.strike);
      const pulse = Math.abs(Math.sin((cut.age * Math.PI) / 410));
      const count = cut.every(1000 / (24 + 110 * left * (0.4 + 0.6 * pulse)));
      blood.spurt(x + 2, y, 22 + 26 * pulse * left, -26 - 52 * pulse * left, count);
      if (cut.passes(CUT.strike, 240)) blood.stain(x + between(-9, 9), y + between(3, 16), between(6, 18));
      if (cut.passes(CUT.strike, 150)) fumes.rise('steam', x + 4, y - 2, 12, -24, 0.75 * left + 0.1);
    }
    if (cut.over) this.#butchers.hide();
  }

  // ----------------------------------------------------------------- goad

  #drive({ frame: { current } }: Moment, step: number): void {
    const { effects, fumes, blood, scare } = this.#cast;
    const { beast, back } = this.#scene;
    const goad = this.#goad;
    if (goad.advance(step, GOAD.end)) {
      this.#butchers.goad(this.#goadX, goad.age, GOAD.strike, GOAD.gap, GOAD.end);
      for (const [i, time] of [GOAD.strike, GOAD.strike + GOAD.gap].entries()) {
        if (!goad.passes(time)) continue;
        const x = this.#goadX + 15 - 17 * i;
        this.#scene.sound('war/stab', x);
        blood.splash(x, back.surface(x) + 22, 0.55, 0.4);
        beast.perform('hurt');
        this.#scene.jolt(0.35);
      }
      if (goad.passes(GOAD.cry)) {
        beast.perform('roar');
        this.#flash(1);
        scare();
      }
      if (goad.passes(GOAD.cry + 460)) {
        this.#scene.jolt(0.8);
        effects.dust(-104, 2, 60, 9);
        effects.dust(118, 2, 60, 9);
      }
      if (goad.over) this.#butchers.hide();
    } else if (current[Head.Goaded]! > 0 && this.#sinceDrop > 420) {
      this.#sinceDrop = 0;
      const x = this.#goadX + between(-4, 18);
      blood.drip(x, back.surface(x) + 26);
      fumes.rise('steam', beast.nose.x, beast.nose.y, 34, 4, 0.6);
    }
  }

  // ------------------------------------------------------- offer a life

  #give(step: number): void {
    const offer = this.#offer;
    if (!offer.advance(step, OFFER.end)) return;
    const { blood, sparks, town, effects, fumes } = this.#cast;
    const { back, omens, beast } = this.#scene;
    const x = this.#altarX;
    const y = back.surface(x);
    if (offer.passes(0)) {
      town.altarFlare = 0;
      blood.splash(x, y - 9, 0.7);
      blood.pool(x, y, 'large');
      sparks.throw(x, y - 18, 26, 110, 26);
      this.#flash(0.9);
      this.#scene.jolt(0.35);
    }
    if (offer.age < OFFER.fire && offer.passes(0, 70)) {
      sparks.throw(x, y - 22, 22, 70, 2);
      fumes.rise('smoke', x, y - 34, 0, -30, 0.55);
    }
    if (!offer.passes(OFFER.effect)) return;
    omens.wave.start(this.#boon, x, y - 20);
    if (this.#boon === 'calm') {
      for (let i = 0; i < 3; i++) effects.breath(beast.nose.x + 6 * i, beast.nose.y + 3 * i);
    } else if (this.#boon === 'warmth') {
      this.#scene.jolt(0.6);
      for (let i = -3; i <= 3; i++) sparks.throw(i * 46, back.surface(i * 46) - 10, 40, 60, 5);
    } else {
      this.#scene.jolt(0.5);
      beast.perform('devour');
      for (let i = 0; i < 12; i++) blood.stain(x + between(-16, 16), y + between(6, 30), between(8, 20));
    }
  }

  // -------------------------------------------------- what it takes itself

  #seize(x: number): void {
    const person = this.#cast.people.nearest(x);
    this.#from.x = x;
    this.#from.y = person ? person.y : this.#scene.back.surface(x);
    this.#taken = person ? person.body.texture : null;
    this.#devour.start();
    this.#scene.hush(DEVOUR.waits);
    this.#scene.beast.perform(person?.place === 'ground' ? 'takeBelow' : 'take');
  }

  /**
   * It gets dark and still. The head turns back over the town, comes down,
   * and rises again with somebody between its teeth. Then it bites.
   */
  #take(step: number): void {
    const devour = this.#devour;
    if (!devour.advance(step, DEVOUR.end)) return;
    const { blood, scare } = this.#cast;
    const { mouth } = this.#scene.beast;
    const { grab, bite } = TAKING;
    // Stands there until the jaws are above them, then the picture of the head takes over.
    this.#victim.visible = devour.age < grab;
    if (this.#victim.visible) {
      const pulled = clamp((devour.age - DEVOUR.reach) / (grab - DEVOUR.reach), 0, 1) ** 2;
      this.#victim.texture = pulled > 0 || !this.#taken ? frameAt(this.#falling, devour.age) : this.#taken;
      this.#victim.position.set(
        Math.round(lerp(this.#from.x, mouth.x, pulled)),
        Math.round(lerp(this.#from.y - 8, mouth.y, pulled)),
      );
    }
    if (devour.passes(grab)) {
      this.#scene.sound('beast/jaws', mouth.x);
      blood.splash(mouth.x, mouth.y, 0.3);
      this.#scene.jolt(0.4);
      scare();
    }
    for (const time of BEATS) {
      if (!devour.passes(time)) continue;
      this.#flash(0.5);
      this.#scene.sound('beast/heart');
    }
    if (devour.age > grab && devour.age < bite && devour.passes(grab, 170)) blood.drip(mouth.x, mouth.y + 6);
    if (devour.passes(bite)) {
      const back = Math.sign(mouth.x - this.#scene.beast.horn.x);
      this.#scene.sound('beast/jaws', mouth.x, { rate: 0.75, gain: 1.3 });
      blood.splash(mouth.x, mouth.y, 1, 0.5 * back);
      blood.spurt(mouth.x, mouth.y, 80 * back, -70, 22);
      blood.spurt(mouth.x, mouth.y, 20 * back, -20, 16);
      for (let i = 0; i < 9; i++) blood.stain(mouth.x + between(-26, 26), mouth.y + between(14, 60), between(5, 16));
      this.#flash(1);
      this.#scene.freeze(110);
      this.#scene.jolt(1);
    }
    if (devour.age < bite) return;
    const left = 1 - devour.age / DEVOUR.end;
    if (devour.passes(bite, 80 + 260 * (1 - left))) blood.drip(mouth.x + between(-9, 7), mouth.y + 7);
    if (devour.passes(bite + 500)) blood.pool(mouth.x, mouth.x > 160 ? 4 : this.#scene.back.surface(mouth.x), 'large');
  }

  /** Its heart can be heard until somebody goes to the altar, or it takes one. */
  #demand({ frame: { current } }: Moment, step: number): void {
    const { beast } = this.#scene;
    const cry = this.#cry;
    if (cry.advance(step, 2000)) {
      if (cry.passes(0)) beast.perform('roar');
      for (const time of [520, 760, 1000]) if (cry.passes(time)) this.#scene.jolt(0.75);
      if (cry.passes(520)) {
        this.#flash(1);
        this.#cast.scare();
      }
    }
    const demand = current[Head.Demand]!;
    this.#sinceHeart += step;
    if (demand < 0 || this.#chosen !== null) return;
    // A loaded journey may already be in the middle of it.
    this.#patience = Math.max(this.#patience, demand);
    if (this.#sinceHeart < lerp(HEART[0], HEART[1], clamp(demand / this.#patience, 0, 1))) return;
    this.#sinceHeart = 0;
    this.#scene.sound('beast/heart');
    this.#flash(0.62);
    this.#scene.jolt(0.16);
  }

  /** A red beat of light over the whole picture, hardly more than a hint for those who want it calm. */
  #flash(strength: number): void {
    const { calm, omens } = this.#scene;
    omens.gloom.beat = Math.max(omens.gloom.beat, calm ? 0.3 * strength : strength);
  }

  /** Everything but the altar falls dark and holds its breath. */
  #fallSilent(step: number): void {
    const { gloom } = this.#scene.omens;
    const person = this.#chosen === null ? undefined : this.#cast.people.get(this.#chosen);
    let silence = 0;
    if (this.#offer.age < OFFER.effect) {
      silence = 1;
      gloom.spotX = this.#altarX;
      gloom.spotY = this.#scene.back.surface(this.#altarX) - 18;
    } else if (this.#devour.age < DEVOUR.silence) {
      silence = 1;
      gloom.spotX = this.#scene.beast.mouth.x + 24;
      gloom.spotY = this.#scene.beast.mouth.y - 14;
    } else if (person) {
      silence = person.doing === 'kneel' ? 1 : 0.4;
      gloom.spotX = person.x;
      gloom.spotY = person.y - 14;
    }
    const falls = this.#devour.age < DEVOUR.silence ? DEVOUR.reach : HUSH_MS;
    gloom.hush = approach(gloom.hush, silence, step / (silence > gloom.hush ? falls : 700));
  }
}
