import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {extname} from 'node:path';
import {pathToFileURL} from 'node:url';

const runtime = process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium} = await import(runtime ? pathToFileURL(runtime).href : 'playwright');
const browser = await chromium.launch({executablePath: process.env.SMARTGRID_QA_CHROMIUM});
const home = 'https://smartgridtwin.com/';
const dist = new URL('../dist/', import.meta.url);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png'};
const events = [];
const configs = [];
const sent = [];
let blockTag = false;

try {
  const context = await browser.newContext();
  await context.exposeFunction('recordTag', (command, value, path, language, location, referrer) => {
    if (['event','config'].includes(command)) sent.push({command, value, path, language, location, referrer});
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
          window.recordTag(command, value, location.pathname, params?.site_language, params?.page_location, params?.page_referrer).then(() => params?.event_callback?.());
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
    ['Main Lab Surya', '/solar-lab/', 'home_open_solar_lab'],
    ['Main Lab Angin', '/wind-lab/', 'home_open_wind_lab'],
    ['Main Lab Mikrohidro', '/micro-hydro-lab/', 'home_open_micro_hydro_lab'],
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
  await page.getByRole('link', {name: 'Panduan Lab Surya'}).click();
  await page.waitForURL(new URL('/solar-lab/tutorial/', home).href);
  assert.equal(events.length, 4);

  assert.ok(sent.every(item=>item.language==='id'));
  for (const [name, path, event] of destinations) {
    await page.goto(home+'en/?test=private#private');
    await page.locator('[data-home-event="'+event+'"]').click();
    await page.waitForURL(new URL('/en'+path,home).href);
    await page.waitForLoadState('load');
  }
  await page.evaluate(() => window.recordTag('flush', '', location.pathname));
  assert.deepEqual(events.slice(4), destinations.map(([, , event]) => ['/en/', event]));
  const english=sent.filter(item=>item.path.startsWith('/en/'));
  assert.ok(english.every(item=>item.language==='en'));
  assert.deepEqual(english.filter(x=>x.command==='config').map(x=>[x.path,x.value]),expectedPaths.map(path=>['/en'+path,'G-5KBEE6W3Y5']));
  for(const item of english.filter(x=>x.command==='config')){
    assert.equal(item.location,new URL(item.path,home).href);
    assert.ok(!item.referrer.includes('private'));
  }
  await page.goto(home+'en/studies/ev-battery/');
  assert.equal(await page.evaluate(()=>typeof window.dataLayer),'undefined');
  await page.goto(home+'en/privacy/');
  await page.check('#study-analytics');
  await page.goto(home+'en/studies/ev-battery/?case=private#private');
  await page.click('#run-comparison');
  await page.waitForSelector('#metric-body tr');
  await page.evaluate(() => window.recordTag('flush', '', location.pathname));
  const studies=sent.filter(item=>item.path==='/en/studies/ev-battery/'&&item.command==='event');
  assert.deepEqual(studies.map(x=>x.value),['study_open','study_comparison']);
  assert.ok(studies.every(x=>x.language==='en'&&x.location===home+'en/studies/ev-battery/'&&x.referrer===''));
  blockTag = true;
  await page.goto(home);
  await page.getByRole('link', {name: 'Main Lab Surya'}).click();
  await page.waitForURL(new URL('/solar-lab/', home).href);
  console.log('Verified both languages, 8 navigation events, one tag per visit, consent, redaction and navigation with GA4 blocked.');
} finally {
  await browser.close();
}
