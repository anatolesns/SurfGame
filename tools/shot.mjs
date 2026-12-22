// Usage: node tools/shot.mjs <url-path> <out.png> [--size=1280x720] [--wait=ms] [--eval="js"] [--dpr=1]
//        [--touch=1]
// Opens the page in headless Chrome on the real GPU, waits for window.__ready, then captures it.
// --eval may be repeated: each expression is awaited in order, and followed by a capture
// (out-0.png, out-1.png, ...) when more than one is given.
import { existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';

const INTEL_VULKAN = '/usr/share/vulkan/icd.d/intel_icd.json';

const [path, out, ...rest] = process.argv.slice(2);
const options = { size: '1280x720', wait: '0', dpr: '1', eval: [], base: 'http://localhost:5199' };
for (const arg of rest) {
  const [, key, value] = arg.match(/^--(\w+)=([\s\S]*)$/) ?? [];
  if (key === 'eval') options.eval.push(value);
  else if (key) options[key] = value;
}
const [width, height] = options.size.split('x').map(Number);

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  headless: true,
  // On a dual-GPU laptop, pin the integrated GPU: it is the one desktop browsers use.
  env: existsSync(INTEL_VULKAN)
    ? { ...process.env, VK_ICD_FILENAMES: INTEL_VULKAN }
    : { ...process.env },
  args: [
    '--no-sandbox',
    '--ignore-gpu-blocklist',
    '--enable-gpu',
    '--use-angle=vulkan',
    '--enable-features=Vulkan',
    '--hide-scrollbars',
    '--mute-audio',
    '--autoplay-policy=no-user-gesture-required',
  ],
  defaultViewport: {
    width,
    height,
    deviceScaleFactor: Number(options.dpr),
    hasTouch: Boolean(options.touch),
    isMobile: Boolean(options.touch),
  },
});
const page = await browser.newPage();
page.on('console', (m) => {
  if (!/\[vite\]/.test(m.text())) console.log(`[${m.type()}]`, m.text());
});
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
try {
  await page.goto(new URL(path, options.base).href, { waitUntil: 'load' });
  await page.waitForFunction('window.__ready === true', { timeout: 60000 });
  if (Number(options.wait)) await new Promise((r) => setTimeout(r, Number(options.wait)));
  if (options.eval.length <= 1) {
    if (options.eval[0]) {
      const value = await page.evaluate(options.eval[0]);
      if (value !== undefined) console.log(JSON.stringify(value));
    }
    await page.screenshot({ path: out });
  } else {
    for (const [i, code] of options.eval.entries()) {
      const value = await page.evaluate(code);
      if (value !== undefined) console.log(i, JSON.stringify(value));
      await page.screenshot({ path: out.replace(/\.png$/, `-${i}.png`) });
    }
  }
} finally {
  await browser.close();
}
