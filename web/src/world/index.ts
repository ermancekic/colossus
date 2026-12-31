import { Container, WebGLRenderer } from 'pixi.js';
import { ALL_SPRITES, fx } from '../assets/manifest';
import { isFrozen } from '../game/ending';
import type { ViewState } from '../game/view-state';
import { Head } from '../generated/layout';
import type { GameSession } from '../sim/contract';
import { sounds } from '../sound';
import { Beast } from './beast/beast';
import { Freezing } from './beast/freezing';
import { Spring } from './beast/spring';
import { Camera, fitZoom, onGround, zoomSteps } from './camera';
import { HAND } from './cursors';
import { EdgeMarks } from './edge-marks';
import { Glide } from './glide';
import { setDusk } from './land/dusk';
import { Land } from './land/land';
import { goalOf } from './land/valley';
import { overcast, setVeil } from './land/veil';
import { Look } from './look';
import { createLife } from './life';
import { Breath } from './light/breath';
import { Chill } from './light/chill';
import { Downfall } from './light/downfall';
import { FirstLight } from './light/first-light';
import { Hours } from './light/hours';
import { Ice } from './light/ice';
import { addRelit, Lamps } from './light/lamps';
import { Light } from './light/light';
import { Mist } from './light/mist';
import { setMoonlight } from './light/moonlight';
import { Shade } from './light/shade';
import { Water } from './light/water';
import { Motes } from './light/motes';
import { Snow } from './light/snow';
import { WeatherView } from './light/weather';
import { lerp, smoothstep } from './math';
import { Mishaps } from './mishaps';
import { Omens } from './red/omens';
import { addOnTop } from './red/on-top';
import { Tide } from './red/tide';
import type { Life, Moment, Scene } from './scene';
import { Shots } from './shots';
import { loadTextures } from './textures';
import { fireOf, threatsOf, Watch, type Threat } from './watch';

/** The PixiJS side of the game. Owns the canvas and the frame loop. */
export interface World {
  /**
   * Shows this session from now on and drives it: calls `session.advance`
   * once per animation frame. `null` shows nothing and stops the clock.
   */
  show(session: GameSession | null): void;
  readonly stats: WorldStats;
  destroy(): void;
}

/** The latest pictures, for the measurement script. Both lists are rings of the same length. */
export interface WorldStats {
  /** Milliseconds from one picture to the next. */
  readonly frameTimes: Float32Array;
  /** Milliseconds of work per picture: simulation, scene and draw commands. */
  readonly workTimes: Float32Array;
  /** Pictures since the start; the latest one is at `(count - 1) % length`. */
  readonly count: number;
}

const STATS_LENGTH = 600;
/** Longest step of the animations, e.g. after the tab was hidden. */
const MAX_STEP_MS = 100;

/** Pixels of scrolling that change the zoom by one step. */
const WHEEL_NOTCH = 80;
/** How long the picture takes from one step to the next, and to the face of the beast. */
const ZOOM_MS = 420;
const CLOSE_MS = 1_100;

/** Pixels by which hot air moves what is seen through it, and how much light it adds. */
const SWIMS = 2;
const GLARE = 0.045;

/** Behind the menu the walk is a picture with a little sound. */
const BEHIND_MENU = 0.4;

/** Where the eye of the beast is while it cries out, in units ahead of its centre and above the road. */
const FACE = { x: 262, y: 172 } as const;

/** How cold sky and air become before the frost is here, as a part of what it is like within it. */
const COLDEST = 0.62;

/** So long the graphics card may take to start anew. A browser waits a second before it asks for the first time. */
const RESTART_MS = 5_000;

/** Loads all art, then resolves. Reports loading progress from 0 to 1. */
export async function createWorld(
  host: HTMLElement,
  view: ViewState,
  onProgress?: (part: number) => void,
): Promise<World> {
  const renderer = new WebGLRenderer();
  const [textures] = await Promise.all([
    loadTextures(ALL_SPRITES, onProgress),
    renderer.init({ antialias: false, backgroundAlpha: 1, background: '#231a2b', skipExtensionImports: true }),
  ]);
  addOnTop(renderer);
  addRelit(renderer);
  const { canvas } = renderer;
  host.style.cssText += 'position:fixed;inset:0;overflow:hidden;';
  canvas.style.cssText = 'display:block;width:100%;height:100%;visibility:hidden;';
  host.append(canvas);

  const camera = new Camera();
  const land = new Land(textures, camera);
  const stage = new Container();
  // The names are for whoever looks for something in there, a test for example.
  const layer = (label: string) => new Container({ label });
  const [behind, beastPlace, front] = [layer('behind'), layer('beast'), layer('front')];
  const [air, shine, signs] = [layer('air'), layer('shine'), layer('signs')];
  const snow = new Snow(textures);
  const motes = new Motes();
  const light = new Light(textures.one(fx.flake).source);
  const ice = new Ice(textures.one(fx.flake).source);
  const chill = new Chill();
  const freezing = new Freezing();
  const breath = new Breath();
  const tide = new Tide();
  const hours = new Hours();
  const dawn = new FirstLight();
  const weather = new WeatherView();
  const downfall = new Downfall();
  const mist = new Mist(textures.one(fx.flake).source);
  const shade = new Shade(textures.one(fx.flake).source);
  const water = new Water(textures);
  const lamps = new Lamps(hours, textures.one(fx.flake));
  const omens = new Omens(textures, lamps.view);
  const marks = new EdgeMarks(textures);
  land.heavens.addChild(omens.heavens);
  stage.addChild(
    land.back,
    mist.behind.view,
    motes.far,
    omens.pall.painting.view,
    shade.view,
    behind,
    beastPlace,
    water.wading,
    water.view,
    front,
    land.front,
    land.fog,
    mist.before.view,
    air,
    motes.near,
    snow.view,
    downfall.view,
    light.painting.view,
    omens.view,
    shine,
    signs,
    ice.view,
    marks.view,
  );

  let playing: Playing | null = null;
  const mishaps = new Mishaps(() => view.broken.set(true));
  const { attempt } = mishaps;

  // ------------------------------------------------------------- screen

  let size = { width: 1, height: 1 };
  /** The face of the beast fills the picture, and how far the camera has come on its way there, 0..1. */
  let near = false;
  const closing = new Glide(0);
  /** The zoom at rest, and the logarithm of what it is right now: that way every step of it looks alike. */
  let zoom = 1;
  const zooming = new Glide(0);
  const zoomTo = (ms: number) => {
    zoom = fitZoom(size.width, size.height, view.zoom.get(), near);
    zooming.to(Math.log(zoom), view.calm.get() ? 0 : ms);
  };
  /** Everything takes on the size of the window and the zoom of this very picture. */
  const spread = () => {
    const now = zooming.moves ? Math.exp(zooming.value) : zoom;
    camera.fit(size.width, size.height, now, view.bar.get() * devicePixelRatio);
    land.fit();
    light.fit(camera);
    ice.fit(camera);
    mist.fit(camera);
    omens.fit(camera);
    lamps.fit(camera);
    for (const layer of [shade.view, behind, water.wading, water.view, front, air, shine, signs])
      layer.scale.set(camera.zoom);
    playing?.beast.fit(camera);
  };
  const fit = () => {
    spread();
    if (!playing) return;
    // Every plane takes its new place at once, without any time passing.
    playing.moment.dt = playing.moment.realDt = 0;
    arrange(playing, 0);
  };
  /** What stands on the walking line goes along with the camera. */
  const follow = () => {
    for (const layer of [shade.view, behind, beastPlace, water.wading, water.view, front, air, shine, signs])
      layer.position.set(camera.centerX, camera.groundY);
  };
  const watcher = new ResizeObserver(([entry]) => {
    const { devicePixelContentBoxSize, contentRect } = entry!;
    const [box] = devicePixelContentBoxSize;
    if (!box?.inlineSize || !box.blockSize) return;
    size = { width: box.inlineSize, height: box.blockSize };
    // Emulated screens in the developer tools report plain CSS pixels here.
    const expected = contentRect.width * devicePixelRatio;
    if (Math.abs(box.inlineSize - expected) > 2) {
      size = { width: Math.round(expected), height: Math.round(contentRect.height * devicePixelRatio) };
    }
    renderer.resize(size.width, size.height, 1);
    const steps = zoomSteps(size.width, size.height);
    if (steps.join() !== view.zooms.get().join()) view.zooms.set(steps);
    // The window may have been larger when the step was chosen.
    if (!steps.includes(view.zoom.get())) view.zoom.set(0);
    zoomTo(0);
    fit();
    // Resizing clears the canvas, and this runs after the picture of this frame has been drawn.
    paint();
  });
  watcher.observe(host, { box: 'device-pixel-content-box' });
  const forgetZoom = view.zoom.subscribe(() => {
    zoomTo(ZOOM_MS);
    if (!zooming.moves) fit();
  });
  const forgetBar = view.bar.subscribe(fit);
  const abort = new AbortController();
  const { signal } = abort;

  // Whenever the graphics card starts anew, after an update of its driver for example, it has forgotten everything.
  let restart = 0;
  const wait = () => (restart = window.setTimeout(() => view.broken.set(true), RESTART_MS));
  if (renderer.context.isLost) wait();
  canvas.addEventListener('webglcontextlost', wait, { signal });
  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      clearTimeout(restart);
      view.broken.set(false);
      // PixiJS keeps how it hands values to a shader, also to one that was just being made when the card went.
      renderer.uniformGroup['_uniformGroupSyncHash'] = {};
      // Paints all of it, also what has not changed.
      fit();
    },
    { signal },
  );

  // -------------------------------------------------------------- mouse

  let mouse: { x: number; y: number } | null = null;
  canvas.addEventListener('pointermove', (event) => (mouse = { x: event.offsetX, y: event.offsetY }), { signal });
  canvas.addEventListener('pointerleave', () => (mouse = null), { signal });
  const turnZoom = (way: number) => {
    const steps = view.zooms.get();
    const next = steps[steps.indexOf(view.zoom.get()) + way];
    if (next !== undefined) view.zoom.set(next);
  };
  // A trackpad sends many small steps for what is one notch on a mouse wheel.
  let turned = 0;
  let turnedAt = 0;
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      if (event.timeStamp - turnedAt > 250) turned = 0;
      turnedAt = event.timeStamp;
      turned -= event.deltaMode === WheelEvent.DOM_DELTA_PIXEL ? event.deltaY : event.deltaY * 40;
      if (Math.abs(turned) < WHEEL_NOTCH) return;
      turnZoom(Math.sign(turned));
      turned = 0;
    },
    { signal, passive: false },
  );

  const onCanvas = (at: { x: number; y: number }) => {
    const ratio = camera.width / canvas.clientWidth;
    return { x: at.x * ratio, y: at.y * ratio };
  };
  /** The token at the edge that the mouse points at. */
  const marked = () => {
    const at = mouse && onCanvas(mouse);
    return at && marks.at(at.x, at.y);
  };
  // Before anybody else hears of it: what lies behind a token is not meant.
  canvas.addEventListener(
    'pointerdown',
    (event) => {
      mouse = { x: event.offsetX, y: event.offsetY };
      const side = marked();
      if (event.button !== 0 || side === null) return;
      event.stopImmediatePropagation();
      look.towards(side);
    },
    { signal, capture: true },
  );

  const look = new Look(canvas, view, camera, signal);
  const shots = new Shots(view);
  const watch = new Watch();
  const lift = new Spring(0, 0.4, 1);
  const threats: Threat[] = [];

  const pointer = () => {
    if (!mouse || marked() !== null) return null;
    const { x, y } = onCanvas(mouse);
    return { x: (x - camera.centerX) / camera.zoom, y: (y - camera.groundY) / camera.zoom };
  };

  // -------------------------------------------------------------- scene

  const jolt = (strength: number) => {
    if (!view.calm.get()) camera.jolt(strength);
  };

  const quake = (x: number, strength: number) => {
    if (view.calm.get()) return;
    jolt(strength);
    land.step(playing!.moment.beastX + x, 2 * strength);
  };

  /** Milliseconds the picture still stands still after a blow. */
  let held = 0;
  const freeze = (milliseconds: number) => (held = Math.max(held, milliseconds));
  /** Milliseconds the game still waits while the picture tells something. */
  let hushed = 0;
  const hush = (milliseconds: number) => {
    hushed = Math.max(hushed, milliseconds);
    view.hushed.set(hushed > 0);
  };

  const createScene = (beast: Beast, moment: Moment): Scene => ({
    layers: {
      town: beast.town,
      aboveTown: beast.aboveTown,
      behind,
      front,
      wading: water.wading,
      air,
      shine,
      signs,
    },
    textures,
    back: beast,
    beast,
    canvas,
    view,
    get zoom() {
      return camera.zoom;
    },
    get left() {
      return camera.left;
    },
    get right() {
      return camera.right;
    },
    get calm() {
      return view.calm.get();
    },
    get chill() {
      return chill.value;
    },
    breath,
    freezing,
    tide,
    omens,
    hours,
    dawn,
    weather,
    lamps,
    shade,
    water,
    groundX: (worldX) => onGround(worldX, moment.beastX, camera.zoom),
    pointer,
    jolt,
    quake,
    freeze,
    sound: (name, x, how = {}) => {
      const [middle, half] = [(camera.left + camera.right) / 2, (camera.right - camera.left) / 2];
      const gain = (how.gain ?? 1) * (view.shot.get() === 'title' ? BEHIND_MENU : 1);
      sounds.play(name, { ...how, gain, side: x === undefined ? 0 : (x - middle) / half });
    },
    airs: (levels) => sounds.airs(levels),
    attend: (x) => (watch.attention = x),
    hush,
    get hushed() {
      return hushed > 0;
    },
    attempt,
  });

  const show = (session: GameSession | null) => {
    if (playing?.session === session) return;
    playing?.life.destroy();
    playing?.beast.destroy();
    playing?.forget();
    playing = null;
    canvas.style.visibility = session ? 'visible' : 'hidden';
    if (!session) return;
    land.reset();
    shots.reset();
    watch.reset();
    chill.reset();
    freezing.reset();
    breath.reset();
    held = hushed = 0;
    near = false;
    closing.to(0, 0);
    zoomTo(0);
    view.hushed.set(false);
    view.still.set(false);
    mishaps.reset();
    view.broken.set(false);
    tide.reset();
    omens.reset();
    weather.reset();
    shade.reset();
    dawn.reset();
    const still = { dt: 0, realDt: 0, clock: 0, beastX: 0, goal: null, frost: -Infinity, speed: 0 };
    const moment: Mutable<Moment> = { frame: session.frame, ...still };
    read(moment);
    tide.update(moment);
    hours.update(moment, tide);
    breath.update(moment);
    const beast = new Beast(textures, moment, { tide, breath, weather, shade, freezing });
    beast.fit(camera);
    water.reset(beast.picture);
    beastPlace.addChild(beast.view);
    const life = createLife(createScene(beast, moment), session);
    playing = { session, beast, moment, life, yielding: 0, forget: session.onEvents(beast.hear) };
  };

  // --------------------------------------------------------------- loop

  const frameTimes = new Float32Array(STATS_LENGTH);
  const workTimes = new Float32Array(STATS_LENGTH);
  let count = 0;
  /** Footfalls that have shaken the land already. */
  let steps = 0;
  let last = performance.now();
  const paint = () => {
    // Shaders that are made for a card that is not there never work again.
    if (!playing || renderer.context.isLost) return;
    const { beast } = playing;
    attempt('painting', () => {
      land.draw(renderer);
      light.painting.draw(renderer);
      mist.behind.draw(renderer);
      mist.before.draw(renderer);
      omens.draw(renderer);
      lamps.draw(renderer);
      beast.draw(renderer);
      renderer.render(stage);
    });
  };
  const freshen = (moment: Moment) => {
    const { current } = moment.frame;
    // Before a great fire the air is hardly cold any more.
    const cold = Math.max(current[Head.Cold]! / 1000, COLDEST * chill.value) * (1 - 0.6 * omens.gloom.heat);
    const frost = moment.frost - moment.beastX;
    // At the latest when the fog can be seen, flakes are flying.
    const seen = smoothstep(camera.home.left - 260, camera.home.left, frost);
    snow.update(Math.max(cold, 0.25 * seen), chill.value, moment.beastX, moment.dt, camera);
    const clear = 1 - Math.min(1, 1.6 * Math.max(cold, 0.4 * seen));
    const drifts = Math.min(1.5, (1 - hours.night) * (1 + dawn.dust) + dawn.dust);
    motes.update(clear * (1 - tide.crimson) * drifts, moment.beastX, moment.dt, camera);
    const sun =
      (0.11 + 0.12 * land.arrival + 0.08 * land.last + 0.3 * hours.red) * (1 - Math.min(1, 1.3 * hours.night));
    const sunny = 1 - overcast(weather, camera.home.right);
    // White and glaring over the hot sand. In steps, or it would have to be painted anew all the time.
    const glare = Math.round(GLARE * shade.swelter * 64) / 64;
    const warm = (sun * sunny + glare) * (1 - tide.reign) * (1 - 0.8 * chill.value);
    const chilly = Math.max(cold, 0.5 * seen * (1 - 0.6 * omens.gloom.heat));
    light.update(warm, hours, chilly, frost, weather, camera);
    ice.update(chill.value);
    downfall.update(weather, moment, camera);
    mist.update(weather, moment, camera);
  };
  const loop = (now: number) => {
    handle = requestAnimationFrame(loop);
    const elapsed = Math.max(0, now - last);
    last = now;
    if (!playing) return;
    const started = performance.now();
    const { session, moment } = playing;
    const holds = held > 0;
    held -= elapsed;
    // Time also stands still while nothing can be seen.
    const waits = holds || hushed > 0 || renderer.context.isLost;
    attempt('game', () => session.advance(waits ? 0 : elapsed));

    // A scene is told at the pace it was made for.
    const speed = holds ? 0 : hushed > 0 ? Math.min(1, session.speed.get()) : session.speed.get();
    // The interface stops the game when a journey has ended, but the world must not freeze then.
    const over = speed === 0 && moment.frame.current[Head.Outcome] !== 0;
    moment.realDt = Math.min(elapsed, MAX_STEP_MS);
    moment.dt = speed === 0 && !over ? 0 : moment.realDt;
    moment.clock += moment.dt * (over ? 1 : speed);
    hushed = Math.max(0, hushed - moment.dt);
    view.hushed.set(hushed > 0);
    read(moment);
    rollBack(playing, moment.dt * speed);
    freezing.update(moment, isFrozen(session.hud.get().outcome), view.shot.get() === 'freezing');
    view.still.set(freezing.still);
    // It rolls on over the beast that it has caught.
    if (freezing.fog !== null) moment.frost = Math.max(moment.frost, moment.beastX + freezing.fog);
    if (over) moment.speed = 0;
    const shown = playing;
    attempt('scene', () => arrange(shown, moment.dt * speed));
    paint();

    frameTimes[count % STATS_LENGTH] = elapsed;
    workTimes[count % STATS_LENGTH] = performance.now() - started;
    count++;
  };

  /** Puts everything where it belongs right now. `step`: milliseconds of game time since the last picture. */
  const arrange = ({ session, beast, life, moment }: Playing, step: number) => {
    const calm = view.calm.get();
    const hud = session.hud.get();
    const aiming = view.placing.get() !== null || view.selection.get() !== null || session.speed.get() === 0;
    look.update(moment.realDt, aiming);
    shots.update(moment.realDt);
    // Behind the title and in the shots that tell something, danger is not the matter.
    if (view.shot.get() === 'play') threatsOf(moment, threats);
    else threats.length = 0;
    // Nobody finds a spot on a back that moves away.
    if (view.placing.get() === null) {
      const free = view.shot.get() === 'play' && !look.active;
      const seen = {
        threats,
        frost: moment.frost - moment.beastX,
        fire: view.shot.get() === 'play' ? fireOf(moment) : null,
      };
      watch.update(moment.realDt, seen, hud, camera.home, free, calm);
    }
    const higher = camera.over(view.road.get() * devicePixelRatio, beast.lies) - view.sunk.get();
    const lifted = calm ? higher : lift.follow(higher, moment.realDt);
    if (near !== (freezing.close && !calm)) {
      near = !near;
      zoomTo(CLOSE_MS);
      closing.to(near ? 1 : 0, calm ? 0 : CLOSE_MS);
    }
    closing.update(moment.realDt);
    if (zooming.update(moment.realDt)) spread();
    const [faceX, faceY] = camera.towards(FACE);
    const x = lerp(look.x + shots.x + watch.x, faceX, closing.value);
    camera.move(x, lerp(look.y + shots.y - lifted, faceY, closing.value), moment.dt);
    follow();
    tide.update(moment);
    hours.update(moment, tide, land.valley);
    setDusk(tide, hours);
    // For the length of a flash the night is as bright as day.
    dawn.update(moment, hours);
    setMoonlight(land.nightlight, dawn.dark * (1 - 0.6 * weather.bolt.light), dawn.edge, weather, camera);
    breath.update(moment);
    // Clouds and dust hang still while everybody holds their breath.
    const passing = { ...moment, dt: breath.slows(moment.dt), realDt: breath.slows(moment.realDt) };
    weather.update(moment, camera, calm);
    shade.update(moment, hours, tide, weather, camera, beast.thrust);
    setVeil(weather, moment.clock, calm ? 0 : SWIMS * shade.swelter);
    land.swelter = shade.swelter;
    attempt('beast', () => beast.update(moment, pointer(), calm, hud));
    attempt('water', () => {
      water.update(moment, camera, tide, beast.thrust, beast.hooves, calm);
      beast.wades = water.wet(0) ? water.level : 0;
    });
    // Under the Red Colossus the ground trembles at every step.
    const tremor = 1 + 1.6 * tide.reign;
    if (beast.impact > 0) jolt(Math.min(1, beast.impact * tremor));
    if (beast.footfall.count > steps && !calm) {
      land.step(beast.footfall.x, 2 * beast.footfall.force * tremor);
    }
    steps = beast.footfall.count;
    chill.heat = omens.gloom.heat;
    chill.update(moment.dt, hud, session.catalog.ticks_per_second);
    land.darken(tide, hours);
    const cold = Math.max(moment.frame.current[Head.Cold]! / 1000, COLDEST * chill.value);
    land.veil = freezing.veil;
    attempt('land', () => land.update(passing, hours, weather, lamps, cold, chill.value));
    attempt('life', () => life.update(moment));
    attempt('weather', () => freshen(passing));
    omens.gloom.breath = breath.value;
    attempt('omens', () => omens.update(tide, hours.night, chill.value, moment, step, camera));
    attempt('lamps', () => lamps.update(moment, chill.value, camera));
    attempt('marks', () => marks.update(moment.realDt, moment.clock, threats, camera, calm));
    if (marked() !== null) canvas.style.cursor = HAND;
  };
  let handle = requestAnimationFrame(loop);

  return {
    show,
    stats: {
      frameTimes,
      workTimes,
      get count() {
        return count;
      },
    },
    destroy: () => {
      cancelAnimationFrame(handle);
      show(null);
      watcher.disconnect();
      clearTimeout(restart);
      forgetZoom();
      forgetBar();
      abort.abort();
      renderer.destroy({ removeView: true });
    },
  };
}

interface Playing {
  readonly session: GameSession;
  readonly beast: Beast;
  readonly life: Life;
  readonly moment: Mutable<Moment>;
  /** Milliseconds since the frost was driven back, 0 while it is where the game says. */
  yielding: number;
  forget(): void;
}

/** Milliseconds the frost still holds out against the warmth, and units per second it then gives way. */
const WARMED = { holds: 1700, yields: 520 } as const;
/** From a fire on the road it shies as soon as the flames leap up, and steams all the way back. */
const SCORCHED = { holds: 1150, yields: 230 } as const;

/** The frost comes as the game says, but it goes with the wave of warmth that drives it back. */
function rollBack(playing: Playing, ms: number): void {
  const { moment } = playing;
  const { previous, current, alpha } = moment.frame;
  const frost = lerp(previous[Head.FrostX]!, current[Head.FrostX]!, alpha) / 1000;
  playing.yielding = frost < moment.frost ? playing.yielding + ms : 0;
  const { holds, yields } = current[Head.RoadFire]! > 0 ? SCORCHED : WARMED;
  const least = playing.yielding < holds ? moment.frost : moment.frost - (yields * ms) / 1000;
  moment.frost = Math.max(frost, least);
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** Values between the two latest ticks. */
function read(moment: Mutable<Moment>): void {
  const { previous, current, alpha } = moment.frame;
  moment.beastX = lerp(previous[Head.BeastX]!, current[Head.BeastX]!, alpha) / 1000;
  moment.goal = goalOf(current, moment.goal);
  moment.speed = current[Head.Speed]! / 100;
}
