import { MeshGeometry } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { PACE, type Pace } from '../../generated/types';
import type { SoundName } from '../../sound';
import { DITHER } from '../land/paint';
import { pixelMesh, type PixelMesh } from '../pixels';
import type { Moment, Scene } from '../scene';
import type { Town } from './town';

interface Look {
  /** Units around it at which its rings begin: beside what makes the noise, not on it. */
  readonly from: number;
  /** Units they reach. The louder, the farther. */
  readonly radius: number;
  /** Units from one ring to the next. */
  readonly gap: number;
  readonly ms: number;
  readonly rings: number;
  /** Radians above and below the horizontal that they cover, all of them to both sides. */
  readonly spread: number;
  /** Milliseconds until the same kind of noise is shown again. */
  readonly every: number;
}

/** Two brackets around whatever makes the noise. */
const SMALL = { ms: 640, rings: 2, gap: 5, spread: 0.7 } as const;
/** Whole rings around what everybody hears. */
const GREAT = { ms: 1150, rings: 3, gap: 15, spread: Math.PI, from: 8, every: 0 } as const;

/** What is heard by those who sleep. How loud it is decides the simulation, tuning/ruins.rs. */
const LOOKS = {
  pick: { ...SMALL, from: 4, radius: 13, every: 800 },
  step: { ...SMALL, from: 5, radius: 14, every: 0 },
  creak: { ...SMALL, from: 26, radius: 34, every: 1100 },
  hammer: { ...SMALL, from: 7, radius: 19, every: 560 },
  blow: { ...SMALL, from: 6, radius: 19, every: 420 },
  gallop: { ...SMALL, from: 8, radius: 30, rings: 3, every: 0 },
  drum: { ...SMALL, from: 15, radius: 31, every: 0 },
  growl: { ...SMALL, from: 15, radius: 34, every: 2300 },
  toss: { ...GREAT, radius: 74 },
  scream: { ...GREAT, radius: 84 },
  stomp: { ...GREAT, radius: 104 },
  horn: { ...GREAT, radius: 120 },
  cry: { ...GREAT, radius: 150 },
  shake: { ...GREAT, radius: 170 },
  bell: { ...GREAT, ms: 2500, gap: 34, radius: 640 },
} as const satisfies Record<string, Look>;
export type Noise = keyof typeof LOOKS;

/** We hear them, too, whether anybody sleeps there or not. The others have their sound elsewhere, ear.ts for example. */
const VOICES: Partial<Record<Noise, SoundName>> = {
  hammer: 'town/hammer',
  drum: 'town/drum',
  blow: 'war/clash',
};

const HOOVES: Partial<Record<Pace, Noise>> = { steady: 'step', fast: 'gallop' };

/** What goes through the whole picture is drawn as a band, with twice the line: rings and all in this outer part. */
const FAR = 300;
const BAND = 1 - (LOOKS.bell.rings * LOOKS.bell.gap) / LOOKS.bell.radius - 0.02;
/** So many of them at once are enough to know who it is. */
const MOST = 14;
/** What is lower than this belongs to the land and stays behind. */
const ON_GROUND = -20;

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
/** Radius of the foremost ring, gap to the next one, how many, and how much of them is left. */
uniform vec4 uRings;
/** Radians they cover, pixels of the line, and the radius at which it begins. */
uniform vec3 uLine;
${DITHER}
void main() {
  vec2 cell = floor(vPixel) + 0.5;
  float away = length(cell);
  float behind = uRings.x - away;
  float ring = floor(behind / uRings.y);
  float within = behind - ring * uRings.y;
  if (behind < 0.0 || away < uLine.z || ring >= uRings.z || within >= 2.0 * uLine.y) discard;
  if (atan(abs(cell.y), abs(cell.x)) > uLine.x) discard;
  // The ones that follow are weaker, and all of them crumble away in the end.
  if (uRings.w * (1.0 - 0.28 * ring) < dither(cell)) discard;
  // Behind every line lies its shadow, or it would be lost before a bright sky.
  finalColor = within < uLine.y ? vec4(1.0, 0.95, 0.78, 1.0) : vec4(0.14, 0.1, 0.17, 1.0) * 0.6;
}`;

/** The outer part of a disc: rings over the whole picture must not cost the whole picture. */
const band = (() => {
  const SIDES = 48;
  const positions = new Float32Array(4 * (SIDES + 1));
  const indices = new Uint32Array(6 * SIDES);
  for (let i = 0; i <= SIDES; i++) {
    const angle = (2 * Math.PI * i) / SIDES;
    // The corners stand a little farther out, so that the round ring fits between them.
    [BAND, 1.01].forEach((radius, n) => {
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
  /** Called when a bell sounds. */
  onToll: () => void = () => {};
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
    const voice = VOICES[noise];
    if (voice) this.#scene.sound(voice, x);
    if (!this.#heard || (this.#waits.get(noise) ?? 0) > 0) return;
    this.#waits.set(noise, LOOKS[noise].every);
    this.#send(noise, x, y);
  }

  /** A bell sounds, whether anybody is left to hear it or not. */
  toll(x: number, y: number): void {
    this.#scene.sound('ruins/bell', x);
    this.#send('bell', x, y);
    this.onToll();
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
    const { from, gap, rings, spread } = look;
    const far = look.radius > FAR;
    const radius = from + (look.radius - from) * (far ? part : 1 - (1 - part) ** 2);
    mesh.geometry = far ? band : ring.quad;
    uniforms.uSize.fill(2 * radius);
    uniforms.uOrigin.fill(radius);
    const { groundX, back, zoom, calm } = this.#scene;
    // In the band the rings keep their distance as a part of the way.
    uniforms.uRings.set([radius, far ? Math.max(4, gap * part) : gap, calm ? 1 : rings, 1.2 * (1 - part ** 3)]);
    uniforms.uLine.set([spread, far ? 2 : 1, from]);
    const place = y > ON_GROUND ? groundX(x) : x + back.thrust;
    mesh.position.set(Math.round(place * zoom) / zoom, Math.round(y * zoom) / zoom);
  }

  #add(): Ring {
    const { textures, layers } = this.#scene;
    const { mesh, uniforms } = pixelMesh('noise', fragment, textures.one(fx.puff).source, {
      uRings: { value: new Float32Array(4), type: 'vec4<f32>' },
      uLine: { value: new Float32Array(3), type: 'vec3<f32>' },
    });
    // Over the dark of the red night: it has to be seen who is loud.
    layers.shine.addChild(mesh);
    return { mesh, quad: mesh.geometry, uniforms, look: LOOKS.step, x: 0, y: 0, age: 0 };
  }
}
