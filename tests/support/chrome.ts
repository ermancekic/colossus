/**
 * Chrome with the real graphics card, also when headless. Without these flags
 * headless Chrome renders on the CPU, which is slow and says nothing about
 * frame rates. Node runs this file directly: `node some-script.ts`.
 */
import { chromium, type Browser, type Page } from '@playwright/test';

export const GPU_FLAGS = [
  '--enable-gpu',
  '--ignore-gpu-blocklist',
  `--use-angle=${process.platform === 'win32' ? 'd3d11' : 'gl'}`,
];

/**
 * Collects what goes wrong on a page, each fault once. To the browser it is only a
 * warning if the graphics card refuses to draw, but then something is missing in
 * the picture.
 */
export function collectErrors(page: Page, errors: string[]): void {
  const add = (text: string) => errors.includes(text) || errors.push(text);
  page.on('console', (message) => {
    if (message.type() === 'error' || message.text().includes('GL_INVALID')) add(message.text());
  });
  page.on('pageerror', (error) => add(String(error)));
}

/** Opens a page and collects everything that goes wrong on it. */
export async function openPage(
  url: string,
  { width = 1920, height = 1080, headless = true } = {},
): Promise<{ browser: Browser; page: Page; errors: string[] }> {
  const browser = await chromium.launch({ channel: 'chrome', headless, args: GPU_FLAGS });
  const page = await browser.newPage({ viewport: { width, height }, locale: 'en-US' });
  const errors: string[] = [];
  collectErrors(page, errors);
  await page.goto(url);
  return { browser, page, errors };
}
