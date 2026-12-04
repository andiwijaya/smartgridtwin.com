import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime = process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium} = await import(runtime ? pathToFileURL(runtime).href : 'playwright');
const browser = await chromium.launch({executablePath: process.env.SMARTGRID_QA_CHROMIUM});
const home = 'https://smartgridtwin.com/';
const dist = new URL('../dist/', import.meta.url);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp'};
const events = [];
const configs = [];
let blockTag = false;

try {
  const context = await browser.newContext();
  await context.exposeFunction('recordTag', (command, value, path) => {
    if (command === 'event') events.push([path, value]);
    if (command === 'config') configs.push([path, value]);
  });
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.href === 'https://www.googletagmanager.com/gtag/js?id=G-5KBEE6W3Y5') {
      if (blockTag) return route.abort();
      return route.fulfill({contentType: 'text/javascript', body: `
        function record(args) {
          const [command, value, params] = args;
          window.recordTag(command, value, location.pathname).then(() => params?.event_callback?.());
        }
        window.dataLayer.forEach(record);
        window.dataLayer.push = record;
      `});
    }
    if (url.origin !== new URL(home).origin) return route.abort();
    const path = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
    const body = await readFile(new URL('.' + path, dist));
    return route.fulfill({contentType: types[extname(path)], body});
  });

  const page = await context.newPage();
  const destinations = [
    ['Mainkan simulasi jaringan', '/play/', 'home_open_grid'],
    ['Main Solar Lab', '/solar-lab/', 'home_open_solar_lab'],
    ['Main Wind Lab', '/wind-lab/', 'home_open_wind_lab'],
    ['Main Micro Hydro Lab', '/micro-hydro-lab/', 'home_open_micro_hydro_lab'],
  ];
  for (const [name, path] of destinations) {
    await page.goto(home);
    await page.getByRole('link', {name, exact: true}).press('Enter');
    await page.waitForURL(new URL(path, home).href);
    await page.waitForLoadState('load');
  }
  // Flush the final page's asynchronous recording before checking all commands.
  await page.evaluate(() => window.recordTag('flush', '', location.pathname));
  assert.deepEqual(events, destinations.map(([, , event]) => ['/', event]));
  const expectedPaths = destinations.flatMap(([, path]) => ['/', path]);
  assert.deepEqual(configs, expectedPaths.map(path => [path, 'G-5KBEE6W3Y5']));

  await page.goto(home);
  await page.getByRole('link', {name: 'Coba misi 4 menit'}).click();
  await page.getByRole('link', {name: 'Tutorial Solar Lab'}).click();
  await page.waitForURL(new URL('/solar-lab/tutorial/', home).href);
  assert.equal(events.length, 4);

  blockTag = true;
  await page.goto(home);
  await page.getByRole('link', {name: 'Main Solar Lab'}).click();
  await page.waitForURL(new URL('/solar-lab/', home).href);
  console.log('Verified four distinct homepage clicks, one tag configuration per visit, untracked links, and navigation with GA4 blocked.');
} finally {
  await browser.close();
}
