import type { BLEND_MODES, WebGLRenderer } from 'pixi.js';

/**
 * Colors only what is already in the picture and leaves empty pixels empty:
 * blood sticks to fur, roofs and people, but never hangs in the air between
 * them. Only useful in the beast's own picture, which is empty around it.
 */
export const ON_TOP = 'on-top' as BLEND_MODES;

/** PixiJS has no such blend mode, but its table of modes takes further entries. */
export function addOnTop(renderer: WebGLRenderer): void {
  const { gl } = renderer;
  renderer.state['blendModesMap'][ON_TOP] = [gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE];
}
