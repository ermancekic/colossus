/** Drawn pointers that the interface publishes to CSS, with a plain one in case they are missing. */
const cursor = (tag: string, plain: string) => `var(--art-ui-cursor-${tag}, url("")) 2 2, ${plain}`;
export const HAND = cursor('grab', 'pointer');
export const NO = cursor('no', 'not-allowed');
