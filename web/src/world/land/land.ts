/** Sky, mountains, hills and ground: moves the planes and changes from one landscape to the next. */
import { Container, type Renderer, type Texture } from 'pixi.js';
import { landExtras, meadow } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import type { Camera } from '../camera';
import { Glow } from '../light/glow';
import type { Hours } from '../light/hours';
import type { Lamps } from '../light/lamps';
import { approach, clamp, colorOf, lerp, mixColor, smoothstep } from '../math';
import type { WeatherView } from '../light/weather';
import type { Tide } from '../red/tide';
import type { Moment, TextureStore } from '../scene';
import { Backdrop, type Color, type Scenery } from './backdrop';
import { Bank } from './bank';
import { borderNear } from './border';
import { Clouds, NearClouds, Towers } from './clouds';
import { Distant } from './distant';
import { tints } from './dusk';
import { Finds } from './finds';
import { Flocks } from './flocks';
import { Frost } from './frost';
import { LANDSCAPES, OVERLAPS, planeOf, type Night, type PlaneName } from './lands';
import { LandLayer, type LayerOptions } from './layer';
import { Passage } from './passage';
import { Props } from './props';
import { Sky } from './sky';
import { overcast } from './veil';
import { Wake } from './wake';
import { Giants, Wonders } from './wonders';

/** Rows of the picture of the earth. */
const EARTH_HEIGHT = meadow.earth.h;

type BandName = 'copse' | 'pasture' | 'ground' | 'earth' | 'verge' | 'fore' | 'near';

/**
 * The planes from the trees of the middle ground to the grass before the eye,
 * back to front. `edge`: units over which one landscape turns into the next.
 * `air`: haze at the foot. `shade`: how strongly clouds darken it.
 */
const BANDS = {
  copse: { parallax: 0.3, sink: 0.66, foot: 32, below: 30, bends: 7, edge: 90, air: 0.13, shade: 0.12 },
  pasture: { parallax: 0.55, sink: 0.82, foot: 0, below: 40, edge: 60, air: 0.05, shade: 0.17 },
  ground: { parallax: 1, sink: 1, foot: -32, below: 30, edge: 40, air: 0, shade: 0.17 },
  // Cut open right below the foremost grass, and moves with it. It goes on without end.
  earth: { parallax: 1.35, sink: 1.3, foot: OVERLAPS - 56 - EARTH_HEIGHT, below: 1e4, edge: 40, air: 0, shade: 0 },
  verge: { parallax: 1.16, sink: 1.14, foot: -46, below: 16, bends: 9, edge: 40, air: 0, shade: 0.17 },
  fore: { parallax: 1.35, sink: 1.3, foot: -56, bends: 11, edge: 40, air: 0, shade: 0.12 },
  near: { parallax: 2.1, sink: 1.8, foot: -56, below: 2, clings: true, bends: 26, edge: 30, air: 0, shade: 0 },
} as const satisfies Record<BandName, LayerOptions & { edge: number; air: number; shade: number }>;

const BAND_NAMES = Object.keys(BANDS) as BandName[];
/** What is different about them, see `LandLayer`. */
const FEATURES: Partial<Record<BandName, LayerOptions['features']>> = {
  ground: ['SEAM', 'SHADE', 'QUAKE', 'WET'],
  earth: ['SEAM', 'DEEP'],
  near: ['SEAM', 'RARE'],
};

/** Units the two rows of grass are shifted against each other, as they share one picture. */
const VERGE_SLIP = 137;

/**
 * The goal at the horizon. No way leads through it, so it is none of the
 * landscapes and comes after all of them in the list of backdrops.
 */
const VALLEY = LANDSCAPES.length;
const VALLEY_SCENERY: Scenery = {
  peaks: null,
  mist: null,
  range: landExtras.valley,
  hills: meadow.hills,
  air: [0.98, 0.88, 0.66],
  open: 46,
  shine: 0,
  lone: true,
};
const VALLEY_CLOUDS = 0xfff0dc;
/** The light on the clouds that pass between two landscapes, by the one that comes. */
const CLOUD_TINTS = [...LANDSCAPES.map(({ clouds }) => clouds), VALLEY_CLOUDS];

/** Time a landscape takes to appear when the way is chosen while it is already in sight. */
const REVEAL_MS = 1500;
/** The air grows warmer from this many units before the goal, and is warmest at the second distance. */
const WARM_FROM = 6500;
const WARM_TO = 1500;
/** The last stretch is felt this strongly from its very beginning, and comes over the sky this slowly. */
const LAST_BEGINS = 0.5;
const LAST_COMES_MS = 14_000;
/** The clouds open and show the valley this many units before the goal. */
const VALLEY_SEAM = 1450;
/** Column of the sun in the valley's picture, and where it stands when the beast arrives, clear of its head. */
const SUN_COLUMN = 400;
const SUN_AT_GOAL = 330;
/** Its height above the walking line there, and in the open country. */
const SUN_IN_VALLEY = 153;
const SUN_LOW = 118;
/** The same when it rises or sets. */
const SUN_DOWN = 104;
const VALLEY_PARALLAX = 0.05;

/** The moon: pale, huge and almost still. */
export const MOON = { x: -96, low: 290, high: 362, room: 76, parallax: 0.004, sink: 0.25 };
/** Whole on every screen, as long as it stays above the town. */
export const moonHeight = ({ homeY, zoom }: Camera): number => clamp(homeY / zoom - MOON.room, MOON.low, MOON.high);

/** No wonder shows up this near to the edge of a landscape. */
const NO_WONDER = 480;

/** Units of height on the screen from which on the plane before the eye has all the room it needs, and at which it lies lowest. */
const ROOMY = 540;
const CRAMPED = 384;
/** While the beast lies there it has its head on the road. The dark plane sinks so far then, in parts of what it does on small screens, and takes so long. */
const LIES_LOWER = 1.6;
const LOWERS_MS = 1_200;

/** Milliseconds the grass shivers after a footfall. */
const SHIVER_MS = 620;
/** So much more air lies before what stands far away in the worst heat. */
const SWELTERS = 0.34;
/** Shadows of clouds glide over the land at this many units per second, against the walk. */
const SHADE_DRIFT = 9;

/** Units before the wall of the frost at which grass and path begin to freeze, in patches. */
const HOARFROST = 430;

const NO_END = 1e6;
/** Giants are seen in every landscape, and their haze has to suit all of them. */
const HAZE_OF_GIANTS: Color = [0.83, 0.86, 0.82];

export class Land {
  /** Everything behind the beast, and the grass in front of it. */
  readonly back = new Container();
  readonly front = new Container();
  /** Fog in front of the beast. */
  readonly fog: Container;
  /** Before the sky and the moon, behind the clouds. */
  readonly heavens = new Container();
  /** How near the goal is, 0..1. */
  arrival = 0;
  /** How far the horizon has opened to the Sunvale, 0..1. */
  valley = 0;
  /** How hot the air over the ground is, 0..1. */
  swelter = 0;
  /** What a night leaves of the light here, see `Night`. */
  readonly nightlight = new Float32Array(3);
  /** How far the last stretch has come, 0 before it, 1 at the goal. `null` before the first picture. */
  #last: number | null = null;
  readonly #sky: Sky;
  readonly #domes: readonly Texture[];
  readonly #moon: Distant | null;
  readonly #towers: Towers;
  readonly #highClouds: Clouds;
  readonly #bank: Bank;
  readonly #lowClouds: Clouds;
  readonly #flocks: Flocks;
  readonly #nearClouds: NearClouds;
  readonly #backdrops: readonly Backdrop[];
  readonly #passage: Passage;
  readonly #wonders: Wonders;
  readonly #giants: Giants;
  /** Where the giants walk. */
  readonly #roaming = new Container();
  readonly #glow: Glow;
  readonly #bands: readonly {
    layer: LandLayer;
    edge: number;
    air: number;
    shade: number;
    pictures: readonly Texture[];
  }[];
  readonly #verge: LandLayer;
  readonly #ground: LandLayer;
  readonly #near: LandLayer;
  readonly #earth: LandLayer;
  readonly #finds: Finds;
  /** The ground of each landscape behind the frost. */
  readonly #rimes: readonly Texture[];
  readonly #props: Props;
  /** How much of the frost's fog rolls past before the beast, 0..1. */
  veil = 1;
  readonly #frost: Frost;
  readonly #wake: Wake;
  readonly #camera: Camera;
  readonly #air = new Float32Array(3);
  /** The latest two footfalls: units from the beast's centre in the world, strength, age. */
  readonly #steps = [
    { x: 0, strength: 0, age: SHIVER_MS },
    { x: 0, strength: 0, age: SHIVER_MS },
  ];
  #nextStep = 0;
  #here = -1;
  #ahead = -1;
  /** The landscape before the gate of the valley. */
  #through = 0;
  #reveal = 1;
  /** How long the beast has been standing, 0 to 1. */
  #rests = 0;
  #shadeAlong = 0;
  #beastX: number | null = null;

  constructor(textures: TextureStore, camera: Camera) {
    this.#camera = camera;
    const atlas = textures.one(landExtras.valley).source;
    const planes = (name: PlaneName) => LANDSCAPES.map((land) => textures.one(planeOf(textures, land, name)));
    this.#domes = planes('dome');
    this.#rimes = LANDSCAPES.map(({ rime }) => textures.one(rime));
    this.#sky = new Sky(this.#domes[0]!, textures.one(landExtras.night));
    this.#moon = textures.has(landExtras.moon) ? new Distant(textures.one(landExtras.moon), 0) : null;
    this.#towers = new Towers(textures);
    this.#highClouds = Clouds.high(textures);
    this.#bank = new Bank(textures, atlas);
    this.#lowClouds = Clouds.low(textures);
    this.#flocks = new Flocks(textures);
    this.#nearClouds = new NearClouds(textures);
    const sceneries = LANDSCAPES.map((land): Scenery => ({
      peaks: planeOf(textures, land, 'peaks'),
      mist: planeOf(textures, land, 'mist'),
      range: planeOf(textures, land, 'range'),
      hills: planeOf(textures, land, 'hills'),
      air: land.air,
      open: 0,
      shine: land.shine,
    }));
    this.#backdrops = [...sceneries, VALLEY_SCENERY].map((scenery) => new Backdrop(textures, scenery));
    this.#passage = new Passage(textures);
    this.#wonders = new Wonders(
      textures,
      LANDSCAPES.map(({ art, air }, i) => ({
        wonders: [art['wonder-0'], art['wonder-1'], art['wonder-2']],
        place: this.#backdrops[i]!.far,
        air,
      })),
    );
    this.#giants = new Giants(textures, this.#roaming, HAZE_OF_GIANTS);
    this.#glow = new Glow(atlas);
    this.#props = new Props(
      LANDSCAPES.map((land) => ({
        pictures: textures.tag(planeOf(textures, land, 'props'), 'prop'),
        tint: land.litter,
      })),
    );
    this.#frost = new Frost(textures);
    this.#wake = new Wake(textures);
    this.fog = this.#frost.before;

    const layers = {} as Record<BandName, LandLayer>;
    this.#bands = BAND_NAMES.map((name) => {
      const { edge, air, shade, ...options } = BANDS[name];
      // The verge is a second row of the foremost grass.
      const pictures = planes(name === 'verge' ? 'fore' : name);
      const layer = new LandLayer(pictures[0]!, { ...options, features: FEATURES[name] ?? ['SEAM', 'SHADE', 'QUAKE'] });
      layers[name] = layer;
      return { layer, edge, air, shade, pictures };
    });
    this.#verge = layers.verge;
    this.#ground = layers.ground;
    this.#near = layers.near;
    this.#earth = layers.earth;
    this.#finds = new Finds(textures, LANDSCAPES, BANDS.earth.parallax, OVERLAPS);

    const [high, low] = [new Container(), new Container()];
    for (const backdrop of this.#backdrops) {
      high.addChild(backdrop.high);
      low.addChild(backdrop.low);
    }
    if (this.#moon) this.back.addChild(this.#moon.view);
    this.back.addChildAt(this.#sky.painting.view, 0);
    this.back.addChild(
      this.heavens,
      this.#towers.view,
      this.#highClouds.view,
      this.#bank.painting.view,
      high,
      this.#wake.view,
      this.#flocks.view,
      this.#lowClouds.view,
      low,
      this.#passage.view,
      layers.copse.view,
      this.#glow.painting.view,
      layers.pasture.view,
      layers.ground.view,
      this.#props.far,
      this.#frost.behind,
    );
    this.front.addChild(
      this.#props.near,
      layers.verge.view,
      layers.fore.view,
      layers.earth.view,
      this.#finds.view,
      layers.near.view,
      this.#nearClouds.view,
    );
  }

  /** Another journey begins: nothing has to change gradually. */
  reset(): void {
    this.#here = -1;
    this.#beastX = null;
    this.arrival = this.valley = 0;
    this.#last = null;
    this.#passage.reset();
  }

  fit(): void {
    const camera = this.#camera;
    this.#sky.fit(camera);
    this.#bank.fit(camera);
    this.#passage.fit(camera);
    this.#glow.fit(camera);
    for (const backdrop of this.#backdrops) backdrop.fit(camera);
    for (const { layer } of this.#bands) layer.fit(camera);
    this.#settle();
  }

  /** Paints what is not drawn right onto the screen. Call before the stage is drawn. */
  draw(renderer: Renderer): void {
    this.#sky.painting.draw(renderer);
    this.#bank.painting.draw(renderer);
    this.#glow.painting.draw(renderer);
  }

  /** A foot comes down at a world position: the land around it shivers. */
  step(x: number, strength: number): void {
    const step = this.#steps[this.#nextStep]!;
    this.#nextStep = 1 - this.#nextStep;
    step.x = x;
    step.strength = strength;
    step.age = 0;
    this.#props.shake(x, strength);
  }

  /** After `setDusk`: everything here that is a plain picture takes on its colors. */
  darken({ crimson, reign }: Tide, { night, red }: Hours): void {
    this.#highClouds.view.tint = this.#lowClouds.view.tint = this.#nearClouds.view.tint = tints.cloud;
    this.#props.far.tint = this.#props.near.tint = this.#finds.view.tint = tints.wayside;
    this.#reign = reign;
    // Then the red sky lies over all of it.
    this.#sky.painting.view.visible = reign < 1;
    if (this.#moon) this.#moon.view.renderable = reign < 1;
    this.#dusk = Math.max(crimson, reign, night, red);
  }
  #reign = 0;
  #dusk = 0;

  /** `cold`: how cold sky and air are. `chill`: how strongly the frost behind us is felt, both 0..1. */
  update(moment: Moment, hours: Hours, weather: WeatherView, lamps: Lamps, cold: number, chill: number): void {
    const camera = this.#camera;
    const ms = moment.realDt;
    const head = moment.frame.current;
    const start = head[Head.LegStart]! / 1000;
    const end = head[Head.LegEnd]! / 1000;
    const goal = head[Head.GoalX]! / 1000;
    const x = moment.beastX;
    const walked = this.#beastX === null ? 0 : x - this.#beastX;
    this.#beastX = x;
    const { frost } = moment;

    const biome = head[Head.Biome]!;
    const { here, ahead, at: seam } = borderNear(head, x, moment.goal);
    // Also for whoever has arrived and travels on: the valley stays until the leg ends.
    const isLast = end === moment.goal;
    if (isLast) this.#through = biome;
    this.#look(here, ahead, ms);
    this.arrival = 1 - smoothstep(WARM_TO, WARM_FROM, Math.max(0, goal - x));
    const last = end < goal ? 0 : LAST_BEGINS + (1 - LAST_BEGINS) * clamp((x - start) / (end - start), 0, 1);
    this.#last = this.#last === null ? last : approach(this.#last, last, ms / LAST_COMES_MS);

    // Where the last leg ends, the horizon opens to the valley.
    const passage = this.#passage;
    if (isLast && end - x < 2 * VALLEY_SEAM && passage.over(start - x)) {
      passage.update(biome, VALLEY, end - VALLEY_SEAM - x, ms, camera);
    } else {
      // On the last leg only the ground changes at the gate. The horizon has opened long before.
      const next = isLast && seam > start ? this.#here : this.#ahead;
      passage.update(this.#here, next, seam - x, ms, camera);
    }
    this.#shadeAlong += (SHADE_DRIFT * ms) / 1000;
    this.#moveFar(moment, hours, weather, (isLast ? end : goal) - x, cold, chill);
    this.#moveNear(moment, lamps, frost, seam, chill);
    this.#giants.update(walked, moment.dt, frost - x, camera, !passage.passing && passage.left !== VALLEY);
    this.#roam(passage.left);
    const middle = this.#wonders.middle(x);
    const none = passage.left === VALLEY || goal - middle < VALLEY_SEAM || Math.abs(middle - seam) < NO_WONDER;
    const land = none ? -1 : middle < seam ? this.#here : this.#ahead;
    this.#wonders.update(x, frost - x, camera, passage, land);
    this.#props.update(moment, camera, this.#here, this.#ahead, seam, frost);
    this.#frost.update(frost - x, moment.clock, camera, this.veil);
  }

  /** Giants walk in the landscape that is on the left of the edge. */
  #roam(land: number): void {
    const { far } = this.#backdrops[land]!;
    if (this.#roaming.parent !== far) far.addChild(this.#roaming);
  }

  /** Light from the valley ahead while the last stretch lasts, 0..1. */
  get last(): number {
    return this.#last ?? 0;
  }

  /** From the sky to the front hills. */
  #moveFar(moment: Moment, hours: Hours, weather: WeatherView, toGoal: number, cold: number, chill: number): void {
    const camera = this.#camera;
    const { beastX, realDt: ms, frost } = moment;
    const { left, right, progress, passing } = this.#passage;
    // The valley hangs on the goal, whatever way led there.
    const slip = beastX * VALLEY_PARALLAX - (SUN_COLUMN - SUN_AT_GOAL - toGoal * VALLEY_PARALLAX);
    for (let i = 0; i < this.#backdrops.length; i++) {
      const backdrop = this.#backdrops[i]!;
      backdrop.visible = i === left || (passing && i === right);
      if (!backdrop.visible) continue;
      backdrop.crop(this.#passage.from(i), this.#passage.to(i));
      backdrop.update(beastX, camera, ms, frost, this.#shadeAlong, i === VALLEY ? slip : 0);
    }
    const from = this.#backdrops[left]!.air;
    const to = this.#backdrops[right]!.air;
    for (let i = 0; i < 3; i++) this.#air[i] = lerp(from[i]!, to[i]!, progress);
    if (passing) {
      const lit = mixColor(CLOUD_TINTS[right]!, tints.cloud, this.#dusk);
      this.#passage.tint(mixColor(lit, colorOf(weather.look.lit), overcast(weather, this.#passage.edge)));
    }

    const sky = this.#sky;
    sky.show(this.#dome(left), this.#dome(right), progress);
    const inValley = (this.valley = left === VALLEY ? 1 : right === VALLEY ? smoothstep(0.35, 0.75, progress) : 0);
    const edgeOfScreen = (camera.width - camera.homeX) / camera.zoom;
    sky.sunX = lerp(edgeOfScreen + 6, SUN_COLUMN + slip - beastX * VALLEY_PARALLAX, inValley);
    sky.sunY = -lerp(lerp(SUN_LOW, SUN_DOWN, hours.red), SUN_IN_VALLEY, inValley);
    // The valley's picture brings its own sun.
    sky.glow = (1 - 0.6 * inValley) * (1 - 0.75 * cold);
    sky.cold = cold;
    // The valley brings a sky of its own.
    sky.last = this.last * (1 - inValley) * (1 - cold);
    const [here, ahead] = [this.#nightOf(left), this.#nightOf(right)];
    for (let i = 0; i < 3; i++) {
      this.nightlight[i] = lerp(here.light[i]!, ahead.light[i]!, progress);
      sky.tint[i] = lerp(here.tint[i]!, ahead.tint[i]!, progress);
      sky.trace[i] = lerp(here.trace[i]!, ahead.trace[i]!, progress);
    }
    sky.update(hours, moment.clock, camera);
    const sunny = (1 - Math.min(1, 1.6 * hours.night)) * (1 - overcast(weather, camera.home.right));
    const shafts = (0.8 + 0.2 * this.arrival) * (1 - 0.85 * cold) * (1 - 0.75 * this.#reign) * sunny;
    this.#glow.update(sky.sun, shafts, hours.red, ms, camera);
    this.#bank.update(weather, (1 - hours.night) * (1 - this.#reign) * (1 - cold), camera);
    const open = !this.#bank.covers;
    sky.painting.view.visible &&= open;
    this.heavens.visible = this.#towers.view.visible = this.#highClouds.view.visible = open;

    const behind = this.last * (1 - inValley) * (1 - chill) * (1 - 0.7 * this.#reign);
    this.#wake.update(this.last, behind, this.#backdrops[left]!.air, moment.clock, camera);
    // By day hardly more than a shape in the air, at night nothing is brighter.
    const { night } = hours;
    if (this.#moon) {
      this.#moon.dusky = 1 - night;
      this.#moon.haze(this.#air, 0.36 * (1 - night), 0.5 * (1 - night), 0);
      this.#moon.place(MOON.x, -moonHeight(camera), MOON.parallax, MOON.sink, lerp(0.36, 1, night), -NO_END, camera);
    }
    this.#towers.tint(from);
    this.#towers.update(beastX, ms, frost - beastX, camera);
    this.#highClouds.update(beastX, ms, camera);
    this.#lowClouds.update(beastX, ms, camera);
    this.#lowClouds.dissolve(weather);
    this.#flocks.update(ms, camera);
    this.#nearClouds.update(camera);
  }

  /** From the trees to the grass before the eye. */
  #moveNear(moment: Moment, lamps: Lamps, frost: number, seam: number, chill: number): void {
    const camera = this.#camera;
    const { beastX, realDt } = moment;
    for (const step of this.#steps) step.age += moment.dt;
    this.#rests = approach(this.#rests, moment.speed === 0 ? 1 : 0, realDt / LOWERS_MS);
    this.#settle();
    for (const { layer, edge, air, shade } of this.#bands) {
      layer.scroll(beastX, camera, realDt, frost, layer === this.#verge ? VERGE_SLIP : 0);
      if (layer !== this.#earth) layer.freezeAhead(HOARFROST * chill);
      layer.part(seam, edge, this.#reveal);
      layer.haze(this.#air, air + SWELTERS * this.swelter * Math.max(0, 1 - layer.parallax), 0.5);
      layer.shade(shade, this.#shadeAlong);
      for (let i = 0; i < this.#steps.length; i++) {
        const { x, strength, age } = this.#steps[i]!;
        const left = 1 - age / SHIVER_MS;
        layer.shiver(i, x - beastX - camera.x, left > 0 ? strength * left * left : 0, age * 0.034);
      }
    }
    const top = this.#earth.view.position.y;
    this.#finds.update(moment, camera, lamps, top, this.#here, this.#ahead, seam, this.#reveal);
  }

  #nightOf(land: number): Night {
    return LANDSCAPES[land === VALLEY ? this.#through : land]!.night;
  }

  #dome(land: number): Texture {
    return this.#domes[land === VALLEY ? this.#through : land]!;
  }

  #look(here: number, ahead: number, ms: number): void {
    this.#reveal = approach(this.#reveal, 1, ms / REVEAL_MS);
    if (here === this.#here && ahead === this.#ahead) return;
    // The way was just chosen: let the new landscape grow in instead of popping up.
    const chosen = this.#ahead === here;
    this.#reveal = chosen ? 0 : 1;
    this.#here = here;
    this.#ahead = ahead;
    for (const { layer, pictures } of this.#bands) layer.show(pictures[here]!, pictures[ahead]!);
    this.#ground.freeze(this.#rimes[here]!, this.#rimes[ahead]!);
    this.#near.thin(LANDSCAPES[here]!.near.rare, LANDSCAPES[ahead]!.near.rare);
    this.#settle();
  }

  /** On a small screen the road is close to its lower edge, and so is whoever stands there. */
  #settle(): void {
    const { height, homeY, zoom } = this.#camera;
    // Right before the eye, so it stands on the lower edge of the screen, and makes room for the earth where that can be seen.
    this.#near.sunk = 2 * ((height - homeY) / zoom + BANDS.near.foot);
    if (this.#here < 0) return;
    const cramped = clamp((ROOMY - height / zoom) / (ROOMY - CRAMPED), 0, 1);
    const sinks = Math.max(cramped, LIES_LOWER * smoothstep(0, 1, this.#rests));
    const [here, ahead] = [LANDSCAPES[this.#here]!, LANDSCAPES[this.#ahead]!];
    this.#near.lower(sinks * here.near.lower, sinks * ahead.near.lower);
    this.#earth.lower(OVERLAPS - here.rises, OVERLAPS - ahead.rises);
  }
}
