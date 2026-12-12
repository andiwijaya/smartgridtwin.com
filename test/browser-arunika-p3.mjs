import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {session,report,save,close,finish,fits,download,smoke} from './planning-browser.mjs';
import {verifyPlan} from '../engineering/planning.mjs';
import {newProject,newRevision} from '../engineering/project-files.mjs';
import {baselineVersion} from '../engineering/acceptance.mjs';
import {normalizePlan,decisions} from '../engineering/review-rules.mjs';
import {arunikaTemplate} from '../engineering/arunika.mjs';
import {parseMeasurements} from '../engineering/review-observations.mjs';
import {verifyReview} from '../engineering/review-archive.mjs';
import {checksum} from '../engineering/study.mjs';

const upload=(p,selector,data)=>p.locator(selector).setInputFiles({name:'PRIVATE-P3.json',mimeType:'application/json',
  buffer:Buffer.isBuffer(data)?data:Buffer.from(JSON.stringify(data))});
const ready=p=>p.locator('#controls:not([disabled])').waitFor();
const fill=(p,id,value)=>p.locator('#'+id).fill(String(value));
const pick=(p,id,value)=>p.locator('#'+id).selectOption(value);
const fileProject=async(p,data)=>{
  await p.goto('/workspace/');
  await upload(p,'#import-project',data);
  await p.waitForURL('**/workspace/arunika/#*');
  await p.locator('#project-review').waitFor();
};

async function planning(){
  const p=await session();
  await p.goto('/workspace/perencanaan/');
  await ready(p);
  const run=async(action,name)=>{
    const old=await p.locator('#identity').innerText();
    await p.locator('#'+action).click();
    await p.waitForFunction(s=>document.querySelector('#identity').textContent!==s,old,{timeout:90000});
    await ready(p);
    const file=await download(p,'#json',name+'.json');
    const r=await verifyPlan(JSON.parse(file));
    const csv=await download(p,'#csv',name+'.csv');
    assert.ok(csv.toString().includes(r.sha256));
    assert.equal(csv.toString().trim().split('\n').length,r.output.rows?r.output.rows.length+1:r.output.cases.length+2);
    assert.match(await p.locator('#decision').innerText(),new RegExp(decisions[r.acceptance.status]));
    report.checks.push({name,hash:r.sha256});
    return r;
  };
  const initial=await run('simulate','C-F1');
  const first=initial.output.cases[0];
  assert.deepEqual([first.ens,first.critical,first.restored,first.status],[33,5,69,'fail']);
  assert.match(await p.locator('#insight').innerText(),/35 MWh/);
  await p.locator('#detail').getByRole('button',{name:'Cadangan'}).press('Enter');
  assert.match(await p.locator('#detail .diagram-p3').innerText(),/17:15/);
  await save('transfer.png',await p.screenshot());
  await pick(p,'trip','T1');await pick(p,'dependency','T1');
  const shared=(await run('simulate','C-dependent')).output.cases[0];
  assert.deepEqual([shared.ens,shared.critical],[68,40]);
  await pick(p,'trip','F1');await pick(p,'dependency','');
  await fill(p,'sourceMVA',15);
  assert.equal((await run('simulate','C-too-small')).output.cases[0].ens,68);
  await fill(p,'sourceMVA',25);
  await p.locator('#save-design').click();
  await p.getByText('Salinan desain tersimpan.',{exact:true}).waitFor();
  await p.reload();await ready(p);
  assert.ok(await p.locator('#design option').count()>=4);
  const cohorts=[];
  for(const id of ['A','B','C']){
    await pick(p,'design',id);
    const scan=await run('scan','sweep-'+id);
    assert.equal(scan.output.cases.length,356);
    assert.equal(scan.output.summary.counts.pass,34);
    assert.equal(scan.output.summary.counts.fail,322);
    cohorts.push(scan.output.cases);
    if(id!=='C'){
      assert.equal(scan.output.summary.worst.ens.value,68);
      assert.equal(scan.output.summary.worst.ens.ties.filter(([a])=>a==='F1').length,9);
    }
    assert.equal(scan.output.cases.find(r=>r.start===0&&r.asset==='F-PABRIK').ens,0);
    assert.equal(scan.output.cases.at(-1).end,96);
    await p.locator('#matrix').getByRole('button',{name:/^F1 17:00 /}).click();
    assert.match(await p.locator('#detail').innerText(),id==='C'?/ENS 33 MWh/:/ENS 68 MWh/);
    await pick(p,'asset-filter','F1');
    await pick(p,'filter','fail');
    assert.equal(await p.locator('#results tbody tr').count(),89);
    if(id==='C')await save('sweep.png',await p.screenshot());
  }
  // Queue cancellation in the same task, before a fast machine finishes the sweep.
  const [,before,after]=cohorts;
  const outcomes=after.map((v,i)=>{
    assert.deepEqual([v.asset,v.start,v.status],[before[i].asset,before[i].start,before[i].status]);
    return Math.sign(before[i].ens-v.ens);
  });
  assert.deepEqual([1,0,-1].map(x=>outcomes.filter(v=>v===x).length),[267,89,0]);
  report.checks.push('1068 outages, 267 improved, 89 unchanged, 0 worse');
  await p.locator('#scan').evaluate(button=>{
    button.click();
    const cancel=document.querySelector('#cancel');
    if(!cancel.checkVisibility()||cancel.disabled)throw Error('Cancel unavailable');
    cancel.click();
  });
  await ready(p);
  await p.getByText('Studi parsial tersimpan.',{exact:true}).waitFor();
  const partial=JSON.parse(await download(p,'#json','cancelled.json'));
  assert.ok(partial.output.summary.counts.unstarted>0);
  await pick(p,'design','B');
  for(const [mode,max,next] of [['load',3.3,3.4],['pv',33,34],['ev',168,169]]){
    await pick(p,'mode',mode);
    const r=await run('search','capacity-'+mode);
    assert.deepEqual([r.output.summary.maximum,r.output.summary.next],[max,next]);
    assert.equal(r.output.following.row.asset,mode==='pv'?'F-PABRIK':'T1');
    await p.setViewportSize({width:390,height:850});await fits(p);
    await save('capacity-'+mode+'.png',await p.screenshot());
    await p.setViewportSize({width:1360,height:920});
  }
  await pick(p,'mode','load');await pick(p,'scope-mode','window');await fill(p,'max',.2);
  assert.equal((await run('search','strict-outage')).output.summary.best,null);
  await pick(p,'scope-mode','normal');
  await p.locator('#options').click();await ready(p);
  await p.locator('#option-results table').waitFor();
  assert.match(await p.locator('#option-results').innerText(),/minimum/);
  await p.locator('#option-results button').first().click();
  await p.getByText('Salinan desain tersimpan.',{exact:true}).waitFor();
  await run('simulate','saved-candidate');
  const fresh=await session(360);
  await fresh.goto('/workspace/perencanaan/');await ready(fresh);
  await upload(fresh,'#read-package',initial);
  await fresh.getByText(/Snapshot terverifikasi/).waitFor();
  await fits(fresh);
  const reopened=JSON.parse(await download(fresh,'#json','reopened.json'));
  assert.equal(reopened.sha256,initial.sha256);
  await fresh.locator('#replay').click();await ready(fresh);
  const replay=JSON.parse(await download(fresh,'#json','replay.json'));
  assert.equal(replay.replayOf,initial.id);
  assert.deepEqual(replay.output,initial.output);
  const {sha256,...forged}=reopened;
  forged.output.summary.status='pass';
  await upload(fresh,'#read-package',{...forged,sha256:await checksum(forged)});
  await fresh.getByText(/tidak konsisten/).waitFor();
  assert.equal(JSON.parse(await download(fresh,'#json','after-invalid.json')).id,replay.id);
  await fresh.context().close();
  await p.context().close();
}

async function integrity(){
  const p=await session();
  const checks=['deleted','relaxed','ens','invalid','corrected'];
  if(smoke)checks.push('missing','gap','gap-zero');
  if(!smoke)checks.push('moved','narrow','critical','total','pending','missing','partial','wrong-asset','wrong-case','measured-fail','excluded','off','downgrade','gap','gap-zero');
  for (const id of checks) {
    const project=await newProject('PRIVATE-P3');
    const control=['corrected','pending','missing','partial','wrong-asset','wrong-case','measured-fail','excluded','off','downgrade'].includes(id);
    const d=arunikaTemplate(14,control?'upgraded':'existing');
    if(id==='invalid'||id.startsWith('gap')) d.model.branches.find(b=>b.id==='F1').rOhm=100;
    if(id.startsWith('gap')){
      for(const load of d.basis.demands)for(let i=68;i<72;i++){
        if(load.critical)load.samples[i]=[50,0];
        else if(id==='gap-zero')load.samples[i]=[0,0];
      }
    }
    const revision=await newRevision('SECRET-P3',d);
    project.activeId=revision.id;project.revisions=[revision];
    const baseline=project.baselines[0];
    if(control){
      baseline.start=0;baseline.end=8;baseline.assets=['F-PABRIK'];
      if(id==='pending')baseline.pending=['normal-loading'];
      baseline.rules.push({id:'FIT',title:'V',source:'QA',scope:'bus',asset:'Sumber',metric:'minVoltage',
        family:'normal',limit:.95,evidence:'both',window:'window',start:0,end:3});
      if(id!=='missing'){
        const rows=['timestamp,asset_id,metric,value,unit'];
        for(let i=0;i<(id==='partial'?2:3);i++)rows.push('2026-12-11T00:'+['00','15','30'][i]+':00+07:00,'+
          (id==='wrong-asset'?'Kota':'Sumber')+',voltage_ll_rms,'+(id==='measured-fail'?17:20)+',kV');
        project.reviewDatasets=[await parseMeasurements(rows.join('\n'),{id:'SAMPLES',label:'INSTRUMENT-P3',origin:'synthetic',source:'PRIVATE-P3',
          revisionId:revision.id,caseId:id==='wrong-case'?'outage:F-PABRIK':'normal',start:0,end:8},revision)];
      }
    }
    if(id==='critical')baseline.rules.find(r=>r.id==='outage-ens').limit=100;
    project.baselines=[await baselineVersion(baseline)];
    let rules=structuredClone(baseline.rules);
    const loading=rules.find(r=>r.id==='normal-loading');
    if(id==='deleted')rules=rules.filter(r=>r!==loading);
    if(id==='relaxed')loading.limit=150;
    if(id==='moved')Object.assign(loading,{scope:'branch',asset:'F-KOTA'});
    if(id==='narrow')loading.end=8;
    if(id==='downgrade')rules.find(r=>r.id==='FIT').evidence='simulation';
    if(id==='ens'||id==='total')rules=rules.filter(r=>r.id!=='outage-ens');
    if(id==='ens'||id==='critical')rules=rules.filter(r=>r.id!=='outage-critical');
    project.reviewPlans=[await normalizePlan({id:'CHOICE',name:'QA',rules})];
    await fileProject(p,project);
    const run=p.locator('#review-run');
    if(control){
      await run.locator('[name=start]').fill('0');
      await run.locator('[name=end]').fill('2');
      if(id==='off')await run.locator('[name=screen]').uncheck();
      if(id==='excluded'){
        await p.getByText('Cakupan kasus dan pengecualian',{exact:true}).click();
        await p.getByLabel('Kecualikan F-PABRIK').check();
        await p.getByLabel('Alasan pengecualian F-PABRIK').fill('QA');
      }
      if(project.reviewDatasets.length){
        await p.getByText('Dataset untuk paket ini',{exact:true}).click();
        await p.locator('#review-datasets input').check();
      }
    }
    await p.getByRole('button',{name:'Jalankan pengujian P2'}).click();
    await p.getByText('Paket review tersimpan.',{exact:true}).waitFor();
    const json=await download(p,'#review-export-json',id+'.json');
    const record=await verifyReview(JSON.parse(json));
    const csv=(await download(p,'#review-export-csv',id+'.csv')).toString();
    const status=record.acceptance.alternative.status;
    assert.match(await p.locator('#project-decision').innerText(),new RegExp('Penerimaan proyek '+decisions[status]));
    assert.ok(csv.includes('"mandatory"') && csv.includes('"'+status+'","'+project.baselines[0].sha256+'"'));
    if(control)assert.equal(status,id==='corrected'?'pass':id==='measured-fail'?'fail':'unknown',id);
    else if(id==='invalid'){
      const x=record.cases.find(c=>c.asset==='F-KOTA');
      assert.equal(x.results.alternative.service.ens,null);
      assert.equal(x.numeric,false);
      assert.match(await p.locator('#review-case-rows').innerText(),/belum dapat dibandingkan/);
    }else if(['ens','total','critical'].includes(id)){
      const result=record.cases.find(c=>c.asset===(id==='total'?'F-PABRIK':'F1')).results.alternative;
      assert.deepEqual([result.status,result.projectStatus],['pass','fail']);
    }else if(id.startsWith('gap')){
      const x=record.cases.find(c=>c.asset==='F-PABRIK').results.alternative;
      assert.deepEqual([x.service.covered,x.service.ens,x.service.subtotal.ens,x.status],[4,null,id==='gap'?14:0,id==='gap'?'fail':'unknown']);
      await p.getByRole('button',{name:'Lepas F-PABRIK',exact:true}).click();
      assert.match(await p.locator('#review-detail-status').innerText(),/Subtotal parsial/);
    }else assert.equal(record.acceptance.alternative.normal,'fail');
    if(['deleted','invalid','corrected'].includes(id))await save(id+'.png',await p.screenshot());
    await fileProject(p,json);
    await p.locator('#review-result-identity').getByText(/Snapshot/).waitFor();
    await p.locator('#review-replay').click();
    await p.getByText('Paket review tersimpan.',{exact:true}).waitFor();
    const replay=JSON.parse(await download(p,'#review-export-json',id+'-replay.json'));
    assert.equal(replay.replayOf,record.id);
    assert.deepEqual(replay.acceptance,record.acceptance);
    report.checks.push({id,status});
  }
  for(const key of ['SMARTGRID_P2_FIXTURE','SMARTGRID_REVIEW_FIXTURE']){
    if(process.env[key]){
      await fileProject(p,await readFile(process.env[key]));
      await p.locator('#baseline-panel summary').click();
      await p.locator('#baseline-version').getByText(/Belum ditetapkan/).waitFor();
      if(key==='SMARTGRID_REVIEW_FIXTURE')assert.match(await p.locator('#project-decision').innerText(),/Snapshot P2/);
      await fill(p,'baseline-reason','Migrasi dengan verifikasi ulang');
      await p.locator('#baseline-save').click();
      await p.getByText('Versi wajib tersimpan.',{exact:true}).waitFor();
      await p.reload();
      await p.locator('#project-review').waitFor();
      assert.match(await p.locator('#baseline-history').textContent(),/Migrasi dengan verifikasi ulang/);
      report.checks.push(key);
    }
  }
  await p.context().close();
}
try{
  await planning();
  report.checks.push("P3 UI, CSV, archive, replay and cancellation");
  await integrity();
  await finish();
}finally{await close();}
