import init, { Game } from './generated/colossus';
import wasmUrl from './generated/colossus_bg.wasm?url';

// Stand-in until the session, the world and the interface exist.
await init({ module_or_path: wasmUrl });
const game = new Game(JSON.stringify({ seed: '1', beast_name: 'Zottel' }));
game.step(10);
document.getElementById('ui')!.textContent = `tick 10, hash ${game.hash()}`;
