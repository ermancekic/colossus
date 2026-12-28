/**
 * The Shallow Sea before the legs of the beast. Its surface comes up to our planks where
 * it gets deep, the beast walks through it upside down once more, and waves run through
 * everything that floats.
 */
import { Container, type Texture } from 'pixi.js';
import { tide } from '../../assets/manifest';
import { Head, MARKSLOT_STRIDE, MarkSlot } from '../../generated/layout';
import { BIOME, MARK_KIND } from '../../generated/types';
import { onGround, type Camera } from '../camera';
import { landEnds } from '../land/border';
import { DITHER } from '../land/paint';
import { lerp, smoothstep } from '../math';
import { pixelMesh, writeFrame, type PixelMesh } from '../pixels';
import type { Tide } from '../red/tide';
import type { Moment, TextureStore } from '../scene';

const SEA = BIOME.indexOf('sea');
const DEEP = MARK_KIND.indexOf('deep');

/** Rows above the walking line: at the shore, on our way, and in a deep that lets us pass. */
const SHORE = 5;
const KNEES = 26;
const PLANKS = 126;
/** So much higher it comes for every permille that we are too heavy, at most by so many rows. */
const SINKS = { by: 0.22, most: 36 } as const;
/** Units over which the ground falls away before a deep, and over which we get into the sea at all. */
const SLOPE = 170;
const BEACH = 340;
/** The edge of the water at a border, units from its first drop to its full height: so many at least, and for every row. */
const WEDGE = { least: 110, by: 3 } as const;

/** Ticks before a wave is here in which it can be seen coming, and units it runs in one of them. */
const COMES = 38;
const RUNS = 14;
/** What a stomp makes: rows, units it runs in a tick to both sides, and how far. */
const STOMP = { high: 26, runs: 11, fades: 300 } as const;
/** Rows of a wave as high as it always is, and more for every permille we are too heavy. Units from its crest to where it ends. */
const CREST = { least: 20, by: 0.16, most: 52, wide: 58 } as const;

/** So much of it turns red with the beast, and once the moon is red. */
const RED = { crimson: 0.12, reign: 0.9 } as const;
/** Rows of the picture, and from the beginning of one of them to that of the next below it. */
const PICTURE = { width: 320, height: 40, apart: 40 } as const;
/** The picture of the beast that is turned upside down: its size, and where its centre on the ground lies in it. */
export interface Mirrored {
  readonly texture: Texture;
  readonly x: number;
  readonly y: number;
}

const fragment = /* glsl */ `
in vec2 vPixel;
out vec4 finalColor;
uniform sampler2D uAtlas;
uniform sampler2D uMirror;
/** The frame of the water in its sheet. */
uniform vec4 uFrame;
/** Columns the ground has moved, and the clock. */
uniform vec2 uAlong;
/** Rows of water above the walking line, its first and last column, and how clearly it mirrors. */
uniform vec4 uSea;
/** Units over which it runs out at its shores. */
uniform float uWedge;
/** Two waves: column of the crest and rows. */
uniform vec4 uCrests;
/** Where the centre of the beast lies in its picture, and the size of that. */
uniform vec4 uBeast;
/** Columns of its four feet. */
uniform vec4 uFeet;
/** How much of it is blood: under the red moon the sea is red. */
uniform float uRed;
${DITHER}
const vec3 BELOW = vec3(0.341, 0.624, 0.663);
const vec3 DEPTHS = vec3(0.208, 0.502, 0.557);
const vec3 FOAM = vec3(0.92, 0.97, 0.96);
const vec3 BLOOD = vec3(0.8, 0.13, 0.17);
float crest(vec2 wave, float x) {
  float far = (x - wave.x) / ${CREST.wide.toFixed(1)};
  // Steeper on the side to which it runs.
  far *= far < 0.0 ? 1.45 : 1.0;
  return wave.y * exp(-far * far);
}
vec4 beast(vec2 cell) {
  ivec2 at = ivec2(floor(cell));
  if (at.x < 0 || at.y < 0 || at.x >= int(uBeast.z) || at.y >= int(uBeast.w)) return vec4(0.0);
  return texelFetch(uMirror, at, 0);
}
void main() {
  vec2 cell = floor(vPixel);
  float shore = smoothstep(0.0, uWedge, min(cell.x - uSea.y, uSea.z - cell.x));
  if (shore <= 0.0) discard;
  float time = uAlong.y;
  float swell = 0.8 * sin(cell.x * 0.05 + time * 1.7) + 0.6 * sin((cell.x + uAlong.x) * 0.021 - time * 0.9);
  float high = floor(uSea.x * shore + swell + crest(uCrests.xy, cell.x) + crest(uCrests.zw, cell.x) + 0.5);
  float down = high + cell.y;
  if (down < 0.0) discard;
  float row = floor(down / ${PICTURE.apart.toFixed(1)});
  float line = down - row * ${PICTURE.apart.toFixed(1)};
  float column = mod(cell.x + uAlong.x + row * 137.0, ${PICTURE.width.toFixed(1)});
  vec4 water = texelFetch(uAtlas, ivec2(uFrame.xy + vec2(column, line)), 0);
  // Only its very first row has gaps.
  if (water.a < 0.5) {
    if (row < 0.5) discard;
    water = vec4(BELOW, 1.0);
  }
  vec3 color = mix(water.rgb, DEPTHS, min(0.75, 0.24 * row));
  // Whoever stands in it stands there upside down once more, and breaks where it moves.
  float wobble = floor(sin(down * 0.55 + time * 2.3) * (0.7 + 0.035 * down) + 0.5);
  vec2 own = vec2(cell.x + uBeast.x, uBeast.y - high);
  vec4 there = beast(own + vec2(wobble, -down));
  float fades = uSea.w * (1.0 - smoothstep(24.0, 150.0, down)) * step(0.5, there.a);
  color = mix(color, there.rgb * vec3(0.72, 0.86, 0.92), floor(fades * 6.0 + dither(cell)) / 6.0);
  // Foam where it breaks: on the fur, around the feet, and on every crest.
  float fur = step(0.5, beast(own).a);
  vec4 feet = abs(vec4(cell.x) - uFeet);
  float legs = step(min(min(feet.x, feet.y), min(feet.z, feet.w)), 11.0) * step(high, 62.0);
  float rough = crest(uCrests.xy, cell.x) + crest(uCrests.zw, cell.x);
  float foam = max(max(fur, legs) * 1.6, 0.16 * rough) + 0.4 * sin(cell.x * 0.7 + time * 3.0);
  if (down < foam) color = FOAM;
  color = mix(color, dot(color, vec3(0.3, 0.59, 0.11)) * BLOOD, uRed);
  finalColor = vec4(color, 1.0);
}`;

interface Crest {
  x: number;
  height: number;
  /** Units in a tick, to the left if negative, and the units after which there is nothing left of it. */
  readonly runs: number;
  readonly fades: number;
  /** Rows at first. */
  readonly high: number;
}

export class Water {
  readonly view: PixelMesh;
  /** Behind its surface and before the beast: who swims, and whose stilts stand on the ground. */
  readonly wading = new Container({ label: 'wading' });
  readonly #uniforms;
  readonly #frames: readonly Texture[];
  readonly #times: readonly number[];
  readonly #crests: Crest[] = [];
  /** Rows above the walking line where we are, without any wave. 0 on dry land. */
  level = 0;
  #from = 0;
  #to = 0;
  #clock = 0;
  #comes = -1;

  constructor(textures: TextureStore) {
    this.#frames = textures.tag(tide.wave, 'roll');
    this.#times = textures.times(tide.wave, 'roll');
    const [first] = this.#frames;
    const { mesh, uniforms } = pixelMesh(
      'water',
      fragment,
      first!.source,
      {
        uFrame: { value: new Float32Array(4), type: 'vec4<f32>' },
        uAlong: { value: new Float32Array(2), type: 'vec2<f32>' },
        uSea: { value: new Float32Array(4), type: 'vec4<f32>' },
        uWedge: { value: WEDGE.least as number, type: 'f32' },
        uCrests: { value: new Float32Array(4), type: 'vec4<f32>' },
        uBeast: { value: new Float32Array(4), type: 'vec4<f32>' },
        uFeet: { value: new Float32Array(4), type: 'vec4<f32>' },
        uRed: { value: 0, type: 'f32' },
      },
      { uMirror: first!.source },
    );
    this.view = mesh;
    this.#uniforms = uniforms;
    mesh.visible = false;
  }

  /** Another journey, and another beast to look at. */
  reset({ texture, x, y }: Mirrored): void {
    this.level = 0;
    this.#comes = -1;
    this.#crests.length = 0;
    this.view.shader!.resources.uMirror = texture.source;
    this.#uniforms.uBeast.set([x, y, texture.width, texture.height]);
  }

  get #wedge(): number {
    return Math.max(WEDGE.least, WEDGE.by * this.level);
  }

  /** Whether there is water at `x` units from the beast's centre. */
  wet(x: number): boolean {
    return this.level > 0 && x > this.#from && x < this.#to;
  }

  /** Rows above the walking line at which something floats there. 0 on dry land. `still`: it stands on the ground and does not bob. */
  surface(x: number, still = false): number {
    if (!this.wet(x)) return 0;
    const shore = smoothstep(0, this.#wedge, Math.min(x - this.#from, this.#to - x));
    if (still) return Math.round(this.level * shore);
    const swell = 0.8 * Math.sin(x * 0.05 + this.#clock * 1.7);
    return Math.round(this.level * shore + swell + this.#crests.reduce((sum, crest) => sum + riseOf(crest, x), 0));
  }

  /** The forelegs have come down at `x`: a ring of water runs away from them. */
  stomp(x: number): void {
    if (!this.wet(x)) return;
    const { high, runs, fades } = STOMP;
    this.#crests.length = 0;
    for (const way of [-runs, runs]) this.#crests.push({ x, height: high, high, runs: way, fades });
  }

  /** `thrust`: columns the body is ahead of its place. `feet`: of the beast, units from its centre. */
  update(
    moment: Moment,
    camera: Camera,
    { crimson, reign }: Tide,
    thrust: number,
    feet: readonly number[],
    calm: boolean,
  ): void {
    this.#clock += moment.dt / 1000;
    this.#shores(moment);
    const shown = this.level > 0 && this.#from < camera.right && this.#to > camera.left;
    this.view.visible = shown;
    this.#roll(moment);
    if (!shown) return;
    const time = this.#clock * 1000;
    const all = this.#times.reduce((sum, ms) => sum + ms, 0);
    let left = calm ? 0 : time % all;
    let frame = 0;
    while (left >= this.#times[frame]! && frame < this.#frames.length - 1) left -= this.#times[frame++]!;
    const uniforms = this.#uniforms;
    writeFrame(uniforms.uFrame, this.#frames[frame]!);
    uniforms.uAlong[0] = Math.round(-onGround(0, moment.beastX, camera.zoom));
    uniforms.uAlong[1] = calm ? 0 : this.#clock;
    uniforms.uSea.set([this.level, this.#from, this.#to, 0.5]);
    uniforms.uWedge = this.#wedge;
    uniforms.uRed = lerp(RED.crimson * crimson, RED.reign, reign);
    const [one, two] = this.#crests;
    uniforms.uCrests.set([one?.x ?? 0, one?.height ?? 0, two?.x ?? 0, two?.height ?? 0]);
    uniforms.uFeet.set(feet.slice(0, 4));
    this.#thrust(thrust);
    const highest = this.level + (one?.height ?? 0) + (two?.height ?? 0) + 4;
    // On a small screen the picture rises above a card, and the water has to go on below it.
    const below = Math.ceil((camera.height - Math.min(camera.homeY, camera.groundY)) / camera.zoom) + 40;
    const [first, last] = [Math.floor(camera.left) - 2, Math.ceil(camera.right) + 2];
    uniforms.uOrigin.set([-first, Math.ceil(highest)]);
    uniforms.uSize.set([last - first, Math.ceil(highest) + below]);
  }

  #thrust(columns: number): void {
    this.#uniforms.uBeast[0]! += this.#ahead - columns;
    this.#ahead = columns;
  }
  #ahead = 0;

  /** From where to where there is water, and how high it comes up. */
  #shores({ frame: { current }, beastX, goal }: Moment): void {
    const shore = (slot: number) => landEnds(current[slot]! / 1000, goal) - beastX;
    const [start, end] = [shore(Head.LegStart), shore(Head.LegEnd)];
    const at = (slot: number) => current[slot] === SEA;
    this.#from = at(Head.Biome) ? start : at(Head.NextBiome) ? end : -Infinity;
    this.#to = at(Head.Biome) ? end : at(Head.PrevBiome) && !at(Head.NextBiome) ? start : Infinity;
    if (!at(Head.Biome) && !at(Head.NextBiome) && !at(Head.PrevBiome)) {
      this.level = 0;
      return;
    }
    const inside = Math.min(-this.#from, this.#to);
    let level = lerp(SHORE, KNEES, smoothstep(-60, BEACH, inside));
    const first = current[Head.MarksAt]!;
    for (let i = 0; i < current[Head.MarksLen]!; i++) {
      const row = first + i * MARKSLOT_STRIDE;
      if (current[row + MarkSlot.Kind] !== DEEP) continue;
      const away = Math.abs(current[row + MarkSlot.X]! / 1000 - beastX) - current[row + MarkSlot.Width]! / 2000;
      const over = Math.min(SINKS.most, current[row + MarkSlot.Over]! * SINKS.by);
      level = Math.max(level, lerp(KNEES, PLANKS + over, 1 - smoothstep(0, SLOPE, away)));
    }
    this.level = level;
  }

  /** Each wave is seen at the edge of the picture first, runs through us when it was said to, and goes on. */
  #roll(moment: Moment): void {
    const { current, alpha } = moment.frame;
    const left = current[Head.Wave]!;
    for (const crest of this.#crests) {
      const way = (moment.dt / 100) * crest.runs;
      crest.x += way;
      crest.height = Math.max(0, crest.height - (crest.high * Math.abs(way)) / crest.fades);
    }
    for (let i = this.#crests.length - 1; i >= 0; i--) {
      const { x, height } = this.#crests[i]!;
      if (x < -900 || height <= 0) this.#crests.splice(i, 1);
    }
    const near = left > 0 && left <= COMES;
    if (near && this.#comes <= 0) {
      const over = Math.max(0, this.level - PLANKS) / SINKS.by;
      const height = Math.min(CREST.most, CREST.least + over * CREST.by);
      this.#crests.push({ x: (left - alpha) * RUNS, height, high: height, runs: -RUNS, fades: Infinity });
      if (this.#crests.length > 2) this.#crests.shift();
    } else if (near) {
      // The game may run faster than the picture.
      const crest = this.#crests.at(-1);
      if (crest) crest.x = (left - alpha) * RUNS;
    }
    this.#comes = near ? left : left < 0 || left > COMES ? -1 : this.#comes;
  }
}

function riseOf({ x: at, height }: Crest, x: number): number {
  const far = ((x - at) / CREST.wide) * (x < at ? 1.45 : 1);
  return height * Math.exp(-far * far);
}
