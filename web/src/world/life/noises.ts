import { MeshGeometry } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { PACE, type Pace } from '../../generated/types';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';
import type { Moment, Scene } from '../scene';
import type { Town } from './town';

interface Look {
  /** Units its rings reach. The louder, the farther. */
  readonly radius: number;
  readonly ms: number;
  readonly rings: number;
  /** Radians above and below the horizontal that they cover, all of them to both sides. */
  readonly spread: number;
  /** Milliseconds until the same kind of noise is shown again. */
  readonly every: number;
}

/** Two brackets around whatever makes the noise. */
const SMALL = { ms: 620, rings: 2, spread: 0.7 } as const;
/** Whole rings around what everybody hears. */
const GREAT = { ms: 1150, rings: 3, spread: Math.PI, every: 0 } as const;

/** What is heard by those who sleep. How loud it is decides the simulation, tuning/ruins.rs. */
const LOOKS = {
  creak: { ...SMALL, radius: 10, every: 1100 },
  pick: { ...SMALL, radius: 11, every: 800 },
  step: { ...SMALL, radius: 13, every: 0 },
  hammer: { ...SMALL, radius: 16, every: 560 },
  drum: { ...SMALL, radius: 18, every: 0 },
  growl: { ...SMALL, radius: 20, every: 2300 },
  blow: { ...SMALL, radius: 17, every: 420 },
  gallop: { ...SMALL, radius: 27, rings: 3, every: 0 },
  toss: { ...GREAT, radius: 74 },
  scream: { ...GREAT, radius: 84 },
  stomp: { ...GREAT, radius: 104 },
  horn: { ...GREAT, radius: 120 },
  cry: { ...GREAT, radius: 150 },
  shake: { ...GREAT, radius: 170 },
  bell: { ms: 2500, rings: 3, spread: Math.PI, radius: 640, every: 0 },
} as const satisfies Record<string, Look>;
export type Noise = keyof typeof LOOKS;

const HOOVES: Partial<Record<Pace, Noise>> = { steady: 'step', fast: 'gallop' };

/** The gap between two rings as a part of the radius: close together where they have a long way to go. */
const GAP = { near: 0.34, far: 0.055 } as const;
/** From this radius on they are drawn as a band, with twice the line. */
const FAR = 300;
/** So many of them at once are enough to know who it is. */
const MOST = 14;
/** What is lower than this belongs to the land and stays behind. */
const ON_GROUND = -20;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** Radius of the foremost ring, gap to the next one, how many, and how much of them is left. */
uniform vec4 uRings;
/** Radians they cover, and pixels of the line. */
uniform vec2 uLine;
${DITHER}
void main() {
  vec2 cell = floor(vPixel) + 0.5;
  float behind = uRings.x - length(cell);
  float ring = floor(behind / uRings.y);
  float within = behind - ring * uRings.y;
  if (behind < 0.0 || ring >= uRings.z || within >= 2.0 * uLine.y) discard;
  if (atan(abs(cell.y), abs(cell.x)) > uLine.x) discard;
  // The ones that follow are weaker, and all of them crumble away in the end.
  if (uRings.w * (1.0 - 0.28 * ring) < dither(cell)) discard;
  // Behind every line lies its shadow, or it would be lost before a bright sky.
  finalColor = within < uLine.y ? vec4(1.0, 0.95, 0.78, 1.0) : vec4(0.14, 0.1, 0.17, 1.0) * 0.6;
}`;

/** The outer part of a disc: a ring over the whole picture must not cost the whole picture. */
const band = (() => {
  const SIDES = 48;
  const inner = 1 - LOOKS.bell.rings * GAP.far - 0.02;
  const positions = new Float32Array(4 * (SIDES + 1));
  const indices = new Uint32Array(6 * SIDES);
  for (let i = 0; i <= SIDES; i++) {
    const angle = (2 * Math.PI * i) / SIDES;
    // The corners stand a little farther out, so that the round ring fits between them.
    [inner, 1.01].forEach((radius, n) => {
      positions[4 * i + 2 * n] = 0.5 + 0.5 * radius * Math.cos(angle);
      positions[4 * i + 2 * n + 1] = 0.5 + 0.5 * radius * Math.sin(angle);
    });
    if (i < SIDES)
      indices.set(
        [0, 1, 2, 1, 3, 2].map((corner) => 2 * i + corner),
        6 * i,
      );
  }
  return new MeshGeometry({ positions, indices });
})();

interface Ring {
  readonly mesh: PixelMesh;
  /** The plain shape of the mesh. */
  readonly quad: MeshGeometry;
  readonly uniforms: { uSize: Float32Array; uOrigin: Float32Array; uRings: Float32Array; uLine: Float32Array };
  look: Look;
  /** From the beast's centre, or in the world for what belongs to the land. */
  x: number;
  y: number;
  age: number;
}

/**
 * Noise can be seen, wherever somebody sleeps who must not hear it: rings go out
 * from whatever is loud, the larger the louder.
 */
export class Noises {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #rings: Ring[] = [];
  readonly #free: Ring[] = [];
  /** Milliseconds until a kind may be shown again. */
  readonly #waits = new Map<Noise, number>();
  /** Somebody listens. */
  #heard = false;
  #beastX = 0;
  #footfalls = 0;
  /** Which of the houses on the decks has creaked last. */
  #creaked = 0;

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
  }

  /** Units from the beast's centre and the walking line. */
  make(noise: Noise, x: number, y: number): void {
    if (!this.#heard || (this.#waits.get(noise) ?? 0) > 0) return;
    this.#waits.set(noise, LOOKS[noise].every);
    this.#send(noise, x, y);
  }

  /** A bell sounds, whether anybody is left to hear it or not. */
  toll(x: number, y: number): void {
    this.#send('bell', x, y);
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    this.#heard = current[Head.Stir]! >= 0;
    this.#beastX = moment.beastX;
    for (const [noise, wait] of this.#waits) this.#waits.set(noise, wait - step);
    this.#walk(moment);
    // The beast growls, crimson or goaded.
    const { mouth } = this.#scene.beast;
    if (current[Head.Stage]! >= 2 || current[Head.Goaded]! > 0) this.make('growl', mouth.x, mouth.y);
    for (let i = this.#rings.length - 1; i >= 0; i--) this.#show(this.#rings[i]!, i, step);
  }

  destroy(): void {
    for (const { mesh } of [...this.#rings, ...this.#free]) mesh.destroy();
  }

  /** Every hoof that comes down, and one of the houses on the decks. */
  #walk({ frame: { current }, beastX, speed }: Moment): void {
    const { footfall } = this.#scene.beast;
    if (footfall.count === this.#footfalls) return;
    this.#footfalls = footfall.count;
    const hoof = HOOVES[PACE[current[Head.Pace]!]!];
    if (speed === 0 || !hoof) return;
    this.make(hoof, footfall.x - beastX, 0);
    const high = [...this.#town.all()].filter(({ level }) => level > 0);
    const house = high[++this.#creaked % high.length];
    if (house) this.make('creak', house.root.x, house.root.y - 6);
  }

  #send(noise: Noise, x: number, y: number): void {
    if (this.#rings.length >= MOST) return;
    const ring = this.#free.pop() ?? this.#add();
    ring.look = LOOKS[noise];
    ring.x = y > ON_GROUND ? x + this.#beastX : x;
    ring.y = y;
    ring.age = 0;
    this.#rings.push(ring);
  }

  #show(ring: Ring, index: number, step: number): void {
    const { mesh, uniforms, look, x, y } = ring;
    ring.age += step;
    const part = ring.age / look.ms;
    mesh.visible = part < 1;
    if (part >= 1) {
      this.#rings[index] = this.#rings.at(-1)!;
      this.#rings.pop();
      this.#free.push(ring);
      return;
    }
    const far = look.radius > FAR;
    const radius = look.radius * (far ? part : 1 - (1 - part) ** 2);
    mesh.geometry = far ? band : ring.quad;
    uniforms.uSize.fill(2 * radius);
    uniforms.uOrigin.fill(radius);
    const gap = Math.max(4, radius * (far ? GAP.far : GAP.near / (look.rings - 1)));
    uniforms.uRings.set([radius, gap, this.#scene.calm ? 1 : look.rings, 1.1 * (1 - part * part)]);
    uniforms.uLine.set([look.spread, far ? 2 : 1]);
    const { groundX, back, zoom } = this.#scene;
    const place = y > ON_GROUND ? groundX(x) : x + back.thrust;
    mesh.position.set(Math.round(place * zoom) / zoom, Math.round(y * zoom) / zoom);
  }

  #add(): Ring {
    const { textures, layers } = this.#scene;
    const { mesh, uniforms } = pixelMesh('noise', fragment, textures.one(fx.puff).source, {
      uRings: { value: new Float32Array(4), type: 'vec4<f32>' },
      uLine: { value: new Float32Array(2), type: 'vec2<f32>' },
    });
    // Over the dark of the red night: it has to be seen who is loud.
    layers.shine.addChild(mesh);
    return { mesh, quad: mesh.geometry, uniforms, look: LOOKS.step, x: 0, y: 0, age: 0 };
  }
}
