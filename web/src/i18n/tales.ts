/** The encounters by the wayside: what we see, what we can do and what comes of it. */
import type { Aftermath, Encounter, Ending } from '../generated/types';
import { format } from './format';

/** Whom an encounter is about, if it is about somebody. */
export interface Whom {
  /** One of our dead, and the stretch on which they died, counting from 1. */
  dead: string;
  leg: number;
  /** Who wants to go to them. */
  friend: string;
  /** Whom it is about if none of them is dead. */
  living: string | null;
}

export interface Tale {
  title: string;
  text: (beast: string, whom: Whom) => string;
  /** In the order of the simulation. `life` is the one who would be given, or whose name it is. */
  choices: readonly (string | ((life: string, whom: Whom) => string))[];
}

export const tales: Record<Encounter, Tale> = {
  dead_giant: {
    title: 'A Town Without Lamps',
    text: (beast) =>
      `A colossus lies across the road, years dead, and the wind goes through its ribs. On its back stands a town. The tables are laid, and one door is still swinging. ${beast} puts its nose to the dead one’s ear and waits for an answer.`,
    choices: ['Cut meat', 'Take the timbers', 'Keep watch with it', 'Walk on'],
  },
  gallows: {
    title: 'The Hanging Tree',
    text: () =>
      'They hang in the old oak, and a board says THIEVES OF MARROW. The crows have taken what they like. One of them is still holding on to his own rope with one hand, and has been since noon. He asks whether we are in a hurry.',
    choices: ['Cut him down', 'Take the boots', 'Walk on'],
  },
  toll: {
    title: 'The Scales',
    text: () =>
      'Torches on both sides of the road, and boars, and men with skulls for faces. Their speaker holds up a pair of scales. In one dish lies a loaf of bread, in the other a small carved man. Twenty food, he says, or one of us. It is all the same to him. The scales are perfectly level.',
    choices: ['Pay in food', (life) => `Give them ${life}`, 'Walk through them'],
  },
  plague_cart: {
    title: 'The Physician’s Cart',
    text: () =>
      'A physician stands beside his cart and does not answer. A spider has strung its web from his staff to his sleeve. The shelves are full of medicine, corked and labeled. Behind them lies something large, sewn into canvas, with a red cross on it. A rat waits until we have decided.',
    choices: ['Take the medicine', 'Burn the cart', 'Walk on'],
  },
  well: {
    title: 'The Count',
    text: () =>
      'An old woman stands at a well and talks into it. Her grandchild fell in this morning, and her arms are too old for the rope. The voice down there has stopped calling. It has begun to count, the way somebody taught it. It is at four hundred.',
    choices: ['Let somebody down', 'Walk on'],
  },
  surgeon: {
    title: 'The Blind Surgeon',
    text: (beast) =>
      `A blind woman sits by the road, her knives laid out on a cloth, smallest to largest. She puts an ear to ${beast}’s foreleg and listens for longer than is comfortable. There is rot behind the third rib, she says. She can cut it out. She has already picked the knife.`,
    choices: ['Let her cut', 'Ask her to stay', 'Walk on'],
  },
  spears: {
    title: 'Three Notes',
    text: () =>
      'The road leads through an old battle. Thousands of spears stand in the grass, and the evening wind plays on them, always the same three notes. Far off, against the sun, somebody is standing quite still. We wave. Nobody waves back.',
    choices: ['Collect the spears', 'Bury them all', 'Walk on'],
  },
  stag: {
    title: 'The White Stag',
    text: () =>
      'It stands between the trees as if we were late, white to the tips of its antlers. Snow falls on it, and nowhere else. The hunters count the meat, the old ones count the points, and both go quiet. It turns its head toward a path that was not there before.',
    choices: ['Shoot it', 'Follow it', 'Let it be'],
  },
  deserters: {
    title: 'Four Without Masks',
    text: () =>
      'Four Reavers kneel by the road, their masks laid out in front of them, and one axe. Without the masks they are very young. The thinnest opens his coat so that we can count his ribs. They only carried the ropes, they say. One of them cannot look at our tents.',
    choices: ['Take them in', 'Feed them', 'Kill them', 'Walk on'],
  },
  burning_village: {
    title: 'Smoke behind the Hill',
    text: () =>
      'First we smell bread, then hair. The village is burning, and Reavers walk from house to house, in no hurry. We lie in the grass and watch. One with antlers drags a woman in a red dress toward the carts. She has stopped screaming. She is looking straight at us.',
    choices: ['Fight for them', 'Loot with the others', 'Walk on'],
  },
  bone_shrine: {
    title: 'The Warm Shrine',
    text: () =>
      'Somebody has built a wall of skulls by the road, neatly, the way others stack firewood. In the middle hangs the skull of a giant, and under it stands a bowl. It is warm here, and not from the sun. The bowl is almost empty, and all of us think of the same thing at once.',
    choices: ['Fill the bowl', 'Smash it all', 'Walk on'],
  },
  calf: {
    title: 'The Calf',
    text: (beast) =>
      `It is as high as a barn, and it is crying. A colossus calf, born this year, has called until its voice gave out. When it sees ${beast}, it gets up, falls over its own legs, gets up again and tries to drink from the Rope Lift. Somebody has already given it a name.`,
    choices: ['Feed it', 'Slaughter it', 'Drive it away'],
  },
  frozen_choir: {
    title: 'The Frozen Choir',
    text: () =>
      'Five singers stand in a half circle, mouths open, white from head to foot, their books in front of them. The Frost came through in the middle of a verse. If you lay an ear against the smallest one, you can hear that it is not quite over. One note, very thin.',
    choices: ['Light fires', 'Listen', 'Walk on'],
  },
  smith: {
    title: 'The Smith on the Hill',
    text: () =>
      'One hill, one fire, one woman with arms like roof beams. Swords stand in the ground around her like a crop. In spring she turns swords into plows, in autumn plows into swords. This year, she says, spring forgot to come. She looks at our stone and holds up all her fingers.',
    choices: ['Buy blades', 'Take her forge along', 'Walk on'],
  },
  dream: {
    title: 'Two Moons',
    text: (beast) =>
      `${beast} has stopped. It is not tired, and it is not hungry. We let somebody down to its eye. In there it is night, with two moons, and a herd is walking, large ones and small ones, and a very small one in the middle. Out here the field is empty.`,
    choices: ['Dream with it', 'Drive it on'],
  },
  great_horn: {
    title: 'The King’s Horn',
    text: () =>
      'It lies in the heather like a fallen tower: the horn of the last king of the giants. One of us walks into it with a lantern and takes a while to come back. Up at the mouthpiece somebody has scratched a line, with a knife, in a hurry: ONE BREATH AND THEY ALL CAME.',
    choices: ['Blow it', 'Saw it into blocks', 'Walk on'],
  },
  indoor_voices: {
    title: 'Indoor Voices',
    text: () =>
      'Eleven people live behind one curtain and have not raised their voices in three generations. They talk with their hands, all at once. Three of them want to come along. Then the mother opens her shawl, and we see the difficulty. It is two weeks old, and it is waking up.',
    choices: ['Take them up', 'Give it something to sleep', 'Walk on'],
  },
  book_like_ours: {
    title: 'A Book Like Ours',
    text: () =>
      'In the town hall lies a book of names, as thick as a doorstep. Behind every name stands a trade, and how it ended. The last page breaks off in the middle of a line. The ink has dried, and the pen lies beside it, turned the right way round for whoever comes next.',
    choices: ['Finish the line', 'Take the shelves', 'Walk on'],
  },
  bell_rope: {
    title: 'The Bell Rope',
    text: () =>
      'A rope hangs down into the street, dark from many hands. On the wall beside it somebody has painted: RING WHEN IT IS WHITE IN THE NORTH. We turn around and look. It is white in the north.',
    choices: ['Ring it', 'Cut the bell down', 'Walk on'],
  },
  stable: {
    title: 'The Stable',
    text: (beast) =>
      `The gate is as high as a hill, and the straw is dust. ${beast} walks in without being told, turns around twice and lies down in a hollow that fits exactly. Above the trough there is a name, in letters taller than a man. We read it twice. It is ${beast}’s.`,
    choices: ['Let it sleep', 'Take the chains', 'Call it out'],
  },
  weighing_house: {
    title: 'The Weighing House',
    text: () =>
      'He trades by weight, he says, and only by weight. The scales are taller than he is, and the weights are the heads of kings. A fifth is for the house. The house has no roof.',
    choices: ['Ten stone for bread', 'Twenty wood for herbs', 'Walk on'],
  },
  lazar_house: {
    title: 'The Lazar House',
    text: () =>
      'Twelve beds, twelve candles, and a sister who has not slept since the harvest. She knits, so that her eyes stay open. The blanket has reached the road by now. There is always room for one more, she says, and does not ask who it is for.',
    choices: ['Leave the sick here', 'Take her along', 'Walk on'],
  },
  somebody_we_know: {
    title: 'Somebody We Know',
    text: (_, { dead, leg, friend }) =>
      `On the next dune stands ${dead} and waves with the whole arm, as always. We built the cairn ourselves, in stretch ${format.number(leg)}. The coat is dry, and the boots are clean. ${friend} is already at the rope and has not asked anybody.`,
    choices: [(life) => `Let ${life} go`, (_, { friend }) => `Hold ${friend} back`, 'Wave back'],
  },
  water_seller: {
    title: 'The Water Seller',
    text: (_, { living }) =>
      `He sits beside a well that has a lid and a lock. He does not want bread, and he does not want stone. He wants a name, he says, one that we are not using anymore. ${living ? `We have none of those. He looks at ${living} and dips his pen.` : 'He has a ledger for them. It is nearly full.'}`,
    choices: [(life) => `Sell him ${life}’s`, 'Break the lock', 'Walk on'],
  },
  wrong_direction: {
    title: 'The Wrong Direction',
    text: () =>
      'Somebody comes toward us, pulling a sled through the sand. The tracks lead back to the Sunvale. We say what is waiting in the north. The old one knows, and looks at our houses, our pots, our faces, and seems to search for the right words.',
    choices: ['Ask', 'Turn the sled around', 'Let it pass'],
  },
  the_ship: {
    title: 'The Ship',
    text: () =>
      'A ship stands on the dune, upright, with its anchor down. There is no sea on any of our maps. The deck has been swept, the lamps are filled, and in the log somebody has written the same three words for every day: no wind yet.',
    choices: ['Take it apart', 'Wait in its shadow', 'Walk on'],
  },
  laid_table: {
    title: 'The Laid Table',
    text: () =>
      'A long table stands in the clearing, with a white cloth, hot soup and a card at every place. The names on the cards are ours, spelled correctly. We count the chairs. There is one too many. The card in front of it says Ida. We know no Ida.',
    choices: ['Sit down', 'Take the pots and go', 'Walk on'],
  },
  nobody_dies_here: {
    title: 'Nobody Dies Here',
    text: () =>
      'Forty beds stand between the stems, made up in white, and in every one of them somebody is smiling. The sister walks up and down with a lamp. Nobody has died here in eleven years, she says. We ask how many have gone home. She straightens a blanket.',
    choices: ['Let her treat ours', 'Take from her shelves', 'Walk on'],
  },
  gap_in_the_ring: {
    title: 'The Gap in the Ring',
    text: () =>
      'Seven children dance in a ring of mushrooms. Their shoes are worn through, and after that their socks. They do not look up, and they do not miss a step. There is a gap in the ring. It is exactly as wide as one of us.',
    choices: ['Pull them out', 'Burn the ring', 'Walk on'],
  },
  red_caps: {
    title: 'Forty Red Caps',
    text: (beast) =>
      `Forty red caps grow in a perfect circle, and nothing has ever nibbled at one of them. That should give us something to think about. ${beast} already has its mouth open.`,
    choices: ['Let it eat', 'Pick them for us', 'Lead it around'],
  },
  everything_they_had: {
    title: 'Everything They Had',
    text: (beast) =>
      `The water is clear, and ${beast} is walking across a roof. Below us a giant lies on its side with a whole town on its back. Stoves, stone lions, a staircase, eleven wardrobes. Nothing is missing. They kept everything, and then it became deep.`,
    choices: ['Dive for it', 'Give them something of ours', 'Walk on'],
  },
  good_chair: {
    title: 'The Good Chair',
    text: () =>
      'A raft, an old woman, a dog and a chair. The chair is oak, carved all over, and takes up most of the raft. She would be glad to come along, she says. The dog, too. The chair, too. We explain about the weight. She explains about the chair.',
    choices: ['Take all of it', 'Without the chair', 'Walk on'],
  },
  keeps_the_light: {
    title: 'Somebody Keeps the Light',
    text: () =>
      'A lighthouse stands in the water up to its door. A child of nine keeps the lamp. The father went to look for the others and said not to let it go out. The child’s hair was short then, and now it is long. There is oil for two more nights, and the child asks what time it is.',
    choices: ['Bring wood', 'Take the child along', 'Walk on'],
  },
  it_passes: {
    title: 'It Passes',
    text: (beast) =>
      `The gulls are gone, and the water has gone flat. Something swims beneath us. We see an eye, after a while a flank, and after a longer while more of the flank. ${beast} stands still and lifts its hooves out of the way, one after the other, very politely.`,
    choices: ['Put out the lamps', 'Blow the horn', 'Walk on'],
  },
};

export interface EndingFacts {
  beast: string;
  joined: readonly string[];
  lost: readonly string[];
  /** Whose names it was about: the dead one or the one that was sold, then whoever wanted to go there. */
  whom: readonly string[];
}

const all = (names: readonly string[]) => format.list(names);

export const endings: Record<Ending, (facts: EndingFacts) => string> = {
  giant_carved: ({ beast }) =>
    `The cold had kept it well. We cut the meat in blocks, like peat, and nobody said whose it was. ${beast} would not look at us. Far behind, something had caught the smell and began to howl.`,
  giant_stripped: () =>
    'The beams came out easily. On one of them somebody had marked the height of a child, year after year, up to the door latch.',
  giant_stirred: () =>
    'We were pulling at the third beam when the roof got up and flew. Crows, as large as dogs, and they had not eaten well lately.',
  giant_mourned: ({ beast }) =>
    `We lit a fire on its back and one on ours. ${beast} lay down beside it, skull against skull, and for one night breathed for both of them.`,
  giant_passed: () => 'We went around it on the grass. The door was still swinging when the hill took it out of sight.',

  hanged_freed: ({ joined }) =>
    `${all(joined)} drank a whole bucket, fell asleep standing and woke up asking for work. Nobody mentions the scarf.`,
  hanged_robbed: () =>
    'Good boots, hardly worn, and some other things they had no more use for. The one on the rope watched us choose and said that the left one pinches.',
  hanged_passed: () => 'We said that we were. He thanked us for stopping, and changed hands.',

  toll_paid: () =>
    'They weighed every loaf and gave one back, because it was moldy. The boars made room. For a while nobody from the clan will touch us. They are strict about that.',
  toll_life: ({ lost }) =>
    `${all(lost)} took off the good coat, folded it and left it for somebody. The boars made room. They helped with the last step, very politely.`,
  toll_broken: ({ beast }) =>
    `${beast} did not even slow down. The loaf rolled one way, the carved man the other. Then they reached for their axes.`,

  plague_taken: () =>
    'Twenty bottles, and every cork had held. We kept the straw as well, for the beds. When we looked around for the rat, it was gone.',
  plague_burnt: () =>
    'It burned green, then blue, then like any other fire. The physician bowed a little as he went. Somebody bowed back.',
  plague_passed: () => 'We held our breath as we went by. Some of us were still holding it at supper.',

  well_saved: ({ joined }) =>
    `The child came up blue, furious and still counting. The old woman packed everything she had in the time it takes to boil an egg. ${all(joined)} are coming with us.`,
  well_rope_torn: ({ joined, lost }) =>
    `The child came up. The rope was old and did not hold a second time. We called for ${all(lost)} until the old woman told us to stop. ${all(joined)} came with us and has not counted since.`,
  well_passed: () => 'We heard it for a long while. Somewhere after five hundred the wind was louder.',

  surgeon_cut: ({ beast }) =>
    `What she took out filled two barrows and smelled like a cellar. ${beast} screamed once. We felt it in our teeth. The wound is clean, she said, and wiped the knife on her sleeve.`,
  surgeon_joined: ({ joined }) =>
    `She counted the steps from the rope to the hearth, once, and has not needed a hand since. Her name is ${all(joined)}. She says that all of us smell of too little sleep.`,
  surgeon_passed: () => 'She nodded as if she had heard that before, and rolled up the cloth, smallest to largest.',

  spears_taken: () =>
    'We took the good ones, ash wood, hardly bent. The wind is down to two notes. The one against the sun never moved.',
  spears_rise: () =>
    'The fortieth spear would not come loose. Somebody was still holding it. And out there, against the sun, the other one finally waved back.',
  spears_buried: () =>
    'We dug until we could not see what we were digging. The one against the sun came last. He had only been leaning on his spear, all this time, waiting to be relieved.',
  spears_passed: ({ beast }) => `The three notes stayed in our heads. ${beast} walked in time with them.`,

  stag_hunted: () =>
    'It did not run. It was a great deal of meat, and it stayed warm far too long. Behind us the Frost lengthened its stride.',
  stag_followed: () =>
    'It never hurried and never let us come closer than a stone’s throw. By evening we were back on the road, much farther along, and there were no tracks behind us. Not even ours.',
  stag_spared: ({ beast }) =>
    `We stood there until it had finished looking at us. ${beast} lowered its head almost to the ground. It has never done that for us.`,

  deserters_joined: () =>
    'They sleep in one corner, all four, like puppies. By morning the ropes were coiled, the pots scrubbed and the axes sharp. Nobody had asked them about the axes.',
  deserters_fed: () =>
    'They ate standing up, looking over their shoulders. The youngest drew us a map in the dust: where the clan waits, and where it sleeps.',
  deserters_slain: () =>
    'It was quick. They were too tired to stand. The axes are good. In one of the masks there was a letter home, two lines long. It begins: I am eating well.',
  deserters_passed: () => 'They stayed on their knees until we were past. One of them waved, out of habit.',

  village_saved: ({ beast, joined }) =>
    `${beast} came over the hill and into the smoke. ${all(joined)} are running for the rope. The woman in the red dress is running the other way, after the one with the antlers. She has found a shovel.`,
  village_looted: () =>
    'Nobody stopped us. They took us for latecomers. We found flour, nails and a kettle that was still warm. The one with the antlers nodded to us, as one does.',
  village_passed: () =>
    'Behind the next hill the wind turned, and there was nothing left to smell. Nobody wanted bread that evening.',

  shrine_fed: ({ beast }) =>
    `It drank without a sound. Behind us the white wall stopped, as if it had remembered something. ${beast} licked the cut and seemed to like it.`,
  shrine_smashed: () =>
    'Every skull broke with the same small noise. There were names on the inside, in a very neat hand. Before long we heard hounds, looking for what we had scattered.',
  shrine_passed: () => 'We walked on the other side of the road. It was warm there, too.',

  calf_fed: ({ beast }) =>
    `It ate the food, the sacks and somebody’s hat. Now it trots along between ${beast}’s legs, where no rain falls, and ${beast} walks as if it were carrying eggs.`,
  calf_slaughtered: ({ beast }) =>
    `It came when we called it by its name. ${beast} stood with its face to the wind until we were done, and has not turned it back to us since.`,
  calf_chased: () =>
    'We threw stones until it understood. It followed us all the same, exactly as far behind as we can throw.',

  choir_thawed: ({ joined }) =>
    `We lit fires in a ring. ${all(joined)} breathed in, at the same moment, and sang the next word. The others only dripped.`,
  choir_silent: () =>
    'We lit fires in a ring. They thawed into what they were. The note went on for a moment without them.',
  choir_heard: ({ beast }) =>
    `We stood with our ears against the cold, and it was the best music any of us had ever heard. One note below them, ${beast} was humming along.`,
  choir_passed: () => 'Somebody in the last tent finished the verse, very quietly. Nobody told them to stop.',

  smith_paid: () =>
    'She worked without a word. In the end the blades lay in a row, each with a small ear of wheat stamped near the grip. Habit, she said.',
  smith_joined: ({ joined }) =>
    `It took two ropes, nine people and words that children should not hear. ${all(joined)} sat on the anvil all the way up and gave directions.`,
  smith_passed: () => 'For a long while we heard the hammer. Then it stopped, and we walked a little faster.',

  dream_shared: ({ beast }) =>
    `We lay down in the moss with an ear to the hide. All of us dreamed the same road, seen from above, where it splits, and what waits on either arm. ${beast} was very careful when it got up.`,
  dream_broken: () =>
    'It took the horn, four sticks and a lot of shouting. It went in the end. When we looked into its eye again, there was only the road.',

  horn_blown: () =>
    'It took all of us and one breath. First came a family of foxes, very fast. Then the ground hummed, and from three horizons, one after the other, something answered.',
  horn_sawn: ({ beast }) =>
    `It came apart in clean white blocks, ringed like a tree. We counted the years to nine hundred and stopped. The dust is said to help against fever, so we swept it up as well. ${beast} had turned its ears away.`,
  horn_passed: ({ beast }) =>
    `We left it to the heather. For a moment ${beast} stood beside it, and it was the first time that we ever saw it look small.`,

  voices_taken: ({ joined }) =>
    `${all(joined)} came up the rope without a sound. The mother hummed so low that only the planks heard it. The child yawned, looked at all of us, one after the other, and decided against it.`,
  voices_cried: ({ joined }) =>
    `It took one look at the rope and filled its lungs. ${all(joined)} are aboard. All along the street, one after the other, the shutters are opening.`,
  voices_hushed: ({ joined }) =>
    `It sleeps, with our herbs on its tongue. ${all(joined)} look under the shawl every few steps, and by now everybody else does, too.`,
  voices_passed: () => 'They waved with both hands. In their language, that is a shout.',

  book_finished: () =>
    'It was only one word, and we all knew which. Then somebody began to copy the names, and nobody asked why. Two hundred and twelve. They weigh nothing.',
  book_stripped: () =>
    'Good oak, dry as bone. We piled the books on the floor first, in the right order. The last shelf came down on its own, and somewhere up the street a bed creaked.',
  book_passed: () => 'We closed it. It seemed rude to leave it open.',

  bell_rung: () =>
    'The whole city got up, formed rows and walked past us to the north, as it had been taught. It took a long time. Then the white stopped.',
  bell_cut: () =>
    'It fell more slowly than we had feared and more loudly than we had hoped. We took the beam it had hung from and the stones it had broken out of the wall, and tried to whisper while we did it.',
  bell_passed: () => 'Somebody tied the rope up higher, out of reach of children. There are no children here.',

  stable_slept: ({ beast }) =>
    `${beast} slept as it has never slept with us. Twice its legs ran off somewhere without it. We swept the straw together afterward, for whoever comes next.`,
  stable_stripped: () =>
    'They were open. They had always been open. We broke them out of the wall all the same, and took the stones along, and then the trough.',
  stable_left: ({ beast }) =>
    `We called, and in the end it came. ${beast} looked back at the gate for as long as there was a gate.`,

  scales_bread: () =>
    'He laid our stone on one side and a king on the other, thought about it, and added a small queen. The bread was still warm. We did not ask from where.',
  scales_herbs: () =>
    'Twenty logs against one sack of leaves, and the sack went down. Some things are heavier than they look, he said.',
  scales_passed: () => 'He wished us a light journey. We think that he meant it kindly.',

  lazar_left: ({ lost }) =>
    `She wrote down ${lost.length === 1 ? 'one name' : `${format.words(lost.length)} names`}: ${all(lost)}. Then she closed the door, very softly, because somebody in there had just fallen asleep.`,
  lazar_sister: ({ joined }) =>
    `${all(joined)} blew out eleven candles and left one, in case. The blanket is aboard. It took four of us to carry it.`,
  lazar_passed: () => 'She nodded and went on knitting. The hen in the last bed did not look up.',

  dune_fetched: ({ whom: [dead, friend] }) =>
    `${friend} came back with four full skins and set them down by the fire. ${dead} says hello. That was all, and nobody asked twice.`,
  dune_stayed: ({ whom: [dead, friend] }) =>
    `${friend} ran the last stretch. At the top ${dead} moved over, the way one makes room on a bench. When the sand had settled, there was only the dune.`,
  dune_held: ({ whom: [, friend] }) => `It took three of us. ${friend} watched the dune until it was dark.`,
  dune_waved: () => 'We all waved. It is only polite. When we looked again, there were two of them.',

  seller_paid: ({ whom: [name] }) =>
    `He wrote it down, blew on the ink and shut the book. ${name}. It was the last time that anybody said it. The water was cold, and there was a great deal of it.`,
  seller_robbed: () =>
    'The lock was older than the well. He did not get up. He only turned a page and asked how that is spelled, what we are called.',
  seller_dry: () =>
    'The well was dry. So was he. He put his pen down, very carefully, and all around us the sand began to get up.',
  seller_passed: () => 'He wished us a good journey, each of us by name.',

  sled_asked: () =>
    'So the old one told us who waits on the road, and where it splits. And then, because we had asked, what it is like in the valley. Nobody sang that evening.',
  sled_turned: ({ joined }) =>
    `${all(joined)} sat on the sled, looking back the way we had come, and let us pull. “If it is all the same to you, I will walk again tomorrow,” the old one said. Until this land ends the sled goes beside us.`,
  sled_passed: () => 'We looked back three times. The sled did not.',

  ship_stripped: () =>
    'Good planks, and not one of them had ever been wet. Below deck stood forty hammocks, all of them made.',
  ship_stirred: () =>
    'Under the keel it was cool, and so somebody was lying there. The whole crew. They thought that it was their watch.',
  ship_rested: ({ beast }) =>
    `${beast} lay down beside it, side by side, like two of a kind. When we left, the sails were full, and there was still no wind.`,
  ship_passed: () => 'We walked on. Behind us somebody rang the bell, for the change of the watch.',

  table_sat: () =>
    'There were second helpings, and nobody had cooked. When we got up we pushed the chairs back in, as one does. One of them was still warm.',
  table_taken: () =>
    'We took the pots and left the cards. Behind us somebody begins to hum. It does not sound angry. It sounds like somebody who has only just laid the table.',
  table_passed: () => 'We walked on, past all that soup. It felt rude.',

  beds_treated: () =>
    'She laid a hand on each of them, and that was all. They got up, thanked her by name, and would have liked to stay for the evening.',
  beds_stocked: () => 'She held the lamp for us, so that we could read the labels. “Take the good ones,” she said.',
  beds_risen: () =>
    'A shelf creaked. All forty of them sat up at once, and smiled at us, and put their feet on the floor.',
  beds_passed: () => 'She asked us to be quiet on the way out.',

  ring_broken: ({ joined }) =>
    `${all(joined)} let go of the others. They danced beside us for another hour, and then they noticed that their feet hurt.`,
  ring_closed: ({ joined, lost }) =>
    `${all(joined)} came away. Then the ring closed again. ${all(lost)} had taken the empty place, and did not miss a step.`,
  ring_burnt: () => 'They are cold now, and they know it.',
  ring_passed: () => 'For a while we walked in step, and nobody noticed.',

  caps_eaten: ({ beast }) =>
    `${beast} ate all forty, and then it licked the grass, the stones and a hare. It looked at us with eyes as large as plates, and walked on as if nothing had happened.`,
  caps_dreamt: ({ beast }) =>
    `${beast} ate all forty. Now it dreams, with its eyes open, and in the dream there is somewhere it has to be.`,
  caps_picked: ({ beast }) =>
    `We picked them all, and ${beast} watched us count. We told it that they are not good for it. It did not believe a word.`,
  caps_passed: ({ beast }) => `${beast} looked back four times. So did we.`,

  sunk_raised: () =>
    'Up came four stone lions and a doorstep. The doorstep is worn down in the middle. We put it where people will step on it.',
  sunk_kept: ({ lost }) =>
    `We waited for the bubbles. There were a few, and they were in no hurry. ${all(lost)} had seen the staircase and wanted to know where it went.`,
  sunk_given: () =>
    'We let the beams go one after the other. They sank slowly, and somebody said that it looked as if they were being taken in. Since then the water has been a little lower.',
  sunk_passed: () => 'Somebody took off a hat. It fell in, and we let it.',

  chair_taken: ({ joined }) =>
    `It took nine of us and all afternoon. ${all(joined)} sits by our fire now as if the town had been built around her. The dog has chosen somebody’s hat.`,
  chair_left: ({ joined }) =>
    `${all(joined)} did not look back at it. The dog did, until there was nothing left to look at.`,
  chair_passed: () => 'She sat down in it again and wished us less luggage.',

  light_fed: () =>
    'We stacked the wood under the stairs. She counted it twice and wrote the number on the wall, below all the others. For a long while we saw the light behind us, and in it the Frost, standing still.',
  light_taken: ({ joined }) =>
    `${all(joined)} blew out the lamp alone, and then stood there for a while, with one hand on the glass. “I am used to staying awake,” said the child.`,
  light_passed: () => 'The light followed us for a long time, one sweep after the other.',

  great_hushed: () =>
    'We put out every lamp and stood there in the dark. It took until evening, and nobody spoke. Something looked at us, once, without any hurry, and thought no worse of us.',
  great_carried: ({ beast }) =>
    `It rose below us until ${beast} stood on its back like a bird. It carried us a good way and let us down gently. Then it listened whether anybody would blow again.`,
  great_rose: () =>
    'It came up to see who was calling. It did not mean any harm. It has just never been told how large it is.',
  great_passed: () => 'It took until evening. We do not know whether it noticed.',
};

/** The same in a few words, for the last page of the book. */
export const deedsOfTheRoad: Record<Ending, string> = {
  giant_carved: 'We ate from a dead giant.',
  giant_stripped: 'We took the beams of an empty town.',
  giant_stirred: 'We woke the crows of an empty town.',
  giant_mourned: 'We sat with a dead giant for a night.',
  giant_passed: 'We walked around a dead giant.',
  hanged_freed: 'We cut a man down from the oak.',
  hanged_robbed: 'We took the boots of the hanged.',
  hanged_passed: 'We left a man holding on to his own rope.',
  toll_paid: 'We paid the clan in bread.',
  toll_life: 'We paid the clan with one of us.',
  toll_broken: 'We did not pay the clan.',
  plague_taken: 'We took the physician’s medicine.',
  plague_burnt: 'We burned the physician and his cart.',
  plague_passed: 'We held our breath beside a cart.',
  well_saved: 'We pulled a child out of a well.',
  well_rope_torn: 'We pulled a child out of a well and left one of us in it.',
  well_passed: 'We did not stop at the well.',
  surgeon_cut: 'We let a blind woman cut the beast.',
  surgeon_joined: 'We took in a blind surgeon.',
  surgeon_passed: 'We had no use for a surgeon.',
  spears_taken: 'We took spears from the dead.',
  spears_rise: 'We took spears from the dead, and they objected.',
  spears_buried: 'We buried an army.',
  spears_passed: 'We walked through an army and did not stop.',
  stag_hunted: 'We shot the white stag.',
  stag_followed: 'We followed the white stag.',
  stag_spared: 'We let the white stag go.',
  deserters_joined: 'We took in four Reavers.',
  deserters_fed: 'We fed four Reavers.',
  deserters_slain: 'We killed four Reavers on their knees.',
  deserters_passed: 'We left four Reavers by the road.',
  village_saved: 'We fought for a village that was not ours.',
  village_looted: 'We looted a burning village.',
  village_passed: 'We watched a village burn.',
  shrine_fed: 'We filled the bowl.',
  shrine_smashed: 'We broke the warm shrine.',
  shrine_passed: 'We passed the warm shrine.',
  calf_fed: 'We fed the calf.',
  calf_slaughtered: 'We ate the calf.',
  calf_chased: 'We threw stones at the calf.',
  choir_thawed: 'We thawed the choir, and some of it sang.',
  choir_silent: 'We thawed the choir. It did not sing.',
  choir_heard: 'We listened to the choir.',
  choir_passed: 'We left the choir in the middle of a verse.',
  smith_paid: 'We bought blades from the smith.',
  smith_joined: 'We pulled a forge up on a rope.',
  smith_passed: 'We had no use for a smith.',
  dream_shared: 'We dreamed what the beast dreamed.',
  dream_broken: 'We woke the beast.',
  horn_blown: 'We blew the king’s horn.',
  horn_sawn: 'We sawed up the king’s horn.',
  horn_passed: 'We left the king’s horn to the heather.',
  voices_taken: 'We took in a family that talks with its hands.',
  voices_cried: 'We took in a child, and it woke a city.',
  voices_hushed: 'We put a child to sleep.',
  voices_passed: 'We waved back at a curtain.',
  book_finished: 'We finished a line in somebody else’s book.',
  book_stripped: 'We took the shelves of a town hall.',
  book_passed: 'We closed a book of names.',
  bell_rung: 'We rang, because it was white in the north.',
  bell_cut: 'We cut down a bell.',
  bell_passed: 'We did not ring.',
  stable_slept: 'We let the beast sleep in its own bed. It had its name long before we thought of it.',
  stable_stripped: 'We took the chains out of the stable.',
  stable_left: 'We called the beast out of its stable.',
  scales_bread: 'We paid for bread with stones.',
  scales_herbs: 'We paid for herbs with wood.',
  scales_passed: 'We had nothing to weigh.',
  lazar_left: 'We left our sick with the sister.',
  lazar_sister: 'We took the sister along, and her blanket.',
  lazar_passed: 'We walked past twelve candles.',
  dune_fetched: 'One of us went to see the dead, and came back with water.',
  dune_stayed: 'One of us went to see the dead, and stayed.',
  dune_held: 'We held somebody back from a dune.',
  dune_waved: 'We waved to somebody whom we had buried.',
  seller_paid: 'We sold a name.',
  seller_robbed: 'We broke the lock of a well.',
  seller_dry: 'We broke the lock of a well, and it was empty.',
  seller_passed: 'We kept our names.',
  sled_asked: 'We asked somebody who had been to the valley.',
  sled_turned: 'We turned a sled around.',
  sled_passed: 'We let somebody walk into the winter.',
  ship_stripped: 'We took a ship apart in the desert.',
  ship_stirred: 'We took a ship apart in the desert, and the crew was still there.',
  ship_rested: 'We rested in the shadow of a ship.',
  ship_passed: 'We passed a ship that was waiting for the wind.',
  table_sat: 'We sat down at a table that was laid for us.',
  table_taken: 'We stole the soup from a table that was laid for us.',
  table_passed: 'We walked past a table that was laid for us.',
  beds_treated: 'We left our sick to a sister for whom nobody dies.',
  beds_stocked: 'We emptied a shelf beside forty beds.',
  beds_risen: 'We woke forty people who had not got up in eleven years.',
  beds_passed: 'We walked past forty beds on tiptoe.',
  ring_broken: 'We pulled three children out of a dance.',
  ring_closed: 'We pulled three children out of a dance, and one of us took their place.',
  ring_burnt: 'We burned a ring, and the dance was over.',
  ring_passed: 'We let seven children dance on.',
  caps_eaten: 'We let the beast eat forty red caps.',
  caps_dreamt: 'We let the beast eat forty red caps, and it dreamt.',
  caps_picked: 'We picked forty red caps before the beast could.',
  caps_passed: 'We led the beast around forty red caps.',
  sunk_raised: 'We took four lions from a town below the water.',
  sunk_kept: 'We dived for the lions of a drowned town, and one of us stayed with them.',
  sunk_given: 'We gave a drowned town some wood for the winter.',
  sunk_passed: 'We walked across the roofs of a drowned town.',
  chair_taken: 'We carried a chair that was heavier than all of us.',
  chair_left: 'We talked an old woman out of her chair.',
  chair_passed: 'We passed a raft with a very good chair.',
  light_fed: 'We brought wood to a child who keeps a light.',
  light_taken: 'We took a child along, and the light went out.',
  light_passed: 'We passed a child who keeps a light.',
  great_hushed: 'We put out our lamps for something large.',
  great_carried: 'We blew the horn, and something large gave us a ride.',
  great_rose: 'We blew the horn, and something large came to look.',
  great_passed: 'Something large swam past below us.',
};

/** What a decision brings later on, for the messages. `frost`: ticks it falls back for it. */
export const aftermath: Record<Aftermath, (names: readonly string[], beast: string, frost: number) => string> = {
  spy_strikes: (names) => `${all(names)} has let down the rope. The scarf is gone. Under it is the mark of the clan.`,
  deserters_turn: (names) => `${all(names)} have put their masks back on.`,
  deserters_prove: (names) => `${all(names)} stood with us. Their masks are burning in the hearth.`,
  captive_returns: (names) => `${all(names)} is back, with a mask and an axe.`,
  fever_breaks_out: (names) => `It was in the straw. ${all(names)} ${names.length > 1 ? 'have' : 'has'} the fever.`,
  forge_hot: () => 'The forge is hot. New blades, each with a small ear of wheat.',
  light_seen: () => 'Three travelers wait by the road ahead. “We saw a light,” they say.',
  chair_burnt: (names) =>
    `There was no wood left. ${names.length > 0 ? `${all(names)} carried the chair down herself` : 'We carried the chair down'}. It burned longer than anything we ever built.`,
  ida_comes: () => 'Nobody says anything about the card that lay before the empty chair.',
  giants_answer: () => 'Far away the giants call back. The attackers hear it, too, and run.',
  calf_hurt: (_, beast) => `The calf is hurt. It hides behind ${beast}’s leg.`,
  calf_dies: (_, beast) => `The calf is dead. ${beast} tried twice to lift it.`,
  calf_falls_behind: () => 'The calf is falling behind. It is trying very hard.',
  calf_lost: () => 'The calf could not keep up. We heard it for a while.',
  calf_parts: (_, __, frost) =>
    `The calf has found its mother’s track and is off at a gallop. It fell over twice. The track is a short cut: ${format.span(frost)} more before the Frost.`,
};
