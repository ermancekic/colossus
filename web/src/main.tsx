import { createRoot } from 'react-dom/client';
import { initSimulation } from './game/session';
import { createViewState } from './game/view-state';
import { App } from './ui/App';
import { loadInterfaceArt } from './ui/art';
import { Loading } from './ui/screens/Loading';
import { applySettings } from './ui/settings';
import './ui/style/index.css';
import { createWorld } from './world';

const root = createRoot(document.getElementById('ui')!);
const view = createViewState();
applySettings(view);
root.render(<Loading part={0} />);
try {
  const [world] = await Promise.all([
    createWorld(document.getElementById('world')!, view, (part) => root.render(<Loading part={part} />)),
    initSimulation(),
    loadInterfaceArt(),
    document.fonts.load('12px "Colossus Pixel"'),
    document.fonts.load('bold 12px "Colossus Pixel"'),
  ]);
  root.render(<App world={world} view={view} />);
} catch (error) {
  console.error(error);
  root.render(<Loading failed />);
}
