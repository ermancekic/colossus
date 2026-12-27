/** The ribs of those who have stopped in the Dune Sea: vaults that the beast walks through, and the only shade there is. */
import { bones } from '../../assets/manifest';
import { Head, MARKSLOT_STRIDE, MarkSlot } from '../../generated/layout';
import { MARK_KIND } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { Arch, type ArchShape } from './arch';

const RIBS = MARK_KIND.indexOf('ribs');
/** Units from one rib to the next. */
const GAP = 80;
const LOOKS = [
  { near: bones.ribNear, far: bones.ribFar, span: bones.ribSpine },
  { near: bones.ribNear1, far: bones.ribFar1, span: bones.ribSpine1 },
] as const;

const rib = (near: readonly [number, number], far: readonly [number, number]): ArchShape => ({
  near: { x: -33 + near[0], y: 17 + near[1] },
  far: { x: 35 + far[0], y: -1 + far[1] },
  span: { x: 0, y: -289 },
  // Four of them pass before the same face.
  ghost: 0.16,
});
/** One vault from left to right. None stands quite like the next, but only ever higher, or it would come off its vertebra. */
const VAULT = [rib([0, -1], [0, -2]), rib([2, -5], [-1, 0]), rib([-2, 0], [2, -4]), rib([1, -3], [0, -1])];

export class Ribs {
  readonly #scene: Scene;
  /** By their place in the world, where they lie for good. */
  readonly #vaults = new Map<number, readonly Arch[]>();
  /** How many there have been: each begins with the other look than the one before. */
  #count = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
  }

  update(moment: Moment): void {
    const { current } = moment.frame;
    const there = new Set<number>();
    for (let i = 0; i < current[Head.MarksLen]!; i++) {
      const row = current[Head.MarksAt]! + i * MARKSLOT_STRIDE;
      if (current[row + MarkSlot.Kind] === RIBS) there.add(current[row + MarkSlot.X]!);
    }
    for (const [x, vault] of this.#vaults) {
      if (there.has(x)) continue;
      for (const arch of vault) arch.destroy();
      this.#vaults.delete(x);
    }
    for (const x of there) {
      if (!this.#vaults.has(x)) this.#vaults.set(x, this.#raise(this.#count++));
      const right = x / 1000 + ((VAULT.length - 1) / 2) * GAP;
      this.#vaults.get(x)!.forEach((arch, turn) => arch.show(right - turn * GAP, moment));
    }
  }

  destroy(): void {
    for (const arch of [...this.#vaults.values()].flat()) arch.destroy();
  }

  /** From right to left: what is made later lies below, and each vertebra lies on the one left of it. */
  #raise(first: number): readonly Arch[] {
    return VAULT.toReversed().map((shape, turn) => new Arch(this.#scene, LOOKS[(first + turn) % LOOKS.length]!, shape));
  }
}
