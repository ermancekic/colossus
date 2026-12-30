import { fx, red as redArt } from '../../assets/manifest';
import type { Event, SiteKind } from '../../generated/types';
import { t } from '../../i18n';
import type { CreateLife, Moment, Scene } from '../scene';
import type { GameSession } from '../../sim/contract';
import { flocks, Red } from '../red';
import { Blood } from '../red/blood';
import { Arrivals } from './arrivals';
import { BeastMoods } from './beast-moods';
import { Birds } from './birds';
import { Daybreak } from './daybreak';
import { Ear } from './ear';
import { Effects } from './effects';
import { Fireflies } from './fireflies';
import { Garlands } from './garlands';
import { Gate } from './gate';
import { Lanterns } from './lanterns';
import { LoneLight } from './lone-light';
import { Mouse } from './mouse';
import { Noises } from './noises';
import { Nooks } from './nooks';
import { People, type Person } from './people';
import { PlacingGhost } from './placing';
import { Ribs } from './ribs';
import { Ropes } from './ropes';
import { Shivers } from './shivers';
import { Grove } from './grove';
import { Throes } from './throes';
import { Tides } from './tides';
import { Sickness } from './sickness';
import { Signs } from './signs';
import { Sites } from './sites';
import { Soundscape } from './soundscape';
import { Streamers } from './streamers';
import { Street } from './street';
import { Town } from './town';
import { Vacant } from './vacant';
import { Wildlife } from './wildlife';
import { Wrecks } from './wrecks';
import { War } from '../war';

/** The town runs to the neck, stares at the dead wyrm and then throws up whatever is at hand. */
const TRIUMPH_MS = 15_000;
/** What rings under an axe or a pick. Nobody hears berries. */
const RINGS: readonly SiteKind[] = ['grove', 'rock'];
/** Wind, smoke and dust stop with us while everybody holds their breath. */
const HOLD_STILL: readonly string[] = ['town', 'streamers', 'ropes', 'wrecks', 'wildlife', 'effects'];

export const createLife: CreateLife = (scene: Scene, session: GameSession) => {
  const effects = new Effects(scene);
  const town = new Town(scene, effects, session.catalog);
  const nooks = new Nooks(scene, town);
  // Right after the town, so that stains lie on the houses but behind the people.
  const blood = new Blood(scene, town);
  const garlands = new Garlands(scene, town);
  const streamers = new Streamers(scene, town);
  const ropes = new Ropes(scene, town);
  const noises = new Noises(scene, town);
  // Before the people, so that they stand in front of the dead and of the flames.
  const dead = () => session.hud.get().encounter?.dead ?? null;
  const war = new War(scene, { town, ropes, effects, blood, noises, dead });
  const people = new People(scene, town, ropes);
  people.nook = (x, spread) => nooks.near(x, spread);
  const lanterns = new Lanterns(scene, { town, garlands, people, effects });
  const shivers = new Shivers(scene, people, effects);
  const throes = new Throes(scene, effects);
  const sickness = new Sickness(scene, { town, people, effects });
  const grove = new Grove(scene, { town, people });
  const tides = new Tides(scene, { town });
  const sites = new Sites(scene, effects);
  const gate = new Gate(scene);
  const street = new Street(scene);
  const ribs = new Ribs(scene);
  const daybreak = new Daybreak(scene, effects, town);
  const wrecks = new Wrecks(scene, effects);
  const signs = new Signs(scene, effects);
  const flock = flocks(scene.tide, scene.hours);
  const birds = new Birds(scene, town, fx.swallow, 8, flock.swallows);
  const crows = new Birds(scene, town, redArt.crow, 7, flock.crows);
  const wildlife = new Wildlife(scene, effects);
  const fireflies = new Fireflies(scene);
  const loneLight = new LoneLight(scene);
  const vacant = new Vacant(scene, town);
  const arrivals = new Arrivals(scene);
  const moods = new BeastMoods(scene, effects);
  const red = new Red(scene, { town, people, effects, arrivals, blood, swallows: birds, crows });
  war.meet({ people, birds, arrivals });
  const placing = new PlacingGhost(scene, session, town);
  const mouse = new Mouse(scene, session, { town, people, sites, placing, moods, war, grove });
  const ear = new Ear(scene, { town, people, land: () => session.hud.get().route.biome });
  const soundscape = new Soundscape(scene);
  scene.beast.onPerform = (act) => soundscape.perform(act);
  const parts = [
    soundscape,
    mouse,
    placing,
    arrivals,
    vacant,
    moods,
    fireflies,
    loneLight,
    wildlife,
    birds,
    crows,
    red,
    signs,
    wrecks,
    gate,
    street,
    ribs,
    sites,
    sickness,
    grove,
    tides,
    lanterns,
    people,
    noises,
    war,
    ropes,
    streamers,
    garlands,
    blood,
    nooks,
    town,
    effects,
  ];

  people.onStroke = ({ doing, x, y, direction }: Person) => {
    if (doing === 'gather') {
      const site = sites.strike(x, y, direction);
      if (!site) return;
      if (RINGS.includes(site)) noises.make('pick', x + direction * 7, y - 6);
      scene.sound(site === 'grove' ? 'town/axe' : site === 'rock' ? 'town/pick' : 'town/pluck', x);
    } else if (doing === 'build') {
      effects.crumbs('wood', x + direction * 6, y - 6, direction, 2);
      // Now and then, or nobody could see who is at work.
      if (Math.random() < 0.3) effects.dust(x + direction * 8, y - 3, 6, 1);
      noises.make('hammer', x + direction * 6, y - 7);
    }
  };
  town.onBeat = ({ root, height }) => noises.make('drum', root.x, root.y - height * 0.6);
  noises.onToll = () => street.startle();

  /** Milliseconds in which the town still celebrates its greatest victory. */
  let triumph = 0;
  people.onHop = ({ x, y }) => {
    if (triumph > 0) effects.confetti(x, y - 18, 8, 5);
  };

  const pending: Event[] = [];
  // Somebody may already be on the way to the altar when a journey is loaded.
  const { offering } = session.hud.get().deeds;
  if (offering) pending.push({ ev: 'offering_begins', ...offering });
  const stopListening = session.onEvents((events) => pending.push(...events));

  /** The house that has just burnt down, until all that is lost with it has been told. */
  let burnt: number | null = null;
  const react = (event: Event): void => {
    const { crown } = moods;
    switch (event.ev) {
      case 'delivered': {
        const x = event.x / 1000;
        arrivals.show(event.good, event.amount, x, scene.back.surface(x) - 40);
        break;
      }
      case 'petted':
        effects.hearts(crown.x, crown.y + 10, 60, 7);
        break;
      case 'fed':
      case 'healed':
        effects.hearts(scene.beast.nose.x - 10, scene.beast.nose.y - 16, 30, 3);
        break;
      case 'wish_granted':
        effects.hearts(crown.x, crown.y + 10, 70, 10);
        break;
      case 'shake_averted':
        effects.hearts(crown.x, crown.y + 10, 40, 4);
        break;
      case 'joined': {
        const camp = sites.camp();
        if (camp) effects.hearts(camp.x, -24, 40, 5);
        break;
      }
      case 'horn':
        for (const { kind, root } of town.all()) {
          if (kind !== 'hearth') continue;
          for (let i = -2; i <= 2; i++) effects.note(root.x + i * 9, root.y - 44 - (i & 1) * 7);
          noises.make('horn', root.x, root.y - 40);
        }
        birds.scare();
        break;
      case 'gust':
        birds.scare();
        scene.jolt(event.held ? 0.3 : 0.6);
        // It breaks on whatever stands up there, and takes the water off the roofs.
        for (const { kind, level, root, height, width, finished } of town.all()) {
          if (kind !== 'deck' && level === 0) continue;
          effects.steam(root.x + width * 0.3, root.y - height * 0.7, width * 0.4);
          if (finished && !event.held) effects.crumbs('wood', root.x + width * 0.4, root.y - height * 0.7, 1, 3);
        }
        break;
      case 'foes_slain':
        if (event.kind === 'wyrm') triumph = TRIUMPH_MS;
        break;
      case 'evening_circle':
        lanterns.gather();
        soundscape.gather();
        break;
      case 'wounded': {
        const victim = people.get(event.resident);
        if (victim) noises.make('scream', victim.x, victim.y - 10);
        break;
      }
      case 'shake_begins':
        // Heard from the middle of the town.
        noises.make('shake', 0, -170);
        birds.scare();
        break;
      case 'hushed_wake':
      case 'bristles':
        birds.scare();
        break;
      case 'building_improved': {
        const building = town.get(event.id);
        if (building) signs.nail(building, t.called(event));
        break;
      }
      case 'cap_bursts':
        grove.burst(event.building);
        break;
      case 'wave': {
        const shipped = event.hurt > 0 || event.names.length > 0;
        tides.take(event.goods, shipped);
        birds.scare();
        if (!shipped) break;
        scene.jolt(0.7);
        for (const { kind, level, root, height, width } of town.all())
          if (kind !== 'deck' && level === 0) effects.steam(root.x, root.y - height * 0.4, width * 0.5);
        break;
      }
      case 'stomped':
        scene.water.stomp(event.x / 1000);
        break;
      case 'dry_crumbles':
        daybreak.hear(1);
        break;
      case 'light_sweeps':
        daybreak.hear(event.count);
        break;
      case 'storm_bares':
        sites.bare(event.site);
        break;
      case 'burnt_down':
        burnt = event.id;
        break;
      case 'burnt_for_road': {
        // Thrown down over the tail, into the fire on the road.
        const fuel = town.get(event.id);
        if (fuel) wrecks.hurl(fuel, true);
        break;
      }
      case 'building_lost': {
        const building = town.get(event.id);
        if (!building) break;
        birds.scare();
        // What has burnt down falls in, and what stood on it falls off.
        if (event.id === burnt) wrecks.collapse(building);
        else if (event.thrown) wrecks.hurl(building, burnt === null);
        else {
          effects.dust(building.root.x, building.root.y, building.width, building.columns * 5);
          effects.crumbs('wood', building.root.x, building.root.y - 10, 0, 12);
        }
        break;
      }
    }
  };

  const listeners: readonly [part: string, hear: (event: Event) => void][] = [
    ['life', react],
    ['ear', (event) => ear.hear(event)],
    ['red', (event) => red.hear(event)],
    ['war', (event) => war.hear(event)],
  ];
  /** In this order: whatever stands, hangs or lies on something comes after it. */
  const updates: readonly [part: string, update: (moment: Moment, step: number) => void][] = [
    ['town', (moment, step) => town.update(moment, step)],
    ['nooks', () => nooks.update()],
    ['blood', (moment, step) => blood.update(moment, step)],
    ['garlands', () => garlands.update()],
    ['streamers', (moment, step) => streamers.update(moment, step)],
    ['ropes', (moment, step) => ropes.update(moment, step)],
    ['people', (moment, step) => people.update(moment, step)],
    ['lanterns', (moment, step) => lanterns.update(moment, step)],
    ['shivers', (_, step) => shivers.update(step)],
    ['throes', (moment, step) => throes.update(moment, step)],
    ['sickness', (moment, step) => sickness.update(moment, step)],
    ['grove', (moment, step) => grove.update(moment, step)],
    ['tides', (moment, step) => tides.update(moment, step)],
    ['sites', (moment) => sites.update(moment)],
    ['gate', (moment) => gate.update(moment)],
    ['street', (moment, step) => street.update(moment, step)],
    ['ribs', (moment) => ribs.update(moment)],
    ['daybreak', (moment) => daybreak.update(moment)],
    ['war', (moment, step) => war.update(moment, step)],
    ['noises', (moment, step) => noises.update(moment, step)],
    ['soundscape', (moment, step) => soundscape.update(moment, step)],
    ['wrecks', (_, step) => wrecks.update(step)],
    ['signs', (moment) => signs.update(moment.dt)],
    ['birds', (moment, step) => birds.update(moment, step)],
    ['crows', (moment, step) => crows.update(moment, step)],
    ['red', (moment, step) => red.update(moment, step)],
    ['wildlife', (moment, step) => wildlife.update(moment, step)],
    ['fireflies', (moment) => fireflies.update(moment)],
    ['lone light', (moment, step) => loneLight.update(moment, step)],
    ['moods', (moment, step) => moods.update(moment, step)],
    ['vacant', (moment, step) => vacant.update(moment.clock, step)],
    ['arrivals', (_, step) => arrivals.update(step)],
    ['effects', (moment, step) => effects.update(step, moment.beastX)],
    ['placing', (moment) => placing.update(moment)],
    ['mouse', (moment) => mouse.update(moment)],
  ];

  let clock: number | null = null;
  const update = (moment: Moment): void => {
    // The very first picture comes before the canvas knows its size.
    if (scene.right - scene.left < 10) return;
    // After a pause of the browser things must not jump through the ground.
    const step = clock === null ? 0 : Math.min(300, Math.max(0, moment.clock - clock));
    clock = moment.clock;
    // Taken out first: an event that cannot be shown must not come again with every picture.
    for (const event of pending.splice(0)) {
      for (const [part, hear] of listeners) scene.attempt(`${part}, ${event.ev}`, () => hear(event));
    }
    burnt = null;
    triumph -= step;
    const slowed = scene.breath.slows(step);
    for (const [part, update] of updates) {
      scene.attempt(part, () => update(moment, HOLD_STILL.includes(part) ? slowed : step));
    }
  };

  return {
    update,
    destroy: () => {
      stopListening();
      for (const part of parts) part.destroy();
    },
  };
};
