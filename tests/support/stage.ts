import {
  FOESLOT_STRIDE,
  FoeSlot,
  FRONTSLOT_STRIDE,
  FrontSlot,
  Head,
  MARKSLOT_STRIDE,
  MarkSlot,
} from '../../web/src/generated/layout';
import { PLACE } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';

const GROUND = PLACE.indexOf('ground');

type Values<Slots> = Partial<Record<keyof Slots, number>>;

/** What a test puts into the picture. World positions count from the beast's centre, in units. */
export interface Set {
  readonly head?: Values<typeof Head>;
  readonly foes?: readonly Values<typeof FoeSlot>[];
  readonly fronts?: readonly Values<typeof FrontSlot>[];
  readonly marks?: readonly Values<typeof MarkSlot>[];
}

/** From now on the journey shows its latest picture with nobody and nothing by the road but these. Nothing goes on by itself. */
export function stage(session: GameSession, { head = {}, foes = [], fronts = [], marks = [] }: Set): void {
  const { frame } = session;
  session.advance = () => {};
  const from = frame.current.length;
  const street = from + foes.length * FOESLOT_STRIDE;
  const way = street + fronts.length * FRONTSLOT_STRIDE;
  const current = new Int32Array(way + marks.length * MARKSLOT_STRIDE);
  current.set(frame.current);
  const put = (row: number, slots: Readonly<Record<string, number>>, values: object) => {
    for (const [name, value] of Object.entries(values) as [string, number][]) current[row + slots[name]!] = value;
  };
  put(0, Head, { FoesAt: from, FoesLen: foes.length, FrontsAt: street, FrontsLen: fronts.length });
  put(0, Head, { MarksAt: way, MarksLen: marks.length, ...head });
  const beastX = current[Head.BeastX]!;
  const there = (x: number) => beastX + 1_000 * x;
  foes.forEach((foe, i) =>
    put(from + i * FOESLOT_STRIDE, FoeSlot, { Id: i + 1, Place: GROUND, Dir: 1, ...foe, X: there(foe.X ?? 0) }),
  );
  fronts.forEach(({ X = 0, Door = X, ...front }, i) =>
    put(street + i * FRONTSLOT_STRIDE, FrontSlot, { Id: i + 1, ...front, X: there(X), Door: there(Door) }),
  );
  marks.forEach((mark, i) => put(way + i * MARKSLOT_STRIDE, MarkSlot, { ...mark, X: there(mark.X ?? 0) }));
  Object.assign(frame, { previous: current, current, alpha: 0 });
}
