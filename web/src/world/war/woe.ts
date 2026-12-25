import { clothes, FIGHTERS, OUTFITS, type SpriteSpec, woe } from '../../assets/manifest';

const WARDROBE = [...OUTFITS, ...FIGHTERS];

/** What people wear every day, and the same figure fighting, wounded, mourning and dead. */
interface Outfit {
  readonly daily: SpriteSpec;
  readonly woe: SpriteSpec;
}

const outfit = (key: string): Outfit => ({ daily: clothes[key]!, woe: woe[key]! });

/** `job`: 0 none, 1 + `Job`, as in the frame. */
export const outfitOf = (job: number, look: number): Outfit => outfit(`${WARDROBE[job]!}-${look}`);
export const zealotOf = (look: number): Outfit => outfit(`zealot-${look}`);
