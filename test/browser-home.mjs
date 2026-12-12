import assert from 'node:assert/strict';
import {browser,session,save,report,finish,close,fits,origin} from './planning-browser.mjs';
try {
  for(const width of [1360,768,390,360]){
    const p=await session(width);
    await p.goto('/');
    await fits(p);
    assert.equal(await p.locator('h1').count(),1);
    assert.match(await p.locator('h1').innerText(),/Rancang dan uji/);
    assert.match(await p.locator('.indicators').innerText(),/139,88%[\s\S]*90,48%[\s\S]*68 MWh[\s\S]*40 MWh/);
    assert.match(await p.locator('.ev-preview').innerText(),/11,60[\s\S]*4,40/);
    if(width===360)await save('mobile-fold.png',await p.screenshot());
    await save('home-'+width+'.png',await p.screenshot({fullPage:true}));
    const perf=await p.evaluate(()=>({bytes:performance.getEntriesByType('resource').reduce((s,x)=>s+x.transferSize,0),
      load:performance.getEntriesByType('navigation')[0].loadEventEnd,heavy:performance.getEntriesByType('resource').some(r=>/three|planning-.*js|worker/.test(r.name))}));
    assert.equal(perf.heavy,false);
    report.checks.push({width,perf});
    if(width===1360){
      const links=await p.locator('a[href]').evaluateAll(as=>[...new Set(as.map(a=>a.href))]);
      report.routes=[];
      for(const url of links.filter(l=>l.startsWith(origin))){
        const result=await p.request.get(url);
        assert.ok(result.ok(),url);
        const html=await result.text(),fragment=new URL(url).hash.slice(1);
        if(new URL(url).pathname==='/workspace/usulan/'){
          assert.ok(html.includes('id="proposal"'));assert.match(fragment,/^(?:[A-D]-(F1|T1)-(0|15|30)|gabungan|lab|laporan)$/);
        }else if(fragment && !['A','B','C'].includes(fragment))assert.ok(html.includes('id="'+fragment+'"'),fragment);
        report.routes.push(url);
      }
      assert.match(await (await p.request.get('/sitemap.xml')).text(),/workspace\/perencanaan/);
      assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://smartgridtwin.com/');
      assert.match(await p.locator('meta[property="og:description"]').getAttribute('content'),/N-1/);
    }
    await p.getByRole('link',{name:'Buka Engineering Workspace'}).press('Enter');
    await p.waitForURL('**/workspace/');
    assert.equal(await p.locator('#project-list a').count(),0);
    await p.goBack();
    await p.getByRole('link',{name:'Bandingkan desain Arunika'}).press('Enter');
    await p.waitForURL('**/workspace/perencanaan/');
    await p.locator('#comparison table').waitFor({timeout:10000});
    assert.match(await p.locator('#comparison').innerText(),/139,88[\s\S]*90,48[\s\S]*33[\s\S]*5/);
    await fits(p);
    await save('study-'+width+'.png',await p.screenshot());
    if(width===1360){
      for(const id of ['A','B','C']){
        await p.goto('/workspace/perencanaan/#'+id);
        await p.reload();
        await p.locator('#comparison table').waitFor();
        await p.waitForSelector('#controls:enabled');
        assert.equal(await p.locator('#design').inputValue(),id);
      }
      await p.goto('/workspace/');
      await p.locator('#project-list li').waitFor();
      assert.equal(await p.locator('#project-list a').count(),0);
    }
    await p.context().close();
  }
  const plain=await session(360,false);
  await plain.goto('/');
  assert.equal(await plain.locator('.indicators dd').count(),4);
  await fits(plain);
  await finish();
}finally{await close();}
