/**
 * What the two halves of the world view share. `world/index.ts` builds the
 * scene (land, camera, beast) and hands it to `world/life/` (town, people,
 * sites, effects, mouse), which fills the layers.
 *
 * World space: 1 unit = 1 art pixel, x grows in walking direction, y grows
 * downwards as on screen, y = 0 is the walking line on the ground. The back of
 * the beast is near y = -160.
 */
import type { Container, Texture } from 'pixi.js';
import type { SpriteSpec } from '../assets/manifest';
import type { ViewState } from '../game/view-state';
import type { FrameView, GameSession } from '../sim/contract';
import type { How, Levels, SoundName } from '../sound';
import type { ActName } from './beast/acts';
import type { Freezing } from './beast/freezing';
import type { Breath } from './light/breath';
import type { FirstLight } from './light/first-light';
import type { Hours } from './light/hours';
import type { Lamps } from './light/lamps';
import type { Shade } from './light/shade';
import type { Water } from './light/water';
import type { WeatherView } from './light/weather';
import type { Omens } from './red/omens';
import type { Tide } from './red/tide';

export interface SceneLayers {
  /**
   * Drawn into the beast's own 1x texture, so whole pixels only. Origin: beast
   * centre, ground line. `town` lies between the fur and the front grass of
   * the back, `aboveTown` in front of that grass (ropes, bubbles, falling
   * things near the flank).
   */
  readonly town: Container;
  readonly aboveTown: Container;
  /**
   * Drawn directly and scaled by the zoom. Origin: beast centre, ground line.
   * Use `scene.groundX` for x. `behind` is behind the legs, `front` before them.
   */
  readonly behind: Container;
  readonly front: Container;
  /** Between the beast and the surface of the water: whoever swims, and whoever stands in it on stilts. Same space as `front`. */
  readonly wading: Container;
  /** In front of everything else in the world, same space as `front`. */
  readonly air: Container;
  /** What shines by itself, over the darkness of every night. Same space as `front`. */
  readonly shine: Container;
  /** Thoughts, wishes, signs and numbers: to be read at any hour. Same space as `front`. */
  readonly signs: Container;
}

export interface Back {
  /** y of the back surface at `x` units from the centre, with gait, lean and breath, whole pixels. */
  surface(x: number): number;
  /** Shift in pixels per 100 px of height, from the swaying walk. Positive leans forward. */
  readonly lag: number;
  /** Pixels the whole body with the town is ahead of its place, when it throws itself against somebody. */
  readonly thrust: number;
}

export interface Point {
  readonly x: number;
  readonly y: number;
}

/**
 * The beast as it stands right now, in the space of `layers.town`. The points
 * are updated in place with every picture.
 */
export interface BeastPose {
  /** Tip of the near horn, where birds like to land. */
  readonly horn: Point;
  /** Nostrils, where the breath comes out. */
  readonly nose: Point;
  /** Between the teeth. */
  readonly mouth: Point;
  /** Its eyes are closed. */
  readonly asleep: boolean;
  /** Strides walked so far. Four feet land in every stride, evenly spaced. */
  readonly strides: number;
  /** The latest foot that came down: world position, how hard 0..1, and how many there have been. */
  readonly footfall: { readonly x: number; readonly force: number; readonly count: number };
  /** Which part of the beast is at this point. Legs, tail and blanket count as body. */
  partAt(x: number, y: number): 'head' | 'body' | null;
  /** Lets the head play a short scene, e.g. a roar. `power`: how much weight it puts into a lunge, usually 1. */
  perform(act: ActName, power?: number): void;
  /** Called with every scene of the head that begins: some of them can be heard. */
  onPerform: (act: ActName) => void;
}

export interface TextureStore {
  /** False while the picture has not been drawn yet and a plain box stands in for it. */
  has(spec: SpriteSpec): boolean;
  /** Single picture, or first frame of a sheet. */
  one(spec: SpriteSpec): Texture;
  /** Frames of a tag in order. */
  tag(spec: SpriteSpec, tag: string): readonly Texture[];
  /** Milliseconds each frame of the tag is shown. */
  times(spec: SpriteSpec, tag: string): readonly number[];
}

/** One step of the picture, values already interpolated between two ticks. */
export interface Moment {
  readonly frame: FrameView;
  /** Real milliseconds since the last picture, 0 while the game is paused. */
  readonly dt: number;
  /** Real milliseconds since the last picture, also while paused. */
  readonly realDt: number;
  /** Animation clock in milliseconds; stands still while paused, runs faster at 2x and 3x. */
  readonly clock: number;
  /** World position of the beast's centre in units. */
  readonly beastX: number;
  /**
   * World position of the end of the last leg, `null` before it begins. Whoever
   * travels on from there finds it behind them.
   */
  readonly goal: number | null;
  /** World position of the frost's front in units. When it is driven back, it rolls back instead of jumping. */
  readonly frost: number;
  /** Current speed in units per second of game time. */
  readonly speed: number;
}

export interface Scene {
  readonly layers: SceneLayers;
  readonly textures: TextureStore;
  readonly back: Back;
  readonly beast: BeastPose;
  readonly view: ViewState;
  /** Whole screen pixels per art pixel. */
  readonly zoom: number;
  /** Units from the beast's centre to the left and right edge of the screen. */
  readonly left: number;
  readonly right: number;
  /** True if the player asked for less motion. */
  readonly calm: boolean;
  /** How strongly the frost behind us is felt, 0..1, long before it is here. */
  readonly chill: number;
  /** How still the world is while everybody holds their breath. */
  readonly breath: Breath;
  /** How far the ice has come over the beast, and its last seconds if it dies of that. */
  readonly freezing: Freezing;
  /** How far the Red Way shows, and what it does to light and air. */
  readonly tide: Tide;
  readonly omens: Omens;
  /** The hour of the day, and how dark it is. */
  readonly hours: Hours;
  /** How far the morning has come. */
  readonly dawn: FirstLight;
  readonly weather: WeatherView;
  /** Whatever gives light at night tells them. */
  readonly lamps: Lamps;
  /** Where the sun does not reach, by day in the Dune Sea. */
  readonly shade: Shade;
  /** The Shallow Sea, and how high something floats in it. */
  readonly water: Water;
  /** For mouse buttons and the pointer's look. */
  readonly canvas: HTMLCanvasElement;
  /** Position in `behind`, `front` and `air` for a world position, snapped to screen pixels. */
  groundX(worldX: number): number;
  /** Mouse position in world space relative to the beast's centre, `null` outside. */
  pointer(): { x: number; y: number } | null;
  /** Short shake of the picture, strength 0..1. Ignored when `calm`. */
  jolt(strength: number): void;
  /**
   * Something heavy has hit the ground `x` units from the beast's centre: a
   * jolt that also runs through grass, stones and trees around that spot.
   */
  quake(x: number, strength: number): void;
  /** Holds the whole picture for a moment, so that a blow can be felt. */
  freeze(milliseconds: number): void;
  /** Something can be heard `x` units from the beast's centre, without one in the middle of the picture. */
  sound(name: SoundName, x?: number, how?: Omit<How, 'side'>): void;
  /** What can be heard all the time from now on, 0..1 each. */
  airs(levels: Levels): void;
  /** Asks the camera to have an eye on what is `x` units from the beast's centre, for this picture. */
  attend(x: number): void;
  /** Lets the game wait while the picture tells something on its own: everybody stands where they are. */
  hush(milliseconds: number): void;
  /** True while the game waits like that. */
  readonly hushed: boolean;
  /** Does the work of one part of the picture. If it fails, only this part is missing. */
  attempt(part: string, work: () => void): void;
}

/** Implemented by world/life. One instance per shown session. */
export interface Life {
  /** Called once per picture after the beast has taken its pose. */
  update(moment: Moment): void;
  destroy(): void;
}

export type CreateLife = (scene: Scene, session: GameSession) => Life;
