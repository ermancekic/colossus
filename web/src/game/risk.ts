import type { SiteHud } from '../generated/types';

/**
 * Whoever gathers there wakes somebody, or brings a cough home. A click on such a place only shows it: the order
 * is given on its card, where the danger is written down.
 */
export const isRisky = ({ wakes, ill }: Pick<SiteHud, 'wakes' | 'ill'>): boolean => (wakes ?? 0) > 0 || ill > 0;
