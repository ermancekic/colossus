# Art style

Settled after the style test of 24 December 2026. Reference: `docs/bilder/stilprobe.png` and in Pixelator the assets `probe-ruecken`, `zelt`, `haus`, `seilaufzug`, `probe-bewohner` and `probe-weideland`.

![Style test](bilder/stilprobe.png)

## Principles

- **Everything comes from Pixelator**, drawn with its drawing operations. No image generators, no scripts that produce pixels, no editing of images afterward.
- **Handmade and warm.** Wood, straw, rope, woven cloth, shaggy fur. A small folk built all of it themselves. Nothing is smooth, new or technical.
- **Large, clean areas.** 3 to 4 tones per material, clear clusters, no noise. Single pixels only for eyes, highlights, blossoms.
- **The colossus catches the eye.** It has the richest colors. The farther back a layer lies, the paler and calmer it is.

- **The world is big and epic.** Feedback of 24 December 2026. At 1080p you see 960×540 world pixels, so double magnification. The colossus towers over trees and hills, but behind it stand mountains that make it look small. Twelve layers pass by at different speeds, from the giant wall on the horizon to dark blades of grass right in front of your eye. Now and then something unforgettable passes by: a tree as big as a mountain, a sunken statue, another colossus in the haze.

## What is fixed

| | |
| --- | --- |
| Light | from the upper right, warm. Shadows fall to the lower left and get cooler (plum, teal). The warm valley lies to the right, the Frost comes from the left |
| Scale | 1 world pixel = 1 art pixel. Person 14 px, door 13 px, column on the back 16 px, level 0 at most 48 px high, back 160 px above the ground, trees 50 to 70 px |
| Outlines | Buildings, colossus and sites: 1 px, the darkest tone of the adjoining material, lighter or gone altogether toward the lit side. Inhabitants, carried loads and symbols: `ink` all the way around, so that they stay readable against anything. Background: none |
| View | pure side view, everything moves to the right |
| Sizes, names, anchor points | binding in `web/src/assets/manifest.ts` |

## Palettes

- Project **Colossus** (`project_81c62d8a-93a6-4b63-ba2d-5b36b7fe19cb`): 32 colors for colossus, town, people, sites, effects and interface. Ramps: `fur`, `moss`, `wood`, `stone`, `horn`, `red`, `teal`, `gold`.
- Project **Colossus Weideland** (`project_84e1157e-1905-412f-a61f-843d307874ec`): 32 colors for the background of the Meadowlands.
- Project **Colossus Felsenhoehen** (`project_f9c1ec64-82b2-4ce6-b290-baebcba6be69`): 32 colors for the background of the High Fells.
- Project **Colossus Red Way** (`project_82427b29-b17c-4c60-a97f-cb39bdd8a812`): red sky and blood moon, every picture with its own palette. `red-view` in it is only a preview.

All colors are kept as lists in `tests/fixtures/palettes.json`: `main`, `red`, `night` and one for each land. A test reads every pixel and allows only colors from the list the picture belongs to, and nothing half transparent. Whatever lies directly under `land/` belongs to the meadow, only `land/frost` to the main project.

Every further land gets its own project with at most 32 colors in the same layout, stronger and stronger from far to near, and its list under its name in this file:

| Ramp | Tones |
| --- | --- |
| Sky | 5, the last one is the glow on the horizon, which ends with the lightest cloud tone |
| Clouds or snow | 3 |
| distant mountains, pale and hazy | 2 to 4 |
| Hills or ridges | 3 |
| Trees, needles or whatever grows there | 3 to 4 |
| second plant as a color accent (autumn leaves, heather) | 3 |
| Ground cover | 5 to 6 |
| Road and earth or rock | 5 |

The palettes of the lands and of the main project are locked. With at most 32 colors every pixel fits into one character (`1`-`9`, `a`-`w`).

## Layers of a land

All layers except the `props` and the `finds` repeat horizontally: where the right edge meets the left one, nothing may break off. Below its last row a layer goes on with that row, but only behind something nearer that hides it. **Nothing that can be seen is ever stretched.** From these rows on no pixel may be transparent, otherwise you see a hole:

| Layer | `dome` | `range` | `hills` | `pasture` | `ground` | `fore` | `earth` |
| --- | --- | --- | --- | --- | --- | --- | --- |
| solid from row | 0 | 69 | 41 | 26 | 2 | 23, the last one | 0 |

`tests/unit/assets.test.ts` checks both. While a layer is still missing, the game shows the one of the meadow. Groves belong to every land with wood (`grove-<land>-0` and `-1`). All other sites are the same for all lands until there are ones of their own under the same pattern, then always both.

### Under the road

Where the grass before the road ends, the land is cut open. The further away you look from, the more of it you see.

- **`earth`**, 1280 × 176: what the ground of this land is made of, in four or five broad bands that get darker on their way down. The first eight rows are roots or the dark foot of the grass. The last 64 rows come again and again below the picture, so they are calm and fit onto themselves from top to bottom as well, no stone crosses their edge. Draw 640 columns, double them with `copy`, and give each half one or two large things that the other one does not have: an old tree, a sunken boulder, a rib.
- **`finds`**, frames of 96 × 64, one tag for each of the seven or eight in a land: a burrow, a cellar, a lamp that somebody has lost. Each of them is a little story that you understand without a word, and at least every second one moves. They begin six rows below the upper edge of the earth. Caves have the darkest tone of the land and light from inside, animals are 14 to 18 pixels long, people 15 high. In the Shallow Sea they stand on the sea floor, at row 54.
- What shines in there at night is in `glows` in `land/lands.ts`, and how many of the last rows of the grass the earth hides in `rises`.
- Neighbors in the manifest never lie side by side on the way, and until something comes again you have seen all the others.

## Icons

16×16, `ink` outline, one color family per icon. They lie on sheets whose marks are in the order of the manifest, and two people working on the same sheet overwrite each other. So new ones go onto **new** sheets with one artist each: `ui/icons-lands` for lands, weather, time of day and sicknesses, `ui/icons-foes` for new enemies. A sheet is entered in `iconSheets` in the manifest.

The icon of the download (`desktop/icon.png` and `icon.ico`) is the laughing portrait of the beast, five times as large, and in 16 and 32 pixels the sign `mood`.

## The pictures of the field guide

Buildings, people, foes and goods stand there as they are in the game, moving and on real ground: on the back of the beast or on the road of the land where they are met. Everything on one page is enlarged alike, two or three times, giants not at all, so that all pixels of a picture are of one size (`Stage` in `web/src/ui/guide/pictures.ts`).

What is no thing, or too large for a page, has a **plate** of 372 × 150 in `web/public/assets/guide/`: lands, weather, blows, the Wyrm, the Herons. Plates are the one exception to “everything comes from Pixelator”. Nobody has drawn them, they are the running game itself, like the pictures in the README. They never come into the world, so they are not in `ALL_SPRITES`, and they have palettes of their own.

- **A panorama** is a piece of 744 × 300 art pixels, made half as large by averaging every four. That fits the whole beast and still shows its mountains.
- **A close-up** is 372 × 150 art pixels as they are. It is the better choice wherever a face or a few people tell the story.
- Both have no interface in them and at most 144 colors, so that each takes about 25 KB. The browser only loads them when their page is opened.
- Whoever changes a land or the beast so much that its plate is no longer true takes a new one: load such a moment at 1920 × 1080, hide the interface (`#ui`), halve the picture to art pixels and cut out the piece. In a low window up to a quarter of the height is cut off. How much of that goes above says `LOST_ABOVE`, so that nobody loses their head.

## Techniques that have proved themselves

- **Brushes instead of polygons.** Fur, straw, foliage and trees are made from a few shapes placed by hand that overlap like shingles with `stamp`: bottom row first and dark, lighter toward the top and the right. Finished strands of fur are in `pinsel-fell` (`asset_a8535543-0d72-4cfd-8a13-0682d11c94c5`), distant trees in `pinsel-weideland` (`asset_cf79f72c-d558-43fa-845c-d6654f17e55d`).

  | Strand in `pinsel-fell` | x | Width × height |
  | --- | --- | --- |
  | A long | 0 | 14 × 31 |
  | B narrow | 15 | 9 × 24 |
  | C wide, two tips | 25 | 20 × 34 |
  | D curved | 46 | 12 × 28 |
  | E short | 60 | 16 × 19 |

  Brightness per row: `y` 0 medium, 36 darker, 72 dark, 108 light. The thatched roof of the house is the same brush, recolored afterward into the wood ramp with `replace`.
- **`rows` for everything under 48 px**, rows at most about 24 characters wide, otherwise wrong lengths creep in. Put larger shapes together from several small motifs.
- **Repetition with `copy`:** draw a motif of 80 px and double it.
- **Polygons** with shallow slopes leave dotted holes at the edge. Check afterward and fill them.
- **Folds and shadows** on cloth with `replace` in narrow rectangles along the ramp.

## Interrupted work

Before drawing, check what already exists: files in `web/public/assets/<folder>` and in Pixelator with `inspect_assets` (`q` = file name). Do not redraw pictures that are already exported. Continue assets that have been started under the same name instead of creating new ones.
