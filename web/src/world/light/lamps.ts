import { Container, type Renderer } from 'pixi.js';
import type { Camera } from '../camera';
import type { Moment } from '../scene';
import type { Hours } from './hours';

/** The light of the night: takes it from the whole picture and leaves it where a lamp burns. */
export class Lamps {
  /** Over everything that needs light to be seen. What shines by itself lies above. */
  readonly view = new Container({ label: 'lamps' });

  /** Another journey is shown, which may already be in the middle of the night. */
  reset(): void {}

  fit(_camera: Camera): void {}

  update(_hours: Hours, _moment: Moment, _camera: Camera): void {}

  /** Paints what is not drawn right onto the screen. Call before the stage is drawn. */
  draw(_renderer: Renderer): void {}
}
