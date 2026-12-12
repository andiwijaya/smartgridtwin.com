import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {browser,session,save,report,finish,close,fits,download,smoke} from './planning-browser.mjs';
import {readSnapshot} from '../engineering/decision.mjs';
import {cases} from '../engineering/home-study.mjs';
import {cold} from './p4-perf.mjs';
const near=(a,b,t=.00002)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b);
const checked=(name,actual)=>{report.checks.push({name,actual});console.log(name,JSON.stringify(actual))};
const snap=async(p,name)=>readSnapshot(JSON.parse(await download(p,'#json',name+'.json')));
const text=(p,q)=>p.locator(q).innerText();
async function idle(p){
  await p.waitForFunction(()=>document.querySelector('#tabs button')&&document.querySelector('#busy')?.hidden,null,{timeout:120000});
  const feedback=await text(p,'#message');
  assert.doesNotMatch(feedback,/Belum selesai/);
}
async function go(p,id){await p.goto('/workspace/usulan/#'+id);await p.reload();await idle(p)}
async function press(p,q){await p.locator(q).click();await idle(p)}
const tab=(p,n)=>press(p,'#tabs [data-tab="'+n+'"]');
const input=(p,k,v)=>p.locator('[id="v-'+k+'"]').fill(String(v));
const photo=async(p,name,full=false)=>{await fits(p);await save(name+'.png',await p.screenshot({fullPage:full}))};
async function homepage(){
  const p=await session(),data=await cases();
  await p.goto('/');
  const url=await p.locator('meta[property="og:image"]').getAttribute('content');
  assert.equal(url,'https://smartgridtwin.com/engineering/arunika-grid.png');
  const og=await p.request.get('/engineering/arunika-grid.png');assert.equal(og.status(),200);assert.ok((await og.body()).length>5000);
  for(const [key,[ens,critical]] of Object.entries(data)){
    const [code,asset,delay]=key.split('-');
    await p.selectOption('#design-home',code);await p.selectOption('#outage-home',asset);
    if('CD'.includes(code))await p.selectOption('#delay-home',delay);else assert.ok(await p.isDisabled('#delay-home'));
    for(const i of [0,1,2,3]){
      await p.selectOption('#stage-home',String(i));
      assert.match(await text(p,'#case-reading'),i===0||i===3?/utuh/:/lepas/);
    }
    assert.ok((await text(p,'#case-result')).includes(ens.toLocaleString('id-ID')+' MWh'));
    assert.equal(await p.getAttribute('#open-case','href'),'/workspace/usulan/#'+key);
    if(['A-F1-0','B-T1-0','C-F1-15','D-T1-30'].includes(key)){
      await p.click('#open-case');await idle(p);
      const r=await snap(p,'linked-'+key);
      assert.equal(r.revision.input.code,code);assert.equal(r.revision.input.event.asset,asset);
      near(r.event.ens,ens);near(r.event.critical,critical);
      await p.goBack();await p.locator('#design-home').waitFor();
    }
  }
  for(const term of ['N-1','ENS','pemulihan','EV','PLTS','validasi','kapasitas']){
    await p.fill('#query4',term);assert.ok(await p.locator('#matches4 a').count());
  }
  await p.press('#query4','ArrowDown');assert.ok(await p.locator('#matches4 a:focus').count());
  await p.fill('#query4','PRIVATE-P4');assert.match(await text(p,'#matches4'),/Tidak ada/);
  await p.press('#query4','Escape');assert.equal(await p.inputValue('#query4'),'');
  for(const width of [1360,768,390,360,680]){
    await p.setViewportSize({width,height:900});await photo(p,'home-p4-'+width);
  }
  await go(p,'not-a-preset');assert.match(await text(p,'#message'),/tidak dikenal/);
  await p.context().close();
  const plain=await session(360,false);await plain.goto('/');await fits(plain);
  assert.match(await text(plain,'body'),/33 MWh/);
  await plain.context().close();
  checked('beranda',{cases:Object.keys(data).length,stages:4,keywords:7});
}
async function planning(){
  const p=await session();
  await p.goto('/workspace/perencanaan/#B');await p.waitForSelector('#controls:enabled');
  const ready=async id=>{await p.click('#'+id);await p.waitForSelector('#controls:enabled',{timeout:120000})};
  const take=async name=>{
    await ready('search');const r=JSON.parse(await download(p,'#json',name+'.json'));await download(p,'#csv',name+'.csv');
    return r.output;
  };
  const set=async d=>{for(const [k,x] of Object.entries(d))await p.fill('#'+k,String(x))};
  await p.selectOption('#mode','pv');await p.check('#leading');await p.selectOption('#mode','load');
  assert.equal(await p.isChecked('#leading'),false);
  await set({max:3.4,step:.3});
  const a=await take('off-grid');assert.equal(a.rows.length,13);near(a.target.loading,100.05844);near(a.target.peakQ,1.11753);
  await ready('options');assert.doesNotMatch(await text(p,'#option-results'),/minimum.* · 40 MVA/);
  await p.fill('#max','6');assert.equal(await p.locator('#option-results button').count(),0);
  await set({max:3.4,step:.1});const b=await take('aligned');assert.equal(b.rows.length,35);assert.equal(b.target.status,'fail');
  await p.selectOption('#reactive','capacitive');const cap=await take('negative-q');near(cap.target.loading,98.41472);
  await p.selectOption('#reactive','inductive');
  await set({max:3.3});const pass=await take('target-pass');assert.equal(pass.target.status,'pass');
  await ready('options');
  const panel=p.locator('#option-results');
  await panel.locator('button').first().click();
  await p.waitForFunction(()=>document.querySelectorAll('#design option').length>3);
  await ready('options');await panel.locator('button').nth(1).click();await p.waitForURL('**/workspace/usulan/#*');await idle(p);
  const full=await snap(p,'copy-full');near(full.normal.rows[68].request,37.3);assert.equal(full.revision.input.layers.length,1);
  await press(p,'#replay4');near((await snap(p,'copy-replay')).normal.rows[68].request,37.3);
  await p.goto('/workspace/perencanaan/#B');await p.waitForSelector('#controls:enabled');
  await p.selectOption('#design',await p.locator('#design option').last().getAttribute('value'));await ready('simulate');
  const net=JSON.parse(await download(p,'#json','copy-network.json'));assert.equal(net.input.design.basis.demands.reduce((v,a)=>v+a.samples[68][0],0),34000);
  await p.selectOption('#mode','load');
  const zero=['timestamp,factor',...Array.from({length:96},(_,i)=>new Date(Date.parse(net.input.design.basis.start)+i*900000).toISOString()+',0')].join('\n');
  await p.setInputFiles('#extra-profile',{name:'zero.csv',mimeType:'text/csv',buffer:Buffer.from(zero)});
  await p.waitForFunction(()=>document.querySelector('#profile-status').textContent.includes('96'));
  await set({max:100,step:10});const nil=await take('zero-profile');assert.ok(nil.target.noExposure);assert.equal(nil.summary.best,null);
  await p.selectOption('#mode','ev');await set({max:1});await p.selectOption('#charger','7');
  const short=await take('deficit');near(short.target.deficit,.06);assert.equal(short.target.status,'fail');
  assert.match(await text(p,'#specifics'),/60 kWh/);
  await p.selectOption('#charger','22');assert.equal((await take('correct-ev')).target.status,'pass');
  await p.selectOption('#design','C');await ready('scan');
  for(const [i,asset] of [[0,'F1'],[1,'F-KOTA']]){
    const link=p.locator('#specifics button').nth(i);
    assert.match(await link.innerText(),new RegExp(asset+' 17:00.*'+(i?48:18)+' seri'));
    await link.click();assert.match(await text(p,'#detail'),new RegExp(asset));
  }
  const old=process.env.SMARTGRID_P3_FIXTURE_DIR;assert.ok(old);
  for(const file of ['capacity-load','cancelled','C-F1']){
    await p.setInputFiles('#read-package',join(old,file+'.json'));await p.getByText(/Arsip P3 · periksa/).waitFor();
    const original=JSON.parse(await readFile(join(old,file+'.json'),'utf8'));
    await p.waitForFunction(h=>document.querySelector('#identity').textContent.includes(h),original.sha256.slice(0,14));
    await ready('replay');const updated=JSON.parse(await download(p,'#json','replay-'+file+'.json'));
    assert.equal(updated.replayOf,original.id);assert.notEqual(updated.id,original.id);
  }
  checked('integritas',{target:a.target.loading,correct:pass.target.loading,negative:cap.target.loading,network:34,proposal:37.3,deficit:short.target.deficit,ties:[18,48]});
  await p.context().close();
}
async function adverse(){
  // Exercise real browser controls, retaining separate JSON and printable decisions.
  const p=await session();
  const key='F1|loading|normal';
  const act=async()=>{
    await p.selectOption('#finding4',key);await p.fill('#owner','QA');await p.fill('#due','2027-01-01');await p.fill('#action-note','Periksa ulang');
    await press(p,'#act');
  };
  const reasons={};
  for(const test of ['stale','failed','reduced','partial','missing']){
    await go(p,'A');
    if(test==='reduced'){await tab(p,1);await press(p,'#new-ev');await press(p,'#run-now')}
    await tab(p,4);await act();await act();
    if(test!=='stale'){
      if(test!=='failed'){
        await tab(p,1);
        const r=await snap(p,'base-'+test);
        await input(p,'design.model.branches.'+r.revision.input.design.model.branches.findIndex(b=>b.id==='F1')+'.ratingMVA',40);
        if(test==='reduced')await input(p,'layers.0.x',1);
      }
      await tab(p,3);
      if(test==='partial'){await p.locator('#sweep').evaluate(b=>{b.click();document.querySelector('#stop4').click()});await idle(p)}
      else await press(p,'#run-now');
      if(test==='missing'){await tab(p,5);await p.fill('#csv4','timestamp,asset_id,metric,value,unit');await press(p,'#validate4')}
      await tab(p,4);
    }
    await act();
    const result=await snap(p,'rejected-'+test),f=result.findings.find(a=>a.key===key);
    assert.equal(f.state,'Menunggu uji ulang');assert.equal(f.history.at(-1).state,'Ditolak');
    reasons[test]=f.history.at(-1).reason;
    await tab(p,6);const html=await download(p,'#html4','rejected-'+test+'.html');
    assert.ok(html.toString().includes(reasons[test]));
  }
  assert.equal(new Set(Object.values(reasons)).size,5);
  await go(p,'F');await tab(p,1);await press(p,'#new-ev');await press(p,'#copy-0');await press(p,'#delete-1');
  const csv=Array.from({length:96},(_,i)=>new Date(Date.parse('2026-12-11T00:00:00+07:00')+900000*i).toISOString()+',1');
  await p.setInputFiles('[data-profile="0"]',{name:'PRIVATE-P4.csv',mimeType:'text/csv',buffer:Buffer.from(['timestamp,factor',...csv].join('\n'))});
  await p.getByText(/CSV faktor ·/).waitFor();
  await press(p,'#persist');const original=p.url();
  await p.reload();await idle(p);const baseline=await snap(p,'draft-initial');
  await tab(p,1);await input(p,'layers.0.x',1);await press(p,'#persist');
  await p.reload();await idle(p);const child=await snap(p,'draft-child');
  assert.equal(child.revision.parent,baseline.revision.id);assert.equal(child.revision.input.layers.length,1);
  await p.goto(original);await p.reload();await idle(p);
  assert.equal((await snap(p,'draft-reopened')).revision.sha256,baseline.revision.sha256);
  await p.goto('/workspace/perencanaan/#B');await p.waitForSelector('#controls:enabled');
  for(const [id,v] of [['bus','Kota'],['design','C'],['pf','.93'],['scope-mode','window'],['duration','30'],['F1-ratingMVA','48'],['hash','A'],['profile','CSV']]){
    await p.fill('#max','0.1');
    await p.click('#options');await p.waitForSelector('#option-results button');
    if(id==='hash'){await p.goto('/workspace/perencanaan/#A');await p.waitForSelector('#option-results button',{state:'detached'})}
    else if(id==='profile')await p.setInputFiles('#extra-profile',{name:'PRIVATE-P4.csv',mimeType:'text/csv',buffer:Buffer.from(['timestamp,factor',...csv].join('\n'))});
    else if(['bus','design','scope-mode'].includes(id))await p.selectOption('#'+id,v);
    else {
      if(id==='F1-ratingMVA')await p.locator('details').filter({has:p.locator('#F1-ratingMVA')}).locator('summary').first().click();
      await p.fill('#'+id,v);
    }
    await p.waitForSelector('#option-results button',{state:'detached'});
  }
  await p.context().close();
  report.adverse={reasons,draft:child.revision.sha256,staleControls:8};
  await save('adverse.json',report.adverse);
}
async function combined(){
  const p=await session();
  await go(p,'B');await tab(p,1);
  await press(p,'#new-load');await press(p,'#new-ev');await tab(p,3);
  await press(p,'#search4');const c=await snap(p,'joint');
  assert.equal(c.search.rows.length,181);assert.equal(c.search.best,3);
  near(c.search.rows[3].loading,99.94465);near(c.search.rows[4].loading,100.00106);
  near(c.normal.rows[68].request,40.996);assert.equal(c.normal.findings.length,3);
  await p.selectOption('#pick4','3');await press(p,'#apply4');
  const promoted=await snap(p,'promoted');assert.equal(promoted.normal.status,'pass');assert.equal(promoted.project.status,'fail');
  await tab(p,1);await input(p,'layers.1.x',168);
  await press(p,'#new-pv');await press(p,'#run-now');const pv=await snap(p,'joint-pv');
  near(pv.normal.available,4);near(pv.normal.loading,112.91454);
  await tab(p,4);await p.fill('#filter4','F-PABRIK');await press(p,'#filter-go');await press(p,'#locate');
  assert.match(await text(p,'.power-tree'),/17:00/);
  await tab(p,1);
  const ratings=(...names)=>(async()=>{
    for(const id of names){
      const k=pv.revision.input.design.model.branches.findIndex(v=>v.id===id);
      await input(p,'design.model.branches.'+k+'.ratingMVA',id==='F-PABRIK'?24:48);
    }
  })();
  await ratings('F-PABRIK');await press(p,'#run-now');const only=await snap(p,'only-plant');near(only.normal.loading,109.30733);
  await tab(p,1);await ratings('T1','F1');await tab(p,3);await press(p,'#window');const all=await snap(p,'all-ratings');
  near(all.normal.loading,94.09545);assert.equal(all.project.status,'fail');
  near(all.sweep.rows.find(v=>v.asset==='F-KOTA').ens,40);
  await tab(p,4);await photo(p,'register');await p.context().close();
  checked('gabungan',{best:c.search.best,firstFail:c.search.rows[4].loading,peak:c.normal.loading,pv:pv.normal.available,one:only.normal.loading,all:all.normal.loading});
}
async function outage(){
  const p=await session(390);
  const results=[];
  for(const [id,ens,critical] of [['C',33,5],['D',20.75,5],['E',8.5,5],['F',3.5,0]]){
    await go(p,id);const r=await snap(p,'outage-'+id);
    near(r.event.ens,ens);near(r.event.critical,critical);assert.equal(r.project.status,'fail');
    results.push([id,r.event.ens,r.event.critical]);await photo(p,'study-'+id);
    if(id==='C'){
      await tab(p,2);await input(p,'links.0.delay',90);await press(p,'#run-now');
      near((await snap(p,'delay-90')).event.ens,28.5);
      await tab(p,2);await input(p,'links.0.delay',900);
      await p.selectOption('[id="v-event.asset"]','T1');await p.selectOption('[id="v-links.0.dependsOn"]','T1');
      await press(p,'#run-now');const common=await snap(p,'dependent');near(common.event.ens,68);near(common.event.critical,40);
      await tab(p,2);await p.selectOption('[id="v-links.0.dependsOn"]','');await input(p,'links.0.off','[[63000,64800]]');
      await press(p,'#run-now');const lost=await snap(p,'interrupted');near(lost.event.ens,43);near(lost.event.critical,15);
    }
  }
  await tab(p,2);await input(p,'battery.initial',30);await press(p,'#run-now');near((await snap(p,'depleted')).event.critical,4.05);
  await tab(p,3);await press(p,'#annual-calc');assert.match(await text(p,'#annual-output'),/Perlu/);
  await press(p,'#annual-example');await press(p,'#annual-calc');assert.match(await text(p,'#annual-output'),/0,4.*12.*2 MWh/);
  await p.locator('#sweep').evaluate(b=>{b.click();document.querySelector('#stop4').click()});await idle(p);
  const partial=await snap(p,'partial');assert.equal(partial.sweep.complete,false);
  await go(p,'D');await tab(p,3);await press(p,'#sweep');const scan=await snap(p,'sweep-D');
  assert.equal(scan.sweep.rows.length,356);assert.ok(scan.sweep.complete);
  await p.context().close();checked('pemulihan',{results,sweep:scan.sweep.rows.length,partial:partial.sweep.rows.length});
}
async function evidence(){
  const p=await session();await go(p,'A');await tab(p,4);
  const key='F1|loading|normal';
  const act=async()=>{
    await p.selectOption('#finding4',key);
    await p.fill('#owner','PRIVATE-P4');await p.fill('#due','2027-02-01');await p.fill('#action-note','=<script>SECRET-P4</script>');
    await press(p,'#act');
  };
  await act();await act();await act();assert.match(await text(p,'#message'),/pengujian baru/);
  await tab(p,1);
  const source=await snap(p,'open');const branches=source.revision.input.design.model.branches;
  await input(p,'design.model.branches.'+branches.findIndex(b=>b.id==='F1')+'.ratingMVA',40);await press(p,'#run-now');
  await tab(p,4);await act();const good=await snap(p,'retest');
  assert.equal(good.findings.find(f=>f.key===key).state,'Ditutup');assert.equal(good.project.status,'fail');
  await tab(p,5);await p.fill('#instrument','INSTRUMENT-P4');await p.fill('#expires','2001-01-01');await press(p,'#validate4');
  assert.match(await text(p,'#lab-status'),/Belum lengkap/);
  await p.fill('#expires','2099-01-01');await press(p,'#validate4');assert.match(await text(p,'#lab-status'),/Memenuhi/);
  await press(p,'#fit4');assert.match(await text(p,'#fit-score'),/1,05/);
  await photo(p,'validation');await press(p,'#save-result');
  const r=await snap(p,'report-snapshot');assert.equal(r.lab.channels.length,5);
  assert.equal(r.lab.metadata.instrument,'INSTRUMENT-P4');
  assert.equal(r.findings.find(f=>f.key===key).state,'Tinjau ulang');
  await tab(p,6);
  const html=await download(p,'#html4','report.html'),csv=await download(p,'#csv-export','report.csv');
  assert.ok(html.toString().includes(r.sha256)&&csv.toString().includes(r.sha256));assert.ok(!html.toString().includes('<script>'));
  assert.ok(csv.toString().includes("'=<script>SECRET-P4"));
  const fresh=await session(360);
  await fresh.context().setOffline(true);
  await fresh.setContent(html.toString());assert.equal(await fresh.locator('section').count(),13);
  await fresh.setViewportSize({width:1240,height:900});await photo(fresh,'offline');
  await save('report.pdf',await fresh.pdf({preferCSSPageSize:true,printBackground:true}));
  await fresh.context().setOffline(false);
  await go(fresh,'lab');await fresh.setInputFiles('#package',{name:'portable.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(r))});
  await fresh.getByText(/Dibuka tanpa hitung/).waitFor();const imported=await snap(fresh,'imported');assert.equal(imported.sha256,r.sha256);
  await press(fresh,'#replay4');const replay=await snap(fresh,'replayed');assert.notEqual(replay.id,r.id);near(replay.event.ens,r.event.ens);
  await p.reload();await idle(p);assert.equal((await snap(p,'after-reload')).sha256,r.sha256);
  const second=await p.context().newPage();await second.goto(p.url());await idle(second);
  for(const page of [p,second]){
    await tab(page,5);await page.fill('#source4',page===p?'A':'B');await press(page,'#validate4');
    await page.click('#save-result');await page.waitForSelector('#busy',{state:'hidden'});
  }
  assert.match(await text(second,'#message'),/Konflik/);
  await p.context().close();await fresh.context().close();
  checked('bukti',{closed:good.findings.find(f=>f.key===key).state,channels:r.lab.channels.length,fit:r.fit.factor,sections:13,replay:replay.id});
}
try{
  report.browser=browser.version();
  if(!smoke)await adverse();
  const errors=[];
  for(const fn of [combined,outage,evidence,planning,homepage]){
    try{await fn()}catch(e){
      console.error(fn.name,e.stack);errors.push(fn.name+' '+e.message.split('\n')[0]);
      for(const p of browser.contexts().flatMap(c=>c.pages())){
        console.error((await p.locator('body').innerText({timeout:2000}).catch(()=>'' )).slice(0,760));
        await save('failed-'+fn.name+'.png',await p.screenshot({timeout:5000}).catch(()=>Buffer.alloc(0)));
      }
      for(const ctx of browser.contexts())await ctx.close();
    }
  }
  assert.deepEqual(errors,[]);
  if(!smoke)report.performance=[await cold(1360),await cold(360)];
  await finish();
}finally{await close()}
