import { Container, WebGLRenderer } from 'pixi.js';
import { ALL_SPRITES } from '../assets/manifest';
import type { ViewState } from '../game/view-state';
import { Head } from '../generated/layout';
import type { GameSession } from '../sim/contract';
import { Beast } from './beast/beast';
import { Camera } from './camera';
import { Land } from './land/land';
import { createLife } from './life';
import { lerp } from './math';
import type { Life, Moment, Scene } from './scene';
import { loadTextures } from './textures';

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
  const { canvas } = renderer;
  host.style.cssText += 'position:fixed;inset:0;overflow:hidden;';
  canvas.style.cssText = 'display:block;width:100%;height:100%;';
  canvas.hidden = true;
  host.append(canvas);

  const camera = new Camera();
  const land = new Land(textures);
  const stage = new Container();
  const scaled = () => new Container();
  const behind = scaled();
  const beastPlace = scaled();
  const front = scaled();
  const air = scaled();
  stage.addChild(land.back, behind, beastPlace, front, land.front, air);

  // ------------------------------------------------------------- screen

  let size = { width: 1, height: 1 };
  const fit = () => {
    renderer.resize(size.width, size.height, 1);
    camera.fit(size.width, size.height, view.zoom.get());
    land.fit(camera);
    for (const layer of [behind, beastPlace, front, air]) {
      layer.position.set(camera.centerX, camera.groundY);
      layer.scale.set(camera.zoom);
    }
  };
  const watcher = new ResizeObserver(([entry]) => {
    const [box] = entry!.devicePixelContentBoxSize;
    if (!box?.inlineSize || !box.blockSize) return;
    size = { width: box.inlineSize, height: box.blockSize };
    fit();
  });
  watcher.observe(host, { box: 'device-pixel-content-box' });
  const forgetZoom = view.zoom.subscribe(fit);

  // -------------------------------------------------------------- mouse

  let mouse: { x: number; y: number } | null = null;
  const abort = new AbortController();
  const { signal } = abort;
  canvas.addEventListener('pointermove', (event) => (mouse = { x: event.offsetX, y: event.offsetY }), { signal });
  canvas.addEventListener('pointerleave', () => (mouse = null), { signal });
  canvas.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const step = Math.sign(-event.deltaY);
      if (step) view.zoom.set(Math.min(1, Math.max(-1, view.zoom.get() + step)) as -1 | 0 | 1);
    },
    { signal, passive: false },
  );

  // -------------------------------------------------------------- scene

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let shake = 0;
  let playing: { session: GameSession; beast: Beast; life: Life; moment: Mutable<Moment> } | null = null;

  const createScene = (beast: Beast): Scene => ({
    layers: { town: beast.town, aboveTown: beast.aboveTown, behind, front, air },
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
      return motion.matches;
    },
    groundX: (worldX) => Math.round((worldX - (playing?.moment.beastX ?? 0)) * camera.zoom) / camera.zoom,
    pointer: () => {
      if (!mouse) return null;
      const ratio = camera.width / canvas.clientWidth;
      return {
        x: (mouse.x * ratio - camera.centerX) / camera.zoom,
        y: (mouse.y * ratio - camera.groundY) / camera.zoom,
      };
    },
    jolt: (strength) => {
      if (!motion.matches) shake = Math.max(shake, strength);
    },
  });

  const show = (session: GameSession | null) => {
    if (playing?.session === session) return;
    playing?.life.destroy();
    playing?.beast.destroy();
    playing = null;
    canvas.hidden = !session;
    if (!session) return;
    const beast = new Beast(textures);
    beastPlace.addChild(beast.view);
    const moment = { frame: session.frame, dt: 0, realDt: 0, clock: 0, beastX: 0, speed: 0 };
    read(moment);
    playing = { session, beast, moment, life: { update: () => {}, destroy: () => {} } };
    playing.life = createLife(createScene(beast), session);
  };

  // --------------------------------------------------------------- loop

  const frameTimes = new Float32Array(STATS_LENGTH);
  const workTimes = new Float32Array(STATS_LENGTH);
  let count = 0;
  let last = performance.now();
  const loop = (now: number) => {
    handle = requestAnimationFrame(loop);
    const elapsed = Math.max(0, now - last);
    last = now;
    if (!playing) return;
    const started = performance.now();
    const { session, beast, life, moment } = playing;
    session.advance(elapsed);

    const speed = session.speed.get();
    moment.realDt = Math.min(elapsed, MAX_STEP_MS);
    moment.dt = speed === 0 ? 0 : moment.realDt;
    moment.clock += moment.dt * speed;
    read(moment);

    land.update(moment);
    beast.update(moment);
    life.update(moment);

    shake *= 0.5 ** (moment.realDt / 60);
    stage.position.y = shake < 0.02 ? 0 : Math.round(Math.sin(now / 18) * shake * 2 * camera.zoom);

    beast.draw(renderer);
    renderer.render(stage);

    frameTimes[count % STATS_LENGTH] = elapsed;
    workTimes[count % STATS_LENGTH] = performance.now() - started;
    count++;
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
      forgetZoom();
      abort.abort();
      renderer.destroy({ removeView: true });
    },
  };
}

type Mutable<T> = { -readonly [K in keyof T]: T[K] };

/** Values between the two latest ticks. */
function read(moment: Mutable<Moment>): void {
  const { previous, current, alpha } = moment.frame;
  moment.beastX = lerp(previous[Head.BeastX]!, current[Head.BeastX]!, alpha) / 1000;
  moment.speed = current[Head.Speed]! / 100;
}
