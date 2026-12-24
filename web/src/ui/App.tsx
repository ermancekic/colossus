import { useEffect, useState, useSyncExternalStore } from 'react';
import { createSession } from '../game/session';
import type { ViewState } from '../game/view-state';
import type { GameSession } from '../sim/contract';
import type { World } from '../world';

/** Stand-in for the interface. */
export function App({ world }: { world: World; view: ViewState }) {
  const [session] = useState<GameSession>(() => createSession({ seed: 'demo', beast_name: 'Zottel' }));
  const hud = useSyncExternalStore(session.hud.subscribe, session.hud.get);
  useEffect(() => world.show(session), [world, session]);
  return (
    <p>
      {hud.beast.name}: {hud.stores.amounts.join(' · ')}
    </p>
  );
}
