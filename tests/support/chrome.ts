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

/** Opens a page and collects everything the console reports as an error. */
export async function openPage(
  url: string,
  { width = 1920, height = 1080, headless = true } = {},
): Promise<{ browser: Browser; page: Page; errors: string[] }> {
  const browser = await chromium.launch({ channel: 'chrome', headless, args: GPU_FLAGS });
  const page = await browser.newPage({ viewport: { width, height }, locale: 'en-US' });
  const errors: string[] = [];
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.goto(url);
  return { browser, page, errors };
}
