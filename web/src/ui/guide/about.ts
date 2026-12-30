import type { ViewState } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import type { EntryId } from './entries';

/** The page about what is chosen right now: what is being built, what is selected, or whoever is upon us. */
export function pageAbout(session: GameSession, view: ViewState): EntryId | null {
  const placing = view.placing.get();
  if (placing) return `town/${placing.kind}`;
  const selection = view.selection.get();
  switch (selection?.type) {
    case 'beast':
      return 'beast/mood';
    case 'building': {
      const house = session.building(selection.id);
      return house && `town/${house.kind}`;
    }
    case 'resident': {
      const one = session.resident(selection.id);
      return one && `people/${one.job ?? 'builder'}`;
    }
    case 'site': {
      const site = session.site(selection.id);
      return site && `goods/${site.good ?? 'people'}`;
    }
    default: {
      const { here, coming } = session.hud.get().war;
      // Whoever is only a torch in the dark has no name yet, and no page.
      const [first] = here.length > 0 ? here : (coming?.foes ?? []);
      return first ? `foes/${first.kind}` : null;
    }
  }
}
