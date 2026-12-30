# Sound

All sounds and the music are made by the sound model of Codex, see [mitarbeit.md](mitarbeit.md). The repo holds the orders, the tools and the finished MP3s, not the raw recordings.

```
scripts/sound/orders.ts   every sound as an order: name, length, what you should hear
scripts/sound/order.ts    has Codex place the order and collects every finished recording
scripts/sound/cut.ts      separates variants, matches the loudness, closes loops, writes MP3s and cuts.ts
scripts/sound/listen.ts   records what really comes out of the built game, and measures it
web/public/sound          the MP3s
web/src/sound             sound engine: mixing desk, library, ambient sounds, music
web/src/world/life/ear.ts          what you hear of each event of the simulation
web/src/world/life/soundscape.ts   what you hear without an event: steps, breath, wind, fire, life in the town
```

## What you should hear

- The world sounds handmade: wood, rope, fur, stone. Recorded close and dry, nothing electronic, no speech. The music is played by a few people on old instruments, as if they sat by the fire.
- **One motif** holds it all together: five rising notes, D F G A C, that fall back to the low D. It comes up in every piece, upside down in the ruins, distorted on the red way, and at the arrival for the first time in a major key.
- **Between two pieces there is about a minute of quiet.** Then you hear the land. Music without a break wears out, because a journey takes half an hour.
- What you hear tells you something: the town creaks louder the more crooked and heavy it sits. Every land has its own footfall. Every lamp that goes on is one of us.

## Which music when

The rules are written as pure functions in `web/src/sound/score.ts`, what the music wants to know from the game in `accompany.ts`.

| What happens | Piece |
| --- | --- |
| Title screen, setting out | `title`, `begin` |
| The Wyrm is here | `wyrm` |
| A fight: several foes or one big one are close | `battle` and `battle-2` in turn |
| Somebody is there whom you should not fight, or the Frost is less than 20 seconds away | `frost`, at most 75 seconds in one go |
| The beast is red | `red-1` to `red-3` |
| Everybody sits by the fire | `fire` |
| The last stretch | `last`, once |
| Night | `night` and `night-2` in turn, then the piece of the land |
| otherwise | the piece of the land. Meadows and mountains, where you are the longest, have two |
| The end | `arrival` or `defeat`, once. While the Frost takes the beast there is no music at all, `defeat` begins in the silence after it |

From top to bottom: the upper one pushes out the lower one. `battle`, `wyrm` and `frost` run in a loop as long as their reason lasts, and four seconds longer. After that there is quiet for a while.

## The mix

- `cut.ts` brings everything to the same loudness by ITU-R BS.1770: single sounds to −18 LUFS in the loudest tenth of a second, ambient sounds to −23 and music to −20 as a whole. How loud something is in the game is written only in `web/src/sound/mix.ts`, in decibels on top of that.
- Three sliders: music, world, interface. Plus one switch, the N key. When paused, world and music sound as if through a wall. Before big moments music, wind and fire step back (`ducks`).
- Music is compressed slightly: otherwise whatever is plucked stands far above everything you want to hear next to it.
- **Whatever keeps coming back makes you tired.** That is why the steps are heavy after a rest and get quieter the longer the walk goes on. Ambient sounds contain no calls, otherwise the same bird comes every forty seconds: lark, falcon, owl and gull call one at a time, from a random direction (`CALLS` in `soundscape.ts`).
- `every` and `most` in `mix.ts` keep everything from sounding at once at triple speed.
- Only what is needed gets loaded, and nothing before the first click: no browser allows sound before that. Whoever turns the sound or a slider off completely loads none of it (`hears` in `sound/index.ts`). A piece of music that fails to load is tried again after 20 seconds. What comes too late is left out. At most around 170 MB of sound lie unpacked in memory (`library.ts`).
- **MP3, because every browser can play it.** Opus would be smaller, but Safari is unreliable with it.

## Adding a sound

1. A line in `orders.ts`: `takes` for several variants on one recording, `one` for a single sound, `air` for something without an end, `music`, `roundAndRound` for music in a loop, `sting` for a few notes.
2. `node scripts/sound/order.ts <Name>`, then `node scripts/sound/cut.ts <Name>`. A recording takes about seven seconds.
3. A line in `mix.ts`, the compiler demands it.
4. Use it: in `ear.ts` for an event, otherwise where the picture knows the exact moment, with `scene.sound(name, x)`. A sound that nobody uses makes `sound.test.ts` fail.
5. `npx vite build` and record with `listen.ts`.

What has turned out:

- The model keeps variants apart only from three seconds of distance on. `takes` sees to that.
- If a recording sounds too dull or too sharp, `tone` in the order helps: a few decibels around a frequency. `from` leaves off the beginning.
- A failed recording gets `again: 1`: a different number is a different attempt. It takes “ends in silence” literally, and then it is over after a quarter.
- If the model refuses something, do not rephrase it, but leave it out or take another sound.
- Codex may only write into its own folder for this and needs no network. `order.ts` fetches the files with the helper program of the plugin. The links are valid for ten minutes.
- `gpt-6.2-sol` places the orders, but it cannot hear. For listening `gpt-6.3-astra` is suited: put files with meaningless names into a folder and ask what it hears.
