import {browser,session,save,report,finish,close,download,fits} from './planning-browser.mjs';
import assert from 'node:assert/strict';
const site='https://smartgridtwin.com';

async function exercise(lang){
  const en=lang==='en', home=en?'/en/':'/', alt=en?'/':'/en/';
  const p=await session(1280);
  p.setDefaultTimeout(45000);
  async function read(tag){
    const text=await p.locator('body').innerText();
    const words=text.replace(/\b(F-KOTA|F-PABRIK|KOTA-BEBAN|PABRIK-BEBAN|(?:outage|normal)-[a-z]+)\b/gi,'');
    assert.doesNotMatch(words,en?
      /\b(kota|pabrik|batas|daya|jaringan|usulan|terlayani|dan|sambungan|sumber|tegangan|energi|studi|beban|menit|pembebanan|percabangan|gangguan|perbandingan|hasil|dalam|pengukuran|keputusan|waktu|bukti|kritis|sintetis|gardu|temuan|terbuka|wib)\b/i:
      /\b(engineering|workspace|snapshot|critical|feeder|replay|screening|grid-forming|loading|unknown|pass|fail|choose files?|project name|upgrade|home|single-line|baseline|charging|validation lab|outage|measurement|warning|click|the|and|restore)\b/i,tag+' mixed languages');
    console.log(lang,tag,text.length);
    await save('visible-'+lang+'-'+tag+'.json',{text});
    await fits(p);
    assert.equal(await p.locator('html').getAttribute('lang'),lang);
  }
  await p.goto(home);
  const link=p.locator('a[data-language]');
  assert.equal(await link.getAttribute('href'),alt);
  assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),site+home);
  const initial=await p.locator('#case-result').innerText();
  assert.match(initial,/33 MWh.*5 MWh/);
  await p.selectOption('#delay-home','30');
  assert.match(await p.locator('#case-result').innerText(),/38 MWh.*10 MWh/);
  await p.selectOption('#delay-home','15');
  await p.click('#open-case');
  await p.waitForSelector('#tabs button');
  assert.ok(p.url().includes(home+'workspace/'+(en?'proposals/':'usulan/')));
  assert.equal(await p.evaluate(()=>typeof window.dataLayer),'undefined');
  assert.match(await link.getAttribute('href'),/#C-F1-15$/);
  await link.click();
  await p.waitForSelector('#tabs button');
  assert.equal(await p.locator('html').getAttribute('lang'),en?'id':'en');
  await link.click();
  await p.waitForSelector('#tabs button');
  assert.match(await p.locator('#proposal').innerText(),/33 MWh/);
  for(let i=0;i<7;i++){
    await p.click('#tabs [data-tab="'+i+'"]');
    await read('proposal'+i);
  }
  const html=await download(p,'#html4','report-'+lang+'.html');
  assert.match(html.toString(),new RegExp('lang="'+lang+'"'));
  await p.goto(home+'workspace/');
  const name='Site QA 123';
  await p.fill('#new-name',name);
  await p.click('#new-project button');
  await p.waitForSelector('#project-name');
  assert.equal(await p.inputValue('#project-name'),name);
  await read('editor');
  await link.click();
  await p.waitForSelector('#project-name');
  assert.equal(await p.inputValue('#project-name'),name);
  await link.click();
  await p.waitForSelector('#project-name');
  await p.click('#project-run button[type=submit]');
  await p.waitForFunction(()=>!!document.querySelector('#run-decision')?.textContent);
  await read('editor-results');
  await p.goto(home+(en?'studies/':'studi/'));
  const studies=await p.locator('main a').evaluateAll((links,path)=>[...new Set(links.map(l=>l.pathname).filter(p=>p.startsWith(path)&&p!==path))],new URL(p.url()).pathname);
  assert.equal(studies.length,8);
  for(const path of studies){
    await p.goto(path);
    await p.click('#run-comparison');
    await p.waitForSelector('#metric-body tr');
    assert.equal(await p.evaluate(()=>typeof window.dataLayer),'undefined');
    await read(path.split('/').at(-2));
    assert.doesNotMatch(await p.locator('#detail-head').textContent(),/factoryRequest|criticalLoad|_kWh|unusedSolar/);
  }
  await p.goto(home+'workspace/'+(en?'planning/':'perencanaan/'));
  await p.waitForSelector('#comparison tr');
  await read('planning');
  assert.match(await p.locator('#comparison').innerText(),en?/139\.88[\s\S]*90\.48[\s\S]*33[\s\S]*5/:/139,88[\s\S]*90,48[\s\S]*33[\s\S]*5/);
  await p.context().close();
  report.checks.push({lang,studies:studies.length,proposalTabs:7,project:true,report:true,case:initial});
}
try{await Promise.all(['id','en'].map(exercise));await finish()}finally{await close()}
