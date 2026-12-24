import { createRoot } from 'react-dom/client';
import { initSimulation } from './game/session';
import { createViewState } from './game/view-state';
import { App } from './ui/App';
import { createWorld } from './world';

const view = createViewState();
const [world] = await Promise.all([createWorld(document.getElementById('world')!, view), initSimulation()]);
createRoot(document.getElementById('ui')!).render(<App world={world} view={view} />);
