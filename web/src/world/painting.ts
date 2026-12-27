import { Container, Rectangle, RenderTexture, Sprite, Texture, type Renderer } from 'pixi.js';
import type { PixelMesh } from './pixels';

/**
 * A picture as large as the screen that is costly to paint and seldom
 * changes, like the sky. It is painted at one pixel per art pixel, only when
 * something in it has changed, and shown enlarged.
 */
export class Painting {
  readonly view: Sprite;
  readonly #mesh: PixelMesh;
  readonly #stage = new Container();
  readonly #target = RenderTexture.create({ width: 1, height: 1, scaleMode: 'nearest' });
  readonly #shown = new Texture({
    source: this.#target.source,
    frame: new Rectangle(0, 0, 1, 1),
    // Without this the sprite would not notice a new size.
    dynamic: true,
  });
  readonly #known = new Float64Array(16);
  #stale = true;

  constructor(mesh: PixelMesh) {
    this.#mesh = mesh;
    this.#stage.addChild(mesh);
    this.view = new Sprite({ texture: this.#shown, label: mesh.label });
  }

  /** For a canvas of this size in device pixels. */
  fit(width: number, height: number, zoom: number): void {
    this.#target.resize(Math.ceil(width / zoom), Math.ceil(height / zoom));
    this.view.scale.set(zoom);
    this.#shown.frame.width = this.#shown.orig.width = this.#target.width;
    this.#stale = true;
    this.show(this.#target.height);
  }

  /** Only the upper `rows` are needed, the rest is hidden. */
  show(rows: number): void {
    const { frame, orig } = this.#shown;
    const height = Math.max(1, Math.min(this.#target.height, Math.ceil(rows)));
    if (frame.height === height && !this.#stale) return;
    this.#stale = true;
    frame.height = orig.height = height;
    this.#shown.update();
    const { uSize } = (this.#mesh.shader!.resources.uniforms as { uniforms: { uSize: Float32Array } }).uniforms;
    uSize[0] = this.#target.width;
    uSize[1] = height;
  }

  /** Tells one of the values the picture is made of. It is painted anew when one of them has changed. */
  uses(slot: number, value: number): void {
    if (this.#known[slot] === value) return;
    this.#known[slot] = value;
    this.#stale = true;
  }

  /** Call before the stage is drawn. */
  draw(renderer: Renderer): void {
    if (!this.#stale || !this.view.visible) return;
    this.#stale = false;
    renderer.render({ container: this.#stage, target: this.#target, clear: true, clearColor: [0, 0, 0, 0] });
  }
}
