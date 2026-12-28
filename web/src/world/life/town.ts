import { Container } from 'pixi.js';
import { DECK_HEIGHT } from '../../assets/manifest';
import { BUILDINGSLOT_STRIDE, BuildingSlot, Head } from '../../generated/layout';
import { BEAST_MOTION, BUILDING_KIND, type BuildingKind, type Catalog } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { Engines } from '../war/engines';
import { Building, ROPE_DOWN, WORKING } from './building';
import { CHIMNEYS, EMBERS, PERCHES } from './building-points';
import { frameAt } from './clips';
import type { Effects } from './effects';

const DECK = BUILDING_KIND.indexOf('deck');
const SHAKING = BEAST_MOTION.indexOf('shaking');
const BRISTLING = BEAST_MOTION.indexOf('bristling');
/** Milliseconds between two taps of the drum while no foot lands. */
const SLOW_BEAT_MS = 2400;

/** Pixels by which a gust bends a house at the top, on the back and on a deck. Tents bend further, and blow up by this part of their width. */
const BENDS = [1.2, 3] as const;
const TENT = { bends: 3.4, swells: 0.2 } as const;

/** Everything that is built on the beast. */
export class Town {
  /** Changes whenever a building comes, goes, moves or gets finished. */
  layout = 0;
  readonly engines = new Engines();
  /** Called whenever a drum is struck. */
  onBeat: (drum: Building) => void = () => {};

  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #column: number;
  readonly #halfBack: number;
  readonly #widths: ReadonlyMap<BuildingKind, number>;
  readonly #buildings = new Map<number, Building>();
  /** Back to front: houses on the back, houses on decks, then the decks with their posts and rails. */
  readonly #rows: readonly [Container, Container, Container];
  /** Milliseconds since the red fire on the altar flared up. */
  altarFlare = Infinity;
  /** y of the floor above each column, NaN without a deck. */
  readonly #floors: Float64Array;
  #pass = 0;
  /** Runs with the wind: faster when the beast is faster. */
  #wind = 0;
  /** Footfalls of the beast so far, and milliseconds since the drum was last struck. */
  #footfalls = 0;
  #sinceBeat = 0;

  constructor(scene: Scene, effects: Effects, catalog: Catalog) {
    this.#scene = scene;
    this.#effects = effects;
    this.#column = catalog.column_width;
    this.#halfBack = (catalog.columns * catalog.column_width) / 2;
    this.#widths = new Map(catalog.buildings.map(({ kind, width }) => [kind, width]));
    this.#floors = new Float64Array(catalog.columns).fill(NaN);
    this.#rows = [new Container(), new Container(), new Container()];
    scene.layers.town.addChild(...this.#rows);
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const at = current[Head.BuildingsAt]!;
    const count = current[Head.BuildingsLen]!;
    this.#pass++;
    this.#wind += step * (0.6 + moment.speed / 25 + 2.6 * this.#scene.weather.taut);
    this.altarFlare += step;
    this.#keepTime(step);
    // Decks first, because the others may stand on them.
    this.#floors.fill(NaN);
    for (const decks of [true, false]) {
      for (let i = 0; i < count; i++) {
        const row = at + i * BUILDINGSLOT_STRIDE;
        if ((current[row + BuildingSlot.Kind] === DECK) === decks) this.#place(moment, step, row);
      }
    }
    if (this.#buildings.size === count) return;
    for (const building of this.#buildings.values()) if (building.seen !== this.#pass) this.#remove(building);
  }

  get(id: number): Building | undefined {
    return this.#buildings.get(id);
  }

  all(): IterableIterator<Building> {
    return this.#buildings.values();
  }

  /** x of the left edge of a column. */
  left(col: number): number {
    return col * this.#column - this.#halfBack;
  }

  /** Column at `x`, with a fraction. Beyond the back it goes on counting. */
  column(x: number): number {
    return (x + this.#halfBack) / this.#column;
  }

  /** Floor of the deck at `x`, or the back itself where there is none. */
  floor(x: number): number {
    const y = this.#floors[Math.floor(this.column(x))];
    return y === undefined || Number.isNaN(y) ? this.#scene.back.surface(x) : y;
  }

  /** How far the floor of a deck is shifted sideways right now. */
  get deckShift(): number {
    return Math.round((this.#scene.back.lag * DECK_HEIGHT) / 100);
  }

  /** Whether nothing but a deck overhead stands on the back between two places. */
  isFree(from: number, to: number): boolean {
    for (const { kind, level, root, width } of this.#buildings.values()) {
      if (kind !== 'deck' && level === 0 && root.x - width / 2 < to && root.x + width / 2 > from) return false;
    }
    return true;
  }

  /** The frontmost building at a point, decks last so that one can reach what stands below. */
  at(x: number, y: number): Building | null {
    let found: Building | null = null;
    for (const building of this.#buildings.values()) {
      const { root, width, height } = building;
      if (Math.abs(x - root.x) > width / 2 || y > root.y + 2 || y < root.y - height) continue;
      if (building.kind === 'deck' && (found || y > root.y - DECK_HEIGHT + 4)) continue;
      if (!found || found.kind === 'deck' || building.level > found.level) found = building;
    }
    return found;
  }

  /**
   * All buildings at a point, the one that is meant first. A deck that is still being built covers its whole
   * scaffold, but whoever points right at the picture of a house below it means the house.
   */
  under(x: number, y: number): Building[] {
    const found = [...this.#buildings.values()].filter((building) => {
      const { root, width, height, kind, finished } = building;
      if (Math.abs(x - root.x) > width / 2 || y > root.y + 2 || y < root.y - height) return false;
      return kind !== 'deck' || !finished || y <= root.y - DECK_HEIGHT + 4;
    });
    const scaffold = found.some(({ kind, finished }) => kind === 'deck' && !finished);
    const rank = (building: Building) => {
      if (building.kind === 'deck') return building.finished ? 3 : 1;
      return scaffold && !building.covers(x, y) ? 2 : 0;
    };
    return found.sort((a, b) => rank(a) - rank(b) || b.level - a.level);
  }

  /** The building whose wood is right there: what flies between the posts of a deck hits nothing. */
  hit(x: number, y: number): Building | null {
    for (const building of this.#buildings.values()) if (building.covers(x, y)) return building;
    return null;
  }

  /** Writes the place on the roof where a bird can sit. False if there is none any more. */
  perch(id: number, out: { x: number; y: number }): boolean {
    const building = this.#buildings.get(id);
    const spot = building && PERCHES[building.kind];
    if (!building?.finished || !spot) return false;
    out.x = building.x(spot);
    out.y = building.y(spot);
    // Below a deck there is no room for a bird.
    return building.level > 0 || Number.isNaN(this.#floors[Math.floor(this.column(out.x))] ?? NaN);
  }

  destroy(): void {
    for (const building of this.#buildings.values()) this.#remove(building);
    for (const row of this.#rows) row.destroy();
  }

  #place(moment: Moment, step: number, row: number): void {
    const { current } = moment.frame;
    const building = this.#buildings.get(current[row + BuildingSlot.Id]!) ?? this.#add(current, row);
    building.seen = this.#pass;
    const wasFinished = building.finished;
    building.flags = current[row + BuildingSlot.Flags]!;
    building.cap = current[row + BuildingSlot.Cap]!;
    building.progress = current[row + BuildingSlot.Progress]!;
    building.condition = current[row + BuildingSlot.Hp]!;
    const grade = current[row + BuildingSlot.Grade]!;
    if (grade !== building.grade) building.become(grade);
    this.#settle(building, current[row + BuildingSlot.Col]!, current[row + BuildingSlot.Level]!);
    if (building.finished !== wasFinished) {
      this.layout++;
      if (building.finished) this.#celebrate(building);
    }

    this.#stand(building, moment, step);
    this.#dress(building, moment, current[row + BuildingSlot.Fill]!, step);
    this.#smoke(building, step, current[Head.Cold]!);
  }

  #settle(building: Building, col: number, level: number): void {
    if (col === building.col && level === building.level) return;
    const moved = building.col >= 0;
    if (moved) this.#cloud(building);
    building.col = col;
    building.level = level;
    this.#rows[building.kind === 'deck' ? 2 : level]!.addChild(building.root);
    this.layout++;
  }

  /** On the back or on a deck, swaying with the walk and rattling when the beast shakes. */
  #stand(building: Building, moment: Moment, step: number): void {
    const { current } = moment.frame;
    const { back, calm, weather } = this.#scene;
    const { col, columns, level, width, height, root } = building;
    const x = this.left(col) + width / 2;
    // On a slope the lower side counts too, so that no corner hangs in the air.
    const reach = width * 0.4;
    const lower = Math.max(back.surface(x - reach), back.surface(x + reach));
    let y = level > 0 ? this.floor(x) : Math.round((back.surface(x) + lower) / 2);
    if (building.kind === 'deck') this.#floors.fill(y - DECK_HEIGHT, col, col + columns);

    let shift = level > 0 ? this.deckShift : 0;
    const motion = current[Head.Motion]!;
    if (!calm && step > 0 && (motion === SHAKING || motion === BRISTLING)) {
      const strength = (motion === SHAKING ? 2.4 : 0.8) * (level > 0 ? 1.6 : 1) * (current[Head.Bracing] ? 0.4 : 1);
      if (motion === SHAKING && Math.random() < step / 900) this.#effects.dust(x, y, width * 0.9, 1);
      shift += Math.round((Math.random() * 2 - 1) * strength);
      y -= Math.round(Math.random() * strength * 0.7);
    }
    root.position.set(x + shift, y);
    const swing = level > 0 ? 1 + current[Head.Sway]! / 500 : 1;
    // In a gust the walls tremble, and the tents fill like sails.
    const wind = weather.blows(x);
    const force = Math.abs(wind);
    const beat = calm ? 0 : Math.sin(this.#wind * 0.011 + building.id * 2);
    const tent = building.kind === 'tent';
    const bent = wind * (tent ? TENT.bends : BENDS[level > 0 ? 1 : 0]) * (1 + 0.35 * force * beat);
    const swell = tent ? TENT.swells * force * (0.7 + 0.5 * beat) : 0;
    building.lean((back.lag * height * swing) / 100 + bent, step, swell);
  }

  #dress(building: Building, { clock }: Moment, fill: number, step: number): void {
    const working = (building.flags & WORKING) !== 0;
    switch (building.kind) {
      case 'hearth':
        return building.show(frameAt(building.clip('burn'), clock));
      case 'tent':
      case 'lookout':
      case 'lodge':
      case 'guardhouse':
      case 'nest':
        return building.show(frameAt(building.clip('idle'), this.#wind + building.id * 370));
      case 'store':
        return building.show(building.still(fill < 60 ? 'empty' : fill < 400 ? 'some' : fill < 850 ? 'much' : 'full'));
      case 'garden':
        return building.show(
          building.still(fill < 200 ? 'sown' : fill < 500 ? 'sprout' : fill < 850 ? 'grown' : 'ripe'),
        );
      case 'lift':
        return building.show(building.flags & ROPE_DOWN ? frameAt(building.clip('turn'), clock) : null);
      case 'kitchen':
        return building.show(working ? frameAt(building.clip('cook'), clock) : null);
      case 'ballista':
      case 'kettle':
        return building.show(this.engines.picture(building, fill, clock, step));
      case 'altar': {
        const offer = building.clip('offer');
        const burning = this.altarFlare < offer.length;
        return building.show(frameAt(burning ? offer : building.clip('idle'), burning ? this.altarFlare : clock));
      }
      case 'drum':
        return this.#drum(building, working, step);
      default:
        return building.show(null);
    }
  }

  /** The drum sounds with every foot that lands. While the beast rests it taps slowly. */
  #keepTime(step: number): void {
    const footfalls = Math.floor(this.#scene.beast.strides * 4);
    const struck = footfalls !== this.#footfalls || this.#sinceBeat > SLOW_BEAT_MS;
    this.#footfalls = footfalls;
    this.#sinceBeat = struck ? 0 : this.#sinceBeat + step;
  }

  #drum(building: Building, working: boolean, step: number): void {
    const beat = building.clip('beat');
    const sounding = working && this.#sinceBeat < beat.length;
    // While the game is paused a stroke that has just been struck stays where it is.
    if (sounding && step > 0 && this.#sinceBeat === 0) {
      this.#effects.note(building.root.x, building.root.y - building.height + 14);
      this.onBeat(building);
    }
    building.show(sounding ? frameAt(beat, this.#sinceBeat) : building.still('rest'));
  }

  #smoke(building: Building, step: number, cold: number): void {
    const chimney = CHIMNEYS[building.kind];
    if (!chimney || !building.finished || (building.kind === 'kitchen' && !(building.flags & WORKING))) return;
    const { weather } = this.#scene;
    const rain = weather.look.wet ? weather.at(building.root.x) : 0;
    building.smokeAge += step * (1 + cold / 1000 + rain);
    if (building.smokeAge < chimney.every) return;
    building.smokeAge = Math.random() * 0.3 * chimney.every;
    this.#effects.smoke(building.x(chimney), building.y(chimney));
    if (building.kind !== 'hearth') return;
    this.#effects.ember(building.x(EMBERS), building.y(EMBERS));
    if (rain > 0.3) this.#effects.steam(building.x(EMBERS), building.y(EMBERS) - 6, 20);
  }

  #celebrate(building: Building): void {
    building.spring();
    this.#cloud(building);
    this.#effects.confetti(building.root.x, building.root.y - building.height * 0.7, building.width * 0.6);
  }

  #cloud({ root, width, columns }: Building): void {
    this.#effects.dust(root.x, root.y, width, columns * 3);
  }

  #add(buffer: Int32Array, row: number): Building {
    const id = buffer[row + BuildingSlot.Id]!;
    const kind = BUILDING_KIND[buffer[row + BuildingSlot.Kind]!]!;
    const building = new Building(id, kind, this.#widths.get(kind)!, this.#scene.textures);
    // What is there from the start is no reason to celebrate.
    building.progress = buffer[row + BuildingSlot.Progress]!;
    this.#buildings.set(id, building);
    return building;
  }

  #remove(building: Building): void {
    this.#buildings.delete(building.id);
    building.destroy();
    this.layout++;
  }
}
