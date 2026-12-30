/**
 * What there is to see on the pages of the field guide. Most of it stands on real
 * ground just as in the game, twice as large and moving; what is too large for a
 * page, or is no thing at all, has a plate that the game itself has painted.
 */
import {
  beast,
  buildingArt,
  city,
  clothes,
  desert,
  foes,
  fungal,
  fx,
  highland,
  improvedArt,
  meadow,
  type PlateName,
  red,
  ruins,
  scenes,
  sea,
  sheetOf,
  sites,
  type SpriteSpec,
  ui,
  war,
  woe,
} from '../../assets/manifest';
import type { Biome, BuildingKind, FoeKind, Good, Job, SiteKind, Weather } from '../../generated/types';
import type { chapters } from '../../i18n/guide';
import type { IconName } from '../parts/Sprite';

export type Chapter = keyof typeof chapters;

export interface Figure {
  readonly spec: SpriteSpec;
  readonly tag?: string;
  /** Milliseconds for one round of its animation. */
  readonly round?: number;
  /** Art pixels above the ground. */
  readonly lift?: number;
  /** Something small on it, and where its upper left corner is. */
  readonly wears?: Figure & { readonly at: readonly [x: number, y: number] };
}

/** On the back of the beast, or on the road of a land. */
export type Ground = 'back' | Biome;

/** Everything on a page is enlarged alike, so that all pixels are of one size. */
export interface Stage {
  readonly scale: number;
  readonly ground: Ground | null;
  readonly figures: readonly Figure[];
}
export type Picture = { readonly plate: PlateName } | Stage;
/** The upper left corner of a piece, in art pixels. */
type Corner = readonly [x: number, y: number];
/** The small picture in the list: a piece of a plate, or one figure, whole or a piece of it. */
export type Tile =
  | { readonly plate: PlateName; readonly at: Corner }
  | { readonly figure: Figure; readonly scale: number; readonly at: Corner };

export interface Look {
  readonly tile: Tile;
  readonly picture: Picture;
}

/** Size of every picture: a plate fills it. */
export const PAGE = { w: 372, h: 150 } as const;
/** Size of the small ones. */
export const TILE = { w: 48, h: 44 } as const;

const FRAME_MS = 170;
const figure = (spec: SpriteSpec, tag?: string, more: Partial<Figure> = {}): Figure => {
  const frames = (tag && spec.tags?.[tag]) || 1;
  return { spec, ...(tag && { tag }), ...(frames > 1 && { round: frames * FRAME_MS }), ...more };
};
/** One picture out of a series that is no animation. */
const still = (spec: SpriteSpec, tag: string): Figure => ({ spec, tag });
const icon = (name: IconName): Figure => still(sheetOf(name), name);
const stage = (scale: number, ground: Ground | null, ...figures: readonly Figure[]): Stage => ({
  scale,
  ground,
  figures,
});
/** In the middle, with the feet on the lower edge, unless a certain piece of it says more. */
const tile = (shown: Figure, scale = 1, at?: Corner): Tile => ({
  figure: shown,
  scale,
  at: at ?? [Math.round((shown.spec.w - TILE.w / scale) / 2), shown.spec.h - TILE.h / scale],
});
/** A sign that is no thing and stands nowhere. */
const emblem = (shown: Figure, scale: number): Tile =>
  tile(shown, scale, [(shown.spec.w - TILE.w / scale) / 2, Math.round((shown.spec.h - TILE.h / scale) / 2)]);
const sign = (name: IconName): Tile => emblem(icon(name), 2);
const icons = (first: IconName, ...names: readonly IconName[]): Look => ({
  tile: sign(first),
  picture: stage(3, null, ...names.map(icon)),
});
/** Somebody by trade and face. */
const person = (trade: Job | 'idle', face: number, tag: string) => figure(clothes[`${trade}-${face}`]!, tag);
const hurt = (trade: Job | 'idle', face: number, tag: string) => figure(woe[`${trade}-${face}`]!, tag);

/** A plate, and in the list the sign by which the game knows it. */
const plate = (name: PlateName, known: IconName): Look => ({ tile: sign(known), picture: { plate: name } });
/** A low window cuts the plates. This much of it, in percent, is cut off above, the rest below. Usually it is only sky. */
export const LOST_ABOVE: Partial<Record<PlateName, number>> = {
  meadow: 40,
  ruins: 60,
  sea: 30,
  evening: 40,
  fight: 50,
  stomp: 60,
  toss: 70,
  shake: 10,
  wyrm: 40,
  herons: 20,
  basket: 0,
};

// ------------------------------------------------------------------ buildings

/** What each building does while somebody looks at it. */
const AT_WORK: Partial<Record<BuildingKind, string>> = {
  hearth: 'burn',
  tent: 'idle',
  store: 'full',
  lift: 'turn',
  garden: 'ripe',
  kitchen: 'cook',
  lodge: 'idle',
  drum: 'beat',
  lookout: 'idle',
  altar: 'idle',
  guardhouse: 'idle',
  nest: 'idle',
  ballista: 'ready',
  kettle: 'boil',
};
const house = (kind: BuildingKind) => figure(buildingArt[kind], AT_WORK[kind]);

/** The building, and what it becomes, or whoever works there. */
export function lookOfBuilding(kind: BuildingKind, job: Job | null): Look {
  const better = (improvedArt as Partial<Record<BuildingKind, SpriteSpec>>)[kind];
  const beside = better
    ? [house(kind), figure(sheetOf('play'), 'play', { lift: 12 }), figure(better, AT_WORK[kind])]
    : [...(job ? [person(job, 0, 'work')] : []), house(kind), ...(job ? [person(job, 1, 'work')] : [])];
  return {
    // Of a High Deck the boards say more than the posts.
    tile: kind === 'deck' ? tile(house(kind), 1, [8, 0]) : tile(house(kind)),
    picture: stage(2, 'back', ...beside),
  };
}

// ---------------------------------------------------------------------- goods

/** What such a site looks like there. */
const siteIn = (kind: SiteKind, land: Biome): SpriteSpec => {
  const all = sites as Readonly<Record<string, SpriteSpec>>;
  return all[`${kind}-${land}-0`] ?? all[`${kind}-0`]!;
};
/** So high that it fits on the page twice as large, with some sky above it. */
const LOW = 48;
const GAP = 6;

/** What a good looks like where it grows, land after land, for as many as there is room. */
export function lookOfGood(good: Good, site: SiteKind, lands: readonly Biome[]): Look {
  const looks = [...new Set(lands.map((land) => siteIn(site, land)))];
  const scale = looks.every(({ h }) => h <= LOW) ? 2 : 1;
  let left: number = PAGE.w + GAP * scale;
  const shown = looks.filter(({ w }) => (left -= (w + GAP) * scale) >= 0);
  return {
    tile: sign(good),
    picture: stage(scale, 'meadow', ...shown.map((spec) => still(spec, 'full'))),
  };
}
export const TRAVELERS: Look = {
  tile: sign('people'),
  picture: stage(2, 'meadow', figure(sites.travellers, 'camp'), person('idle', 2, 'cheer')),
};

// --------------------------------------------------------------------- people

const WORKPLACE: Record<Job, BuildingKind> = {
  gatherer: 'lift',
  gardener: 'garden',
  cook: 'kitchen',
  keeper: 'lodge',
  drummer: 'drum',
  scout: 'lookout',
  guard: 'guardhouse',
  bowman: 'nest',
};
export const lookOfTrade = (job: Job): Look => ({
  tile: tile(person(job, 0, 'work'), 2),
  picture: stage(
    2,
    'back',
    person(job, 0, 'work'),
    house(WORKPLACE[job]),
    person(job, 1, 'work'),
    person(job, 2, 'work'),
  ),
});
export const PEOPLE = {
  builder: {
    tile: tile(person('idle', 0, 'work'), 2),
    picture: stage(
      2,
      'back',
      person('idle', 0, 'work'),
      figure(city.scaffold3),
      person('idle', 1, 'work'),
      person('idle', 2, 'work'),
    ),
  },
  needs: {
    tile: sign('spirit'),
    picture: stage(
      2,
      'back',
      person('gardener', 2, 'sit'),
      house('hearth'),
      person('cook', 1, 'sit'),
      house('tent'),
      person('idle', 0, 'idle'),
    ),
  },
  wounded: {
    tile: sign('wounded'),
    picture: stage(
      2,
      'back',
      hurt('idle', 1, 'limp'),
      house('house'),
      hurt('guard', 0, 'down'),
      person('keeper', 0, 'work'),
    ),
  },
  dead: {
    tile: tile(still(war.cairn, 'kind'), 1),
    picture: stage(2, 'meadow', hurt('idle', 1, 'mourn'), still(war.cairn, 'kind'), hurt('gardener', 0, 'mourn')),
  },
  fever: {
    tile: sign('ill'),
    picture: stage(
      2,
      'back',
      figure(buildingArt.tent, 'idle', { wears: { ...figure(fx.rag, 'hang'), at: [11, 15] } }),
      hurt('idle', 2, 'down'),
      person('keeper', 1, 'sit'),
    ),
  },
} satisfies Record<string, Look>;

// ------------------------------------------------------------------ the beast

const faces = (...tags: readonly [string, ...string[]]): Look => ({
  tile: emblem(still(ui.portrait, tags.at(-1)!), 1),
  picture: stage(2, null, ...tags.map((tag) => still(ui.portrait, tag))),
});
export const BEAST = {
  mood: faces('angry', 'calm', 'happy'),
  fed: faces('happy', 'hungry'),
  strength: faces('calm', 'sleep', 'tired'),
  health: faces('calm', 'hurt'),
  wishes: icons('scratch', 'scratch', 'feed', 'rest', 'slow', 'horn'),
  pace: icons('steady', 'rest', 'slow', 'steady', 'fast'),
  brace: {
    tile: sign('brace'),
    picture: stage(
      3,
      'back',
      person('idle', 0, 'hold'),
      person('cook', 1, 'hold'),
      person('guard', 0, 'hold'),
      person('gardener', 2, 'hold'),
      person('idle', 2, 'hold'),
    ),
  },
  stomp: plate('stomp', 'stomp'),
  toss: plate('toss', 'toss'),
  roar: plate('roar', 'roar'),
  shake: plate('shake', 'shake'),
  red: plate('red', 'red'),
} satisfies Record<string, Look>;

// ---------------------------------------------------------------- lands, foes

export const lookOfLand = (land: Biome | 'valley'): Look => plate(land, land === 'valley' ? 'goal' : land);

/** In as large a crowd as they come, on the road where they are met. */
const FOES: Record<FoeKind, Look> = {
  hound: {
    tile: tile(figure(red.hound, 'run')),
    picture: stage(3, 'highland', ...[0, 1, 2].map(() => figure(red.hound, 'run'))),
  },
  reaver: {
    tile: tile(figure(foes['reaver-0'], 'run'), 2),
    picture: stage(
      3,
      'meadow',
      figure(foes['reaver-0'], 'run'),
      figure(foes['reaver-1'], 'run'),
      figure(foes['reaver-0'], 'throw'),
    ),
  },
  archer: {
    tile: tile(figure(foes.archer, 'shoot'), 2),
    picture: stage(3, 'meadow', figure(foes.archer, 'shoot'), figure(foes.archer, 'run'), figure(foes.archer, 'shoot')),
  },
  butcher: {
    tile: tile(figure(foes.butcher, 'walk')),
    picture: stage(3, 'meadow', figure(foes['reaver-1'], 'run'), figure(foes.butcher, 'hew')),
  },
  cart: { tile: tile(figure(foes.cart, 'roll'), 1, [40, 8]), picture: stage(2, 'meadow', figure(foes.cart, 'roll')) },
  crow: {
    tile: tile(figure(foes.crow, 'fly'), 2),
    picture: stage(3, 'meadow', ...[10, 24, 14, 26].map((lift) => figure(foes.crow, 'fly', { lift }))),
  },
  troll: {
    tile: tile(figure(foes.troll, 'idle'), 1, [22, 8]),
    picture: stage(1, 'highland', person('guard', 0, 'idle'), figure(foes.troll, 'idle'), figure(foes.troll, 'throw')),
  },
  wyrm: { tile: { plate: 'toss', at: [272, 44] }, picture: { plate: 'wyrm' } },
  hushed: {
    tile: tile(figure(foes['hushed-0'], 'walk'), 2),
    picture: stage(
      3,
      'ruins',
      figure(foes['hushed-0'], 'walk'),
      figure(foes['hushed-1'], 'walk'),
      figure(foes['hushed-0'], 'listen'),
    ),
  },
  ringer: {
    tile: tile(figure(foes.ringer, 'ring'), 1, [24, 30]),
    picture: stage(1, 'ruins', figure(foes.ringer, 'sleep'), figure(foes.ringer, 'ring')),
  },
  dry: {
    tile: tile(figure(foes['dry-0'], 'walk'), 2),
    picture: stage(3, 'desert', figure(foes['dry-0'], 'walk'), figure(foes['dry-1'], 'walk')),
  },
  host: {
    tile: tile(figure(foes['host-0'], 'hum'), 2),
    picture: stage(3, 'fungal', figure(foes['host-0'], 'hum'), figure(foes['host-1'], 'hum')),
  },
  heron: { tile: { plate: 'herons', at: [290, 10] }, picture: { plate: 'herons' } },
  old_heron: { tile: { plate: 'basket', at: [96, 16] }, picture: { plate: 'basket' } },
};
export const lookOfFoe = (kind: FoeKind): Look => FOES[kind];

// ------------------------------------------------------------------------ sky

const SKY: Record<Weather | 'day' | 'circle' | 'frost' | 'burn', Look> = {
  day: plate('night', 'night'),
  circle: plate('evening', 'evening'),
  rain: plate('rain', 'rain'),
  storm: plate('storm', 'storm'),
  fog: plate('fog', 'fog'),
  sandstorm: plate('sandstorm', 'sandstorm'),
  frost: plate('frost', 'frost'),
  burn: plate('burn', 'burn_road'),
};
export const lookOfSky = (name: keyof typeof SKY): Look => SKY[name];

// --------------------------------------------------------------------- basics

export const BASICS = {
  goal: plate('valley', 'goal'),
  time: icons('play', 'pause', 'play', 'play2', 'play3'),
  gather: plate('gather', 'gatherer'),
  build: plate('town', 'build'),
  weight: {
    tile: sign('weight'),
    picture: stage(3, null, figure(ui.scale, undefined, { wears: { ...figure(ui.scalePin), at: [42, 4] } })),
  },
  fight: plate('fight', 'arms'),
  road: {
    tile: sign('tale'),
    picture: stage(1, null, figure(scenes.calf), figure(scenes.smith)),
  },
  points: {
    tile: emblem(still(ui.leaf, 'on'), 1),
    picture: stage(3, null, still(ui.leaf, 'on'), still(ui.leaf, 'on'), still(ui.leaf, 'off')),
  },
  keys: { tile: sign('help'), picture: stage(1, null) },
} satisfies Record<string, Look>;

// -------------------------------------------------------------- what is needed

const ROADS: Record<Biome, SpriteSpec> = {
  meadow: meadow.ground,
  highland: highland.ground,
  ruins: ruins.ground,
  desert: desert.ground,
  fungal: fungal.ground,
  sea: sea.ground,
};
export const roadOf = (land: Biome): SpriteSpec => ROADS[land];
export const BACK = { fur: beast.torso, grass: beast.ridge } as const;

const withWorn = (one: Figure): Figure[] => (one.wears ? [one, one.wears] : [one]);
/** Every picture of these looks that is no plate. */
export function figuresOf(looks: readonly Look[]): Figure[] {
  return looks.flatMap((look) => {
    const small = 'figure' in look.tile ? withWorn(look.tile.figure) : [];
    if ('plate' in look.picture) return small;
    const { ground, figures } = look.picture;
    const below = !ground ? [] : ground === 'back' ? [BACK.fur, BACK.grass] : [ROADS[ground]];
    return [...small, ...figures.flatMap(withWorn), ...below.map((spec) => ({ spec }))];
  });
}
