import type {
  AlertCode,
  Biome,
  BuildingKind,
  BuildingSpec,
  Doing,
  Event,
  Good,
  Job,
  Loss,
  MoodCause,
  OutcomeKind,
  Pace,
  Reject,
  SiteKind,
  Thought,
  Trouble,
  Wish,
} from '../generated/types';
import type { SaveError } from '../save';
import { formats } from './format';

const f = formats('de');

/** `count` with the matching word: 1 Bett, 2 Betten. */
const many = (count: number, one: string, more: string) => `${f.number(count)} ${count === 1 ? one : more}`;

const goods: Record<Good, string> = { wood: 'Holz', stone: 'Stein', food: 'Nahrung', herbs: 'Kräuter' };

const buildings: Record<BuildingKind, string> = {
  hearth: 'Feuerstelle',
  tent: 'Zelt',
  house: 'Haus',
  store: 'Lager',
  lift: 'Seilaufzug',
  garden: 'Moosgarten',
  kitchen: 'Küche',
  lodge: 'Pflegerhütte',
  drum: 'Trommelturm',
  lookout: 'Ausguck',
  deck: 'Hochdeck',
  altar: 'Blood Altar',
};

const named = (list: readonly { kind: BuildingKind }[]) => f.counted(list.map((e) => buildings[e.kind]));
const people = (count: number) => many(count, 'Mensch', 'Menschen');

const biomes: Record<Biome, string> = { meadow: 'Weideland', highland: 'Felsenhöhen' };

const losses: Record<Loss, (names: string, several: boolean) => string> = {
  shaken: (names, several) =>
    `${names} ${several ? 'wurden' : 'wurde'} abgeworfen und ${several ? 'sind' : 'ist'} fort.`,
  left_behind: (names, several) => `${names} ${several ? 'sind' : 'ist'} zurückgeblieben.`,
  starved: (names, several) => `${names} ${several ? 'sind' : 'ist'} verhungert.`,
  frozen: (names, several) => `${names} ${several ? 'sind' : 'ist'} erfroren.`,
  gave_up: (names, several) =>
    `${names} ${several ? 'haben' : 'hat'} den Mut verloren und ${several ? 'gehen' : 'geht'} fort.`,
  fell: (names, several) => `${names} ${several ? 'sind' : 'ist'} abgestürzt.`,
  offered: (names, several) => `${names} ${several ? 'were' : 'was'} given to the beast at the altar.`,
  devoured: (names, several) => `${names} ${several ? 'were' : 'was'} devoured.`,
  torn: (names, several) => `${names} ${several ? 'were' : 'was'} torn apart by the Pale Hounds.`,
};

/** One text for all events of the same kind that came close together. */
export type EventTexts = {
  [K in Event['ev']]: (events: readonly Extract<Event, { ev: K }>[], beast: string) => string;
};

const events: EventTexts = {
  pace_changed: ([e], beast) =>
    ({
      rest: `${beast} soll rasten.`,
      slow: `${beast} geht langsam.`,
      steady: `${beast} geht im normalen Schritt.`,
      fast: `${beast} eilt voran.`,
    })[e!.pace],
  beast_decides: ([e], beast) =>
    ({
      walking: `${beast} geht weiter.`,
      resting: `${beast} rastet.`,
      grazing: `${beast} bleibt stehen und frisst Gras.`,
      exhausted: `${beast} kann nicht mehr und legt sich hin.`,
      bristling: `${beast} sträubt das Fell.`,
      shaking: `${beast} schüttelt sich.`,
      dead: `${beast} steht nicht mehr auf.`,
    })[e!.motion],
  fed: (list, beast) => `${beast} frisst ${f.number(list.reduce((sum, e) => sum + e.food, 0))} Nahrung.`,
  petted: (_, beast) => `${beast} brummt zufrieden.`,
  healed: (_, beast) => `Kräuter haben ${beast} geholfen.`,
  wish_made: ([e], beast) =>
    ({
      rest: `${beast} möchte rasten.`,
      snack: `${beast} möchte einen Leckerbissen.`,
      scratch: `${beast} möchte gekrault werden.`,
    })[e!.wish],
  wish_granted: (_, beast) => `${beast} freut sich über den erfüllten Wunsch.`,
  wish_ignored: (_, beast) => `${beast} ist enttäuscht. Der Wunsch blieb unerfüllt.`,
  restless: (_, beast) => `${beast} wird zornig.`,
  bristles: (_, beast) => `${beast} sträubt das Fell und will sich schütteln.`,
  shake_averted: (_, beast) => `${beast} hat sich beruhigt.`,
  shake_begins: (_, beast) => `${beast} schüttelt sich.`,
  shake_ends: ([e]) => {
    const lost = [
      e!.buildings > 0 && many(e!.buildings, 'Gebäude', 'Gebäude'),
      e!.people > 0 && people(e!.people),
    ].filter((part) => part !== false);
    return lost.length ? `Vom Rücken gefallen: ${f.list(lost)}.` : 'Alles ist oben geblieben.';
  },
  horn: () => 'Das Horn ruft alle zurück.',
  delivered: (list) => {
    const sums = new Map<Good, number>();
    for (const e of list) sums.set(e.good, (sums.get(e.good) ?? 0) + e.amount);
    return `Eingelagert: ${f.list([...sums].map(([good, amount]) => `${f.number(amount)} ${goods[good]}`))}.`;
  },
  stores_full: () => 'Die Lager sind voll. Nichts passt mehr hinein.',
  site_empty: () => 'Die Fundstelle ist leer.',
  building_placed: (list) => `Baustelle: ${named(list)}.`,
  building_done: (list) => `Fertig gebaut: ${named(list)}.`,
  building_damaged: (list) => `Beschädigt: ${named(list)}.`,
  building_repaired: (list) => `Repariert: ${named(list)}.`,
  building_lost: (list) => `Verloren: ${named(list)}.`,
  joined: (list) => {
    const names = list.flatMap((e) => e.names);
    return `${f.list(names)} ${names.length > 1 ? 'ziehen' : 'zieht'} ab jetzt mit.`;
  },
  turned_away: (list) =>
    `${people(list.reduce((sum, e) => sum + e.count, 0))} am Weg wollten mit, aber kein Bett war frei.`,
  falling_behind: (list) =>
    `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'fallen' : 'fällt'} zurück. Geh langsamer.`,
  caught_up: (list) => `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'haben' : 'hat'} aufgeholt.`,
  person_lost: (list) => losses[list[0]!.loss](f.list(list.map((e) => e.name)), list.length > 1),
  fork_ahead: () => 'Der Weg gabelt sich bald.',
  fork_taken: ([e], beast) =>
    e!.by_beast ? `${beast} hat selbst gewählt: ${biomes[e!.biome]}.` : `Ihr geht durch: ${biomes[e!.biome]}.`,
  leg_begins: ([e]) => `Wegstück ${e!.leg + 1} beginnt: ${biomes[e!.biome]}.`,
  frost_near: () => 'Der Frost ist nah. Es wird kalt.',
  frost_here: () => 'Der Frost hat euch eingeholt.',
  frost_gone: () => 'Der Frost bleibt zurück. Es wird wärmer.',
  ended: ([e], beast) =>
    ({
      arrived: 'Ihr habt die Sonnensenke erreicht.',
      beast_died: `${beast} ist gestorben.`,
      abandoned: 'Niemand ist mehr da.',
      arrived_red: 'You have reached the Sunvale. It has gone very quiet.',
    })[e!.kind],
  bled: (list, beast) => `You let ${beast}’s blood: ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  goaded: (_, beast) => `${beast} is driven on.`,
  offering_begins: ([e]) => `${e!.name} walks to the altar.`,
  offering_broken: ([e]) => `${e!.name} never reached the altar.`,
  offering_made: ([e], beast) =>
    ({
      calm: `${beast} is calm. For a long while nothing will anger it.`,
      warmth: 'The Frost draws back.',
      flesh: `${beast} has eaten. Its wounds close.`,
    })[e!.boon],
  red_rises: ([e], beast) =>
    [
      '',
      `${beast} is stained. Its blood draws the Pale Hounds.`,
      `${beast} has turned crimson. It no longer cares for berries.`,
      `${beast} is the Red Colossus now. It will ask for lives.`,
    ][e!.stage]!,
  red_falls: ([e], beast) =>
    [
      `The red has left ${beast}’s fur.`,
      `${beast} is less red. It eats from your hand again.`,
      `${beast} no longer asks for lives.`,
      '',
    ][e!.stage]!,
  hounds_coming: () => 'Howling from behind. The Pale Hounds are coming.',
  hounds_gone: ([e]) => (e!.crushed ? 'The hounds have had enough and flee.' : 'The hounds turn back.'),
  hound_crushed: (list) => `${many(list.length, 'hound', 'hounds')} crushed under the hooves.`,
  bitten: (list) => `A hound has bitten ${f.list([...new Set(list.map((e) => e.name))])}.`,
  stomped: (list, beast) => {
    const crushed = list.reduce((sum, e) => sum + e.crushed, 0);
    return crushed ? `${beast} stomps and crushes ${many(crushed, 'hound', 'hounds')}.` : `${beast} stomps.`;
  },
  demands_life: (_, beast) => `${beast} wants a life. Give one, or it takes one.`,
  devoured: ([e], beast) => `${beast} turns its head and takes ${e!.name}.`,
};

export const de = {
  language: 'Deutsch',
  format: f,

  goods,
  buildings,
  biomes,

  sites: {
    grove: 'Hain',
    berries: 'Beeren',
    rock: 'Fels',
    herbs: 'Heilkräuter',
    travellers: 'Reisende',
  } satisfies Record<SiteKind, string>,

  /** What the job is called where places are counted, and what the person does. */
  jobs: {
    gatherer: { plural: 'Sammler', task: 'sammelt' },
    gardener: { plural: 'Gärtner', task: 'gärtnert' },
    cook: { plural: 'Köche', task: 'kocht' },
    keeper: { plural: 'Pfleger', task: 'pflegt das Tier' },
    drummer: { plural: 'Trommler', task: 'trommelt' },
    scout: { plural: 'Späher', task: 'hält Ausschau' },
  } satisfies Record<Job, { plural: string; task: string }>,
  noJob: 'baut und hilft',

  /** What a building does, in one short sentence. */
  effects: {
    hearth: () => 'Hier essen alle und sitzen zusammen.',
    tent: (b) => `${many(b.beds, 'Bett', 'Betten')}. Leicht und schnell gebaut.`,
    house: (b) => `${many(b.beds, 'Bett', 'Betten')} unter festem Dach.`,
    store: (b) => `Platz für ${f.number(b.storage)} weitere Vorräte.`,
    lift: (b) => `Hier steigen ${f.number(b.slots)} Sammler hinab.`,
    garden: (b) => `${f.number(b.slots)} Gärtner ernten Nahrung, wo ihr auch seid.`,
    kitchen: () => 'Warme Mahlzeiten machen länger satt.',
    lodge: (b) => `${f.number(b.slots)} Pfleger füttern, heilen und beruhigen das Tier.`,
    drum: () => 'Der Takt schont die Kraft des Tiers.',
    lookout: () => 'Zeigt Fundstellen und Wege früher und genauer.',
    deck: () => 'Trägt eine zweite Ebene. Darunter bleibt Platz.',
    altar: () => 'Here you let blood, goad the beast or offer a life. Each helps at once and costs later.',
  } satisfies Record<BuildingKind, (b: BuildingSpec) => string>,

  pace: {
    rest: 'Rast',
    slow: 'Langsam',
    steady: 'Normal',
    fast: 'Eile',
  } satisfies Record<Pace, string>,

  paceEffect: {
    rest: 'Schöpft Kraft, der Frost holt auf.',
    slow: 'Schont die Kraft, gut für Sammler.',
    steady: 'Der gewohnte Schritt.',
    fast: 'Kostet viel Kraft. Leute unten bleiben leicht zurück.',
  } satisfies Record<Pace, string>,

  motion: {
    walking: 'geht',
    resting: 'rastet',
    grazing: 'frisst Gras',
    exhausted: 'liegt erschöpft da',
    bristling: 'sträubt das Fell',
    shaking: 'schüttelt sich',
    dead: 'ist gestorben',
  },

  beast: {
    satiety: 'Sattheit',
    stamina: 'Kraft',
    health: 'Gesundheit',
    mood: 'Laune',
    anger: 'Zorn',
    /** Short forms for the narrow bars. */
    short: { satiety: 'Satt', stamina: 'Kraft', health: 'Gesund' },
    moods: ['Außer sich', 'Schlecht gelaunt', 'Unruhig', 'Zufrieden', 'Glücklich'],
    about: {
      satiety: 'Sinkt mit Zeit, Tempo und Last. Füttere es oder raste im Weideland.',
      stamina: 'Sinkt beim Gehen, schneller bei Eile, Steigung und Schieflage. Rast füllt sie auf.',
      health: 'Leidet unter Hunger, Erschöpfung, zu viel Last und Kälte.',
      mood: 'Folgt aus allem anderen. Ganz unten wird es zornig und schüttelt sich.',
    },
    reasons: 'Was die Laune bestimmt',
    noReasons: 'Nichts Besonderes.',
    feed: 'Füttern',
    pet: 'Kraulen',
    brace: 'Festhalten',
    release: 'Loslassen',
    feedAbout: 'Gibt Nahrung aus den Lagern.',
    petAbout: 'Beruhigt und hebt die Laune.',
    braceAbout: 'Alle halten sich fest. Beim Schütteln geht viel weniger kaputt, aber die Arbeit ruht.',
    waits: (time: string) => `Geht wieder in ${time}.`,
    details: (name: string) => `${name} ansehen`,
  },

  /** For each cause: what it is called when it helps, and when it hurts. */
  causes: {
    fed: ['ist gut gefüttert', 'hat Hunger'],
    rested: ['ist ausgeruht', 'ist müde'],
    balance: ['trägt im Gleichgewicht', 'ist schief beladen'],
    load: ['trägt leicht', 'ist zu schwer beladen'],
    pace: ['mag das Tempo', 'ist zu schnell unterwegs'],
    soothed: ['wurde gekrault', 'vermisst Zuwendung'],
    cold: ['hat es warm', 'friert'],
    pain: ['fühlt sich gesund', 'hat Schmerzen'],
    memory: ['freut sich noch', 'ist noch gekränkt'],
    cruelty: ['has forgiven you', 'remembers what you did'],
  } satisfies Record<MoodCause, [string, string]>,

  wishes: {
    rest: 'Wunsch: Rast',
    snack: 'Wunsch: Futter',
    scratch: 'Wunsch: Kraulen',
  } satisfies Record<Wish, string>,

  load: {
    balance: 'Balance',
    load: 'Last',
    front: (percent: string) => `${percent} vorn`,
    back: (percent: string) => `${percent} hinten`,
    even: 'genau mittig',
    about: 'Liegt vorn oder hinten zu viel, geht das Tier schief: Das kostet Tempo, Kraft und Laune.',
    weight: (weight: number, comfort: number) => `${f.number(weight)} von ${f.number(comfort)}, die es gut tragen kann`,
  },

  stores: {
    title: 'Vorräte',
    space: 'Lagerplatz',
    short: 'Lager',
    perMinute: (amount: string) => `${amount}/min`,
    weighs: (weight: number) => `wiegt ${f.number(weight)}`,
    discard: (amount: number, good: Good) => `${f.number(amount)} ${goods[good]} über Bord werfen`,
    reserve: 'Nahrung für die Leute zurückhalten',
    reserveAbout: 'Die Pfleger füttern das Tier nur mit dem, was darüber liegt.',
  },

  people: {
    title: 'Leute',
    count: (count: number) => people(count),
    beds: (count: number) => many(count, 'Bett', 'Betten'),
    idle: (count: number) => `${f.number(count)} ohne Aufgabe`,
    free: (count: number) => `${f.number(count)} frei`,
    onGround: (count: number) => `${f.number(count)} unten am Boden`,
    spirit: 'Stimmung',
    fed: 'Satt',
    rest: 'Ausgeruht',
    carrying: (amount: number, good: Good) => `trägt ${f.number(amount)} ${goods[good]}`,
    home: 'Schläft hier',
    workplace: 'Arbeitet hier',
  },

  doing: {
    idle: 'schaut sich um',
    walk: 'ist unterwegs',
    run: 'rennt',
    climb: 'klettert',
    gather: 'sammelt',
    work: 'arbeitet',
    build: 'baut',
    sleep: 'schläft',
    eat: 'isst',
    sit: 'sitzt am Feuer',
    hold_on: 'hält sich fest',
    fall: 'stürzt',
    wave: 'winkt',
    cheer: 'jubelt',
    kneel: 'kneels at the altar',
  } satisfies Record<Doing, string>,

  thoughts: {
    none: 'Es fehlt an nichts.',
    hungry: 'Hat Hunger.',
    tired: 'Ist müde.',
    cold: 'Friert.',
    homeless: 'Wünscht sich ein Bett.',
    afraid: 'Hat Angst.',
    grieving: 'Trauert.',
    happy: 'Ist glücklich.',
  } satisfies Record<Thought, string>,

  building: {
    weight: (weight: number) => `Wiegt ${f.number(weight)}`,
    condition: 'Zustand',
    progress: 'Baufortschritt',
    workers: 'Hier arbeiten',
    nobody: 'Noch niemand',
    more: 'Mehr Leute',
    fewer: 'Weniger Leute',
    sleepers: 'Hier schlafen',
    stored: 'Lagert',
    move: 'Versetzen',
    moveAbout: 'Kostet nichts, dauert aber eine Weile.',
    demolish: 'Abreißen',
    refund: (refund: string) => (refund ? `Zurück: ${refund}` : 'Gibt nichts zurück'),
    sure: 'Wirklich abreißen',
    running: 'Läuft',
  },

  troubles: {
    unfinished: 'Wird noch gebaut',
    damaged: 'Ist beschädigt und braucht Holz',
    no_workers: 'Steht still: Niemand arbeitet hier',
    no_food: 'Steht still: Es fehlt Nahrung',
    no_herbs: 'Steht still: Es fehlen Kräuter',
    stores_full: 'Steht still: Die Lager sind voll',
    too_cold: 'Steht still: Es ist zu kalt',
    bracing: 'Steht still: Alle halten sich fest',
    afraid: 'Stands still: the keepers do not dare go near it',
  } satisfies Record<Trouble, string>,

  site: {
    left: (amount: number, max: number, good: Good) => `${f.number(amount)} von ${f.number(max)} ${goods[good]}`,
    waiting: (count: number) => many(count, 'Mensch wartet', 'Menschen warten'),
    ahead: (time: string) => `In ${time} bei euch`,
    leaves: (time: string) => `Noch ${time} erreichbar`,
    stays: 'Bleibt erreichbar, solange ihr rastet',
    gone: 'Außer Reichweite',
    tooFar: 'Noch zu weit weg',
    crew: 'Dort unten',
    nobody: 'Niemand',
    mark: 'Trupp schicken',
    unmark: 'Nicht mehr sammeln',
    invite: 'Einladen',
    uninvite: 'Doch nicht einladen',
    marked: 'markiert',
  },

  belt: {
    title: 'Der Weg vor euch',
    frostGains: (time: string) => `Frost in ${time}`,
    frostHolds: 'Frost hält Abstand',
    frostHere: 'Der Frost ist da',
    frostAbout: (distance: number) => `Der Frost ist ${f.number(distance)} Schritte hinter euch.`,
    legs: (leg: number, legs: number) => `Wegstück ${f.number(leg)} von ${f.number(legs)}`,
    goal: (time: string) => `Bis zur Sonnensenke noch etwa ${time}`,
    goalResting: 'Die Sonnensenke wartet am Ende des Wegs',
    fork: (time: string) => `Gabelung in ${time}`,
    forkResting: 'Hier gabelt sich der Weg',
  },

  fork: {
    title: 'Welcher Weg?',
    arrives: (time: string) => `Gabelung in ${time}`,
    prefers: (beast: string) => `${beast}${/[sßxz]$/i.test(beast) ? '’' : 's'} Wahl`,
    lengths: { short: 'kürzer', long: 'länger', same: 'gleich lang' },
    strain: (percent: string) => (percent ? `steil, ${percent}\u00a0%` : 'flach'),
    yields: ['nichts', 'wenig', 'etwas', 'viel'],
    unknown: 'Ein Ausguck würde mehr verraten.',
    travellers: 'Reisende',
    chosen: 'Gewählt',
    undecided: (beast: string) => `Ohne deine Wahl entscheidet ${beast}.`,
    fold: 'Einklappen',
    unfold: 'Gabelung ansehen',
  },

  build: {
    open: 'Bauen',
    title: 'Was möchtest du bauen?',
    weighs: (weight: number) => `Wiegt ${f.number(weight)}`,
    missing: (missing: string) => `Es fehlt: ${missing}`,
    choose: 'Such einen Platz auf dem Rücken.',
    fits: 'Hier passt es.',
    place: 'Hier bauen',
    placeMoved: 'Hierhin versetzen',
    cancel: 'Abbrechen',
    keys: 'Pfeiltasten verschieben, Eingabe baut, Esc bricht ab.',
  },

  rejects: (reject: Reject): string => {
    switch (reject.why) {
      case 'game_over':
        return 'Die Reise ist vorbei.';
      case 'unknown_id':
        return 'Das gibt es nicht mehr.';
      case 'not_enough':
        return `Es fehlt: ${f.goods(reject.missing, goods)}.`;
      case 'occupied':
        return 'Hier steht schon etwas.';
      case 'out_of_bounds':
        return 'Hier ist der Rücken zu Ende.';
      case 'needs_deck':
        return 'Oben braucht es ein fertiges Hochdeck darunter.';
      case 'cannot_remove':
        return 'Das muss stehen bleiben.';
      case 'already_there':
        return 'Davon gibt es nur eins.';
      case 'out_of_reach':
        return 'Das ist außer Reichweite.';
      case 'no_lift':
        return 'Dafür brauchst du einen Seilaufzug.';
      case 'no_beds':
        return 'Dafür brauchst du freie Betten.';
      case 'no_hands':
        return 'Alle haben schon eine Aufgabe.';
      case 'not_yet':
        return `Erst wieder in ${f.duration(reject.ticks)}.`;
      case 'no_fork':
        return 'Gerade gibt es keine Gabelung.';
      case 'no_effect':
        return 'Das würde nichts ändern.';
      case 'no_altar':
        return 'You need a Blood Altar for that.';
      case 'nobody_to_offer':
        return 'There is nobody to give.';
      case 'beast_unwilling':
        return 'The beast does not obey right now.';
    }
  },

  events,

  alerts: {
    beast_hungry: ({ beast }) => `${beast} hat Hunger`,
    beast_tired: ({ beast }) => `${beast} ist erschöpft`,
    beast_hurt: ({ beast }) => `${beast} geht es schlecht`,
    beast_angry: ({ beast }) => `${beast} ist zornig`,
    leaning: ({ lean }): string => (lean > 0 ? 'Vorn zu schwer' : 'Hinten zu schwer'),
    overloaded: () => 'Zu schwer beladen',
    food_low: () => 'Nahrung wird knapp',
    people_hungry: () => 'Leute hungern',
    no_beds: () => 'Es fehlen Betten',
    stores_full: () => 'Lager sind voll',
    frost_near: () => 'Der Frost ist nah',
    falling_behind: ({ person }) => `${person ?? 'Jemand'} fällt zurück`,
    fork_soon: () => 'Gabelung voraus',
    no_builders: () => 'Niemand kann bauen',
    hounds: () => 'Pale Hounds',
    demand: ({ beast }) => `${beast} wants a life`,
  } satisfies Record<AlertCode, (facts: AlertFacts) => string>,

  /** What helps against it. */
  remedies: {
    beast_hungry: 'Füttere es (F) oder raste im Weideland (Q).',
    beast_tired: 'Lass es rasten (Q) oder langsam gehen (W).',
    beast_hurt: 'Sorg für Futter, Rast und weniger Last. Pfleger heilen mit Kräutern.',
    beast_angry: 'Kraul es (K), füttere es (F) und beseitige, was es stört.',
    leaning: 'Versetz schwere Gebäude oder bau auf der leichten Seite.',
    overloaded: 'Wirf Vorräte über Bord oder reiß etwas ab.',
    food_low: 'Schick Sammler zu Beeren oder bau einen Moosgarten.',
    people_hungry: 'Es ist keine Nahrung mehr da. Such Beeren am Weg.',
    no_beds: 'Bau ein Zelt oder ein Haus.',
    stores_full: 'Bau ein Lager oder verbrauch etwas.',
    frost_near: 'Geh schneller und raste nicht.',
    falling_behind: 'Geh langsamer (W) oder halt an (Q).',
    fork_soon: 'Wähl einen Weg, sonst entscheidet das Tier.',
    no_builders: 'Alle haben eine feste Aufgabe. Nimm irgendwo Leute weg.',
    hounds: 'Call everyone back with the horn. Stomp when the pack is under the forelegs.',
    demand: 'Offer somebody at the altar, or it takes one itself.',
  } satisfies Record<AlertCode, string>,

  bristling: {
    title: (beast: string) => `${beast} schüttelt sich gleich!`,
    left: (time: string) => `Noch ${time}`,
    hold: 'Festhalten',
    calmAbout: 'Kraulen oder Füttern senkt den Zorn. Reicht es, bleibt alles ruhig.',
    holding: 'Alle halten sich fest.',
  },

  hints: {
    site: {
      title: 'Eine Fundstelle',
      text: 'Klick auf die Holzmarke am Band oben oder auf die Stelle selbst. Dann klettern Sammler hinunter und holen, was da ist.',
    },
    fork: {
      title: 'Der Weg gabelt sich',
      text: 'Vergleich die beiden Wege und wähl einen. Tust du nichts, geht das Tier, wohin es selbst will.',
    },
    tilt: {
      title: 'Die Last liegt schief',
      text: 'Unten in der Mitte siehst du die Balance. Bau auf der leichten Seite oder versetz etwas Schweres.',
    },
    hunger: {
      title: 'Das Tier hat Hunger',
      text: 'Mit F fütterst du es aus den Vorräten. Es isst dasselbe wie die Leute. Bei Rast im Weideland frisst es selbst.',
    },
    wish: {
      title: 'Das Tier wünscht sich etwas',
      text: 'Erfüll den Wunsch, solange er oben links steht. Dann steigt die Laune für eine Weile.',
    },
    behind: {
      title: 'Jemand kommt nicht hinterher',
      text: 'Wer unten ist, muss das Tier einholen. Geh langsamer (W) oder halt an (Q), dann schaffen es alle.',
    },
  },
  understood: 'Verstanden',

  time: {
    pause: 'Pause',
    paused: 'Pause',
    speed: (speed: number) => `${f.number(speed)}-fache Geschwindigkeit`,
    elapsed: (time: string) => `${time} unterwegs`,
    menu: 'Menü',
  },
  horn: 'Horn blasen',
  hornAbout: 'Ruft alle Leute am Boden sofort zurück.',
  nobodyDown: 'Gerade ist niemand unten.',

  common: {
    close: 'Schließen',
    messages: 'Meldungen',
    space: 'Leertaste',
  },

  loading: 'Das Tier wacht auf …',
  loadingFailed: 'Das Spiel konnte nicht starten. Der Browser muss WebGL 2 und WebAssembly erlauben.',

  title: {
    continue: 'Weiterreisen',
    continueAbout: (beast: string, leg: number, count: number) =>
      `${beast}, Wegstück ${f.number(leg)}, ${people(count)}`,
    newJourney: 'Neue Reise',
    saves: 'Spielstände',
    settings: 'Einstellungen',
    guide: 'Kurzanleitung',
  },

  newJourney: {
    title: 'Neue Reise',
    name: 'Wie heißt dein Tier?',
    suggestions: 'Vorschläge',
    seed: 'Startwert',
    seedAbout: 'Gleicher Startwert, gleiche Welt. Leer lassen für eine neue.',
    start: 'Losziehen',
    waits: (beast: string) => `${beast} wartet auf dich.`,
    nameless: 'Es braucht noch einen Namen.',
  },

  menu: {
    title: 'Pause',
    resume: 'Weiterspielen',
    save: 'Speichern',
    load: 'Laden',
    toTitle: 'Zum Startbild',
    toTitleAbout: 'Deine Reise wird vorher gespeichert.',
  },

  saves: {
    title: 'Spielstände',
    empty: 'Noch keine Spielstände.',
    auto: 'Automatisch gespeichert',
    nameNew: 'Name für den neuen Spielstand',
    saveNew: 'Neu speichern',
    load: 'Laden',
    rename: 'Umbenennen',
    renameDone: 'Name übernehmen',
    export: 'Als Datei sichern',
    import: 'Datei laden',
    remove: 'Löschen',
    removeSure: 'Wirklich löschen',
    about: (beast: string, leg: number, count: number) => `${beast}, Wegstück ${f.number(leg)}, ${people(count)}`,
    ended: {
      arrived: 'angekommen',
      beast_died: 'Tier gestorben',
      abandoned: 'verlassen',
      arrived_red: 'arrived red',
    } satisfies Record<OutcomeKind, string>,
    saved: (name: string) => `Gespeichert: ${name}`,
    imported: (name: string) => `Übernommen: ${name}`,
    errors: {
      unreadable: 'Diese Datei ist kein Spielstand oder beschädigt.',
      too_new: 'Dieser Spielstand kommt aus einer neueren Version des Spiels.',
      missing: 'Diesen Spielstand gibt es nicht mehr.',
      storage_full: 'Der Browser hat keinen Platz mehr. Lösch einen alten Spielstand.',
      storage_blocked: 'Der Browser erlaubt hier kein Speichern, zum Beispiel in einem privaten Fenster.',
    } satisfies Record<SaveError, string>,
  },

  settings: {
    title: 'Einstellungen',
    language: 'Sprache',
    motion: 'Bewegung',
    motions: { system: 'Wie im System', full: 'Volle Bewegung', calm: 'Weniger Bewegung' },
    motionAbout: 'Weniger Bewegung: kein Schwanken, kein Wackeln, keine Einblendungen.',
    zoom: 'Abstand zum Tier',
    zooms: { far: 'Weiter weg', fit: 'Normal', near: 'Näher dran' },
    hints: 'Tipps',
    hintsAgain: 'Noch einmal zeigen',
    hintsReset: 'Alle Tipps erscheinen wieder.',
  },

  guide: {
    title: 'Kurzanleitung',
    parts: [
      ['Das Ziel', 'Bring dein Tier in die Sonnensenke, bevor der Frost euch einholt. Acht Wegstücke liegen vor euch.'],
      [
        'Sammeln',
        'Klick Fundstellen am Weg an. Sammler steigen am Seilaufzug hinab. Wer unten ist, muss das Tier wieder einholen, also werde nicht schneller.',
      ],
      [
        'Bauen',
        'Alles wiegt etwas. Verteil es gleichmäßig, sonst geht das Tier schief und wird müde. Volle Lager wiegen mit.',
      ],
      [
        'Das Tier',
        'Es braucht Futter, Rast und Zuwendung. Oben links steht, was es stört. Wird es zornig, schüttelt es sich und wirft Gebäude ab.',
      ],
      ['Neue Leute', 'Reisende am Weg kommen mit, wenn Betten frei sind.'],
    ] as [string, string][],
    keysTitle: 'Tasten',
    keys: {
      pause: 'Pause',
      speed: 'Geschwindigkeit',
      pace: 'Rast, langsam, normal, Eile',
      horn: 'Horn',
      feed: 'Füttern',
      pet: 'Kraulen',
      brace: 'Festhalten',
      build: 'Bauen',
      walk: 'Gebäude der Reihe nach',
      people: 'Leute',
      stores: 'Vorräte',
      back: 'Zurück oder Menü',
      guide: 'Diese Anleitung',
    },
    arrows: 'Pfeile',
  },

  end: {
    headline: {
      arrived: 'Die Sonnensenke',
      beast_died: (beast: string) => `Leb wohl, ${beast}`,
      abandoned: 'Der Rücken ist leer',
    },
    /** Arrivals by number of leaves, 1 to 3. */
    arrived: [
      (beast: string, count: number) => `${beast} hat ${people(count)} mit letzter Kraft ins warme Tal getragen.`,
      (beast: string, count: number) => `${people(count)} steigen in der Sonne ab, und ${beast} legt sich ins Gras.`,
      (beast: string, count: number) =>
        `${people(count)} feiern, und ${beast} brummt so tief, dass die Obstbäume zittern.`,
    ],
    beastDied: (beast: string) =>
      `${beast} ist unterwegs gestorben. Die Leute gehen zu Fuß weiter und erzählen von ihm.`,
    abandoned: (beast: string) => `Niemand ist mehr da. ${beast} zieht allein weiter.`,
    leaves: (count: number) => `${f.number(count)} von 3 Blättern`,
    score: (score: number) => `${f.number(score)} Punkte`,
    facts: {
      time: 'Unterwegs',
      distance: 'Zurückgelegt',
      people: 'Menschen am Ende',
      joined: 'Dazugekommen',
      peopleLost: 'Verloren gegangen',
      built: 'Gebaut',
      buildingsLost: 'Gebäude verloren',
      gathered: 'Gesammelt',
      shakes: 'Mal geschüttelt',
      averted: 'Mal beruhigt',
      wishes: 'Wünsche erfüllt',
      eaten: 'Gefressen',
    },
    steps: (units: number) => `${f.number(units)} Schritte`,
    travelOn: 'Weiterwandern',
    travelOnAbout: 'Der Weg geht weiter, solange ihr wollt.',
    again: 'Neue Reise',
    home: 'Zum Startbild',
  },
};

export interface AlertFacts {
  beast: string;
  /** Permille, positive when the front is too heavy. */
  lean: number;
  /** Name of the person it is about. */
  person: string | null;
}
