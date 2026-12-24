/** Pieces of shader code that the planes of the landscape share. */

/** The color that things take on in the frost. */
export const ICE = [0.8, 0.88, 0.93] as const;

/** Ordered dither, 0..1: gives soft edges and gradients without half-drawn pixels. */
export const DITHER = /* glsl */ `
float dither(vec2 cell) {
  vec2 a = mod(cell, 2.0);
  vec2 b = mod(floor(cell / 2.0), 2.0);
  float fine = a.x == a.y ? a.x : 3.0 - a.x;
  float coarse = b.x == b.y ? b.x : 3.0 - b.x;
  return (fine * 4.0 + coarse + 0.5) / 16.0;
}`;

export const PALE_BEHIND_FROST = /* glsl */ `
/** How much of its color a thing loses behind the frost. */
uniform float uPale;
bool frozen(float ahead, float grain) {
  return ahead < (grain - 0.5) * 70.0;
}
vec4 pale(vec4 color, float ahead, float grain) {
  vec3 ice = vec3(${ICE.map((part) => part.toFixed(3)).join(', ')});
  return frozen(ahead, grain) ? vec4(mix(color.rgb, ice * color.a, uPale), color.a) : color;
}`;
