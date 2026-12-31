/**
 * Runs the whole world view without a browser: every picture is worked out as
 * in the game, from the sheets of the game, only nothing is painted.
 */
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Container, Sprite, WebGLRenderer } from 'pixi.js';
import { vi } from 'vitest';
import type { SpriteSpec } from '../../web/src/assets/manifest';
import { createViewState, type ViewState } from '../../web/src/game/view-state';
import type { GameSession } from '../../web/src/sim/contract';
import { createWorld, type World } from '../../web/src/world';

const ASSETS = fileURLToPath(new URL('../../web/public', import.meta.url));
const WIDTH = 1920;
const HEIGHT = 1080;

/** Takes every call and answers with `answers`, or with nothing. */
const mute = <T extends object>(answers: T): T =>
  new Proxy(answers, { get: (known, name) => (name in known ? known[name as keyof T] : () => undefined) });

class Picture {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;
  constructor(width: number, height: number) {
    [this.width, this.height] = [width, height];
    this.data = new Uint8ClampedArray(4 * width * height);
  }
}

class Canvas extends EventTarget {
  width = 1;
  height = 1;
  readonly clientWidth = WIDTH;
  readonly style = {};
  readonly #context = mute({
    canvas: this,
    measureText: (text: string) => ({ width: 6 * text.length }),
    // As if every pixel of every picture were drawn.
    getImageData: (_x: number, _y: number, width: number, height: number) => {
      const picture = new Picture(width, height);
      picture.data.fill(255);
      return picture;
    },
  });

  getContext(kind: string): unknown {
    return kind === '2d' ? this.#context : null;
  }

  setPointerCapture(): void {}
}

/** What the head of a PNG says is all that is needed of it. */
async function sizeOf(picture: Blob) {
  const head = new DataView(await picture.arrayBuffer());
  return { width: head.getUint32(16), height: head.getUint32(20), close: () => {} };
}

/** The next picture that somebody has asked for. */
let next: FrameRequestCallback | null = null;

/** Tells the world how large its window is. */
let tell: (width: number, height: number) => void = () => {};

class Observer {
  constructor(seen: ResizeObserverCallback) {
    tell = (width, height) => {
      const entry = {
        devicePixelContentBoxSize: [{ inlineSize: width, blockSize: height }],
        contentRect: { width, height },
      };
      seen([entry as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
    };
  }
  observe(): void {
    // Never at once, just like in a browser.
    queueMicrotask(() => tell(WIDTH, HEIGHT));
  }
  disconnect(): void {}
}

/** `missing`: files that are not there, as long as nobody has drawn them. */
function furnish(canvas: Canvas, missing?: RegExp): void {
  const page = new EventTarget();
  const globals: Record<string, unknown> = {
    window: globalThis,
    document: { createElement: () => new Canvas(), documentElement: new EventTarget() },
    HTMLCanvasElement: Canvas,
    ImageData: Picture,
    HTMLInputElement: class {},
    HTMLTextAreaElement: class {},
    ResizeObserver: Observer,
    devicePixelRatio: 1,
    innerWidth: WIDTH,
    innerHeight: HEIGHT,
    addEventListener: page.addEventListener.bind(page),
    removeEventListener: page.removeEventListener.bind(page),
    requestAnimationFrame: (callback: FrameRequestCallback) => ((next = callback), 1),
    cancelAnimationFrame: () => (next = null),
    fetch: async (url: string) =>
      missing?.test(url) ? new Response(null, { status: 404 }) : new Response(await readFile(`${ASSETS}${url}`)),
    createImageBitmap: sizeOf,
  };
  for (const [name, value] of Object.entries(globals)) vi.stubGlobal(name, value);
  const { prototype } = WebGLRenderer;
  vi.spyOn(prototype, 'init').mockImplementation(function (this: WebGLRenderer) {
    Object.assign(this, { gl: {}, state: { blendModesMap: {} }, context: { isLost: false } });
    return Promise.resolve();
  });
  vi.spyOn(prototype, 'resize').mockReturnValue();
  vi.spyOn(prototype, 'render').mockReturnValue();
  vi.spyOn(prototype, 'destroy').mockReturnValue();
  vi.spyOn(prototype, 'canvas', 'get').mockReturnValue(canvas as unknown as HTMLCanvasElement);
}

/** The world as it is on the screen, and the time in it. */
export interface Screen {
  readonly world: World;
  readonly view: ViewState;
  show(session: GameSession): void;
  /** Lets real time pass, one picture after the other. */
  run(milliseconds: number): void;
  /** Another size for the window. Without one it gets its own back. */
  resize(width?: number, height?: number): void;
  /** Moves the mouse there and presses its left button. */
  click(x: number, y: number): void;
  /** What is in the picture right now and as large as this one, in one of the layers of world/scene.ts. */
  find(layer: string, picture: Pick<SpriteSpec, 'w' | 'h'>): Sprite[];
  /** Whether something that goes by this name is painted right now. */
  shows(label: string): boolean;
  /** How much of the window it covers, in pixels. */
  measure(label: string): [width: number, height: number];
  /** Screen pixels per art pixel right now. */
  zoom(): number;
  /** How many parts of it there are in the picture that this is true of. */
  count(label: string, test: (part: Container) => boolean): number;
}

/** Pictures that are painted one after the other for a single one on the screen, at most. */
const PAINTED = 12;

/** A part of the latest picture. The town lies in one of its own, which is painted before the others are. */
function named(label: string): Container {
  const calls = vi.mocked(WebGLRenderer.prototype.render).mock.calls.slice(-PAINTED).reverse();
  for (const [what] of calls as unknown as [Container | { container: Container }][]) {
    const painted = what instanceof Container ? what : what.container;
    const found = painted.label === label ? painted : painted.getChildByLabel(label, true);
    if (found) return found;
  }
  throw new Error(`nothing in the picture is called ${label}`);
}

export async function openScreen(missing?: RegExp): Promise<Screen> {
  const canvas = new Canvas();
  furnish(canvas, missing);
  const view = createViewState();
  const host = { style: {}, append: () => {} } as unknown as HTMLElement;
  const world = await createWorld(host, view);
  let now = performance.now();
  return {
    world,
    view,
    show: (session) => world.show(session),
    resize: (width = WIDTH, height = HEIGHT) => tell(width, height),
    shows: (label) => named(label).visible,
    measure(label) {
      const { width, height } = named(label).getBounds();
      return [width, height];
    },
    zoom: () => named('front').scale.x,
    count: (label, test) => named(label).children.filter((part) => part.visible && test(part)).length,
    find(layer, { w, h }) {
      const found: Sprite[] = [];
      const search = (box: Container) => {
        if (!box.visible) return;
        if (box instanceof Sprite && box.texture.frame.width === w && box.texture.frame.height === h) found.push(box);
        for (const child of box.children) search(child);
      };
      search(named(layer));
      return found;
    },
    run(milliseconds) {
      for (const end = now + milliseconds; now < end;) next!((now += 50));
    },
    click(x, y) {
      for (const type of ['pointermove', 'pointerdown', 'pointerup']) {
        const place = { offsetX: x, offsetY: y, clientX: x, clientY: y, button: 0 };
        canvas.dispatchEvent(Object.assign(new Event(type), place));
      }
    },
  };
}
