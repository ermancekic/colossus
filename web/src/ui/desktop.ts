/** The game has been downloaded and has a window of its own, without a browser around it. See desktop/main.mjs. */
export const inOwnWindow = globalThis.location?.protocol === 'colossus:';

/** Asks the window to close. A page that closes itself stands still at once and saves nothing any more. */
export const quit = (): void => void fetch('/quit');
