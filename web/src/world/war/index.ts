/** War as it is seen: attackers, shots, fire, the blows of the beast, the dead and their graves. */
import type { Event, FoeKind, Loss, Named, ShotKind } from '../../generated/types';
import { t } from '../../i18n';
import type { Arrivals } from '../life/arrivals';
import type { Birds } from '../life/birds';
import type { Effects } from '../life/effects';
import type { Noises } from '../life/noises';
import type { People } from '../life/people';
import type { Ropes } from '../life/ropes';
import type { Building } from '../life/building';
import type { Town } from '../life/town';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import { Ashes } from './ashes';
import { Blows } from './blows';
import { Bodies } from './bodies';
import { Bursts } from './bursts';
import { Cairns } from './cairns';
import { Chains } from './chains';
import { Fires } from './fires';
import { figureOf } from './foe-looks';
import { Foes, type Foe } from './foes';
import { Glow } from './glow';
import { Hooks } from './hooks';
import { Hurts } from './hurts';
import { Nests } from './nests';
import { Pennants } from './pennants';
import { Pitch } from './pitch';
import { RoadFire } from './road-fire';
import { Scavengers } from './scavengers';
import { Shock } from './shock';
import { Shots } from './shots';
import { Spoils } from './spoils';
import { StuckShots } from './stuck';
import { Threshold } from './threshold';
import { Verdicts } from './verdicts';
import { Wayside } from './wayside';
import { Wyrm } from './wyrm';

export interface Neighbors {
  readonly town: Town;
  readonly ropes: Ropes;
  readonly effects: Effects;
  readonly blood: Blood;
  readonly noises: Noises;
  /** The one of our dead whom the encounter ahead is about. */
  readonly dead: () => Named | null;
}

/** Those who come later, because they stand in front of all this. */
interface Guests {
  readonly people: People;
  readonly birds: Birds;
  readonly arrivals: Arrivals;
}

/** Losses that spill blood. Those torn by hounds or given away are told elsewhere. */
const BLOODY: readonly Loss[] = ['slain', 'shot', 'crushed', 'pecked'];
/** They come without horns and pennants. */
const UNHERALDED: ReadonlySet<FoeKind> = new Set<FoeKind>(['hushed', 'dry']);

export class War {
  readonly #scene: Scene;
  readonly #neighbors: Neighbors;
  readonly #shock = new Shock();
  readonly #bursts: Bursts;
  readonly #glow: Glow;
  readonly #light: Glow;
  readonly #blows: Blows;
  readonly #hooks: Hooks;
  readonly #wyrm: Wyrm;
  readonly #foes: Foes;
  readonly #chains: Chains;
  readonly #stuck: StuckShots;
  readonly #shots: Shots;
  readonly #bodies: Bodies;
  readonly #cairns: Cairns;
  readonly #ashes: Ashes;
  readonly #fires: Fires;
  readonly #pitch: Pitch;
  readonly #roadFire: RoadFire;
  readonly #scavengers: Scavengers;
  readonly #pennants: Pennants;
  readonly #wayside: Wayside;
  readonly #verdicts: Verdicts;
  readonly #threshold: Threshold;
  #nests: Nests | null = null;
  #hurts: Hurts | null = null;
  #spoils: Spoils | null = null;
  #birds: Birds | null = null;

  constructor(scene: Scene, neighbors: Neighbors) {
    const { town, ropes, effects, blood, noises, dead } = neighbors;
    this.#scene = scene;
    this.#neighbors = neighbors;
    const bursts = (this.#bursts = new Bursts(scene));
    // One light for what is on the beast, one for what is around it.
    const glow = (this.#glow = new Glow(scene, scene.layers.aboveTown));
    const light = (this.#light = new Glow(scene, scene.layers.air));
    const shock = this.#shock;
    this.#blows = new Blows(scene, bursts, shock);
    this.#hooks = new Hooks(scene);
    this.#wyrm = new Wyrm(scene, { bursts, blood, glow: light, shock });
    this.#bodies = new Bodies(scene, town, { ropes, blood, bursts, shock, noises });
    const hooks = this.#hooks;
    this.#foes = new Foes(scene, town, { effects, bursts, blood, hooks, shock, wyrm: this.#wyrm, noises });
    this.#chains = new Chains(scene, this.#foes, blood, bursts);
    this.#stuck = new StuckShots(scene, town);
    this.#shots = new Shots(scene, town, {
      bursts,
      blood,
      glow: light,
      stuck: this.#stuck,
      hooks: this.#hooks,
      chains: this.#chains,
      foes: this.#foes,
    });
    this.#shots.onLoose = this.#loosed;
    this.#ashes = new Ashes(scene);
    this.#fires = new Fires(scene, town, bursts, glow);
    this.#pitch = new Pitch(scene, town, bursts, glow, light);
    this.#roadFire = new RoadFire(scene, { bursts, effects, foes: this.#foes });
    this.#cairns = new Cairns(scene, { glow: light, bursts, shock });
    this.#scavengers = new Scavengers(scene, this.#bodies);
    this.#pennants = new Pennants(scene);
    this.#verdicts = new Verdicts(scene);
    this.#threshold = new Threshold(scene);
    this.#wayside = new Wayside(scene, { effects, bursts, blood, glow: light, shock, noises, dead });
  }

  meet({ people, birds, arrivals }: Guests): void {
    const { blood, town, noises } = this.#neighbors;
    this.#birds = birds;
    this.#spoils = new Spoils(this.#scene, arrivals);
    const nests = (this.#nests = new Nests(this.#scene, town));
    this.#hurts = new Hurts({ people, blood, bursts: this.#bursts, foes: this.#foes, noises });
    people.perch = (job, x) => nests.height(job, x);
    people.hop = (x) => this.#shock.lift(x);
  }

  /** Somebody of the attackers, as long as they are in the picture. */
  foe(id: number): Foe | null {
    return this.#foes.get(id) ?? null;
  }

  hear(event: Event): void {
    const { blood, effects, town, noises } = this.#neighbors;
    const bursts = this.#bursts;
    switch (event.ev) {
      case 'raid_coming':
        this.#birds?.scare();
        break;
      case 'raid_begins':
        this.#birds?.scare();
        // Whoever gets out of bed or out of the sand has no banner.
        if (!UNHERALDED.has(event.foes[0]!.kind)) this.#pennants.plant(event.ahead);
        break;
      case 'stomped':
      case 'tossed':
      case 'roared':
        this.#birds?.scare();
        this.#scavengers.scare();
        this.#judge(event);
        // The rings of a roar are a picture of their own.
        if (event.ev === 'stomped') noises.make('stomp', event.x / 1000, -4);
        if (event.ev === 'tossed') noises.make('toss', this.#scene.beast.nose.x + 20, -30);
        break;
      case 'beast_struck':
        this.#wound(event.foe, event.harm, event.x / 1000, -event.h / 1000);
        break;
      case 'person_lost':
        if (!BLOODY.includes(event.loss)) break;
        blood.splash(event.x / 1000, this.#scene.back.surface(event.x / 1000) - 8, 0.9);
        break;
      case 'fainted':
        this.#hurts?.faint(event.resident);
        break;
      case 'harpooned':
        this.#scene.freeze(35);
        this.#scene.jolt(0.8);
        break;
      case 'ringer_passed':
        this.#foes.greet();
        break;
      case 'boulder_hits': {
        const building = town.get(event.building);
        if (!building) break;
        const { root, height, width } = building;
        this.#scene.freeze(45);
        this.#scene.jolt(1);
        bursts.scraps(root.x, root.y - height * 0.5, width, 8, 150);
        effects.dust(root.x, root.y - height * 0.4, width, 14);
        effects.crumbs('wood', root.x, root.y - height * 0.5, 0, 14);
        break;
      }
      case 'building_damaged': {
        const building = town.get(event.id);
        if (building) this.#batter(building);
        break;
      }
      case 'pitch_poured':
        this.#pitch.pour(
          event.building,
          event.x / 1000,
          event.at.map((x) => x / 1000),
        );
        break;
      case 'road_lit':
        this.#birds?.scare();
        this.#scavengers.scare();
        this.#roadFire.light();
        break;
      case 'frost_shies':
        if (event.blood) this.#roadFire.scald();
        break;
      case 'foes_burnt':
        this.#roadFire.burnt(event.count, event.x / 1000);
        break;
      case 'fire_breaks_out': {
        const building = town.get(event.id);
        if (building) bursts.sparks(building.root.x, building.root.y - building.height * 0.5, 18, 110);
        break;
      }
      case 'fire_out': {
        const building = town.get(event.id);
        if (!building) break;
        for (let i = 0; i < 8; i++) {
          bursts.smoke(building.root.x + (i - 4) * 5, building.root.y - building.height * 0.5, 0);
        }
        break;
      }
      case 'burnt_down': {
        const x = event.x / 1000;
        const y = event.level > 0 ? town.floor(x) : this.#scene.back.surface(x);
        if (event.level === 0) this.#ashes.leave(x, town.get(event.id)?.width ?? 0);
        bursts.embers(x, y - 18, 46, 30);
        for (let i = 0; i < 14; i++) bursts.smoke(x + (Math.random() - 0.5) * 44, y - 10 - Math.random() * 26, 1);
        this.#scene.jolt(0.6);
        break;
      }
      case 'aftermath':
        if (event.what !== 'giants_answer') break;
        // Their voices come over the hills, the ground hums, and ours answers.
        this.#birds?.scare();
        this.#scene.quake(280, 1.5);
        this.#shock.strike(280, 0.8);
        this.#bursts.gust(-420, 700, 40);
        this.#scene.beast.perform('roar');
        break;
      case 'loot_won':
        this.#spoils?.win(event.goods, event.x / 1000 + this.#beastX);
        break;
    }
  }
  #beastX = 0;

  update(moment: Moment, step: number): void {
    const { town } = this.#neighbors;
    this.#beastX = moment.beastX;
    this.#shock.update(step);
    this.#blows.update(moment, step);
    this.#hooks.begin(moment);
    this.#wyrm.begin(moment);
    this.#foes.update(moment, step);
    this.#wyrm.settle();
    this.#chains.update(moment, step);
    this.#shots.update(moment, step);
    this.#hooks.settle(step);
    this.#stuck.update(moment, step);
    this.#bodies.update(moment, step);
    this.#cairns.update(moment, step);
    this.#ashes.update(step);
    this.#fires.update(moment, step);
    this.#pitch.update(moment, step);
    this.#roadFire.update(moment, step);
    this.#nests?.update();
    this.#hurts?.update(moment, step);
    this.#scavengers.update(moment, step);
    this.#spoils?.update(moment.beastX, step);
    this.#pennants.update(moment, step);
    this.#wayside.update(moment, step);
    this.#verdicts.update(step);
    this.#threshold.update(moment, step, this.#foes.haunted);
    this.#bursts.update(step, moment.beastX);
    this.#glow.settle();
    this.#light.settle();
    town.engines.target = this.#foes.worst();
  }

  destroy(): void {
    for (const part of [
      this.#blows,
      this.#hooks,
      this.#wyrm,
      this.#foes,
      this.#chains,
      this.#stuck,
      this.#shots,
      this.#bodies,
      this.#cairns,
      this.#ashes,
      this.#fires,
      this.#pitch,
      this.#roadFire,
      this.#scavengers,
      this.#spoils,
      this.#pennants,
      this.#wayside,
      this.#verdicts,
      this.#threshold,
      this.#nests,
      this.#bursts,
      this.#glow,
      this.#light,
    ]) {
      part?.destroy();
    }
  }

  /** A blow into the air says so, as long as there was somebody to hit. */
  #judge(event: Event): void {
    if (!this.#foes.hostile) return;
    const { nose } = this.#scene.beast;
    if (event.ev === 'tossed' && event.hits === 0) this.#verdicts.say(t.war.missed, nose.x + 34, nose.y - 26);
    if (event.ev === 'stomped' && event.crushed === 0) this.#verdicts.say(t.war.missed, event.x / 1000, -26);
  }

  /** A blade, a harpoon or a mouth full of teeth has gone into the beast. */
  #wound(foe: FoeKind, harm: number, x: number, y: number): void {
    const force = Math.min(1, 0.45 + harm / 40);
    const wyrm = foe === 'wyrm';
    this.#neighbors.blood.splash(x, y, force, wyrm ? -0.5 : 0);
    this.#scene.beast.perform('hurt');
    // A shot tells by itself when it was loosed, an axe does not.
    if (figureOf(foe)?.releases.hew) this.#foes.strike(foe, x);
    if (foe !== 'cart') this.#scene.quake(x, wyrm ? 1.6 : 0.45);
    if (!wyrm) return;
    this.#scene.freeze(70);
    for (let i = 0; i < 3; i++) this.#neighbors.blood.splash(x + 14 * i, y + 9 * i, 1, i - 1);
  }

  /** Something has torn boards out of a house: the beast itself while it shakes, or the wyrm. */
  #batter({ root, width, height }: Building): void {
    const y = root.y - height * 0.4;
    this.#bursts.scraps(root.x, y, width, 4, 120);
    this.#neighbors.effects.dust(root.x, y, width, 6);
    if (!this.#wyrm.strikes) return;
    // Its mouth does not reach the houses. It rams the shoulder, and they feel it.
    this.#scene.freeze(70);
    this.#scene.quake(root.x, 1.4);
    this.#scene.beast.perform('hurt');
    this.#bursts.scraps(root.x, y, width, 8, 190);
    this.#neighbors.effects.crumbs('wood', root.x, y, 0, 12);
  }

  /** Whoever has shot or thrown lets go in this moment. */
  readonly #loosed = (kind: ShotKind, from: number): void => {
    this.#foes.release(from);
    if (kind === 'harpoon') this.#scene.jolt(0.2);
    if (kind === 'bolt') this.#scene.jolt(0.15);
  };
}
