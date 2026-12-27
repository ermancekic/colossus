/**
 * Every picture the game shows, with its exact size and anchor. This list is
 * the contract between the artists and the code: artists export files with
 * these names and sizes, the loader refuses anything that does not match.
 *
 * All art is drawn in Pixelator and exported at 1x into web/public/assets.
 * Single pictures are `<file>.png`, animations are `<file>.sheet.png` plus
 * `<file>.sheet.json` (Aseprite format, one tag per entry of `tags`).
 */

export interface SpriteSpec {
  /** Path below /assets, without extension. */
  file: string;
  /** Size of one frame in pixels. */
  w: number;
  h: number;
  /** Anchor in frame pixels: the point that sits on the attachment point. */
  at: readonly [number, number];
  /** Animation tags in sheet order with their number of frames. */
  tags?: Readonly<Record<string, number>>;
  /** Color of the stand-in while the file is missing. */
  fill: string;
  /** What to draw. */
  note: string;
}

const spec = <T extends Record<string, SpriteSpec>>(s: T): T => s;

/** Bottom center, the anchor of everything that stands on something. */
const foot = (w: number, h: number): readonly [number, number] => [w / 2, h];

// ---------------------------------------------------------------- beast

/**
 * The beast is assembled from parts by a small skeleton. All joint positions
 * are given on the torso canvas (376x136). The torso anchor is the middle of
 * the back surface, 160 px above the ground. The back surface follows
 * y = 24 + 12 * ((x - 188) / 160)^2 between x = 28 and x = 348; buildings and
 * people stand exactly on that line.
 */
export const BEAST_JOINTS = {
  backCenter: [188, 24],
  /** Height of the back center above the ground. */
  backHeight: 160,
  neck: [336, 62],
  tail: [22, 66],
  foreNear: [300, 96],
  foreFar: [318, 92],
  hindNear: [76, 94],
  hindFar: [94, 90],
  blanket: [176, 34],
  /** Top left corner of overlays that share the torso's width. */
  fringe: [0, 88],
  ridge: [0, 12],
  /** On the neck canvas: where the head sits. */
  headOnNeck: [80, 44],
  /** On the head canvas: where the near ear sits, the mouth, the eye. */
  earOnHead: [40, 50],
  mouthOnHead: [112, 84],
  eyeOnHead: [70, 58],
  /** On the upper legs: the knee. On the lower legs: the sole. */
  kneeFore: [32, 60],
  kneeHind: [30, 62],
  sole: [24, 58],
  /** On the upper tail: where the tuft hangs. */
  tuftOnTail: [12, 56],
} as const;

export const beast = spec({
  torso: {
    file: 'beast/torso',
    w: 376,
    h: 136,
    at: [188, 24],
    fill: '#c46d3c',
    note: 'Rump, flank and chest of a mountain-sized highland beast in profile, facing right. Mossy grass ridge on top along the back curve, long shaggy fur below, ragged lower edge at y 112-134. Round rump on the left, deep chest on the right. No legs, neck, tail or blanket.',
  },
  fringe: {
    file: 'beast/fringe',
    w: 376,
    h: 56,
    at: [0, 0],
    fill: '#6e3334',
    note: 'Front row of long belly fur, hangs over the tops of the legs and sways separately. Same width as the torso, transparent outside the locks.',
  },
  ridge: {
    file: 'beast/ridge',
    w: 376,
    h: 24,
    at: [0, 0],
    fill: '#8fb14a',
    note: 'Thin strip of grass blades, moss and flowers along the front edge of the back curve. Drawn over building bases and feet, so it stays below 6 px above the curve.',
  },
  blanket: {
    file: 'beast/blanket',
    w: 72,
    h: 80,
    at: [36, 4],
    fill: '#bd3f43',
    note: 'Woven saddle blanket from the style sample: red field, teal bands, cream zigzag and diamonds, gold lines, tassels.',
  },
  neck: {
    file: 'beast/neck',
    w: 104,
    h: 112,
    at: [28, 52],
    fill: '#9a4b36',
    note: 'Shaggy neck and mane from the shoulder (left) to the skull (right). Generous overlap on both ends so that it can bend by 40 degrees.',
  },
  head: {
    file: 'beast/head',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { calm: 1, blink: 1, happy: 1, tired: 1, sleep: 1, angry: 1, chew: 4, call: 2 },
    fill: '#c46d3c',
    note: 'Head in profile facing right with long fringe between wide curved cream horns, soft muzzle, one visible kind eye. The face carries the mood. Without the near ear.',
  },
  ear: {
    file: 'beast/ear',
    w: 36,
    h: 24,
    at: [31, 8],
    fill: '#9a4b36',
    note: 'Near ear, long and hairy. Attached at its right end, hangs to the lower left.',
  },
  tail: {
    file: 'beast/tail',
    w: 36,
    h: 64,
    at: [24, 8],
    fill: '#9a4b36',
    note: 'Upper tail, hangs down and slightly left.',
  },
  tuft: { file: 'beast/tuft', w: 32, h: 48, at: [16, 6], fill: '#6e3334', note: 'Hairy end of the tail.' },
  foreUpper: {
    file: 'beast/fore-upper',
    w: 64,
    h: 72,
    at: [32, 16],
    fill: '#6e3334',
    note: 'Upper foreleg, shaggy, mostly hidden behind the fringe. Fur hangs over the knee.',
  },
  foreLower: {
    file: 'beast/fore-lower',
    w: 48,
    h: 64,
    at: [24, 10],
    fill: '#6e3334',
    note: 'Lower foreleg with long feathering over a broad dark hoof. Sole at y 58.',
  },
  hindUpper: {
    file: 'beast/hind-upper',
    w: 72,
    h: 76,
    at: [38, 16],
    fill: '#6e3334',
    note: 'Thigh, shaggy, heavier than the foreleg.',
  },
  hindLower: {
    file: 'beast/hind-lower',
    w: 48,
    h: 64,
    at: [24, 10],
    fill: '#6e3334',
    note: 'Lower hind leg with a hint of the hock, feathering, broad hoof. Sole at y 58.',
  },
});

// ----------------------------------------------------------------- city

/** Surface of a deck above the back, in pixels. Everything on level 0 stays below 49 px. */
export const DECK_HEIGHT = 50;

/** One entry per `BuildingKind`. Width = columns x 16. */
export const buildings = spec({
  hearth: {
    file: 'city/hearth',
    w: 48,
    h: 40,
    at: foot(48, 40),
    tags: { burn: 4 },
    fill: '#e8785a',
    note: 'Village hearth: round stone fire pit with a flickering fire and a kettle, a log bench on each side, a carved post with bunting.',
  },
  tent: {
    file: 'city/tent',
    w: 32,
    h: 32,
    at: foot(32, 32),
    tags: { idle: 4 },
    fill: '#f0deb4',
    note: 'Tent from the style sample. The pennant flutters.',
  },
  house: {
    file: 'city/house',
    w: 48,
    h: 48,
    at: foot(48, 48),
    fill: '#c2a06c',
    note: 'House from the style sample. Smoke comes from the chimney at (36, 2).',
  },
  store: {
    file: 'city/store',
    w: 48,
    h: 40,
    at: foot(48, 40),
    tags: { empty: 1, some: 1, much: 1, full: 1 },
    fill: '#93704f',
    note: 'Open-fronted storehouse with shelves. The four frames show more and more sacks, logs, stones and baskets.',
  },
  lift: {
    file: 'city/lift',
    w: 32,
    h: 48,
    at: foot(32, 48),
    tags: { turn: 4 },
    fill: '#64473f',
    note: 'Rope lift from the style sample. The wheel turns a quarter spoke in four frames. Rope leaves at x 27.',
  },
  garden: {
    file: 'city/garden',
    w: 64,
    h: 28,
    at: foot(64, 28),
    tags: { sown: 1, sprout: 1, grown: 1, ripe: 1 },
    fill: '#568a45',
    note: 'Two raised moss beds behind a low wicker fence, with a scarecrow. Frames from bare moss to ripe pumpkins and greens.',
  },
  kitchen: {
    file: 'city/kitchen',
    w: 48,
    h: 48,
    at: foot(48, 48),
    tags: { cook: 4 },
    fill: '#e39a54',
    note: 'Cookhouse with a clay oven that glows, hanging pans, a red cloth awning. Smoke at (10, 4).',
  },
  lodge: {
    file: 'city/lodge',
    w: 48,
    h: 48,
    at: foot(48, 48),
    tags: { idle: 2 },
    fill: '#2f8088',
    note: "Keepers' lodge: mossy round hut with a carved beast head over the door, bundles of herbs drying that sway a little, a big brush leaning on the wall.",
  },
  drum: {
    file: 'city/drum',
    w: 32,
    h: 48,
    at: foot(32, 48),
    tags: { rest: 1, beat: 4 },
    fill: '#bd3f43',
    note: 'Open wooden tower with a big hide drum under a small roof. The drum skin and mallet move in the beat frames.',
  },
  lookout: {
    file: 'city/lookout',
    w: 32,
    h: 48,
    at: foot(32, 48),
    tags: { idle: 4 },
    fill: '#76c1ae',
    note: "Slim lookout mast with a crow's nest, a spyglass and a long teal pennant that flutters.",
  },
  deck: {
    file: 'city/deck',
    w: 64,
    h: 60,
    at: foot(64, 60),
    fill: '#93704f',
    note: 'Raised deck: plank floor with its top edge at y 10, two slim posts at the outer edges, rope railing, a ladder at x 3-10 from the ground to the deck. Open below, buildings stand behind the posts.',
  },
  altar: {
    file: 'red/altar',
    w: 48,
    h: 48,
    at: foot(48, 48),
    tags: { idle: 4, offer: 6 },
    fill: '#7a2439',
    note: 'Blood Altar: a dark standing stone with a carved beast skull and horns, a hollow with blood, candles, chains, red cloth. idle: candles and a slow drip. offer: blood flares up as red fire.',
  },
});

export const city = spec({
  scaffold2: {
    file: 'city/scaffold-2',
    w: 32,
    h: 40,
    at: foot(32, 40),
    fill: '#c2a06c',
    note: 'Building site, 2 columns: poles, planks, a rope, a pile of wood.',
  },
  scaffold3: {
    file: 'city/scaffold-3',
    w: 48,
    h: 40,
    at: foot(48, 40),
    fill: '#c2a06c',
    note: 'Building site, 3 columns.',
  },
  scaffold4: {
    file: 'city/scaffold-4',
    w: 64,
    h: 40,
    at: foot(64, 40),
    fill: '#c2a06c',
    note: 'Building site, 4 columns.',
  },
  damage: {
    file: 'city/damage',
    w: 32,
    h: 24,
    at: [16, 12],
    tags: { light: 1, heavy: 1 },
    fill: '#3b2b36',
    note: 'Overlay for damaged buildings: cracks, loose boards nailed across, a torn cloth.',
  },
  debris: {
    file: 'city/debris',
    w: 14,
    h: 14,
    at: [7, 7],
    tags: { piece: 8 },
    fill: '#93704f',
    note: 'Eight different flying pieces: plank, beam, straw bundle, cloth scrap, stone, pot, wheel, sack.',
  },
  rope: {
    file: 'city/rope',
    w: 10,
    h: 16,
    at: [5, 0],
    fill: '#e6cf93',
    note: 'Rope ladder, tiles vertically every 16 px, two rungs per tile.',
  },
  bunting: {
    file: 'city/bunting',
    w: 48,
    h: 12,
    at: [0, 0],
    fill: '#e8785a',
    note: 'String of small cloth pennants that sags in the middle, hangs between buildings.',
  },
  lantern: { file: 'city/lantern', w: 8, h: 12, at: [4, 0], fill: '#f7b733', note: 'Small hanging lantern, lit.' },
  lamp: {
    file: 'city/lamp',
    w: 5,
    h: 8,
    at: [2, 0],
    tags: { lit: 2, out: 1 },
    fill: '#f7b733',
    note: 'Little oil lamp on a hook, half as large as city/lantern. At night there is one for each of us. out: cold and dark.',
  },
});

// --------------------------------------------------------------- people

export const PERSON_TAGS = { idle: 2, walk: 4, climb: 2, work: 4, sit: 1, hold: 1, fall: 2, cheer: 2 } as const;
export const OUTFITS = ['idle', 'gatherer', 'gardener', 'cook', 'keeper', 'drummer', 'scout'] as const;
export type Outfit = (typeof OUTFITS)[number];
export const LOOKS = 3;

const OUTFIT_NOTES: Record<Outfit, string> = {
  idle: 'cream tunic, rolled sleeves, hammer for work',
  gatherer: 'moss green hood, basket on the back, sickle for work',
  gardener: 'wide straw hat, brown apron, hoe for work',
  cook: 'white cap and apron, ladle for work',
  keeper: 'teal cloak with fur collar, long brush for work',
  drummer: 'red vest with gold trim, two mallets for work',
  scout: 'short blue cape and headband, spyglass for work',
};

/** `people/<outfit>-<look>`, looks differ in hair, skin and beard. */
export const people = Object.fromEntries(
  OUTFITS.flatMap((outfit) =>
    Array.from({ length: LOOKS }, (_, look) => [
      `${outfit}-${look}`,
      {
        file: `people/${outfit}-${look}`,
        w: 16,
        h: 16,
        at: foot(16, 16),
        tags: PERSON_TAGS,
        fill: '#f6c983',
        note: `Resident facing right, 14 px tall with ink outline as in the style sample: ${OUTFIT_NOTES[outfit]}. Climb is seen from behind.`,
      },
    ]),
  ),
) as Record<`${Outfit}-${number}`, SpriteSpec>;

export const peopleExtras = spec({
  load: {
    file: 'people/load',
    w: 10,
    h: 10,
    at: [5, 10],
    tags: { wood: 1, stone: 1, food: 1, herbs: 1 },
    fill: '#c2a06c',
    note: 'What a resident carries on the shoulder: logs, a stone block, a berry basket, a bundle of herbs. Ink outline.',
  },
  thought: {
    file: 'people/thought',
    w: 16,
    h: 16,
    at: [5, 16],
    tags: { hungry: 1, tired: 1, cold: 1, homeless: 1, afraid: 1, grieving: 1, happy: 1 },
    fill: '#fff8e1',
    note: 'Small speech bubble with one clear symbol each, tail at the lower left.',
  },
  thoughtWar: {
    file: 'people/thought-war',
    w: 16,
    h: 16,
    at: [5, 16],
    tags: { wounded: 1, armed: 1 },
    fill: '#fff8e1',
    note: 'Two more bubbles in the shape of people/thought: a drop of blood on a bandage, a small raised blade.',
  },
  thoughtIll: {
    file: 'people/thought-ill',
    w: 16,
    h: 16,
    at: [5, 16],
    tags: { ill: 1 },
    fill: '#fff8e1',
    note: 'One more bubble: a green face with half closed eyes and a red nose.',
  },
});

// ---------------------------------------------------------------- sites

/** Frames of every site that runs out: untouched, half taken, empty. */
const STAGES = { full: 1, half: 1, empty: 1 } as const;

export const sites = spec({
  'grove-meadow-0': {
    file: 'sites/grove-meadow-0',
    w: 64,
    h: 64,
    at: foot(64, 64),
    tags: STAGES,
    fill: '#568a45',
    note: 'Two broad leafy trees, one turning gold. Half: one felled. Empty: stumps.',
  },
  'grove-meadow-1': {
    file: 'sites/grove-meadow-1',
    w: 64,
    h: 64,
    at: foot(64, 64),
    tags: STAGES,
    fill: '#568a45',
    note: 'Three slim birches with autumn leaves.',
  },
  'grove-highland-0': {
    file: 'sites/grove-highland-0',
    w: 56,
    h: 72,
    at: foot(56, 72),
    tags: STAGES,
    fill: '#2f5f47',
    note: 'Two dark pines.',
  },
  'grove-highland-1': {
    file: 'sites/grove-highland-1',
    w: 56,
    h: 72,
    at: foot(56, 72),
    tags: STAGES,
    fill: '#2f5f47',
    note: 'One old wind-bent pine and a dead trunk.',
  },
  'grove-ruins-0': {
    file: 'sites/grove-ruins-0',
    w: 64,
    h: 64,
    at: foot(64, 64),
    tags: STAGES,
    fill: '#93704f',
    note: 'Wood of the Fallen City: a roof that has fallen in, its beams like a rib cage. Half: half the ribs. Empty: rubble and a few pegs.',
  },
  'grove-ruins-1': {
    file: 'sites/grove-ruins-1',
    w: 64,
    h: 64,
    at: foot(64, 64),
    tags: STAGES,
    fill: '#93704f',
    note: 'An old scaffold around a column on which nobody has worked for three hundred years.',
  },
  'berries-0': {
    file: 'sites/berries-0',
    w: 44,
    h: 28,
    at: foot(44, 28),
    tags: STAGES,
    fill: '#bd3f43',
    note: 'Berry bushes heavy with red berries.',
  },
  'berries-1': {
    file: 'sites/berries-1',
    w: 44,
    h: 28,
    at: foot(44, 28),
    tags: STAGES,
    fill: '#bd3f43',
    note: 'Low thicket with golden and red berries and a few pumpkins.',
  },
  'berries-ruins-0': {
    file: 'sites/berries-ruins-0',
    w: 52,
    h: 34,
    at: foot(52, 34),
    tags: STAGES,
    fill: '#e39a54',
    note: 'Pumpkins and beans that grow in a bathtub.',
  },
  'berries-ruins-1': {
    file: 'sites/berries-ruins-1',
    w: 52,
    h: 34,
    at: foot(52, 34),
    tags: STAGES,
    fill: '#8fb14a',
    note: 'Pears, still trained along what is left of a garden wall.',
  },
  'rock-0': {
    file: 'sites/rock-0',
    w: 52,
    h: 36,
    at: foot(52, 36),
    tags: STAGES,
    fill: '#7f8c9c',
    note: 'Outcrop of layered blue-gray stone with cut faces.',
  },
  'rock-1': {
    file: 'sites/rock-1',
    w: 52,
    h: 36,
    at: foot(52, 36),
    tags: STAGES,
    fill: '#7f8c9c',
    note: 'Ruined wall and boulders with moss.',
  },
  'rock-ruins-0': {
    file: 'sites/rock-ruins-0',
    w: 60,
    h: 44,
    at: foot(60, 44),
    tags: STAGES,
    fill: '#aebabb',
    note: 'A fallen column in drums, one beside the other.',
  },
  'rock-ruins-1': {
    file: 'sites/rock-ruins-1',
    w: 60,
    h: 44,
    at: foot(60, 44),
    tags: STAGES,
    fill: '#aebabb',
    note: 'A piece of wall with the faded painting of a beast.',
  },
  'herbs-0': {
    file: 'sites/herbs-0',
    w: 36,
    h: 22,
    at: foot(36, 22),
    tags: STAGES,
    fill: '#76c1ae',
    note: 'Teal-leaved healing herbs with white umbels.',
  },
  'herbs-1': {
    file: 'sites/herbs-1',
    w: 36,
    h: 22,
    at: foot(36, 22),
    tags: STAGES,
    fill: '#76c1ae',
    note: 'Mountain herbs with small red flowers between stones.',
  },
  'herbs-ruins-0': {
    file: 'sites/herbs-ruins-0',
    w: 40,
    h: 26,
    at: foot(40, 26),
    tags: STAGES,
    fill: '#76c1ae',
    note: 'Window boxes that have long outgrown their windows.',
  },
  'herbs-ruins-1': {
    file: 'sites/herbs-ruins-1',
    w: 40,
    h: 26,
    at: foot(40, 26),
    tags: STAGES,
    fill: '#76c1ae',
    note: 'The basin of a fountain, full of mint.',
  },
  travellers: {
    file: 'sites/travellers',
    w: 64,
    h: 40,
    at: foot(64, 40),
    tags: { camp: 4, gone: 1 },
    fill: '#e8785a',
    note: 'Wayside camp: small lean-to, handcart, flickering campfire. Gone: ashes and tracks. People are drawn by the code.',
  },
  signpost: {
    file: 'sites/signpost',
    w: 40,
    h: 52,
    at: foot(40, 52),
    fill: '#93704f',
    note: 'Crooked wooden signpost with two arms and a cloth ribbon.',
  },
  mark: {
    file: 'sites/mark',
    w: 14,
    h: 22,
    at: [2, 22],
    tags: { wave: 4 },
    fill: '#bd3f43',
    note: 'Small red flag on a stick that marks a chosen site.',
  },
  gateNear: {
    file: 'sites/gate-near',
    w: 112,
    h: 336,
    at: foot(112, 336),
    fill: '#7f8c9c',
    note: 'Near stone of the gate to the Sunvale, higher than beast and town together. Stands before the beast, so it is darker and rich in detail: carved procession of beasts, moss, offerings and candles at the foot, cloth ribbons.',
  },
  gateFar: {
    file: 'sites/gate-far',
    w: 100,
    h: 320,
    at: foot(100, 320),
    fill: '#aebabb',
    note: 'Far stone of the same gate, stands behind the beast: paler, warmed by the light of the valley, same carvings from the other side.',
  },
  gateGarland: {
    file: 'sites/gate-garland',
    w: 168,
    h: 84,
    at: [84, 10],
    tags: { sway: 4 },
    fill: '#e8785a',
    note: 'What joins the tops of both stones high above the beast: a leaning lintel stone seen at an angle, with garlands of flowers, cloth and bells that sway.',
  },
});

// ----------------------------------------------------------------- land

/** Horizontal layers of one landscape, back to front. They tile every `w` px. */
const land = (
  name: string,
  words: Record<
    'range' | 'hills' | 'copse' | 'pasture' | 'ground' | 'fore' | 'props' | 'dome' | 'peaks' | 'mist' | 'near',
    string
  > & { wonders: readonly [string, string, string] },
) =>
  spec({
    range: { file: `land/${name}/range`, w: 640, h: 104, at: [0, 104], fill: '#8caab2', note: words.range },
    hills: { file: `land/${name}/hills`, w: 640, h: 80, at: [0, 80], fill: '#7a9f86', note: words.hills },
    copse: { file: `land/${name}/copse`, w: 640, h: 64, at: [0, 64], fill: '#4c7259', note: words.copse },
    pasture: { file: `land/${name}/pasture`, w: 640, h: 60, at: [0, 60], fill: '#88a249', note: words.pasture },
    ground: { file: `land/${name}/ground`, w: 320, h: 46, at: [0, 14], fill: '#8f6a4c', note: words.ground },
    fore: { file: `land/${name}/fore`, w: 320, h: 24, at: [0, 24], fill: '#476b3f', note: words.fore },
    props: {
      file: `land/${name}/props`,
      w: 32,
      h: 24,
      at: [16, 24],
      tags: { prop: 8 },
      fill: '#658640',
      note: words.props,
    },
    // The wide, tall world: seen at 960x540 and more, with twelve planes of depth.
    dome: { file: `land/${name}/dome`, w: 64, h: 640, at: [0, 640], fill: '#6f9fb4', note: words.dome },
    peaks: { file: `land/${name}/peaks`, w: 960, h: 320, at: [0, 320], fill: '#a3bcbf', note: words.peaks },
    mist: { file: `land/${name}/mist`, w: 640, h: 72, at: [0, 72], fill: '#f3e3b8', note: words.mist },
    near: { file: `land/${name}/near`, w: 960, h: 120, at: [0, 120], fill: '#33503c', note: words.near },
    'wonder-0': {
      file: `land/${name}/wonder-0`,
      w: 220,
      h: 240,
      at: foot(220, 240),
      fill: '#93b096',
      note: words.wonders[0],
    },
    'wonder-1': {
      file: `land/${name}/wonder-1`,
      w: 220,
      h: 240,
      at: foot(220, 240),
      fill: '#93b096',
      note: words.wonders[1],
    },
    'wonder-2': {
      file: `land/${name}/wonder-2`,
      w: 220,
      h: 240,
      at: foot(220, 240),
      fill: '#93b096',
      note: words.wonders[2],
    },
  });

export const meadow = land('meadow', {
  range: 'Hazy far mountains from the style sample.',
  hills: 'Two rows of far rolling hills with sunlit slopes.',
  copse: 'Groups of distant trees, green and gold, transparent between them.',
  pasture: 'Near pasture with light and dark bands, tufts, a low dry-stone wall in places.',
  ground:
    'Worn migration path: grass edge at the top, earth with broken ruts, hoof prints, pebbles. The walking line is y 14.',
  fore: 'Foreground grass blades with a few flowers, fully opaque at the bottom edge.',
  props:
    'Eight small things by the wayside: daisies, tall grass, stump, mushrooms, boulder, fallen branch, thistle, molehill.',
  dome: 'Tall sky for the wide view: deep blue-teal at the top, many soft steps down to a glowing cream horizon at y 600. Tiles horizontally.',
  peaks:
    'Behind the range: one enormous massif that towers over everything, up to 300 px high, snowfields and glaciers, ridges that lead the eye up, very pale and hazy, its foot dissolving into the glow of the horizon. Tiles horizontally, so the massif falls to low ridges at both ends.',
  mist: 'Long banks of morning mist that lie in the valleys between two planes, dithered and ragged above and below. Tiles horizontally.',
  near: 'Right in front of the eye, moves twice as fast as the ground: dark, cool silhouettes in two or three tones, out of the light. Mostly low grass and ferns up to 30 px, now and then a tall stalk, a fence post, a leaning branch with leaves. Wide gaps. Tiles horizontally.',
  wonders: [
    'Wonder in the far hills: a tree as large as a mountain, golden crown among the clouds, birds as dots around it, a village at its roots.',
    'Wonder in the far hills: the half-buried stone statue of a walking beast from a forgotten people, overgrown, birches growing on its back.',
    'Wonder in the far hills: a high table mountain with a waterfall that turns to mist before it reaches the ground, a broken aqueduct leading to it.',
  ],
});

export const highland = land('highland', {
  range: 'High snow-capped peaks, pale blue-violet.',
  hills: 'Rocky ridges with scree and patches of heather.',
  copse: 'Scattered crooked pines and standing stones, transparent between them.',
  pasture: 'Stony slope with sparse yellow-green grass and heather.',
  ground: 'Gravel path between flat rocks. The walking line is y 14.',
  fore: 'Dry grass, heather and stones in the foreground, opaque at the bottom edge.',
  props: 'Eight small things: heather, lichen boulder, cairn, dry shrub, bones, split rock, thistle, snow patch.',
  dome: 'Tall sky for the wide view: cold clear blue at the top, many soft steps down to a thin warm horizon at y 600. Tiles horizontally.',
  peaks:
    'Behind the range: a wall of jagged giants up to 310 px high with ice, hanging glaciers and one unmistakable main summit, very pale and hazy, its foot dissolving into haze. Tiles horizontally, so the wall falls to low ridges at both ends.',
  mist: 'Torn bands of cloud that drift between the mountains, dithered and ragged above and below. Tiles horizontally.',
  near: 'Right in front of the eye, moves twice as fast as the ground: dark, cool silhouettes in two or three tones, out of the light. Mostly rocks and dry grass up to 30 px, now and then a dead branch, a pine bough hanging in, a tall split stone. Wide gaps. Tiles horizontally.',
  wonders: [
    'Wonder in the far hills: a natural arch of rock so large that clouds pass through it.',
    'Wonder in the far hills: a frozen waterfall between two needles of rock, with the remains of a rope bridge high above.',
    'Wonder in the far hills: the ruined watchtower of a giant people on a crag, half of it collapsed, a torn banner still flying.',
  ],
});

export const ruins = land('ruins', {
  range: 'Hills full of houses: stairs of roofs, domes with verdigris, an aqueduct.',
  hills: 'Two rows of nearer hills with ruins, arches, cypresses and ivy.',
  copse: 'Streets: walls of houses without roofs, trees that grow out of windows, with gaps between them.',
  pasture: 'Courtyards and garden walls, steps, grass in the joints, fallen columns.',
  ground: 'Paved street with ruts, grass and moss in the joints. The walking line is y 14.',
  fore: 'Weeds, ivy and rubble at the near side of the street, opaque at the bottom edge.',
  props:
    'Eight small things: clay jug, chair with three legs, stump of a column, head of a statue, doll, candlestick, broken wheel, a pair of shoes put neatly side by side.',
  dome: 'Tall sky for the wide view: matt blue at the top, down to dusty gold at the horizon. Tiles horizontally.',
  peaks:
    'Behind the range: the largest buildings of the ancestors, as high as mountains, a burst dome and a leaning tower, with true peaks behind them. Pale and hazy. Tiles horizontally, so it falls to low roofs at both ends.',
  mist: 'Golden haze of dust between two planes, dithered and ragged above and below. Tiles horizontally.',
  near: 'Right in front of the eye, moves twice as fast as the ground: very dark silhouettes in two or three tones. Creepers, a railing, the hand of a statue. Wide gaps. Tiles horizontally.',
  wonders: [
    'Wonder in the far hills: a statue of a colossus with a town of stone on its back, one foreleg missing, birds.',
    'Wonder in the far hills: a bridge that ends in the middle of the air, on it a single house with a light in the window.',
    'Wonder in the far hills: a bell tower as high as a mountain, the bell is gone and rays of sun fall through.',
  ],
});

/** A house that watches us: closed shutters, a gap with the dark behind it, and wide open with white hands on the sills. */
const front = (look: number, note: string): SpriteSpec & { tags: { shut: 1; ajar: 1; awake: 4 } } => ({
  file: `land/ruins/front-${look}`,
  w: 128,
  h: 132,
  at: foot(128, 132),
  tags: { shut: 1, ajar: 1, awake: 4 },
  fill: '#8e7171',
  note,
});

/** What stands along the street in the Fallen City. */
export const street = spec({
  'front-0': front(0, 'House with a balcony.'),
  'front-1': front(1, 'Bakery with an awning.'),
  'front-2': front(2, 'House with a stair outside.'),
  // An arch over the street, high enough for the beast and everything on it. Built like the gate to the Sunvale.
  archNear: {
    file: 'land/ruins/arch-near',
    w: 112,
    h: 336,
    at: foot(112, 336),
    fill: '#6c525c',
    note: 'Near pillar of the arch, stands before the beast: darker and rich in detail.',
  },
  archFar: {
    file: 'land/ruins/arch-far',
    w: 100,
    h: 320,
    at: foot(100, 320),
    fill: '#b5988d',
    note: 'Far pillar of the same arch, stands behind the beast: paler.',
  },
  archSpan: {
    file: 'land/ruins/arch-span',
    w: 168,
    h: 84,
    at: [84, 10],
    fill: '#8e7171',
    note: 'What is left of the span high above the beast, with ivy, nests and half a balcony.',
  },
});

export const landExtras = spec({
  valley: {
    file: 'land/valley',
    w: 640,
    h: 140,
    at: [0, 140],
    fill: '#f3e3b8',
    note: 'The goal on the horizon: a wide golden valley with a river, orchards and low sun, replaces the far range near the end.',
  },
  rime: {
    file: 'land/rime',
    w: 320,
    h: 46,
    at: [0, 14],
    fill: '#dfe5d8',
    note: 'Frozen ground: same shapes as the meadow path under snow and ice.',
  },
  frost: {
    file: 'land/frost',
    w: 192,
    h: 220,
    at: [192, 220],
    tags: { roll: 4 },
    fill: '#dcecf0',
    note: 'Front of the rolling frost: tall bank of icy fog with ragged dithered edge on the right, solid on the left, ice crystals along the ground.',
  },
  'cloud-0': {
    file: 'land/cloud-0',
    w: 176,
    h: 48,
    at: [0, 0],
    fill: '#fbeed2',
    note: 'Large cumulus from the style sample.',
  },
  'cloud-1': { file: 'land/cloud-1', w: 112, h: 34, at: [0, 0], fill: '#fbeed2', note: 'Medium cumulus.' },
  'cloud-2': { file: 'land/cloud-2', w: 96, h: 16, at: [0, 0], fill: '#fbeed2', note: 'Flat stretched cloud.' },
  'cloud-3': { file: 'land/cloud-3', w: 64, h: 12, at: [0, 0], fill: '#fbeed2', note: 'Small wisp.' },
  'tower-0': {
    file: 'land/tower-0',
    w: 340,
    h: 220,
    at: [170, 220],
    fill: '#fbeed2',
    note: 'Towering cloud mountain, lit gold from the right, cool shadow on the left, flat dark base. Many bulging heads.',
  },
  'tower-1': {
    file: 'land/tower-1',
    w: 260,
    h: 150,
    at: [130, 150],
    fill: '#fbeed2',
    note: 'Broader, lower bank of heaped clouds in the same light.',
  },
  moon: {
    file: 'land/moon',
    w: 132,
    h: 132,
    at: [66, 66],
    fill: '#b2d0c4',
    note: 'Huge pale moon in the daytime sky, only one or two steps lighter than the sky around it, faint seas, lit from the right.',
  },
  night: {
    file: 'land/night',
    w: 64,
    h: 640,
    at: [0, 640],
    fill: '#2c2a55',
    note: 'The sky at night, the same for all landscapes: indigo at the top, through violet to a trace of light at the horizon, y 600. No stars, the code scatters them. Tiles horizontally.',
  },
  'giant-0': {
    file: 'land/giant-0',
    w: 112,
    h: 88,
    at: foot(112, 88),
    tags: { walk: 6 },
    fill: '#8caab2',
    note: 'Another colossus far away on the horizon: a long-necked one with a town on its back, only a hazy silhouette in two or three pale tones. Slow heavy walk to the right.',
  },
  'giant-1': {
    file: 'land/giant-1',
    w: 96,
    h: 72,
    at: foot(96, 72),
    tags: { walk: 6 },
    fill: '#8caab2',
    note: 'A humped colossus with a high domed back and a trunk, no town, in the same haze and gait.',
  },
});

// -------------------------------------------------------------- effects

export const fx = spec({
  swallow: {
    file: 'fx/swallow',
    w: 10,
    h: 8,
    at: [5, 8],
    tags: { fly: 4, perch: 2 },
    fill: '#343a50',
    note: 'A swallow, 9 px wing to wing in flight and 5 px high when perched.',
  },
  flock: {
    file: 'fx/flock',
    w: 28,
    h: 14,
    at: [14, 7],
    tags: { fly: 4 },
    fill: '#545f78',
    note: 'Far flock of five to seven birds in a loose wedge, each only 2-4 px, wings beating out of step.',
  },
  butterfly: { file: 'fx/butterfly', w: 8, h: 8, at: [4, 4], tags: { fly: 2 }, fill: '#f7b733', note: 'Butterfly.' },
  hare: {
    file: 'fx/hare',
    w: 18,
    h: 14,
    at: [9, 14],
    tags: { sit: 2, hop: 4 },
    fill: '#93704f',
    note: 'Brown hare at the wayside, bolts when the beast comes near.',
  },
  pigeon: {
    file: 'fx/pigeon',
    w: 10,
    h: 8,
    at: [5, 8],
    tags: { sit: 2, fly: 4 },
    fill: '#7f8c9c',
    note: 'Grey pigeon, sits on cornices and takes off when it gets loud.',
  },
  cat: {
    file: 'fx/cat',
    w: 18,
    h: 14,
    at: [9, 14],
    tags: { sit: 2, hop: 4 },
    fill: '#545f78',
    note: 'Street cat, bolts when the beast comes near.',
  },
  leaf: { file: 'fx/leaf', w: 7, h: 7, at: [3, 3], tags: { turn: 4 }, fill: '#e39a54', note: 'Falling autumn leaf.' },
  firefly: {
    file: 'fx/firefly',
    w: 4,
    h: 4,
    at: [2, 2],
    tags: { fly: 2 },
    fill: '#cdd36e',
    note: 'A firefly, hardly more than a dot with wings. Its glow comes from the code.',
  },
  flake: {
    file: 'fx/flake',
    w: 5,
    h: 5,
    at: [2, 2],
    tags: { kind: 3 },
    fill: '#dfe5d8',
    note: 'Three snowflakes from a dot to a small star.',
  },
  puff: {
    file: 'fx/puff',
    w: 14,
    h: 14,
    at: [7, 7],
    tags: { dust: 4, smoke: 4 },
    fill: '#cdb591',
    note: 'Dust of a heavy step and chimney smoke, each growing and thinning out over four frames.',
  },
  heart: { file: 'fx/heart', w: 9, h: 9, at: [4, 4], tags: { rise: 2 }, fill: '#bd3f43', note: 'Little heart.' },
  note: {
    file: 'fx/note',
    w: 8,
    h: 9,
    at: [4, 4],
    tags: { kind: 2 },
    fill: '#f7b733',
    note: 'Musical notes from the drum tower.',
  },
  anger: {
    file: 'fx/anger',
    w: 14,
    h: 14,
    at: [7, 7],
    tags: { pulse: 2 },
    fill: '#bd3f43',
    note: 'Comic mark of anger.',
  },
  breath: {
    file: 'fx/breath',
    w: 20,
    h: 14,
    at: [0, 7],
    tags: { blow: 4 },
    fill: '#fff8e1',
    note: 'Snort from the nostrils, blows to the right.',
  },
  rag: {
    file: 'fx/rag',
    w: 10,
    h: 12,
    at: [5, 0],
    tags: { hang: 4 },
    fill: '#f7b733',
    note: 'The yellow rag at the door of a house where only the sick lie. Hangs from the middle of its upper edge.',
  },
  stool: {
    file: 'fx/stool',
    w: 10,
    h: 8,
    at: foot(10, 8),
    fill: '#93704f',
    note: 'Three-legged stool of whoever sits by a bed.',
  },
  blanket: {
    file: 'fx/blanket',
    w: 12,
    h: 6,
    at: foot(12, 6),
    fill: '#bd3f43',
    note: 'Striped blanket, neatly folded: carried by somebody who goes alone, and on the cairn of whoever did not get well.',
  },
  reach: {
    file: 'fx/reach',
    w: 18,
    h: 18,
    at: [14, 17],
    tags: { peg: 1, chalk: 1 },
    fill: '#fff8e1',
    note: 'Right end of the reach of kettle, nest and ballista while placing; mirror it for the left end. An arrow of chalk points at the end from inside. peg: a wooden peg with a red and white band, where the end lies on ground or road. chalk: a chalk bracket, where it lies in the air or on fur. The peg or bracket stands on the anchor.',
  },
});

// ------------------------------------------------------------ interface

const ICONS_GAME = [
  'wood',
  'stone',
  'food',
  'herbs',
  'satiety',
  'stamina',
  'health',
  'mood',
  'rest',
  'slow',
  'steady',
  'fast',
  'pause',
  'play',
  'play2',
  'play3',
  'horn',
  'feed',
  'scratch',
  'brace',
  'idle',
  'gatherer',
  'gardener',
  'cook',
  'keeper',
  'drummer',
  'scout',
  'people',
  'bed',
  'weight',
  'frost',
  'goal',
] as const;
const ICONS_MENU = [
  'build',
  'move',
  'demolish',
  'repair',
  'discard',
  'plus',
  'minus',
  'close',
  'check',
  'back',
  'menu',
  'save',
  'load',
  'export',
  'import',
  'trash',
  'settings',
  'help',
  'language',
  'zoom',
  'meadow',
  'highland',
  'steep',
  'length',
  'unknown',
  'fork',
  'warning',
  'info',
] as const;

/** What a way is like, and what the Frost does. */
const ICONS_WAY = ['road_flat', 'road_steep', 'way_long', 'way_short', 'frost_gains', 'frost_falls'] as const;

export const ui = spec({
  portrait: {
    file: 'ui/portrait',
    w: 48,
    h: 48,
    at: [24, 24],
    tags: { calm: 1, blink: 1, happy: 1, hungry: 1, tired: 1, hurt: 1, angry: 1, sleep: 1 },
    fill: '#c46d3c',
    note: 'Face of the beast in three-quarter view, fringe, horns cropped by the frame. The mood must read at a glance.',
  },
  logo: {
    file: 'ui/logo',
    w: 288,
    h: 88,
    at: [144, 44],
    fill: '#f0deb4',
    note: 'Title COLOSSUS in heavy carved letters, moss on top, a tiny town standing on the letters, fur fringe below.',
  },
  leaf: {
    file: 'ui/leaf',
    w: 24,
    h: 24,
    at: [12, 12],
    tags: { off: 1, on: 1 },
    fill: '#f7b733',
    note: 'Rating leaf, faded and golden.',
  },
  panel: {
    file: 'ui/panel',
    w: 48,
    h: 48,
    at: [0, 0],
    fill: '#3b2b36',
    note: 'Nine-slice, 12 px corners: dark carved wood frame with rope-bound corners, calm dark plum inside for text.',
  },
  cloth: {
    file: 'ui/cloth',
    w: 48,
    h: 48,
    at: [0, 0],
    fill: '#7a2439',
    note: 'Nine-slice, 12 px corners: woven cloth like the saddle blanket, patterned border, calm inside. For dialogs.',
  },
  clothLost: {
    file: 'ui/cloth-lost',
    w: 48,
    h: 48,
    at: [0, 0],
    fill: '#45232f',
    note: 'Nine-slice like ui/cloth for a journey that was lost: washed out, no gold, stitches missing, frayed edge, a patch at the lower left, the lower right corner torn off. Dark plum inside, for the same light words.',
  },
  button: {
    file: 'ui/button',
    w: 32,
    h: 24,
    at: [0, 0],
    tags: { normal: 1, hover: 1, pressed: 1, disabled: 1 },
    fill: '#93704f',
    note: 'Nine-slice, 8 px corners: wooden button. Pressed sits one pixel lower. Grain only in the outer 6 px left and right and under the upper edge, nothing where the words stand.',
  },
  card: {
    file: 'ui/card',
    w: 48,
    h: 48,
    at: [0, 0],
    tags: { normal: 1, hover: 1, selected: 1, disabled: 1 },
    fill: '#64473f',
    note: 'Nine-slice, 8 px corners: small leather card for a building.',
  },
  bar: {
    file: 'ui/bar',
    w: 32,
    h: 10,
    at: [0, 0],
    fill: '#231a2b',
    note: 'Nine-slice, 4 px corners: recessed groove for a value bar.',
  },
  barFill: {
    file: 'ui/bar-fill',
    w: 8,
    h: 6,
    at: [0, 0],
    tags: { good: 1, fair: 1, poor: 1, cold: 1 },
    fill: '#8fb14a',
    note: 'Woven thread that fills a bar, tiles horizontally: moss, gold, red, ice.',
  },
  band: {
    file: 'ui/band',
    w: 64,
    h: 28,
    at: [0, 0],
    tags: { left: 1, middle: 1, right: 1 },
    fill: '#7a2439',
    note: 'Woven belt that shows the way ahead: frayed ends, middle tiles horizontally, calm center line for markers.',
  },
  bandFrost: {
    file: 'ui/band-frost',
    w: 64,
    h: 28,
    at: [0, 0],
    tags: { cover: 1, edge: 1 },
    fill: '#aebabb',
    note: 'Frost creeping over the belt: tiling cover and ragged right edge.',
  },
  beltWeather: {
    file: 'ui/belt-weather',
    w: 64,
    h: 28,
    at: [0, 0],
    tags: { rain: 1, storm: 1, fog: 1, sandstorm: 1 },
    fill: '#545f78',
    note: 'Cloth over the belt where weather lies on the road, one pattern for each. Tiles horizontally, both ends are straight cuts.',
  },
  medal: {
    file: 'ui/medal',
    w: 22,
    h: 22,
    at: [11, 11],
    tags: { plain: 1, reach: 1, marked: 1, spent: 1 },
    fill: '#c2a06c',
    note: 'Round wooden token behind a site icon on the belt.',
  },
  walker: {
    file: 'ui/walker',
    w: 32,
    h: 22,
    at: [16, 22],
    tags: { walk: 4 },
    fill: '#c46d3c',
    note: 'Tiny woven beast that walks along the belt.',
  },
  scale: {
    file: 'ui/scale',
    w: 96,
    h: 24,
    at: [48, 12],
    fill: '#c2a06c',
    note: 'Balance gauge: carved beam with zones, moss in the middle, gold beside it, red at both ends. Empty groove for the pointer.',
  },
  scalePin: {
    file: 'ui/scale-pin',
    w: 12,
    h: 16,
    at: [6, 8],
    fill: '#fff8e1',
    note: 'Pointer of the balance gauge: a horn bead.',
  },
  edge: {
    file: 'ui/edge',
    w: 44,
    h: 22,
    at: [0, 11],
    tags: { calm: 1, alarm: 2 },
    fill: '#93704f',
    note: 'Small board at the edge of the screen for foes outside the picture, cut to a point on the left with a carved arrow; mirror it for the right. Dark recess of 14x14 from (11, 3) for a picture of 12x12 at (12, 4), a 16x16 icon fits at (10, 2); number in the free wood from x 26 to 38. alarm: painted red with gold, blinks. Mirror only the board, not picture and number.',
  },
  cursor: {
    file: 'ui/cursor',
    w: 16,
    h: 16,
    at: [1, 1],
    tags: { point: 1, grab: 1, no: 1 },
    fill: '#fff8e1',
    note: 'Mouse pointer: horn tip, open hand, crossed out.',
  },
});

/**
 * The Red Way: how beast, town and sky look once the player lives off the
 * beast's blood. Chosen by the red stage of the game, 1 to 3.
 */
export const red = spec({
  head: {
    file: 'red/head',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { calm: 1, blink: 1, happy: 1, tired: 1, sleep: 1, angry: 1, chew: 4, call: 2, devour: 4 },
    fill: '#7a2439',
    note: 'The same head as beast/head, same position and size, from stage 2 on: glowing red eye, gaunt, darker matted fringe, scars, one horn tip broken, bared teeth, blood on the muzzle. Still recognizably the animal the player knew. devour: snaps something up from the ground.',
  },
  neck: {
    file: 'red/neck',
    w: 104,
    h: 112,
    at: [28, 52],
    fill: '#7a2439',
    note: 'beast/neck for the Red Way, same size and position, to go with red/head: darker matted mane.',
  },
  ear: {
    file: 'red/ear',
    w: 36,
    h: 24,
    at: [31, 8],
    fill: '#7a2439',
    note: 'beast/ear for the Red Way, same size and position.',
  },
  wound: {
    file: 'red/wound',
    w: 40,
    h: 48,
    at: [20, 8],
    tags: { fresh: 4, scar: 2 },
    fill: '#bd3f43',
    note: 'A cut in the long fur of the flank. fresh: open, blood runs down the locks and drips, loops. scar: closed with coarse stitches, then a bald pale seam.',
  },
  fringe: {
    file: 'red/fringe',
    w: 376,
    h: 56,
    at: [0, 0],
    fill: '#7a2439',
    note: 'Overlay exactly on beast/fringe: only the blood-matted, dripping tips of the belly locks, transparent elsewhere.',
  },
  marks: {
    file: 'red/marks',
    w: 376,
    h: 136,
    at: [188, 24],
    fill: '#7a2439',
    note: 'Overlay exactly on beast/torso: painted signs of the people in blood, handprints, spirals, a row of tally strokes, sparse and well placed. Transparent elsewhere.',
  },
  blanket: {
    file: 'red/blanket',
    w: 72,
    h: 80,
    at: [36, 4],
    fill: '#231a2b',
    note: 'The saddle blanket of the Red Way: black and blood red, frayed, bone beads and a row of small skulls instead of tassels.',
  },
  totem: {
    file: 'red/totem',
    w: 16,
    h: 40,
    at: foot(16, 40),
    tags: { kind: 3 },
    fill: '#dfe5d8',
    note: 'Three poles that appear between the buildings: skull with ribbons, bundle of ribs, spiked ring with a rag.',
  },
  bunting: {
    file: 'red/bunting',
    w: 48,
    h: 12,
    at: [0, 0],
    fill: '#231a2b',
    note: 'Like city/bunting, but torn black and red rags with small bones.',
  },
  hound: {
    file: 'red/hound',
    w: 32,
    h: 22,
    at: foot(32, 22),
    tags: { run: 6, leap: 2, bite: 3, flee: 2, crushed: 4 },
    fill: '#aebabb',
    note: "Pale Hound: lean, ice-white wolfhound with a spiky frozen mane and blue glowing eyes, taller at the shoulder than a person's hip, facing right. crushed: flattened by a giant hoof, a burst of blood and ice, then a red smear.",
  },
  crow: {
    file: 'red/crow',
    w: 12,
    h: 9,
    at: [6, 9],
    tags: { fly: 4, perch: 2 },
    fill: '#231a2b',
    note: 'Ragged black crow, a little larger than fx/swallow.',
  },
  splash: {
    file: 'red/splash',
    w: 24,
    h: 18,
    at: [12, 18],
    tags: { burst: 5 },
    fill: '#bd3f43',
    note: 'Splash of blood upwards from the ground, falls back.',
  },
  pool: {
    file: 'red/pool',
    w: 28,
    h: 7,
    at: [14, 4],
    tags: { kind: 4 },
    fill: '#7a2439',
    note: 'Blood on the path: single drops, small pool, smear, large pool. Lies flat on the ground.',
  },
  ember: {
    file: 'red/ember',
    w: 5,
    h: 5,
    at: [2, 2],
    tags: { kind: 3 },
    fill: '#e8785a',
    note: 'Glowing ash flakes that rise.',
  },
  dome: {
    file: 'red/dome',
    w: 64,
    h: 640,
    at: [0, 640],
    fill: '#7a2439',
    note: 'The sky of the Red Way: near black at the top, through dark plum and dried blood to a burning red horizon at y 600. Tiles horizontally.',
  },
  moon: {
    file: 'red/moon',
    w: 132,
    h: 132,
    at: [66, 66],
    fill: '#bd3f43',
    note: 'The same huge moon as land/moon, blood red.',
  },
  portrait: {
    file: 'red/portrait',
    w: 48,
    h: 48,
    at: [24, 24],
    tags: { calm: 1, blink: 1, happy: 1, hungry: 1, tired: 1, hurt: 1, angry: 1, sleep: 1 },
    fill: '#7a2439',
    note: 'ui/portrait for the Red Way, same tags: red eyes, matted fur, blood at the mouth, dark red background.',
  },
});

/** Free hands and devoted people from stage 2 on: red hoods, blackened faces. Same frames as the other outfits. */
export const zealots = Object.fromEntries(
  Array.from({ length: LOOKS }, (_, look) => [
    `zealot-${look}`,
    {
      file: `people/zealot-${look}`,
      w: 16,
      h: 16,
      at: foot(16, 16),
      tags: PERSON_TAGS,
      fill: '#bd3f43',
      note: 'Resident in a tattered blood-red hooded robe with a bone necklace, curved knife for work.',
    },
  ]),
) as Record<`zealot-${number}`, SpriteSpec>;

const ICONS_RED = [
  'altar',
  'bleed',
  'goad',
  'offer',
  'stomp',
  'red',
  'hound',
  'calm',
  'warmth',
  'flesh',
  'wound',
  'skull',
] as const;

// ------------------------------------------------------- war and death

/** Attackers. All face right; the ones that stand on something have their feet on the bottom row. */
export const foes = spec({
  'reaver-0': {
    file: 'foes/reaver-0',
    w: 20,
    h: 18,
    at: foot(20, 18),
    tags: { run: 4, throw: 3, climb: 2, fight: 4, torch: 3, fall: 2, die: 4, dead: 1, cheer: 2 },
    fill: '#545f78',
    note: 'Reaver of the Marrow Clan, bone hunters who live off giants: person-sized (15 px), hunched, bone mask, dark furs, axe. throw: swings a grappling hook. torch: hurls fire.',
  },
  'reaver-1': {
    file: 'foes/reaver-1',
    w: 20,
    h: 18,
    at: foot(20, 18),
    tags: { run: 4, throw: 3, climb: 2, fight: 4, torch: 3, fall: 2, die: 4, dead: 1, cheer: 2 },
    fill: '#545f78',
    note: 'Second look: antlered skull helmet, two knives, red war paint.',
  },
  archer: {
    file: 'foes/archer',
    w: 20,
    h: 18,
    at: foot(20, 18),
    tags: { run: 4, shoot: 4, fall: 2, die: 4, dead: 1 },
    fill: '#545f78',
    note: 'Reaver with a long horn bow and a bone quiver, shoots steeply upwards.',
  },
  butcher: {
    file: 'foes/butcher',
    w: 40,
    h: 36,
    at: foot(40, 36),
    tags: { walk: 4, hew: 5, hurt: 1, die: 5, dead: 1 },
    fill: '#7a2439',
    note: 'Giant of a man, twice as tall as a person, apron of hide full of blood, iron mask, cleaver as long as himself. hew: a slow two-handed blow with weight.',
  },
  cart: {
    file: 'foes/cart',
    w: 88,
    h: 52,
    at: foot(88, 52),
    tags: { roll: 4, shoot: 4, wreck: 3 },
    fill: '#64473f',
    note: 'War cart: two shaggy boars pull a cart of beams, bones and hides with a harpoon thrower and two reavers on it.',
  },
  crow: {
    file: 'foes/crow',
    w: 18,
    h: 14,
    at: [9, 7],
    tags: { fly: 4, dive: 2, peck: 2, die: 3 },
    fill: '#231a2b',
    note: "Gore crow: as large as a person's torso, ragged, red eye and beak.",
  },
  troll: {
    file: 'foes/troll',
    w: 72,
    h: 80,
    at: foot(72, 80),
    tags: { idle: 2, lift: 3, throw: 3, hurt: 1, eat: 2, die: 5, dead: 1 },
    fill: '#7f8c9c',
    note: 'Crag troll, half man, half rock, moss and heather on the shoulders, small angry eyes. Reaches the belly of the beast. lift and throw: a boulder.',
  },
  'hushed-0': {
    file: 'foes/hushed-0',
    w: 20,
    h: 18,
    at: foot(20, 18),
    tags: { rise: 3, walk: 4, climb: 2, listen: 4, strike: 4, cover: 1, fall: 2, die: 4, dead: 1 },
    fill: '#dfe5d8',
    note: 'One of the Hushed: person-sized (15 px), long grey-white nightgown, pale, eyes grown over, hair down to the hips. Walks slowly with both hands out. listen: the head tilts to one side. cover: both hands over the ears.',
  },
  'hushed-1': {
    file: 'foes/hushed-1',
    w: 20,
    h: 18,
    at: foot(20, 18),
    tags: { rise: 3, walk: 4, climb: 2, listen: 4, strike: 4, cover: 1, fall: 2, die: 4, dead: 1 },
    fill: '#dfe5d8',
    note: 'Second look: nightcap, and a candlestick for a club.',
  },
  ringer: {
    file: 'foes/ringer',
    w: 84,
    h: 104,
    at: foot(84, 104),
    tags: { sleep: 2, wake: 3, ring: 4, sit: 3, hurt: 1, die: 5, dead: 1 },
    fill: '#4c7259',
    note: 'The last night watchman, as high as a house: coat of roof tiles and moss, a huge bronze bell on the shoulders, a lantern on a pole. sleep: standing, chin on the chest. ring: swings the whole upper body, the bell sounds in frame 2. sit: sits down, tired and content.',
  },
  wyrm: {
    file: 'foes/wyrm',
    w: 200,
    h: 220,
    at: [90, 220],
    tags: { burst: 5, sway: 4, rear: 3, strike: 4, hurt: 2, dive: 4, die: 6 },
    fill: '#6e3334',
    note: 'Carrion Wyrm, the great enemy: a worm as thick as a leg of the beast bursts from the ground, segmented, pale and rotting, ring mouth full of teeth, old weapons and rib cages stuck in its flesh. Faces left, toward the beast. rear: draws back, the moment to hit it. strike: lunges to the left edge.',
  },
  wyrmDuel: {
    file: 'foes/wyrm-duel',
    w: 270,
    h: 220,
    at: [160, 220],
    tags: { sway: 4, rear: 3, strike: 4, hurt: 2 },
    fill: '#6e3334',
    note: 'The wyrm in the duel, without the torn earth and with room to lunge: same size and place as foes/wyrm, 70 px wider on the left. The body travels, the hole stays.',
  },
  wyrmHole: {
    file: 'foes/wyrm-hole',
    w: 200,
    h: 48,
    at: [90, 48],
    tags: { rear: 1, front: 1 },
    fill: '#4a343a',
    note: 'The crater the wyrm stands in, half behind and half before its body. Stays where it burst out.',
  },
  boulder: {
    file: 'foes/boulder',
    w: 14,
    h: 14,
    at: [7, 7],
    tags: { turn: 4 },
    fill: '#7f8c9c',
    note: 'Thrown boulder, turning.',
  },
  arrow: {
    file: 'foes/arrow',
    w: 12,
    h: 5,
    at: [6, 2],
    fill: '#c2a06c',
    note: 'Arrow flying to the right; the game turns it.',
  },
  bolt: { file: 'foes/bolt', w: 20, h: 7, at: [10, 3], fill: '#93704f', note: 'Heavy ballista bolt.' },
  harpoon: {
    file: 'foes/harpoon',
    w: 24,
    h: 9,
    at: [12, 4],
    fill: '#545f78',
    note: 'Barbed harpoon head with a ring for the chain.',
  },
  chain: { file: 'foes/chain', w: 8, h: 5, at: [0, 2], fill: '#7f8c9c', note: 'Chain, tiles every 8 px.' },
  hook: {
    file: 'foes/hook',
    w: 9,
    h: 9,
    at: [4, 1],
    fill: '#7f8c9c',
    note: 'Grappling hook; the game draws the rope.',
  },
  torch: {
    file: 'foes/torch',
    w: 9,
    h: 9,
    at: [4, 4],
    tags: { turn: 4 },
    fill: '#f7b733',
    note: 'Thrown torch, turning.',
  },
  loot: {
    file: 'foes/loot',
    w: 18,
    h: 13,
    at: foot(18, 13),
    tags: { kind: 3 },
    fill: '#c2a06c',
    note: 'Loot on the path: sack, bundle of furs and bones, chest.',
  },
});

/** Fighting, wounds and death for every outfit, same figure as in people/<outfit>-<look>. */
export const WOE_TAGS = { fight: 4, limp: 4, down: 2, die: 4, dead: 1, mourn: 2, bear: 4 } as const;
export const FIGHTERS = ['guard', 'bowman'] as const;

export const fighters = Object.fromEntries(
  FIGHTERS.flatMap((outfit) =>
    Array.from({ length: LOOKS }, (_, look) => [
      `${outfit}-${look}`,
      {
        file: `people/${outfit}-${look}`,
        w: 16,
        h: 16,
        at: foot(16, 16),
        tags: PERSON_TAGS,
        fill: '#7f8c9c',
        note:
          outfit === 'guard'
            ? 'Resident as a guard: leather cap, padded coat in teal, round shield, spear for work.'
            : 'Resident as an archer: brown hood, quiver, bow; work is drawing and loosing the bow upwards.',
      },
    ]),
  ),
) as Record<`${(typeof FIGHTERS)[number]}-${number}`, SpriteSpec>;

/** What everybody wears every day, by `<trade>-<look>`. */
export const clothes: Readonly<Record<string, SpriteSpec>> = { ...people, ...fighters, ...zealots };

export const woe = Object.fromEntries(
  [...OUTFITS, ...FIGHTERS, 'zealot' as const].flatMap((outfit) =>
    Array.from({ length: LOOKS }, (_, look) => [
      `${outfit}-${look}`,
      {
        file: `people/${outfit}-${look}-woe`,
        w: 20,
        h: 16,
        at: foot(20, 16),
        tags: WOE_TAGS,
        fill: '#bd3f43',
        note: 'fight: strikes with the tool or weapon of the trade. limp: walks wounded, holds the side, blood on the cloth. down: lies propped up, breathing hard. die: sinks to the knees and falls. dead: lies in a small pool. mourn: kneels, head bowed. bear: walks with a shrouded body in both arms.',
      },
    ]),
  ),
) as Record<string, SpriteSpec>;

export const war = spec({
  guardhouse: {
    file: 'city/guardhouse',
    w: 48,
    h: 48,
    at: foot(48, 48),
    tags: { idle: 2 },
    fill: '#545f78',
    note: 'Guardhouse: squat log house with a palisade of sharpened stakes, shields and spears on the wall, a brazier, a teal banner that moves.',
  },
  nest: {
    file: 'city/nest',
    w: 32,
    h: 48,
    at: foot(32, 48),
    tags: { idle: 2 },
    fill: '#93704f',
    note: "Archers' nest: high wicker basket on stilts with hides against arrows, room for two archers at y 20. Archers are drawn by the code.",
  },
  ballista: {
    file: 'city/ballista',
    w: 48,
    h: 40,
    at: foot(48, 40),
    tags: { ready: 1, aim: 2, shoot: 3, load: 4 },
    fill: '#64473f',
    note: 'Heavy ballista of beams and sinew on a turntable, bolts in a rack.',
  },
  kettle: {
    file: 'city/kettle',
    w: 32,
    h: 40,
    at: foot(32, 40),
    tags: { boil: 4, pour: 5 },
    fill: '#343a50',
    note: 'Pitch kettle: black cauldron on a tilting frame over embers, a spout over the flank. pour: burning pitch runs out to the front.',
  },
  flames: {
    file: 'war/flames',
    w: 32,
    h: 36,
    at: foot(32, 36),
    tags: { small: 4, big: 6 },
    fill: '#f7b733',
    note: 'Fire on a building, stands on the bottom edge, transparent around it.',
  },
  roadfire: {
    file: 'war/roadfire',
    w: 64,
    h: 80,
    at: foot(64, 80),
    tags: { light: 3, burn: 6, die: 4, light_end: 3, burn_end: 6, die_end: 4 },
    fill: '#f7b733',
    note: 'The road behind us on fire: a wall of flames as high as the hind legs, over a low pile of logs and branches on the walking line. light: runs along the wood and leaps up. burn: tall ragged tongues with dark tips, white-hot at the foot, loops. die: tongues sink, plumes of black smoke, embers in the wood. Tiles in width as long as neighbours show the same picture; two rows, the rear one half a tile further and in another picture, hide the repetition. The _end pieces close the wall on the right, picture for picture the same as the tile at their left edge; mirrored they close it on the left.',
  },
  burnt: {
    file: 'war/burnt',
    w: 32,
    h: 24,
    at: [16, 12],
    tags: { kind: 2 },
    fill: '#231a2b',
    note: 'Overlay of soot and holes with glowing edges for burnt buildings.',
  },
  pitch: {
    file: 'war/pitch',
    w: 12,
    h: 24,
    at: [6, 0],
    tags: { fall: 4 },
    fill: '#f7b733',
    note: 'Burning pitch falling down the flank, tiles vertically.',
  },
  shroud: {
    file: 'war/shroud',
    w: 18,
    h: 8,
    at: foot(18, 8),
    fill: '#f0deb4',
    note: 'Body wrapped in cream cloth and tied with cord.',
  },
  cairn: {
    file: 'war/cairn',
    w: 24,
    h: 24,
    at: foot(24, 24),
    tags: { kind: 3 },
    fill: '#7f8c9c',
    note: 'Grave by the wayside: small pile of stones with a lantern; with a wreath; with a wooden marker and a scarf.',
  },
  headFight: {
    file: 'beast/head-fight',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { toss: 5, roar: 4, bite: 4, hurt: 2 },
    fill: '#c46d3c',
    note: 'The head of beast/head in battle, same position and size. toss: dips low, horns forward, flings up. roar: mouth wide open, hair flying. bite: snaps forward. hurt: winces, eye shut.',
  },
  headFightRed: {
    file: 'red/head-fight',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { toss: 5, roar: 4, bite: 4, hurt: 2 },
    fill: '#7a2439',
    note: 'The same frames for the beast of the Red Way, see red/head.',
  },
  devour: {
    file: 'beast/devour',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { lift: 2, bite: 2, after: 2 },
    fill: '#c46d3c',
    note: 'The head of beast/head taking a life, same position and size. lift: head up, a townsman sits in the open jaws, arms against the teeth, legs kicking; the two frames can loop. bite: snaps down, two legs stick out in front, blood; then shut, a boot falls. after: chews once with a sleeve between the lips, then the calm face with blood on the snout, one eye on us.',
  },
  devourRed: {
    file: 'red/devour',
    w: 128,
    h: 112,
    at: [30, 56],
    tags: { lift: 2, bite: 2, after: 2 },
    fill: '#7a2439',
    note: 'The same frames for the beast of the Red Way, see red/head. At the end the slit red eye stands wide open.',
  },
});

/** Picture of every kind of building in the simulation, wherever its art belongs. */
export const buildingArt = {
  ...buildings,
  guardhouse: war.guardhouse,
  nest: war.nest,
  ballista: war.ballista,
  kettle: war.kettle,
} as const;

/**
 * Buildings that have been improved. Canvas, anchor and tags are those of the
 * first picture, and smoke, hooks, lantern and birds find their places on both,
 * see world/life/building-points.ts.
 */
export const improvedArt = spec({
  tent: {
    ...buildings.tent,
    file: 'city/tent-2',
    note: 'Cabin: planks, a thatched roof and a lit window. The cloth of the tent has become an awning, the pennant still flutters.',
  },
  house: {
    ...buildings.house,
    file: 'city/house-2',
    note: 'Longhouse: a dormer with a row of lit windows, a second door in red, horns at both ends of the ridge.',
  },
  lift: {
    ...buildings.lift,
    file: 'city/lift-2',
    note: 'Windlass: a heavy toothed wheel with a pawl, a second rope with a counterweight on the left.',
  },
  garden: {
    ...buildings.garden,
    file: 'city/garden-2',
    note: 'Covered Garden: a wooden frame with panes over both beds, the scarecrow between them.',
  },
  deck: {
    ...buildings.deck,
    file: 'city/deck-2',
    note: 'Braced Deck: braces in both corners, iron bands around the posts, a rail of wood instead of rope.',
  },
  lodge: {
    ...buildings.lodge,
    file: 'city/lodge-2',
    note: 'Infirmary: a bandage around the head of the wooden beast, jars under the eaves, a white cloth with a green heart over the door, a crutch.',
  },
});

/** The picture of a building in this grade, 0 or 1. */
export const artOf = (kind: keyof typeof buildingArt, grade: number): SpriteSpec =>
  grade > 0 && kind in improvedArt ? improvedArt[kind as keyof typeof improvedArt] : buildingArt[kind];

// ----------------------------------------------------------- encounters

/** Order of `Encounter` in the simulation. */
export const ENCOUNTERS = [
  'dead_giant',
  'gallows',
  'toll',
  'plague_cart',
  'well',
  'surgeon',
  'spears',
  'stag',
  'deserters',
  'burning_village',
  'bone_shrine',
  'calf',
  'frozen_choir',
  'smith',
  'dream',
  'great_horn',
  'indoor_voices',
  'book_like_ours',
  'bell_rope',
  'stable',
  'weighing_house',
  'lazar_house',
] as const;

/** One painted scene per encounter for its card, opaque, shown at 2x. */
export const scenes = Object.fromEntries(
  ENCOUNTERS.map((id) => [
    id,
    {
      file: `tales/${id.replaceAll('_', '-')}`,
      w: 192,
      h: 108,
      at: [0, 0] as const,
      fill: '#3b2b36',
      note: `Scene for the encounter "${id}" in docs/gefahren.md.`,
    },
  ]),
) as Record<(typeof ENCOUNTERS)[number], SpriteSpec>;

/** What stands by the wayside, seen in the world. Encounters without an own picture use the marker. */
export const wayside = spec({
  marker: {
    file: 'wayside/marker',
    w: 28,
    h: 52,
    at: foot(28, 52),
    tags: { wave: 4 },
    fill: '#7a2439',
    note: 'Crooked pole with a raven banner and small bones: here something waits.',
  },
  deadGiant: {
    file: 'wayside/dead-giant',
    w: 300,
    h: 170,
    at: foot(300, 170),
    fill: '#6e3334',
    note: 'A colossus like ours that died years ago, sunk to the ground: ribs through the hide, horns, moss, the ruins of a town on its back, crows.',
  },
  gallows: {
    file: 'wayside/gallows',
    w: 80,
    h: 104,
    at: foot(80, 104),
    tags: { sway: 4 },
    fill: '#3b2b36',
    note: 'Dead tree with hanged people who turn slowly.',
  },
  plagueCart: {
    file: 'wayside/plague-cart',
    w: 64,
    h: 44,
    at: foot(64, 44),
    fill: '#64473f',
    note: 'Abandoned cart with covered dead and crates of bottles, flies.',
  },
  burningVillage: {
    file: 'wayside/burning-village',
    w: 180,
    h: 96,
    at: foot(180, 96),
    tags: { burn: 4 },
    fill: '#e8785a',
    note: 'Three huts in flames, a broken fence, a fallen banner.',
  },
  calf: {
    file: 'wayside/calf',
    w: 120,
    h: 92,
    at: foot(120, 92),
    tags: { stand: 2, walk: 6, eat: 2 },
    fill: '#c46d3c',
    note: 'Calf of a colossus, as high as the knee and belly of ours: too long legs, stub horns, fluffy, huge eyes.',
  },
  spears: {
    file: 'wayside/spears',
    w: 130,
    h: 60,
    at: foot(130, 60),
    fill: '#545f78',
    note: 'Old battlefield: a forest of spears, torn banners, skeletons in the grass.',
  },
  shrine: {
    file: 'wayside/shrine',
    w: 60,
    h: 76,
    at: foot(60, 76),
    tags: { glow: 4 },
    fill: '#dfe5d8',
    note: 'Shrine of bones and skulls with a bowl that glows red.',
  },
  stag: {
    file: 'wayside/stag',
    w: 84,
    h: 76,
    at: foot(84, 76),
    tags: { stand: 2, bound: 4 },
    fill: '#fff8e1',
    note: 'The white stag of the scene tales/stag: snow white, enormous antlers, stands and looks at us, then leaps away.',
  },
  well: {
    file: 'wayside/well',
    w: 52,
    h: 48,
    at: foot(52, 48),
    fill: '#545f78',
    note: "Old stone well with a broken roof and a frayed rope, a child's shoe beside it.",
  },
  forge: {
    file: 'wayside/forge',
    w: 84,
    h: 64,
    at: foot(84, 64),
    tags: { glow: 4 },
    fill: '#e8785a',
    note: 'Open-air forge on a low hill: anvil, bellows, fire, a broad woman with a hammer, blades stuck in the grass.',
  },
  surgeon: {
    file: 'wayside/surgeon',
    w: 64,
    h: 52,
    at: foot(64, 52),
    tags: { idle: 2 },
    fill: '#f0deb4',
    note: 'Small clean tent with a red cross of thread, an old woman with bandaged eyes on a stool, knives laid out on a cloth.',
  },
  choir: {
    file: 'wayside/choir',
    w: 96,
    h: 56,
    at: foot(96, 56),
    fill: '#aebabb',
    note: 'Half circle of singers frozen in ice, mouths open, one candle still burning.',
  },
  greatHorn: {
    file: 'wayside/great-horn',
    w: 130,
    h: 96,
    at: foot(130, 96),
    fill: '#f0deb4',
    note: 'Horn of a dead king among giants, half buried, large enough to walk into, carved and mossy.',
  },
  toll: {
    file: 'wayside/toll',
    w: 116,
    h: 76,
    at: foot(116, 76),
    tags: { burn: 4 },
    fill: '#343a50',
    note: 'The Marrow Clan bars the road, see tales/toll. The speaker sits on a boar, faces us from ahead (left), horned skull, fur collar, great axe. In his hand the scales, perfectly level: a loaf and a small carved man. Behind him what others have paid. A torch on each side, flames at (6, 14) and (110, 20). Room for reavers left and right of it.',
  },
  deserters: {
    file: 'wayside/deserters',
    w: 92,
    h: 46,
    at: foot(92, 46),
    tags: { beg: 2 },
    fill: '#dfe5d8',
    note: 'Four Reavers kneel in the snow without their masks, see tales/deserters: one with his forehead on the ground, an old one, the thinnest with open coat and raised hands, a boy who looks away. Masks and an axe lie in front of them, a white rag on a spear, a coil of rope. All four are in the picture, it needs no cast.',
  },
  dream: {
    file: 'wayside/dream',
    w: 144,
    h: 62,
    at: foot(144, 62),
    tags: { glow: 4 },
    fill: '#1f4b60',
    note: 'Two moons, see tales/dream: two mossy standing stones, on the left one a red moon, on the right one a pale moon, both glow. Between them a pond, shaped like the eye of the beast, in which it is night by day: two moons, and a herd walks there with a very small one in the middle. The field around it is empty. Moons at (16, 32) and (128, 22).',
  },
  curtainHouse: {
    file: 'wayside/curtain-house',
    w: 96,
    h: 104,
    at: foot(96, 104),
    tags: { sway: 4 },
    fill: '#e8785a',
    note: 'Archway with a curtain of a hundred patches, warm light behind it and small feet below, see tales/indoor-voices.',
  },
  bookHall: {
    file: 'wayside/book-hall',
    w: 92,
    h: 96,
    at: foot(92, 96),
    fill: '#aebabb',
    note: 'Portal of a town hall without a roof. On a desk lies a book as thick as a doorstep, a pen beside it.',
  },
  bellRope: {
    file: 'wayside/bell-rope',
    w: 72,
    h: 176,
    at: foot(72, 176),
    tags: { sway: 4 },
    fill: '#7f8c9c',
    note: 'Wall of a bell tower. A dark rope hangs down, beside it painted signs and the prints of children’s hands.',
  },
  stable: {
    file: 'wayside/stable',
    w: 260,
    h: 180,
    at: foot(260, 180),
    fill: '#93704f',
    note: 'A gate as high as a hill, behind it straw and a hollow of exactly the right size. Above the trough a weathered name in huge letters.',
  },
  weighingHouse: {
    file: 'wayside/weighing-house',
    w: 92,
    h: 84,
    at: foot(92, 84),
    tags: { tip: 4 },
    fill: '#4c7259',
    note: 'A merchant behind scales as high as a man, in a house without a roof. The weights are heads of statues.',
  },
  lazarHouse: {
    file: 'wayside/lazar-house',
    w: 160,
    h: 84,
    at: foot(160, 84),
    tags: { glow: 2 },
    fill: '#aebabb',
    note: 'Low thatched house, candles in all windows, a yellow rag over the door. A knitted blanket runs out of it to a bed in the open, in which a hen broods.',
  },
});

/** On sheets of their own, so that nobody has to draw into the old ones. The rest is drawn ahead for the lands to come. */
const ICONS_LANDS = [
  'ruins',
  'stir',
  'morning',
  'day',
  'evening',
  'night',
  'rain',
  'storm',
  'fog',
  'sandstorm',
  'desert',
  'heat',
  'fungal',
  'bloom',
  'sea',
  'draft',
] as const;
const ICONS_FOES = ['hushed', 'ringer', 'dry'] as const;
const ICONS_ILL = ['ill'] as const;

const ICONS_WAR = [
  'guardhouse',
  'nest',
  'ballista',
  'kettle',
  'guard',
  'bowman',
  'arms',
  'stomp',
  'toss',
  'roar',
  'shake',
  'fire',
  'wounded',
  'grave',
  'hound',
  'reaver',
  'archer',
  'butcher',
  'cart',
  'crow',
  'troll',
  'wyrm',
  'blade',
  'odds',
  'tale',
  'book',
  'loot',
  'people_plus',
  'people_minus',
  'spirit',
  'burn_road',
] as const;

export const uiWar = spec({
  bandDanger: {
    file: 'ui/band-danger',
    w: 16,
    h: 28,
    at: [8, 28],
    tags: { wave: 4 },
    fill: '#bd3f43',
    note: 'Blood-red pennant that stands on the woven belt where an attack is coming.',
  },
});

const iconSheet = <Name extends string>(file: string, names: readonly Name[], fill: string, note: string) => ({
  file,
  w: 16,
  h: 16,
  at: [8, 8] as const,
  tags: Object.fromEntries(names.map((name) => [name, 1])) as Readonly<Record<Name, 1>>,
  fill,
  note,
});

/**
 * All sheets of icons: one frame per icon, 16x16, one color family per icon,
 * ink outline. A new sheet is one more entry here. Interface and world look up
 * their icons by name, and the first sheet that has it counts.
 */
export const iconSheets = spec({
  game: iconSheet(
    'ui/icons-game',
    ICONS_GAME,
    '#f0deb4',
    'Goods, beast values, pace (sleeping beast, one, two, three hoof prints), speed, actions, jobs, facts.',
  ),
  menu: iconSheet('ui/icons-menu', ICONS_MENU, '#f0deb4', 'Tools, menu entries, landscapes.'),
  way: iconSheet(
    'ui/icons-way',
    ICONS_WAY,
    '#f0deb4',
    'The two ways of a fork: flat road with a green arrow, wedge with a red one, winding and straight path to a flag. The lead of the Frost: snowflake with a red arrow to the right (gains on us) or a green one to the left (falls back).',
  ),
  red: iconSheet(
    'ui/icons-red',
    ICONS_RED,
    '#bd3f43',
    'Icons of the Red Way in the style of icons-game: altar, knife with a drop, spiked goad, kneeling figure under a blade, hoof coming down, red eye, hound head, beast at peace, flame before ice, haunch of meat, cut, skull.',
  ),
  war: iconSheet(
    'ui/icons-war',
    ICONS_WAR,
    '#bd3f43',
    "Icons for defense, the beast's blows, enemies and encounters, in the style of icons-game. burn_road: a torch over a burning road.",
  ),
  lands: iconSheet(
    'ui/icons-lands',
    ICONS_LANDS,
    '#cdd36e',
    'Landscapes and their numbers, hours of the day, weather. ruins: an arch with a dome. stir: an ear.',
  ),
  foes: iconSheet(
    'ui/icons-foes',
    ICONS_FOES,
    '#dfe5d8',
    'Foes of single landscapes. hushed: a pale face without eyes, a finger on the lips. ringer: a bell with two tired eyes below it.',
  ),
  ill: iconSheet('ui/icons-ill', ICONS_ILL, '#7f8c9c', 'The Gray Fever: a grey face that coughs into a cloth.'),
});

type Sheets = typeof iconSheets;
export type IconName = { [Sheet in keyof Sheets]: keyof Sheets[Sheet]['tags'] }[keyof Sheets];

/** The sheet on which an icon is drawn. */
export const sheetOf = (name: IconName): SpriteSpec =>
  Object.values<SpriteSpec>(iconSheets).find(({ tags }) => name in tags!)!;

/** Everything, for the loader and for tests. */
export const ALL_SPRITES: readonly SpriteSpec[] = [
  beast,
  buildings,
  improvedArt,
  city,
  people,
  peopleExtras,
  sites,
  meadow,
  highland,
  ruins,
  street,
  landExtras,
  fx,
  ui,
  red,
  zealots,
  foes,
  fighters,
  woe,
  war,
  scenes,
  wayside,
  uiWar,
  iconSheets,
].flatMap((group) => Object.values(group as Record<string, SpriteSpec>));
