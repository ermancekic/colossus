import { Container, Sprite } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import { between } from './rows';
import type { Town } from './town';

const SPEED = 62;
const ALARM_MS = 8000;
/** Birds do not sit where the head and the tail move too much. */
const PERCH_REACH = 140;

/** Where a bird is heading or sitting. */
type Goal =
  { on: 'roof'; id: number } | { on: 'back'; x: number } | { on: 'horn' } | { on: 'sky'; x: number; y: number };

interface Bird {
  readonly sprite: Sprite;
  x: number;
  y: number;
  vx: number;
  vy: number;
  goal: Goal;
  sitting: boolean;
  /** Has flown off and waits out of sight until it is wanted again. */
  away: boolean;
  /** Milliseconds until it changes its mind. */
  patience: number;
  readonly beat: number;
}

/** A small flock that keeps the beast company and flutters up whenever something jolts. */
export class Birds {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #box = new Container();
  readonly #fly: Clip;
  readonly #perch: Clip;
  readonly #birds: Bird[];
  readonly #target = { x: 0, y: 0 };
  /** Milliseconds until the first one dares to land again. */
  #alarm = 0;
  /** Part of the flock that should be around the beast, 0..1. The others leave one after the other. */
  share: number;

  constructor(scene: Scene, town: Town, spec: SpriteSpec, flock: number, share: number) {
    this.#scene = scene;
    this.#town = town;
    this.share = share;
    this.#fly = clipOf(scene.textures, spec, 'fly');
    this.#perch = clipOf(scene.textures, spec, 'perch');
    scene.layers.air.addChild(this.#box);
    this.#birds = Array.from({ length: flock }, (_, i) => {
      const sprite = this.#box.addChild(new Sprite());
      sprite.anchor.set(0.5, 1);
      const bird: Bird = {
        sprite,
        x: scene.left - 40 - i * 25,
        y: between(-300, -220),
        vx: SPEED,
        vy: 0,
        goal: { on: 'sky', x: between(-100, 150), y: between(-280, -230) },
        sitting: false,
        away: i >= share * flock,
        patience: 4000 + i * 2500,
        beat: Math.random() * 600,
      };
      return bird;
    });
  }

  update(moment: Moment, step: number): void {
    this.#alarm -= step;
    for (let i = 0; i < this.#birds.length; i++) {
      const bird = this.#birds[i]!;
      if (this.#leaves(bird, i >= this.share * this.#birds.length)) continue;
      // Whoever sits there does not stir while everybody holds their breath.
      bird.patience -= bird.sitting ? this.#scene.breath.slows(step) : step;
      if (!this.#aim(bird)) this.#scatter(bird);
      if (bird.sitting) this.#sit(bird, moment);
      else this.#flyOn(bird, moment, step / 1000);
    }
  }

  /** Everything takes off at once. */
  scare(): void {
    this.#alarm = ALARM_MS;
    for (const bird of this.#birds) if (bird.sitting) this.#scatter(bird);
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  /** Lets a bird fly out of the picture and come back into it. True while it is out of sight. */
  #leaves(bird: Bird, unwanted: boolean): boolean {
    const edge = this.#scene.left - 40;
    if (unwanted && !bird.away) {
      if (bird.sitting) this.#scatter(bird);
      bird.goal = { on: 'sky', x: edge - 60, y: -260 };
      bird.away = bird.x < edge;
    } else if (!unwanted && bird.away) {
      bird.away = false;
      bird.x = edge - between(0, 160);
      bird.y = between(-330, -220);
      bird.goal = this.#sky();
    }
    bird.sprite.visible = !bird.away;
    return bird.away;
  }

  #sit(bird: Bird, { clock }: Moment): void {
    bird.x = this.#target.x;
    bird.y = this.#target.y;
    bird.sprite.texture = frameAt(this.#perch, clock + bird.beat * 7);
    bird.sprite.position.set(bird.x, bird.y);
    if (bird.patience > 0) return;
    // Mostly just a look around, sometimes on to the next place.
    if (Math.random() < 0.7) {
      bird.sprite.scale.x *= -1;
      bird.patience = between(900, 3500);
    } else {
      this.#choose(bird);
    }
  }

  #flyOn(bird: Bird, { clock }: Moment, seconds: number): void {
    const dx = this.#target.x - bird.x;
    const dy = this.#target.y - bird.y;
    const distance = Math.hypot(dx, dy);
    if (this.#alarm > 0 && bird.goal.on !== 'sky') bird.goal = this.#sky();
    else if (distance < 5 && bird.goal.on !== 'sky') {
      bird.sitting = true;
      bird.patience = between(2500, 7000);
      return;
    }
    if (distance < 30 || bird.patience < -9000) {
      if (bird.goal.on === 'sky') this.#choose(bird);
    }
    // Steers more sharply close to the perch, so that it does not circle around it.
    const pull = Math.min(1, seconds * (distance < 60 ? 7 : 2.2));
    const speed = Math.min(SPEED * 1.5, 26 + distance);
    bird.vx += ((dx / distance) * speed - bird.vx) * pull;
    bird.vy += ((dy / distance) * speed - bird.vy) * pull;
    bird.x += bird.vx * seconds;
    bird.y += (bird.vy + Math.sin(clock * 0.004 + bird.beat) * 9) * seconds;
    const { zoom } = this.#scene;
    bird.sprite.texture = frameAt(this.#fly, clock + bird.beat);
    bird.sprite.position.set(Math.round(bird.x * zoom) / zoom, Math.round(bird.y * zoom) / zoom);
    if (Math.abs(bird.vx) > 6) bird.sprite.scale.x = bird.vx < 0 ? -1 : 1;
  }

  #choose(bird: Bird): void {
    bird.sitting = false;
    bird.patience = 0;
    const dice = this.#alarm > 0 ? 1 : Math.random();
    if (dice < 0.55) {
      const roofs = [...this.#town.all()].filter((b) => this.#town.perch(b.id, this.#target));
      const roof = roofs[Math.floor(Math.random() * roofs.length)];
      const taken = roof && this.#birds.some(({ goal }) => goal.on === 'roof' && goal.id === roof.id);
      bird.goal = roof && !taken ? { on: 'roof', id: roof.id } : this.#sky();
    } else if (dice < 0.68) {
      bird.goal = this.#birds.some(({ goal }) => goal.on === 'horn') ? this.#sky() : { on: 'horn' };
    } else if (dice < 0.8) {
      bird.goal = { on: 'back', x: between(-PERCH_REACH, PERCH_REACH) };
    } else {
      bird.goal = this.#sky();
    }
  }

  #sky = (): Goal => ({
    on: 'sky',
    x: between(this.#scene.left * 0.8, this.#scene.right * 0.8),
    y: between(-300, -235),
  });

  #scatter(bird: Bird): void {
    bird.sitting = false;
    bird.goal = this.#sky();
    bird.patience = 0;
    bird.vx = between(-60, 60);
    bird.vy = between(-90, -50);
  }

  /** Writes where the goal is right now. False if it no longer exists. */
  #aim({ goal }: Bird): boolean {
    const target = this.#target;
    switch (goal.on) {
      case 'roof':
        return this.#town.perch(goal.id, target);
      case 'back':
        target.x = Math.round(goal.x);
        target.y = this.#scene.back.surface(goal.x) + 1;
        return true;
      case 'horn':
        target.x = Math.round(this.#scene.beast.horn.x);
        target.y = Math.round(this.#scene.beast.horn.y) + 1;
        return true;
      case 'sky':
        target.x = goal.x;
        target.y = goal.y;
        return true;
    }
  }
}
