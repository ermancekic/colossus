/**
 * Every sound of the game as it is ordered from Codex, see docs/ton.md. The
 * name is the one the game uses, the text says what is to be heard.
 *
 * A second try gets `again`: another number is another recording.
 */

export interface Order {
  /** Becomes web/public/sound/<name>.mp3 */
  readonly name: string;
  /**
   * How it is cut: several takes of one sound, a single one, air that goes on
   * without an end, a piece of music, or a piece that goes round in circles.
   */
  readonly kind: 'takes' | 'one' | 'air' | 'music' | 'round';
  /** Keeps both sides apart. What has a place in the picture needs only one. */
  readonly wide?: boolean;
  /** Beats a minute, for whatever goes round. */
  readonly tempo?: number;
  /** What is made louder or quieter in it: a range of pitch around so many hertz, and decibels. */
  readonly tone?: readonly Tone[];
  /** Seconds that are left out at the beginning. */
  readonly from?: number;
  /** Exactly what the tool generate_audio is called with. */
  readonly args: {
    readonly seconds: number;
    readonly seed: number;
    readonly caption: { readonly description: string; readonly instruments?: readonly string[] };
    readonly sections?: readonly { readonly start: number; readonly end: number; readonly description: string }[];
  };
}

/** `low` and `high` are everything below and above it. */
export type Tone = readonly [range: 'low' | 'around' | 'high', hertz: number, decibels: number];

interface More {
  readonly again?: number;
  readonly wide?: boolean;
  readonly tone?: readonly Tone[];
  readonly from?: number;
}

const DRY =
  'Realistic and organic, as if recorded with a good microphone close by, a medieval world of wood, rope, fur and stone. No music, no speech, no background noise, no added echo.';
const OPEN = 'Realistic and organic, outdoors in a wide open land. No music, no speech.';

/** The same name always gives the same number. */
function seedOf(name: string, again = 0): number {
  let hash = 2_166_136_261;
  for (const letter of name) hash = Math.imul(hash ^ letter.charCodeAt(0), 16_777_619) >>> 0;
  return (hash % 900_000_000) + again;
}

const round = (value: number) => Math.round(value * 100) / 100;

/** Several takes on one recording, each at its own place with silence behind it. Nothing closer than three seconds is told apart. */
function takes(name: string, count: number, length: number, what: string, each: string, more: More = {}): Order {
  const every = Math.max(3, Math.ceil(length + 1.2));
  return {
    name,
    kind: 'takes',
    wide: more.wide,
    tone: more.tone,
    args: {
      seconds: count * every,
      seed: seedOf(name, more.again),
      caption: {
        description: `A sheet of ${count} separate takes of one game sound with complete silence between them. The sound: ${what} Every take is a little different in weight, pitch and detail. ${DRY}`,
      },
      sections: Array.from({ length: count }, (_, i) => ({
        start: round(i * every + 0.2),
        end: round(i * every + 0.2 + length),
        description: `Take ${i + 1}: ${each}`,
      })),
    },
  };
}

function one(
  name: string,
  seconds: number,
  what: string,
  more: More & { sections?: [number, number, string][] } = {},
): Order {
  return {
    name,
    kind: 'one',
    wide: more.wide,
    tone: more.tone,
    args: {
      seconds,
      seed: seedOf(name, more.again),
      caption: {
        description: `One game sound, once. ${what} ${DRY} It dies away completely before the recording ends.`,
      },
      sections: more.sections?.map(([start, end, description]) => ({ start, end, description })),
    },
  };
}

function air(name: string, seconds: number, what: string, more: More = {}): Order {
  return {
    name,
    kind: 'air',
    wide: true,
    tone: more.tone,
    args: {
      seconds,
      seed: seedOf(name, more.again),
      caption: {
        description: `Ambience for a game, recorded in stereo. ${what} ${OPEN} Nothing in it stands out so much that one would notice it coming round again. The same level and density from the first to the last moment, no beginning and no end.`,
      },
    },
  };
}

/** A few notes that say what has happened. */
function sting(name: string, seconds: number, what: string, more: More = {}): Order {
  return {
    name,
    kind: 'one',
    wide: true,
    args: {
      seconds,
      seed: seedOf(name, more.again),
      caption: {
        description: `A very short piece of game music, only a few notes. ${what} Played on old handmade instruments, warm and close, in D minor. No singing, no synthesizer, no nature sounds. It dies away completely before the recording ends.`,
      },
    },
  };
}

/** What all the music has in common. */
const SCORE =
  'Original instrumental game music, played by a few people on old handmade instruments, recorded warm and close. Grim but warm, like a story told at a campfire. No singing, no choir, no synthesizer, no modern drum kit, no nature sounds.';
/** It comes back in every piece. */
const MOTIF = 'a short rising phrase of five notes, D F G A C, that falls back to a low D';

function music(
  name: string,
  seconds: number,
  tempo: number,
  instruments: string[],
  what: string,
  more: More = {},
): Order {
  return {
    name,
    kind: 'music',
    wide: true,
    tempo,
    tone: more.tone,
    from: more.from,
    args: {
      seconds,
      seed: seedOf(name, more.again),
      caption: { description: `${SCORE} ${tempo} BPM. ${what}`, instruments },
    },
  };
}

const roundAndRound = (...order: Parameters<typeof music>): Order => {
  const piece = music(...order);
  const { caption } = piece.args;
  const description = `${caption.description} It starts in full motion with the first beat, keeps a strict tempo and the same energy throughout, and its last bar leads straight back into the first: no introduction, no fade, no final chord.`;
  return { ...piece, kind: 'round', args: { ...piece.args, caption: { ...caption, description } } };
};

/** Less of what only shakes the table, more of what a small loudspeaker can say. */
const STEPS: More = {
  tone: [
    ['low', 45, -7],
    ['around', 190, 3.5],
  ],
};
/** What is felt more than heard has the whole wall shaking behind a big loudspeaker, and is not there on a small one. */
const RUMBLE: Tone[] = [['low', 45, -6]];
const STEP = 'one single footfall, the impact right at the start of this section, gone before its end.';
const GIANT = 'a single footfall of a creature as big as a hill, heard from the wooden town on its back:';

export const ORDERS: readonly Order[] = [
  // ------------------------------------------------------------ the beast
  takes(
    'beast/step-earth',
    6,
    1.7,
    `${GIANT} a deep, heavy, soft-edged thump with real weight, at the same moment the wet crunch of soil, roots and grass pressed flat under a huge pad, a few small stones rolling away, then a short low rumble.`,
    STEP,
    STEPS,
  ),
  takes(
    'beast/step-gravel',
    6,
    1.7,
    `${GIANT} a deep, heavy thump on stony, half frozen mountain ground, at the same moment the hard crunch of gravel, some scree sliding and small rocks knocking against each other, then a short low rumble.`,
    STEP,
    STEPS,
  ),
  takes(
    'beast/step-stone',
    6,
    1.7,
    `${GIANT} a deep, heavy thump on old cobblestones and paving slabs of a deserted city, at the same moment the grinding crack of a flagstone, grit and bits of rubble trickling, then a short hollow rumble.`,
    STEP,
    STEPS,
  ),
  takes(
    'beast/step-sand',
    6,
    1.9,
    `${GIANT} a soft, muffled, very deep thump into dry dune sand, then the long fine hiss of sand running back into the huge footprint.`,
    STEP,
    STEPS,
  ),
  takes(
    'beast/step-moss',
    6,
    1.7,
    `${GIANT} a deep, soft thud into a thick wet carpet of moss, mud and mushrooms, a fat squelch, a tiny squeak of fungus being crushed, a few drops falling.`,
    STEP,
    STEPS,
  ),
  takes(
    'beast/step-water',
    6,
    2.0,
    'a leg as thick as a tower wades through knee-deep sea water: a deep underwater thump on sand, a big rounded splash, then heavy water falling back and running off.',
    'one single wading step, the splash right at the start of this section, gone before its end.',
  ),
  takes(
    'beast/creak',
    8,
    1.4,
    'big timber beams and thick ropes of a wooden town groan quietly as the ground below them shifts: one slow, low, woody creak like in an old sailing ship.',
    'one single slow creak.',
  ),
  takes(
    'beast/breath',
    4,
    5,
    'one slow breath of a gigantic sleeping animal, close to its nostrils: a long soft breath in, a short rest, a longer warm breath out with a faint rumble deep in the chest. Peaceful.',
    'one breath in and one breath out.',
  ),
  takes(
    'beast/snort',
    4,
    1.3,
    'a gigantic calm animal blows air through its nostrils once, like a horse but far bigger and deeper, wet and warm.',
    'one single snort.',
  ),
  takes(
    'beast/purr',
    3,
    2.8,
    'a gigantic gentle animal rumbles with pleasure while it is scratched: a deep, slow, warm purr that rolls through the whole chest, something between a huge cat and an elephant.',
    'one contented rumble that swells and fades.',
  ),
  takes(
    'beast/munch',
    3,
    2.2,
    'a gigantic grass-eating animal chews a big mouthful of fresh grass, roots and berries: two or three slow, wet, crunching bites and a swallow.',
    'two or three slow bites and a swallow.',
  ),
  takes(
    'beast/call',
    3,
    2.8,
    'a gigantic gentle animal asks for something: one low, questioning call that slides upwards at the end, like a whale and a cow in one, warm and a little lonely.',
    'one questioning call.',
  ),
  takes(
    'beast/grumble',
    4,
    2.2,
    'a gigantic animal is displeased: one low, short growl through its closed mouth, more grumpy than dangerous, felt more than heard.',
    'one displeased grumble.',
    { tone: RUMBLE },
  ),
  one(
    'beast/bristle',
    8,
    'A gigantic animal is about to lose its temper: a hoarse, raspy growl through clenched teeth that begins quietly and rises steadily for seven seconds, louder and rougher, with snorting breath in it, clearly audible in the middle range and not only deep. Its hide shivers, ropes, planks, pots and chains on its back begin to rattle and tremble faster and faster. It breaks off at the highest point.',
    {
      wide: true,
      again: 1,
      tone: [
        ['low', 90, -4],
        ['around', 900, 3],
      ],
    },
  ),
  one(
    'beast/shake',
    6,
    'A gigantic animal shakes itself like a wet dog, with a whole wooden town on its back: four seconds of violent thrashing, heavy fur and hide beating the air to and fro, beams slamming, planks splitting, pots, buckets and chains clattering, ropes whipping. Then a last thud and dust trickling down.',
    { wide: true },
  ),
  one(
    'beast/collapse',
    7,
    'A creature as big as a hill can go no further: its knees give way, two enormous dull impacts one after the other shake the ground, timber groans and a few things topple over, then one long, exhausted breath out.',
    { wide: true },
  ),
  one(
    'beast/rise',
    5,
    'A creature as big as a hill gets back on its feet: a deep grunt of effort, creaking joints like bending tree trunks, timber and ropes groan as the load shifts, two heavy footfalls, then a short snort.',
    { wide: true },
  ),
  takes(
    'beast/roar',
    3,
    4.6,
    'the roar of a colossal, ancient four-legged beast, close to its head: it draws a hoarse, rattling breath, then it bellows from a wide open throat, raw, raspy and breathy, like an angry bull elephant and a bear at once, with a deep chest under it, and ends in a growling breath out. Throat, spit and air can be heard clearly in the middle range, it is not only bass. A living animal, not a dragon and not a machine, nothing metallic.',
    'one roar with its breath before and after.',
    {
      wide: true,
      again: 1,
      tone: [
        ['low', 90, -5],
        ['around', 700, 3],
      ],
    },
  ),
  one(
    'beast/roar-red',
    7,
    'The same colossal beast as big as a mountain has turned savage: one terrible roar, deeper and rawer than any animal, with torn, wet, bubbling edges, several rough tones grinding against each other, hatred in it, rolling away over the land. A living animal, nothing metallic, nothing electronic.',
    { wide: true },
  ),
  takes(
    'beast/hurt',
    4,
    1.9,
    'a colossal gentle beast is hurt and cries out: one short, deep, startled bellow of pain that breaks and falls.',
    'one short cry of pain.',
  ),
  takes(
    'beast/swing',
    3,
    1.1,
    'a head as big as a house with long horns is flung upwards with full force: a grunt of effort and a huge, deep rush of air.',
    'one grunt with one rush of air.',
  ),
  takes(
    'beast/ram',
    3,
    1.6,
    'horns as thick as tree trunks hit a group of men with wooden shields and carts and hurl them away: one crushing impact, splintering wood, clattering gear.',
    'one crushing impact.',
  ),
  takes(
    'beast/stomp',
    3,
    2.8,
    'a creature as big as a mountain rears up and slams both forelegs onto the ground with all its weight: one gigantic, bone-shaking impact, the earth cracks, clods and stones are thrown up and rain down, a long low rumble runs away through the ground.',
    'one gigantic impact with what falls down after it.',
    { wide: true },
  ),
  takes(
    'beast/jaws',
    2,
    1.2,
    'the jaws of a gigantic beast snap shut: a rush of breath and one heavy, wet, hollow clap of teeth.',
    'one snap of the jaws.',
    { tone: RUMBLE },
  ),
  takes(
    'beast/heart',
    3,
    1.3,
    'the heart of a creature as big as a mountain, heard through its body: one slow, enormous double beat, lub-dub, muffled, more felt than heard.',
    'one double beat.',
    {
      tone: [
        ['low', 50, -14],
        ['around', 95, 3],
      ],
    },
  ),
  one(
    'beast/last-breath',
    9,
    'A creature as big as a hill lies down for the last time: a slow, heavy sinking of an enormous body, timber creaks, then one very long, trembling breath out that grows thinner and thinner and simply stops. Sad and dignified.',
    { wide: true },
  ),
  one(
    'beast/sigh',
    6,
    'A creature as big as a hill has arrived where it is warm and lies down with relief: a soft heavy settling into deep grass, then a long, warm, contented sigh through its nostrils and a last quiet rumble in the chest.',
    { wide: true },
  ),
  takes(
    'beast/dream',
    3,
    2.8,
    'a gigantic animal dreams while it walks: a drowsy, wavering, blissful hum through its closed mouth, a little out of tune, strange and sweet.',
    'one drowsy hum.',
  ),

  // ------------------------------------------------------------- the town
  takes(
    'town/hammer',
    8,
    0.6,
    'one single blow of a carpenter with a wooden mallet on a thick timber beam: woody, warm and short.',
    'exactly one blow, then silence.',
  ),
  takes(
    'town/axe',
    6,
    0.8,
    'one single blow of an axe into the trunk of a standing tree: a sharp bite into fresh wood, a chip flies off.',
    'exactly one blow, then silence.',
  ),
  takes(
    'town/pick',
    6,
    0.8,
    'one single blow of a small iron pickaxe on solid rock: a bright, hard, slightly ringing hit and crumbs of stone falling.',
    'exactly one blow, then silence.',
  ),
  takes(
    'town/pluck',
    6,
    0.8,
    'somebody picks berries and leaves from a bush by hand: a small quick rustle and a soft snap of a stem.',
    'one small rustle with a snap.',
  ),
  takes(
    'town/place',
    3,
    1.6,
    'two people put down a stack of heavy planks and a coil of rope on a wooden deck where something is to be built: wood on wood, a thud, a small rattle.',
    'one stack put down.',
  ),
  takes(
    'town/done',
    3,
    2.0,
    'a small wooden house is finished: two last quick blows of a hammer, a door is shut and its latch clicks, somebody pats the wood with a flat hand. Satisfying and homely.',
    'two blows, a latch, a pat.',
  ),
  takes(
    'town/sign',
    2,
    2.4,
    'a small wooden name board is nailed to a house: three careful blows of a small iron hammer, each a little higher in pitch, and a last gentle tap.',
    'three blows and a gentle tap.',
  ),
  takes(
    'town/crack',
    6,
    1.1,
    'something hits a wooden house hard: boards splinter and crack, a few pieces fall.',
    'one hit with splintering boards.',
  ),
  takes(
    'town/crash',
    3,
    3.4,
    'a small wooden house is torn from its place, slides off, tumbles down a high flank and smashes to pieces on the ground far below: splintering, tumbling, then one big crash.',
    'one house that tears loose, falls and smashes.',
    { wide: true },
  ),
  takes(
    'town/dismantle',
    2,
    2.0,
    'a few people take a small wooden hut apart by hand: nails are pulled squeaking, boards are laid on a pile one after the other.',
    'nails squeak, three boards are laid down.',
  ),
  takes(
    'town/wood',
    3,
    1.4,
    'an armful of fresh logs is dropped onto a pile of wood: a few hollow, woody knocks.',
    'one armful dropped.',
  ),
  takes(
    'town/stone',
    3,
    1.4,
    'a basket of rough stones is emptied onto a heap of stones: a short, heavy, gravelly clatter.',
    'one basket emptied.',
  ),
  takes(
    'town/food',
    3,
    1.3,
    'a wicker basket full of apples and roots is set down on planks: creaking wicker, soft dull knocks of rolling fruit.',
    'one basket set down.',
  ),
  takes(
    'town/herbs',
    3,
    1.1,
    'a bundle of dried herbs is laid on a table: a light, crisp rustle.',
    'one bundle laid down.',
  ),
  takes(
    'town/horn',
    2,
    4.6,
    'one long call of a huge curved horn made from the horn of a giant beast, blown by one person on a high wooden platform: low, warm, rough at the edges, it swells from soft to full on one note, lifts a fifth and falls back. A signal to come home, noble and lonely, with a faint natural echo from distant hills.',
    'one long call.',
    { wide: true },
  ),
  takes(
    'town/drum',
    6,
    1.2,
    'one single beat on a big, deep, old frame drum with a soft beater, calm and round, the skin a little loose.',
    'exactly one beat that rings out softly.',
  ),
  takes(
    'town/cheer',
    3,
    2.8,
    'a small crowd of about fifteen villagers, men, women and a child, cheers with relief on a wooden deck in the open air: a short joyful wordless shout, a bit of laughter, a few claps, then it settles.',
    'one short cheer.',
    { wide: true },
  ),
  one(
    'town/triumph',
    9,
    'A small town of about twenty people has beaten something enormous: a moment of silence, then everybody breaks into wild wordless cheering, whistling, stamping on planks and banging on pots, somebody laughs and cries at the same time, then it slowly settles.',
    { wide: true },
  ),
  takes(
    'town/laugh',
    3,
    2.4,
    'about ten people sit around a campfire in the evening and laugh together at the end of a story, warm, tired and quiet, no words.',
    'one round of soft laughter.',
  ),
  takes(
    'town/knell',
    2,
    5.4,
    'one single stroke on a small, old bronze bowl, struck softly for somebody who has died: a low, dark, pure tone that fades very slowly.',
    'one soft stroke that fades away.',
  ),
  one(
    'town/burial',
    7,
    'Somebody is buried by the road: three slow shovels of soft earth, two flat stones are laid on top of each other, then a quiet breath and the wind for a moment.',
  ),
  takes(
    'town/rope',
    4,
    1.6,
    'somebody lets themselves down on a thick, taut rope: the rope creaks and hums, leather gloves slide over it.',
    'one slide down the rope.',
  ),
  takes(
    'town/cough',
    5,
    1.4,
    'one person has a bad fever cough: two short, dry, hoarse coughs into a cloth. Men and women in turn.',
    'two short coughs.',
  ),
  one(
    'town/arms',
    4,
    'Alarm in a small wooden town: somebody beats an iron bar hard and fast against a hanging iron pot, eight hurried strokes, while a few people grab spears and shields and their feet run over planks.',
    { wide: true },
  ),
  takes(
    'town/hold',
    2,
    1.6,
    'a whole small town grabs hold of whatever is there: a dozen hands slap onto ropes and beams, ropes are pulled tight with a creak, everybody draws a sharp breath.',
    'one moment of grabbing hold.',
    { wide: true },
  ),
  takes(
    'town/lamp',
    6,
    0.8,
    'a small oil lamp is lit: a tiny soft puff of a flame catching and the light click of its glass being closed.',
    'one lamp lit.',
  ),
  takes(
    'town/fall',
    4,
    1.8,
    'somebody loses their footing high up and falls: a startled wordless cry that gets quickly further away and lower, then nothing. Men and women in turn.',
    'one cry that falls away.',
  ),
  takes(
    'town/wounded',
    6,
    0.9,
    'somebody is hit and cries out: one short, wordless cry of pain through the teeth. Men and women in turn.',
    'one short cry.',
  ),
  takes(
    'town/shout',
    4,
    1.4,
    'somebody far away down on the road shouts for the others to wait: one long wordless call, hey, thin in the open air. Men and women in turn.',
    'one distant call.',
  ),
  takes(
    'town/greet',
    2,
    2.6,
    'three or four tired travellers are welcomed by villagers: warm, wordless murmuring, a small laugh, a friendly pat on a back, a bundle set down on planks.',
    'one short welcome.',
    { wide: true },
  ),
  takes('town/cloth', 3, 1.2, 'a piece of cloth is hung over a door and flaps once in the wind.', 'one flap of cloth.'),

  takes(
    'town/sway',
    8,
    1.3,
    'things that hang in a small wooden town sway at a heavy step: tin cups, a lantern, a wooden spoon, a string of shells and small wooden chimes touch each other softly, once.',
    'a few hanging things touch each other softly.',
  ),

  // ------------------------------------------------- the frost, and fire
  takes(
    'frost/crack',
    6,
    1.6,
    'thick ice on a frozen lake cracks somewhere close: one sharp snap that runs away with a glassy, singing whine.',
    'one crack that runs away.',
  ),
  one(
    'frost/arrives',
    8,
    'A wall of living cold reaches us: a deep, slow, grinding roar of ice like a glacier, wood freezes and splits with sharp cracks, a howling, breathless wind rises and swallows everything.',
    { wide: true },
  ),
  one(
    'frost/shies',
    6,
    'A wall of ice shrinks back from great heat: a loud hiss of steam, ice bursts and tinkles down, the howling wind loses its breath and draws back into the distance.',
    { wide: true },
  ),
  takes(
    'fire/ignite',
    3,
    1.8,
    'dry timber catches fire: a soft whoosh and the first hungry crackling of flames.',
    'one fire that starts.',
  ),
  takes(
    'fire/douse',
    2,
    2.2,
    'a bucket of water is thrown on a burning beam: a splash and a long, sharp hiss of steam that dies away.',
    'one splash and hiss.',
  ),
  one(
    'fire/collapse',
    5,
    'A small wooden house that has burnt out falls in on itself: charred beams crack, the roof comes down with a dull crash, a cloud of embers rushes up and crackles.',
    { wide: true },
  ),
  one(
    'fire/road',
    7,
    'A long pile of wood soaked in pitch is set alight across a road: a torch falls, then a huge whoosh runs from left to right as a wall of flames leaps up, roaring and crackling, then it settles into strong burning.',
    { wide: true },
  ),

  // ----------------------------------------------------------------- war
  takes(
    'war/horns',
    2,
    4.2,
    'raiders give a signal somewhere behind the hills: two crude, harsh horns made of bone and iron, blown one after the other, ugly, slightly out of tune, threatening, far away.',
    'two harsh horns in the distance.',
    { wide: true },
  ),
  takes(
    'war/cry',
    3,
    2.4,
    'a band of about ten raiders attacks: a rough wordless battle cry of men and women all at once, weapons beaten on shields.',
    'one battle cry.',
    { wide: true },
  ),
  takes(
    'war/flee',
    2,
    2.8,
    'a beaten band of raiders runs away: frightened wordless shouts, stumbling feet on earth, a dropped shield, getting further away.',
    'one band that runs away.',
    { wide: true },
  ),
  takes(
    'war/arrow',
    6,
    0.7,
    'one arrow is shot from a wooden bow: the snap of the string and a short hiss.',
    'one shot.',
  ),
  takes(
    'war/arrow-wood',
    5,
    0.6,
    'one arrow hits a wooden wall and stays there quivering: a hard tock and a tiny buzz.',
    'one hit in wood.',
  ),
  takes(
    'war/arrow-flesh',
    5,
    0.6,
    'one arrow hits a leather coat with somebody in it: a dull, soft thud.',
    'one dull hit.',
  ),
  takes(
    'war/clash',
    8,
    0.7,
    'one exchange of blows between people with axes, spears and wooden shields: a hard knock on a shield or a short scrape of iron on iron.',
    'one blow, sometimes on wood, sometimes on iron.',
  ),
  takes(
    'war/ballista',
    3,
    1.4,
    'a big wooden ballista shoots: the thick rope snaps forward, the heavy frame bangs and shudders, a bolt as long as a man leaves with a deep hiss.',
    'one shot.',
  ),
  takes(
    'war/bolt',
    3,
    1.2,
    'a heavy wooden bolt as long as a man strikes its target and goes through: one brutal, dull, splintering hit.',
    'one heavy hit.',
  ),
  takes(
    'war/harpoon',
    2,
    2.2,
    'a siege cart shoots a harpoon with a heavy chain: a mechanical bang, the chain rattles out at great speed.',
    'one shot with the chain running out.',
  ),
  takes(
    'war/harpoon-bites',
    2,
    2.0,
    'a harpoon goes deep into the thick hide of a giant beast and its heavy iron chain snaps taut: a dull wet thud, a hard clank, the chain groans under tension.',
    'one harpoon that bites and holds.',
  ),
  takes(
    'war/chain-cut',
    3,
    1.6,
    'a heavy iron chain under great tension is struck and breaks: a hard ringing blow, a loud snap, the loose ends whip away and clatter down.',
    'one chain that breaks.',
  ),
  takes(
    'war/boulder',
    3,
    2.0,
    'a boulder thrown by a giant smashes into a wooden house: a crushing impact, beams break, stone and splinters rain down.',
    'one boulder that hits.',
    { wide: true },
  ),
  takes(
    'war/pitch',
    2,
    2.8,
    'a big cauldron of boiling pitch is tipped over the edge: thick liquid pours down with a heavy gurgle, then a loud, long sizzling.',
    'one cauldron poured out.',
  ),
  takes(
    'war/hook',
    4,
    1.0,
    'an iron grappling hook on a rope is thrown and catches on a wooden rail: a clank, a scrape and the rope pulled tight.',
    'one hook that catches.',
  ),
  takes(
    'war/grunt',
    8,
    0.8,
    'a rough fighter is hit: one short, deep, wordless grunt or groan. Different men and women in turn.',
    'one short grunt.',
  ),
  takes(
    'war/howl',
    2,
    7,
    'a pack of large pale hounds howls at night far behind on an open plain, eerie and hungry: one begins with a long rising howl, two others answer, slightly out of tune with each other, then all of it fades in the distance.',
    'one howl of the whole pack that fades away.',
    { wide: true },
  ),
  takes(
    'war/snarl',
    5,
    1.1,
    'a large, starved hound attacks: one short, vicious snarl with a snap of its teeth.',
    'one snarl with a snap.',
  ),
  takes('war/yelp', 4, 0.7, 'a large hound is hit: one short, high yelp that breaks off.', 'one yelp.'),
  takes(
    'war/troll',
    3,
    2.6,
    'a stupid, hungry giant as tall as a house bellows: one hoarse, throaty, drawn-out grunt, half annoyed, half greedy.',
    'one bellow.',
    { tone: RUMBLE },
  ),
  takes(
    'war/butcher',
    3,
    1.8,
    'a huge, heavy fighter in an iron mask laughs once, low, slow and hollow behind the metal, while he scrapes two cleavers along each other.',
    'one hollow laugh with a scrape of blades.',
  ),
  takes(
    'war/stab',
    4,
    0.9,
    'a long blade is driven through thick hide into the flank of a giant animal: one tough, dull, wet stab.',
    'one dull stab.',
  ),
  takes(
    'war/loot',
    3,
    1.6,
    'a sack with coins, tools and food is dragged up and dropped on planks: cloth, a few clinks, a satisfied knock.',
    'one sack dropped.',
  ),
  takes('war/crow', 5, 1.0, 'one crow caws once, dry and close, in the open air.', 'one caw.'),
  one(
    'war/wyrm-below',
    8,
    'Something enormous tunnels through the earth below us and comes closer: a deep, uneven, grinding rumble that swells, stones dance and knock on the ground, soil trickles, then for a moment it is suddenly quiet.',
    { wide: true, tone: [['around', 62, -3.5]] },
  ),
  one(
    'war/wyrm-rises',
    6,
    'A gigantic worm bursts out of the ground: the earth is torn open with a huge explosion of soil and rocks, a wet, slithering mass shoots up, stones rain down for a long moment.',
    { wide: true },
  ),
  takes(
    'war/wyrm-cry',
    3,
    3.4,
    'a gigantic, blind, carrion-eating worm screams from a round mouth full of teeth: one hoarse, wet, gurgling shriek with a deep rattle under it. A living animal, nothing electronic.',
    'one gurgling shriek.',
    { wide: true },
  ),
  takes(
    'war/wyrm-strikes',
    3,
    2.0,
    'the head of a gigantic worm crashes into a wooden town with all its weight: a heavy fleshy slam, beams crack.',
    'one heavy slam.',
    { wide: true },
  ),
  one(
    'war/wyrm-dies',
    10,
    'A gigantic worm dies: one last long gurgling scream that breaks into a rattle, then its enormous body falls full length onto the ground with a slow, huge, earth-shaking thud, and dust and small stones settle.',
    { wide: true, again: 1 },
  ),
  one(
    'war/wyrm-leaves',
    6,
    'A gigantic worm has had enough and goes back into the earth: a sulky wet rattle, its long body slides into a hole with a heavy slither, soil falls in after it, the rumble below gets quieter and further away.',
    { wide: true },
  ),

  // ----------------------------------------------------------- the lands
  takes(
    'ruins/stir',
    4,
    2.6,
    'behind a wall somebody turns over in their sleep in an old bed: straw rustles, a bed frame creaks, a drowsy wordless murmur and a breath.',
    'one sleeper who turns over.',
  ),
  one(
    'ruins/wake',
    8,
    'In a deserted city everybody gets up at once: the first door opens with a slow creak, then dozens of old doors and shutters in every street, bare feet on stone, a great sleepy wordless sigh from many throats.',
    { wide: true },
  ),
  takes(
    'ruins/moan',
    4,
    2.0,
    'somebody who was woken in the middle of the night comes closer, angry and still half asleep: one hoarse, breathy, wordless groan. Men and women in turn.',
    'one sleepy, angry groan.',
  ),
  one(
    'ruins/return',
    7,
    'Many sleepwalkers go back to bed: bare feet shuffle away over stone, one door after the other falls shut softly, a last latch, then a deep quiet.',
    { wide: true },
  ),
  takes(
    'ruins/bell',
    2,
    7.6,
    'one stroke of a huge, cracked, ancient bell in the tower of a deserted city: a dark, ugly, overwhelming clang close by that beats and hums for a long time.',
    'one stroke that rings out for a long time.',
    { wide: true },
  ),
  takes(
    'ruins/slippers',
    4,
    1.6,
    'somebody walks in their sleep along a stone street in worn slippers: two slow, shuffling steps and a hem dragging behind.',
    'two shuffling steps.',
  ),
  one(
    'ruins/child',
    4,
    'A small child wakes up after a very long sleep: a little yawn, a rustle of a blanket, then a small delighted giggle.',
  ),
  takes(
    'desert/rise',
    3,
    3.0,
    'somebody who has lain under a sand dune for a hundred years gets up: a lot of dry sand pours off, dry joints crack, a hollow dusty breath in.',
    'one of them rises from the sand.',
  ),
  takes(
    'desert/rasp',
    4,
    1.8,
    'a dried-out dead man wants water: one long, hoarse, toneless breath from a dry throat, like wind through an old gourd.',
    'one dry rasp.',
  ),
  takes(
    'desert/dust',
    4,
    1.8,
    'a dried-out figure crumbles to dust in the sunlight: a soft crack and a long, fine trickle of sand.',
    'one figure that crumbles.',
  ),
  one(
    'desert/sweep',
    7,
    'The first light of the morning runs across the dunes from left to right: a warm, glassy, rising shimmer like a wet finger on many crystal glasses, wind and fine sand sweep along with it, then warm stillness.',
    { wide: true },
  ),
  one(
    'desert/mirage',
    4,
    'Something that was never there vanishes in the hot air: a faint glassy shimmer that bends down in pitch and dissolves in a sigh of sand.',
  ),
  one(
    'desert/bares',
    5,
    'A sandstorm uncovers an old wooden shipwreck: a strong gust drives sand away, old planks and a rusty chain appear and groan.',
    { wide: true },
  ),
  takes(
    'wood/pop',
    4,
    1.5,
    'a mushroom cap as big as a barrel, swollen to bursting, pops: a soft, fat, hollow puff and a fine cloud of spores hissing out.',
    'one cap that bursts.',
  ),
  takes(
    'wood/hum',
    3,
    4.2,
    'figures overgrown with mushrooms come slowly closer and hum with closed mouths: a muffled, soft, toneless drone of a few throats, friendly and terribly wrong.',
    'one slow drone that swells and fades.',
  ),
  takes(
    'wood/bloom',
    3,
    2.4,
    'something blossoms on somebody who smiles: a tiny wet unfolding and a few soft, sweet, slightly out-of-tune chimes like a thumb piano under water.',
    'one small blossoming.',
  ),
  one(
    'wood/calls',
    12,
    'The edge of a huge mushroom forest calls to somebody: many soft breaths and distant muffled humming from between the trunks, a warm, swaying, out-of-tune drone, a few glassy drops, tempting and uncanny. It swells slowly and draws back again.',
    { wide: true },
  ),
  takes(
    'wood/tears',
    3,
    1.3,
    'somebody tears themselves loose from hands that hold them: cloth rips, a stumble on planks, quick steps away.',
    'one person who tears loose.',
  ),
  one(
    'wood/falls',
    5,
    'A flower that has grown on somebody drops off: a tiny dry snap, petals fall on wood, then somebody draws a deep, shaking breath as if they had just woken up.',
  ),
  takes(
    'sea/wave',
    3,
    4.4,
    'a big wave breaks over a wooden town on the back of a wading giant: a heavy wall of water slams against timber, floods over the planks and pours off on the other side.',
    'one wave that breaks over us.',
    { wide: true },
  ),
  one(
    'sea/plunge',
    7,
    'A creature as big as a hill wades from the shallows into deep water: a deep surge, a wide wave rolls away, the water rises with a gurgling rush up to the planks, timber groans as the body begins to float.',
    { wide: true },
  ),
  one(
    'sea/drain',
    7,
    'A creature as big as a hill climbs out of deep water: tons of water pour off its flanks and between planks, then streams, then drops.',
    { wide: true },
  ),
  takes(
    'sea/splash',
    4,
    1.5,
    'somebody falls into the water: a splash, a gasp and a few hasty strokes.',
    'one splash with a gasp.',
  ),
  takes(
    'sea/heron',
    4,
    1.8,
    'a robber on tall stilts, dressed as a heron, gives a harsh, croaking bird cry through a wooden beak mask, half bird, half human.',
    'one croaking cry.',
  ),
  takes(
    'sea/stilt',
    5,
    1.0,
    'one long wooden stilt is set into shallow water and pulled out again: a hollow plop, a drip, a creak of wood.',
    'one step on stilts.',
  ),
  takes(
    'sea/hooked',
    2,
    2.0,
    'a long pole with a hook catches somebody by the coat and swings them through the air into a wicker basket: a swish, a yelp, the basket creaks.',
    'one person caught and dropped into the basket.',
  ),
  one(
    'sea/basket',
    4,
    'Tall wooden stilts break, a big wicker basket falls into shallow water and people tumble out of it: two cracks, a splash, gasping and relieved wordless voices.',
    { wide: true },
  ),

  // ------------------------------------------------------------- the sky
  takes(
    'sky/thunder',
    3,
    6.6,
    'one clap of thunder right above an open land: a tearing crack, then long rolling thunder that runs away over the hills.',
    'one clap that rolls away.',
    { wide: true },
  ),
  takes(
    'sky/gust',
    4,
    3.4,
    'one violent gust of a storm hits a wooden town high up: the wind howls up quickly, tarpaulins and ropes lash, boards rattle, then it lets go.',
    'one gust that comes and goes.',
    { wide: true },
  ),
  one(
    'sky/morning',
    9,
    'The first morning light reaches a small town after a long night: a single blackbird begins, two or three other birds answer, somebody opens wooden shutters, a pot is hung over the fire. Calm and hopeful.',
    { wide: true },
  ),
  one(
    'sky/nightfall',
    8,
    'Night falls over an open land: the last birds fall silent, a small hand bell is rung twice on a wooden tower, an owl calls once far away, crickets begin softly.',
    { wide: true },
  ),

  // ------------------------------------ what lives there, now and then
  takes(
    'life/lark',
    5,
    2.4,
    'a small songbird high above a wide meadow sings one short, sweet, warbling phrase, some way off.',
    'one short phrase of a bird, a different one every time.',
  ),
  takes(
    'life/hawk',
    3,
    2.4,
    'a bird of prey circles high above bare mountains and calls once: a long, thin, falling cry, very far away.',
    'one distant cry.',
  ),
  takes('life/owl', 4, 2.2, 'an owl calls twice in the dark, soft, round and far away.', 'one distant call of an owl.'),
  takes(
    'life/gull',
    4,
    1.8,
    'a lonely gull cries once or twice far out over a calm sea.',
    'one distant cry of a gull.',
  ),
  takes(
    'life/drip',
    6,
    1.2,
    'one single drop of water falls into a puddle in a big, empty stone vault and rings for a moment.',
    'exactly one drop.',
  ),
  takes(
    'life/shutter',
    4,
    1.6,
    'an old wooden shutter in a deserted street moves in the draught, creaks and knocks softly, once.',
    'one soft creak and knock.',
  ),
  takes(
    'life/spore',
    6,
    1.4,
    'something small lives in a damp forest of giant mushrooms: a soft wet click, a tiny puff or one slow, low chirp of an unknown insect.',
    'one small, unknown noise, a different one every time.',
  ),
  takes(
    'life/dune',
    3,
    2.6,
    'a crest of a high dune gives way a little: a soft slide of dry sand and one low, faint hum of the dune itself.',
    'one small slide of sand.',
  ),

  // ------------------------------------------------- what happens on the way
  sting(
    'tale/sight',
    4,
    'Two single soft notes of a plucked lyre, the second one higher, left hanging in the air: something waits by the wayside.',
  ),
  sting(
    'tale/opens',
    5,
    'A low chord of bowed strings swells out of nothing, one soft beat of a frame drum, a single deep plucked string: a storyteller begins.',
  ),
  sting(
    'tale/good',
    5,
    'A lyre plays one short, warm, falling phrase and comes to rest on a bright soft chord with a wooden flute: it has turned out well.',
  ),
  sting(
    'tale/bad',
    5,
    'Low bowed strings sink by a half tone into a dark chord, one dull stroke of a big drum: it has turned out badly.',
  ),
  sting(
    'tale/strange',
    5,
    'A glass bowl is rubbed, a wooden flute bends one note out of tune, a lyre string is plucked and left buzzing: nobody knows yet what this means.',
  ),
  sting(
    'tale/echo',
    5,
    'A lyre plays four notes from far away, as if remembered, and a faint flute repeats the last two: something from long ago comes back.',
  ),
  one(
    'tale/giants',
    12,
    'Behind the hills several creatures as big as mountains answer a call: three or four long, deep, beautiful bellows from different distances, one after the other, so low that the ground hums. Majestic and very far away.',
    { wide: true },
  ),
  takes(
    'tale/calf',
    3,
    1.8,
    'the calf of a giant beast, already as big as an ox, calls for its mother: one short, high, wobbly, trusting bleat with a little hum at the end.',
    'one bleat.',
  ),
  sting(
    'tale/won',
    6,
    'Three firm strokes on a big frame drum, then a proud, tired phrase of an old horn and a lyre together: the fight is over and we are still here.',
  ),
  sting(
    'red/rises',
    7,
    'Something terrible wakes up: one enormous low drum stroke, scraped low strings swell and grind against each other, a bone horn growls, and all of it breaks off at once.',
  ),
  one(
    'red/altar',
    8,
    'A solemn, dark ritual at a stone altar: a bronze bowl is struck once, flames shoot up with a deep whoosh, then a wide, slow wave of hot air rolls outwards over the land and fades.',
    { wide: true },
  ),

  // ------------------------------------------------------- the interface
  takes(
    'ui/tap',
    6,
    0.25,
    'a tiny sound for the buttons of a game that look like carved wood: one short, soft knock on a small dry piece of wood, like a chessman set down on a board, under a tenth of a second long.',
    'one tiny soft tap, then silence.',
  ),
  takes(
    'ui/open',
    3,
    0.7,
    'a rolled-up piece of thick cloth or soft leather is unrolled on a wooden table with one quick movement: a soft, short flap.',
    'one quick soft flap.',
  ),
  takes(
    'ui/close',
    3,
    0.5,
    'a piece of thick cloth or soft leather is folded shut with one quick movement: a very soft, short pat.',
    'one quick soft pat.',
  ),
  takes(
    'ui/refuse',
    3,
    0.6,
    'a wooden latch does not give way: two quick, dull, low knocks of wood on wood, meaning no.',
    'two quick dull knocks.',
  ),
  takes(
    'ui/peg',
    4,
    0.35,
    'a wooden peg snaps into a hole in a beam: one small, precise, satisfying click.',
    'one small click, then silence.',
  ),
  takes(
    'ui/halt',
    2,
    1.0,
    'time stands still: a palm is laid on a vibrating frame drum and its sound is swallowed.',
    'one soft muffled stop.',
  ),
  takes(
    'ui/on',
    2,
    0.9,
    'time goes on: one soft tap of the fingertips on a frame drum that is allowed to ring.',
    'one soft open tap.',
  ),
  takes(
    'ui/hint',
    2,
    1.6,
    'somebody makes a friendly remark: a feather quill writes two quick strokes on parchment and one soft lyre string is plucked.',
    'two strokes of a quill and one soft note.',
  ),
  takes(
    'ui/notice',
    3,
    1.4,
    'a very small hand bell is touched once: a soft, clear, short note that asks for attention without being shrill.',
    'one soft touch of the bell.',
  ),
  takes('ui/page', 3, 0.9, 'one thick page of an old parchment book is turned slowly.', 'one page turned.'),
  takes(
    'ui/seal',
    2,
    0.8,
    'a wooden stamp is pressed firmly into wax on parchment: a soft, dull thud with a tiny creak.',
    'one stamp pressed down.',
  ),
  sting(
    'ui/learned',
    3,
    'Two quick, warm notes of a plucked lyre, the second one higher, and a soft tap on a frame drum: well done, somebody by the fire nods.',
  ),
  takes(
    'ui/road',
    2,
    1.4,
    'the arm of a wooden signpost is turned into a new direction: a creak of dry wood and a firm click as it stops.',
    'one turn with a click.',
  ),

  // -------------------------------------------- air that goes on and on
  air(
    'air/meadow',
    48,
    'A vast green meadow by day, heard from high above the grass: steady, soft wind through long grass and the even, distant shimmer of many crickets. No birds and nothing single.',
    { again: 1 },
  ),
  air(
    'air/highland',
    48,
    'High bare mountains by day: a thin, cold, steady wind over rock and dry heather with a faint, hollow whistle in it. No animals and nothing single.',
    { again: 1 },
  ),
  air(
    'air/ruins',
    48,
    'A huge deserted stone city in which everybody sleeps: a hollow, very quiet draught through empty streets and archways, almost silence, a deep breath over everything. Nothing knocks and nothing drips.',
    { again: 1 },
  ),
  air(
    'air/desert',
    48,
    'A sea of dunes at noon: dry hot wind that drives fine sand over the crests with a steady hiss, a very low hum of the dunes themselves, no animals at all.',
  ),
  air(
    'air/fungal',
    48,
    'A warm, damp forest of giant mushrooms: the whole forest breathes very slowly and gently, a low warm hum, soft moisture in the air. No single clicks or drops.',
    { again: 1 },
  ),
  air(
    'air/sea',
    48,
    'A wide, shallow, calm sea far from any coast: small, even waves lap softly against something big and wooden that wades through them, a light steady wind. No birds.',
    { again: 1 },
  ),
  air(
    'air/valley',
    48,
    'A warm, sheltered valley in spring, full of life: many small birds, bees, a little stream, a light breeze in fresh leaves. The most peaceful place in the world.',
  ),
  air(
    'air/night',
    48,
    'A mild, clear night over open land: many crickets near and far in an even, calm rhythm and a soft night wind. No owl and no other animal.',
    { again: 1 },
  ),
  air(
    'air/dark',
    48,
    'A cold, empty night in a land without animals: a low, slow, dark wind that breathes in and out, dry grass or sand that rustles faintly, a feeling of being watched.',
    { tone: RUMBLE },
  ),
  air(
    'air/rain',
    40,
    'Steady, dense rain on the wooden roofs, canvas and planks of a small town, water running off in thin streams.',
  ),
  air(
    'air/storm',
    48,
    'A heavy storm around a small wooden town high up in the open: strong, howling, restless wind, tarpaulins and ropes flutter, driving rain. No thunder, no single gust that stands out.',
  ),
  air(
    'air/sandstorm',
    40,
    'In the middle of a sandstorm: a dense, roaring, dry wind, sand rattles on canvas, wood and hide without a pause.',
  ),
  air(
    'air/frost',
    48,
    'A wall of living cold follows close behind: a deep, slow, icy wind with a hollow howl, fine ice crystals that tinkle and hiss, now and then the groan of distant ice.',
    { tone: RUMBLE },
  ),
  air(
    'air/hearth',
    40,
    'A small campfire in the middle of a wooden town, heard from a few steps away: soft, warm, even crackling and a low flutter of flames.',
  ),
  air(
    'air/blaze',
    30,
    'A wooden house in full flames, close by: a strong, hungry, roaring and crackling fire, beams that snap.',
  ),
  air(
    'air/town',
    48,
    'A small, busy wooden village by day, heard from some distance: soft footsteps on planks and the low, friendly, wordless murmuring of a few people, even and calm. No hammering, no animals, no single noise that stands out.',
    { again: 1 },
  ),
  air(
    'air/circle',
    40,
    'About ten people sit close together around a campfire in the evening while one of them tells a story in a low voice that cannot be understood: warm murmuring, now and then a soft chuckle, crackling fire.',
  ),
  air(
    'air/cart',
    24,
    'A heavy war cart with iron-bound wooden wheels is pulled along behind over rough ground: rumbling, squeaking axles, a dragging iron chain that rattles steadily.',
  ),
  air(
    'air/red',
    40,
    'Something evil and enormous is near: a very low, slow, throbbing drone, felt more than heard, with a hoarse breath in it and a faint buzzing of flies.',
    {
      tone: [
        ['low', 60, -14],
        ['low', 42, -14],
        ['around', 110, 4],
      ],
    },
  ),

  // --------------------------------------------------------------- music
  music(
    'music/title',
    120,
    72,
    ['lyre', 'bowed lyre', 'wooden flute', 'low strings', 'frame drum'],
    `The theme of the whole story: a small town on the back of a giant beast that walks through a vast, sombre world. A low string drone and a big, slow, distant drum like the steps of a giant. A lyre alone plays ${MOTIF}. A bowed lyre and a wooden flute take it up one after the other, low strings and an old horn carry it to a wide, majestic, melancholy swell in the middle, then everything sinks back until only the lyre is left with the first phrase. D dorian.`,
    { from: 4.4 },
  ),
  music(
    'music/begin',
    22,
    72,
    ['low strings', 'old horn', 'big drum', 'lyre'],
    `A curtain opens: clouds part and a giant beast with a town on its back comes into sight. A low drone, strings rise quickly and broadly, an old horn plays ${MOTIF} once, noble and full, two enormous slow drum strokes like footsteps, and a lyre lets it end softly. D dorian.`,
  ),
  music(
    'music/meadow',
    124,
    72,
    ['lyre', 'wooden flute', 'low bowed strings', 'frame drum'],
    `Wide green grassland by day, walking calmly. A lyre plays ${MOTIF}, plain and memorable, a wooden flute answers with a simple melody of its own, a low bowed drone, a soft frame drum far away in the rhythm of slow giant steps. Sparse, warm, a little melancholy, with long rests between the phrases. In the second half a second lyre joins. At the end it dies away softly. D dorian.`,
    { tone: [['around', 1_050, -2.5]] },
  ),
  music(
    'music/meadow-2',
    116,
    72,
    ['wooden flute', 'bowed lyre', 'lyre', 'low bowed strings'],
    `Wide green grassland by day, a little later on the way and a little more tired. A wooden flute has the word this time, with a long, simple, wandering melody that ends every time with ${MOTIF}. A bowed lyre holds quiet long notes under it, a lyre with audible gut strings and uneven fingers plucks a few low notes. No drum. Sparse, warm, with long rests. It dies away softly. D dorian.`,
  ),
  music(
    'music/highland',
    124,
    66,
    ['bowed lyre', 'low wooden flute', 'low strings', 'frame drum'],
    `High, bare, cold mountains, thin air and a long view. A bowed lyre plays slow, lonely, long notes with a rough edge, ${MOTIF} only in fragments, a low wooden flute answers from far away, a few deep plucked strings, a drum that beats once in a while. Austere, proud, very sparse, with long rests. At the end it dies away in one thin high note. D aeolian.`,
  ),
  music(
    'music/highland-2',
    116,
    66,
    ['old horn', 'low strings', 'lyre'],
    `High, bare, cold mountains, and somebody far away blows an old horn. The horn plays ${MOTIF} slowly and very softly, every phrase is answered by its echo, low strings hold a cold open fifth, a lyre adds a few single notes. Vast, solemn, very sparse, with long rests. It dies away in the distance. D aeolian.`,
  ),
  music(
    'music/ruins',
    116,
    60,
    ['thumb piano', 'muted low strings', 'hammered dulcimer'],
    `A huge deserted city in which everybody has been asleep for a hundred years and must not be woken. Hardly anything: a small thumb piano plays a broken lullaby in three-four time, note by note and very softly, muted low strings hold their breath below it, now and then a hammered dulcimer touches one single note. ${MOTIF} appears once, upside down. Eerie, tender, full of silence. It ends in the middle of a phrase. D minor.`,
  ),
  music(
    'music/desert',
    120,
    72,
    ['low reed pipe', 'hand drum', 'plucked lute', 'low strings'],
    `A sea of dunes in glaring heat, a slow caravan. A low, dark reed pipe with a soft breathy tone winds itself through a long melody that begins with ${MOTIF}, a hand drum played with the fingertips keeps a swaying slow rhythm, a plucked lute repeats a few dry notes, a low drone shimmers like hot air. Weary, vast, a little dangerous. It dies away. D phrygian.`,
  ),
  music(
    'music/fungal',
    120,
    76,
    ['thumb piano', 'glass bowls', 'hurdy-gurdy', 'wooden flute'],
    `A forest of giant mushrooms that is far too friendly. A swaying slow waltz: a thumb piano plays a sweet, simple, childlike tune, rubbed glass bowls shimmer, a hurdy-gurdy hums along, slightly out of tune, and the longer it goes on the more the harmonies bend and slide. ${MOTIF} comes in with one wrong note. Sweet, dizzy, tempting and wrong. It dies away smiling. D lydian.`,
  ),
  music(
    'music/sea',
    124,
    66,
    ['low bowed strings', 'hurdy-gurdy', 'low wooden flute', 'small bell'],
    `Wading through a wide, shallow, silent sea, and below lies a drowned city. Low bowed strings swell and sink like slow waves in six-eight time, a hurdy-gurdy plays ${MOTIF} broadly like an old seafaring tune, a low flute answers, a small bell sounds now and then as if from a buoy. Solemn, wide, homesick. It ebbs away. D dorian.`,
  ),
  music(
    'music/night',
    124,
    60,
    ['lyre', 'low strings', 'wooden flute'],
    `Night. A small town with its lamps lit on the back of a giant beast, and most of them asleep. One lyre alone, played very softly and slowly like a lullaby, ${MOTIF} with long rests after it, low strings that breathe in and out underneath, a wooden flute for only one phrase in the middle. Intimate, starry, a little sad, safe for now. It dies away. D dorian.`,
  ),
  music(
    'music/night-2',
    112,
    56,
    ['bowed lyre', 'low strings', 'lyre'],
    `Deep night, and the way goes on. Low strings breathe in and out very softly, a bowed lyre sings ${MOTIF} like somebody who hums to stay awake, a plucked lyre answers with two notes from time to time. Dark blue, calm, lonely, tender. Very sparse, with long rests. It dies away. D aeolian.`,
  ),
  music(
    'music/fire',
    80,
    84,
    ['lyre', 'bone flute', 'frame drum', 'jaw harp'],
    `Evening by the fire in a small town. Two or three people play a quiet, homely old dance for tired listeners: a lyre, a bone flute, a frame drum with the fingers, a jaw harp in the background. It grows out of ${MOTIF}. Warm, a little clumsy, a smile in it, and it slows down and stops when the fire burns low. D dorian.`,
  ),
  music(
    'music/red-1',
    116,
    72,
    ['low bowed strings', 'bowed lyre', 'big drum'],
    `The giant beast has tasted blood and is beginning to like it. The walking music has gone dark: a big muffled drum beats like a slow heart, a bowed lyre plays ${MOTIF} low and rough with the second note bent down, scraped strings creep underneath. Uneasy, patient, full of guilt. It breaks off softly. D phrygian.`,
  ),
  music(
    'music/red-2',
    116,
    72,
    ['big drums', 'low bowed strings', 'bone horn', 'hurdy-gurdy'],
    `The giant beast is crimson with blood and marches on. Two big drums in a heavy, dragging march, growling low strings, a hurdy-gurdy grinds a drone, a bone horn cries ${MOTIF} from far away, distorted and hungry. Menacing, ritual, relentless. It breaks off. D phrygian.`,
  ),
  music(
    'music/red-3',
    116,
    60,
    ['war drums', 'war horns', 'low strings', 'struck iron'],
    `The Red Colossus: the gentle giant beast has become a god of blood, and the sky is red. Enormous war drums in a slow, crushing rhythm, struck iron, howling war horns that drag ${MOTIF} down into the depth, low strings that grind against each other. Terrible, majestic, no hope and no hurry. It breaks off. D phrygian.`,
    { tone: [['low', 40, -5]] },
  ),
  roundAndRound(
    'music/battle',
    84,
    144,
    ['frame drums', 'low drums', 'bowed lyre', 'old horns', 'low strings'],
    `Raiders attack the town. Fast, driving frame drums and low drums, a bowed lyre saws a restless pattern of short notes, low strings hammer along, old horns shout ${MOTIF} over it. Desperate, brave, rough, breathless. D minor.`,
  ),
  roundAndRound(
    'music/battle-2',
    84,
    132,
    ['low drums', 'frame drums', 'hurdy-gurdy', 'old horns', 'low strings'],
    `Raiders attack the town again, and it knows them by now. A stamping, angry rhythm of low drums and frame drums, a hurdy-gurdy grinds a rough drone and a short stubborn tune made of ${MOTIF}, low strings strike hard chords, old horns answer in short calls. Grim, stubborn, heavy, full of rage. D minor.`,
  ),
  roundAndRound(
    'music/wyrm',
    84,
    96,
    ['huge drums', 'low strings', 'war horns', 'struck iron'],
    `A gigantic worm attacks, and it is stronger than everything before. Huge low drums in heavy triplets, low strings that slide up and down by half tones like a body in the earth, war horns cry an alarm of two notes, struck iron. Overwhelming, dangerous, always moving. D phrygian.`,
  ),
  roundAndRound(
    'music/frost',
    80,
    108,
    ['muted plucked strings', 'high bowed strings', 'low drum'],
    `A wall of living cold is right behind us and gains on us. Muted plucked strings tick like a clock, high thin bowed notes like ice, a low drum pulses like a frightened heart, ${MOTIF} breaks off again and again. Cold, tense, never resolved, not loud. D minor.`,
  ),
  music(
    'music/last',
    140,
    80,
    ['lyre', 'bowed lyre', 'old horns', 'low strings', 'big drum'],
    `The last stretch of a long journey: behind us the cold stands as high as the mountains, ahead there is light. A steady, determined walking rhythm on a big drum, a lyre keeps going, ${MOTIF} passes through all the instruments one after the other and every time it is stronger, exhausted, defiant, full of hope, up to a broad climax shortly before the end that stays open. D dorian.`,
  ),
  music(
    'music/arrival',
    96,
    66,
    ['lyre', 'wooden flute', 'bowed lyre', 'low strings', 'frame drum'],
    `They have arrived. One breath of silence, then a lyre plays the old phrase in a major key for the first time, D F sharp G A, soft and disbelieving, a flute answers, strings open up, warm and wide, a broad, tearful, thankful melody with soft drums, then it grows calm and ends on a long, bright, peaceful chord. D major.`,
  ),
  music(
    'music/defeat',
    84,
    54,
    ['bowed lyre', 'low strings', 'lyre'],
    `The journey has ended in the snow. One bowed lyre alone plays ${MOTIF} very slowly and does not reach the last note, low strings carry it for a while like people who go on without speaking, a plucked lyre remembers the first three notes. Then all of them play the phrase together once more, wide and sorrowful, and it goes out like an ember. The music goes on through the whole recording, with short breaths but no long silence. Very slow, bare, dignified, no drama. D minor.`,
    { again: 1 },
  ),
];
