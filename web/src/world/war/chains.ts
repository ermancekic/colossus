import { Container, Sprite } from 'pixi.js';
import { BEAST_JOINTS, foes as art } from '../../assets/manifest';
import { CHAINSLOT_STRIDE, ChainSlot } from '../../generated/layout';
import { clamp } from '../life/rows';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Foes } from './foes';
import { put, Turned } from './turned';
import { Views } from './views';

/** Distance of two links in pixels. They overlap a little, so that no gap opens where the chain bends. */
const LINK = 7;
/** Where the chain leaves the cart: before its middle and above the ground. */
const REEL = { x: 14, y: 33 };
/** Hangs this far through when the beast stands still, and hardly at all when it pulls. */
const SLACK = 26;
const TAUT = 3;
/** The flank a harpoon can sit in, as far as blood can run down there. */
const FLANK = 170;
/** Once struck off, the end whips away and falls. */
const DROPS_MS = 900;
const TRICKLES_MS = 1300;

export interface Chain {
  readonly box: Container;
  readonly head: Sprite;
  readonly links: Sprite[];
  cart: number;
  /** World position of the end with the harpoon, y down, and of the end at the cart. */
  x: number;
  y: number;
  cartX: number;
  cartY: number;
  sag: number;
  /** Trembles after the hit and with every tug. */
  shiver: number;
  trickle: number;
  /** Milliseconds since it was struck off, negative while it holds. */
  falling: number;
  seen: number;
}

/** Harpoons in the flank, and the chains that tie them to their cart. */
export class Chains {
  readonly #scene: Scene;
  readonly #blood: Blood;
  readonly #foes: Foes;
  readonly #link: Turned;
  readonly #head: Turned;
  readonly #box = new Container();
  readonly #views: Views<Chain>;
  readonly #loose: Chain[] = [];

  constructor(scene: Scene, foes: Foes, blood: Blood, bursts: Bursts) {
    this.#scene = scene;
    this.#blood = blood;
    this.#foes = foes;
    this.#link = new Turned(scene.textures.one(art.chain));
    this.#head = new Turned(scene.textures.one(art.harpoon));
    scene.layers.front.addChild(this.#box);
    this.#views = new Views(
      { at: 'ChainsAt', count: 'ChainsLen', stride: CHAINSLOT_STRIDE },
      (buffer, row) => this.reelOut(buffer[row + ChainSlot.Cart]!),
      (chain) => {
        chain.falling = 0;
        this.#loose.push(chain);
        bursts.sparks(chain.x - this.#beastX, chain.y, 14, 120);
      },
    );
  }
  #beastX = 0;

  update({ frame, beastX, clock, speed }: Moment, step: number): void {
    this.#beastX = beastX;
    const pull = clamp(speed / 14, 0, 1);
    this.#views.update(frame, (chain, row) => {
      const x = frame.current[row + ChainSlot.X]! / 1000;
      const height = frame.current[row + ChainSlot.H]! / 1000;
      const inFlank = clamp(x, -FLANK, FLANK);
      chain.x = x + beastX;
      // Rises and sinks with the flank it sits in.
      chain.y = this.#scene.back.surface(inFlank) + BEAST_JOINTS.backHeight - height;
      chain.sag += (SLACK + (TAUT - SLACK) * pull - chain.sag) * Math.min(1, step / 260);
      chain.shiver = Math.max(chain.shiver * 0.5 ** (step / 170), 0.8 * pull);
      this.#lay(chain, clock);
      chain.trickle -= step;
      if (chain.trickle > 0) return;
      chain.trickle = TRICKLES_MS * (0.6 + Math.random());
      this.#blood.drip(x, chain.y + 3);
      this.#blood.stain(inFlank, chain.y + 2, 9);
    });
    for (let i = this.#loose.length - 1; i >= 0; i--) {
      const chain = this.#loose[i]!;
      chain.falling += step;
      const part = chain.falling / DROPS_MS;
      if (part >= 1) {
        this.#loose.splice(i, 1);
        chain.box.destroy({ children: true });
        continue;
      }
      chain.x += ((Math.sign(chain.cartX - chain.x) || -1) * 60 * step) / 1000;
      chain.y = Math.min(2, chain.y + (part * 420 * step) / 1000);
      chain.sag = chain.y < 0 ? Math.min(chain.sag + step * 0.05, 30) : chain.sag * 0.6;
      chain.box.alpha = Math.min(1, (1 - part) * 4);
      this.#lay(chain, clock);
    }
  }

  /** A chain that begins at a cart. Whoever asks for it also lays and destroys it. */
  reelOut(cart: number): Chain {
    const box = this.#box.addChild(new Container());
    return {
      box,
      head: box.addChild(new Sprite()),
      links: [],
      cart,
      x: 0,
      y: 0,
      cartX: 0,
      cartY: 0,
      sag: TAUT,
      shiver: 5,
      trickle: 400,
      falling: -1,
      seen: 0,
    };
  }

  /** Behind a harpoon in flight, at a world position. */
  trail(chain: Chain, x: number, y: number, clock: number): void {
    chain.x = x;
    chain.y = y;
    chain.sag = 12;
    this.#lay(chain, clock);
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    this.#link.destroy();
    this.#head.destroy();
  }

  /** Link by link along a shallow curve from the cart to the beast. */
  #lay(chain: Chain, clock: number): void {
    const cart = this.#foes.get(chain.cart);
    if (cart) {
      chain.cartX = cart.x + this.#beastX + (Math.sign(chain.x - this.#beastX - cart.x) || 1) * REEL.x;
      chain.cartY = cart.y - REEL.y;
    }
    const { links, box, sag, cartX, cartY } = chain;
    const dx = chain.x - cartX;
    const dy = chain.y - cartY;
    const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / LINK));
    while (links.length < count) links.push(box.addChildAt(new Sprite(), 0));
    const { zoom, calm } = this.#scene;
    const swing = calm ? 0 : chain.shiver;
    for (let i = 0; i < links.length; i++) {
      const link = links[i]!;
      link.visible = i < count;
      if (i >= count) continue;
      const part = (i + 0.5) / count;
      const bulge = 4 * part * (1 - part);
      const y = cartY + dy * part + bulge * (sag + swing * Math.sin(part * 9 - clock * 0.035));
      put(link, this.#link.at(Math.atan2(dy + 4 * sag * (1 - 2 * part), dx)));
      link.position.set(this.#scene.groundX(cartX + dx * part), Math.round(y * zoom) / zoom);
    }
    put(chain.head, this.#head.at(Math.atan2(dy - 4 * sag, dx)));
    chain.head.position.set(this.#scene.groundX(chain.x), Math.round(chain.y * zoom) / zoom);
  }
}
