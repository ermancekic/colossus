/** The encounters by the wayside: what we see, what we can do and what comes of it. */
import type { Aftermath, Encounter, Ending } from '../generated/types';
import { format } from './format';

export interface Tale {
  title: string;
  text: (beast: string) => string;
  /** In the order of the simulation. `life` is the one who would be given. */
  choices: readonly (string | ((life: string) => string))[];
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
      'A physician stands in the fog beside his cart and does not answer. A spider has strung its web from his staff to his sleeve. The shelves are full of medicine, corked and labeled. Behind them lies something large, sewn into canvas, with a red cross on it. A rat waits until we have decided.',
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
};

export interface EndingFacts {
  beast: string;
  joined: readonly string[];
  lost: readonly string[];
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
  choir_heard: () =>
    'We stood with our ears against the cold, and it was the best music any of us had ever heard. Nobody noticed how white the light had become.',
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
    `It came apart in clean white blocks, ringed like a tree. We counted the years to nine hundred and stopped. ${beast} had turned its ears away.`,
  horn_passed: ({ beast }) =>
    `We left it to the heather. For a moment ${beast} stood beside it, and it was the first time that we ever saw it look small.`,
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
};

/** What a decision brings later on, for the messages. `frost`: ticks it falls back for it. */
export const aftermath: Record<Aftermath, (names: readonly string[], beast: string, frost: number) => string> = {
  spy_strikes: (names) => `${all(names)} has let down the rope. The scarf is gone. Under it is the mark of the clan.`,
  deserters_turn: (names) => `${all(names)} have put their masks back on.`,
  deserters_prove: (names) => `${all(names)} stood with us. Their masks are burning in the hearth.`,
  captive_returns: (names) => `${all(names)} is back, with a mask and an axe.`,
  fever_breaks_out: (names) => `It was in the straw. ${all(names)} ${names.length > 1 ? 'have' : 'has'} the fever.`,
  forge_hot: () => 'The forge is hot. New blades, each with a small ear of wheat.',
  giants_answer: () => 'Far away the giants call back. The attackers hear it, too, and run.',
  calf_hurt: (_, beast) => `The calf is hurt. It hides behind ${beast}’s leg.`,
  calf_dies: (_, beast) => `The calf is dead. ${beast} tried twice to lift it.`,
  calf_falls_behind: () => 'The calf is falling behind. It is trying very hard.',
  calf_lost: () => 'The calf could not keep up. We heard it for a while.',
  calf_parts: (_, __, frost) =>
    `The calf has found its mother’s track and is off at a gallop. It fell over twice. The track is a short cut: ${format.span(frost)} more before the Frost.`,
};
