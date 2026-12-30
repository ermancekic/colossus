/**
 * The pages of the field guide: every building, good, trade, land, foe and weather
 * with its numbers and the pages it leads to. The words are in i18n/guide.ts, the
 * pictures in pictures.ts, the numbers in the catalogue of the rules. Who belongs to
 * whom is read off that as well, so a new kind of anything brings its page along.
 */
import {
  BIOME,
  BUILDING_KIND,
  type Biome,
  type BuildingKind,
  type BuildingSpec,
  type Catalog,
  type FoeKind,
  GOOD,
  type Good,
  JOB,
  type Job,
  WEATHER,
} from '../../generated/types';
import { GOODS, t } from '../../i18n';
import type { IconName } from '../parts/Sprite';
import { BUILDING_ICONS, neighborsOf, specOf } from '../play/tables';
import {
  BASICS,
  BEAST,
  type Chapter,
  type Look,
  lookOfBuilding,
  lookOfFoe,
  lookOfGood,
  lookOfLand,
  lookOfSky,
  lookOfTrade,
  PEOPLE,
  TRAVELERS,
} from './pictures';

export type { Chapter } from './pictures';
export type EntryId = `${Chapter}/${string}`;

/** A few words beside the picture. */
export interface Fact {
  readonly icon: IconName;
  readonly text: string;
}

export interface Link {
  readonly to: EntryId;
  readonly icon: IconName;
  readonly name: string;
  readonly note?: string;
  /** How much of something there is, 0 to 3: surely, and with luck. */
  readonly plenty?: readonly [least: number, most: number];
}

export interface Row {
  readonly label: string;
  readonly text?: string;
  readonly facts?: readonly Fact[];
  readonly links?: readonly Link[];
}

export interface Entry extends Look {
  readonly id: EntryId;
  readonly name: string;
  readonly text: string;
  readonly tip?: string;
  readonly facts: readonly Fact[];
  readonly rows: readonly Row[];
}

export type Pages = Readonly<Record<Chapter, readonly Entry[]>>;

export const chapterOf = (id: EntryId): Chapter => id.slice(0, id.indexOf('/')) as Chapter;

/** The page that lists the keys. It has a table instead of a picture. */
export const KEYS: EntryId = 'basics/keys';

/** What stops whom, apart from weapons. */
const BLOWS = {
  stomp: ['hound', 'butcher', 'wyrm', 'host', 'heron', 'old_heron'],
  toss: ['archer', 'cart', 'troll', 'wyrm'],
  roar: ['crow', 'archer'],
  shake: ['reaver', 'host'],
  brace: ['hushed'],
} as const satisfies Record<string, readonly FoeKind[]>;
type Blow = keyof typeof BLOWS;
const blowsFor = (kind: FoeKind) =>
  (Object.keys(BLOWS) as Blow[]).filter((blow) => (BLOWS[blow] as readonly FoeKind[]).includes(kind));

/** Camps by the road as something that grows there, 0 to 3. */
const CAMPS_STEP = 400;

export function pagesOf(catalog: Catalog): Pages {
  const words = t.guide.pages(catalog);
  const { rows: label, facts: say } = t.guide;

  // ------------------------------------------------------- the way to a page
  type Extra = Pick<Link, 'note' | 'plenty'>;
  const link = (to: EntryId, name: string, icon: IconName, extra?: Extra): Link => ({ to, name, icon, ...extra });
  const house = (kind: BuildingKind, extra?: Extra) =>
    link(`town/${kind}`, t.buildings[kind], BUILDING_ICONS[kind], extra);
  const land = (biome: Biome, extra?: Extra) => link(`lands/${biome}`, words.lands[biome].name, biome, extra);
  const foe = (kind: FoeKind) => link(`foes/${kind}`, words.foes[kind].name, kind);
  const good = (kind: Good, extra?: Extra) => link(`goods/${kind}`, words.goods[kind].name, kind, extra);
  const trade = (job: Job) => link(`people/${job}`, words.people[job].name, job);
  const blow = (name: Blow) => link(`beast/${name}`, words.beast[name].name, name);
  const travelers = link('goods/people', words.goods.people.name, 'people');
  const { road } = words.basics;
  const told = (list: readonly (readonly [string, string])[]): Row[] =>
    list.map(([name, text]) => ({ label: name, text }));
  const row = (name: string, links: readonly Link[]): Row[] => (links.length > 0 ? [{ label: name, links }] : []);

  // ------------------------------------------------------------- buildings
  const price = (cost: BuildingSpec['cost']): Fact[] =>
    GOODS.flatMap((kind, i) => (cost[i] ? [{ icon: kind, text: t.format.amount(cost[i], t.goods[kind]) }] : []));
  const town = BUILDING_KIND.map((kind): Entry => {
    const spec = specOf(catalog, kind, false);
    const better = specOf(catalog, kind, true) as BuildingSpec | undefined;
    const beside = neighborsOf(catalog, kind).map(({ bond, other }) => house(other, { note: t.bonds[bond].does }));
    const stopped = catalog.counters.filter(({ by }) => by.includes(kind)).map((counter) => foe(counter.foe));
    const { name, effect } = t.improve.better[kind] ?? {};
    return {
      id: `town/${kind}`,
      name: t.buildings[kind],
      ...lookOfBuilding(kind, spec.job),
      text: t.effects[kind](spec),
      tip: words.town[kind],
      facts: [
        ...price(spec.cost),
        { icon: 'weight', text: say.weight(spec.weight) },
        { icon: 'length', text: say.wide(spec.width) },
        ...(spec.beds > 0 ? [{ icon: 'bed', text: say.beds(spec.beds) } as const] : []),
        ...(spec.storage > 0 ? [{ icon: 'loot', text: say.room(spec.storage) } as const] : []),
      ],
      rows: [
        ...(spec.job ? row(label.crew, [trade(spec.job)]) : []),
        ...row(label.neighbors, beside),
        ...row(label.against, stopped),
        ...(better && name && effect
          ? [{ label: label.better, text: t.guide.better(name, effect(better)), facts: price(better.cost) }]
          : []),
        ...(kind === 'altar' ? row(label.see, [link('beast/red', words.beast.red.name, 'red')]) : []),
      ],
    };
  });

  // ----------------------------------------------------------------- goods
  const { garden, blood } = catalog.gist;
  const elsewhere: Record<Good, readonly Link[]> = {
    wood: [],
    stone: [],
    food: [house('garden', { note: t.guide.minute(garden) }), house('altar', { note: t.guide.atOnce(blood[0]) })],
    herbs: [house('garden', { note: t.guide.beside(t.buildings.lodge) })],
  };
  const goods = GOOD.map((kind, i): Entry => {
    const site = catalog.sites.find((one) => one.good === kind)!;
    const plenty = ({ yields }: (typeof catalog.lands)[number]) => yields[i]!;
    const usual = (one: (typeof catalog.lands)[number]) => plenty(one)[0] + plenty(one)[1];
    const there = catalog.lands.filter((one) => plenty(one)[1] > 0).sort((a, b) => usual(b) - usual(a));
    return {
      id: `goods/${kind}`,
      ...words.goods[kind],
      ...lookOfGood(
        kind,
        site.kind,
        there.map(({ biome }) => biome),
      ),
      facts: [
        { icon: 'weight', text: say.each(catalog.goods_weight[i]!) },
        { icon: 'gatherer', text: say.hand(site.hand) },
        { icon: 'loot', text: say.place(...site.amount) },
      ],
      rows: [
        ...row(
          label.found,
          there.map((one) => land(one.biome, { plenty: plenty(one) })),
        ),
        ...row(label.also, [
          ...elsewhere[kind],
          link('basics/fight', t.guide.slain, 'loot'),
          link('basics/road', road.name, 'tale'),
        ]),
      ],
    };
  });
  const camps = (chance: number): readonly [number, number] => {
    const some = Math.ceil(chance / CAMPS_STEP);
    return [some, some];
  };
  const camp = catalog.sites.find(({ good: yields }) => yields === null)!;
  const wanderers: Entry = {
    id: 'goods/people',
    ...words.goods.people,
    ...TRAVELERS,
    facts: [
      { icon: 'people', text: say.camp(...camp.amount) },
      { icon: 'bed', text: say.bedEach },
    ],
    rows: [
      ...row(
        label.found,
        catalog.lands
          .filter((one) => one.travellers > 0)
          .sort((a, b) => b.travellers - a.travellers)
          .map((one) => land(one.biome, { plenty: camps(one.travellers) })),
      ),
      ...row(label.see, [house('tent'), house('house'), house('drum')]),
    ],
  };

  // ---------------------------------------------------------------- people
  const page = (chapter: Chapter, name: string, rows: readonly Row[] = [], facts: readonly Fact[] = []) => ({
    id: `${chapter}/${name}` as const,
    facts,
    rows,
  });
  const people: Entry[] = [
    { ...page('people', 'builder'), ...words.people.builder, ...PEOPLE.builder },
    ...JOB.map((job): Entry => {
      const places = catalog.buildings.filter((spec) => spec.job === job).map(({ kind }) => house(kind));
      return { ...page('people', job, row(label.works, places)), ...words.people[job], ...lookOfTrade(job) };
    }),
    {
      ...page(
        'people',
        'needs',
        row(label.see, [good('food'), house('tent'), link('sky/circle', words.sky.circle.name, 'evening')]),
      ),
      ...words.people.needs,
      ...PEOPLE.needs,
    },
    {
      ...page('people', 'wounded', row(label.helps, [house('house'), house('lodge'), house('kitchen'), good('herbs')])),
      ...words.people.wounded,
      ...PEOPLE.wounded,
    },
    { ...page('people', 'dead'), ...words.people.dead, ...PEOPLE.dead },
    {
      ...page('people', 'fever', row(label.helps, [good('herbs'), house('lodge'), house('tent'), house('house')])),
      ...words.people.fever,
      ...PEOPLE.fever,
    },
  ];

  // ----------------------------------------------------------------- beast
  const { deeds, ...beastly } = words.beast;
  const herd = Object.keys(BEAST) as (keyof typeof BEAST)[];
  const beside: Partial<Record<keyof typeof BEAST, readonly Row[]>> = {
    mood: row(label.helps, [house('lodge'), link('beast/wishes', words.beast.wishes.name, 'scratch')]),
    fed: row(label.see, [good('food'), house('lodge'), house('kitchen')]),
    strength: row(label.helps, [house('drum'), house('store'), link('sky/day', words.sky.day.name, 'night')]),
    health: row(label.helps, [good('herbs'), house('lodge')]),
    red: [...told(deeds), ...row(label.see, [house('altar')])],
    ...Object.fromEntries(
      (Object.keys(BLOWS) as Blow[]).map((name) => [name, row(label.against, BLOWS[name].map(foe))]),
    ),
  };
  const beast = herd.map((name): Entry => ({
    ...page('beast', name, beside[name]),
    ...beastly[name],
    ...BEAST[name],
  }));

  // ----------------------------------------------------------------- lands
  const lands: Entry[] = [
    ...catalog.lands.map((one): Entry => {
      const { biome, from, ticks, steep, yields, grass } = one;
      return {
        ...page('lands', biome),
        ...words.lands[biome],
        ...lookOfLand(biome),
        facts: [
          { icon: 'length', text: say.time(...ticks) },
          steep[1] > 0 ? { icon: 'steep', text: say.steep(...steep) } : { icon: 'road_flat', text: say.flat },
          { icon: 'satiety', text: say.grass(grass) },
          { icon: 'people', text: say.camps(one.travellers) },
          { icon: 'fork', text: say.from(from) },
        ],
        rows: [
          ...row(
            label.yields,
            GOOD.map((kind, i) => good(kind, { plenty: yields[i]! })),
          ),
          ...row(label.waits, one.foes.map(foe)),
          ...row(
            label.weather,
            one.weathers.map((kind) => link(`sky/${kind}`, words.sky[kind].name, kind)),
          ),
        ],
      };
    }),
    { ...page('lands', 'valley'), ...words.lands.valley, ...lookOfLand('valley') },
  ];

  // ------------------------------------------------------------------ foes
  const foes = catalog.foes.map(({ kind, health, from, lands: homes, loot }): Entry => {
    const { by } = catalog.counters.find((counter) => counter.foe === kind)!;
    return {
      id: `foes/${kind}`,
      ...words.foes[kind],
      ...lookOfFoe(kind),
      facts: [
        { icon: 'health', text: say.health(health) },
        { icon: 'fork', text: say.from(from) },
        ...(loot ? [{ icon: 'loot', text: say.loot } as const] : []),
      ],
      rows: [
        ...row(
          label.where,
          homes.map((home) => land(home)),
        ),
        ...row(label.helps, [...blowsFor(kind).map(blow), ...by.map((one) => house(one))]),
      ],
    };
  });

  // ------------------------------------------------------------------- sky
  const weathersOf = (biome: Biome): readonly string[] => catalog.lands.find((one) => one.biome === biome)!.weathers;
  const under = (name: string) => BIOME.filter((biome) => weathersOf(biome).includes(name));
  const sky = (['day', 'circle', ...WEATHER, 'frost', 'burn'] as const).map((name): Entry => ({
    ...page('sky', name, [
      ...row(
        label.where,
        under(name).map((biome) => land(biome)),
      ),
      ...(name === 'frost' ? row(label.helps, [link('sky/burn', words.sky.burn.name, 'burn_road')]) : []),
      ...(name === 'burn' ? row(label.see, [good('wood'), foe('hound')]) : []),
    ]),
    ...words.sky[name],
    ...lookOfSky(name),
  }));

  // ---------------------------------------------------------------- basics
  const further: Partial<Record<keyof typeof BASICS, readonly Row[]>> = {
    goal: row(label.see, [
      link('lands/valley', words.lands.valley.name, 'goal'),
      link('sky/frost', words.sky.frost.name, 'frost'),
      link(KEYS, words.basics.keys.name, 'help'),
    ]),
    gather: row(label.see, [house('lift'), ...GOOD.map((kind) => good(kind)), travelers]),
    build: row(label.see, [house('deck'), house('store'), link('people/builder', words.people.builder.name, 'build')]),
    weight: row(label.see, [house('store'), link('beast/strength', words.beast.strength.name, 'stamina')]),
    points: told(words.basics.points.list),
    fight: row(label.see, [
      house('guardhouse'),
      house('nest'),
      ...(['stomp', 'toss', 'roar', 'shake'] as const).map(blow),
    ]),
  };
  const basics = (Object.keys(BASICS) as (keyof typeof BASICS)[]).map((name): Entry => ({
    ...page('basics', name, further[name]),
    ...words.basics[name],
    ...BASICS[name],
  }));

  return { basics, town, goods: [...goods, wanderers], people, beast, lands, foes, sky };
}
