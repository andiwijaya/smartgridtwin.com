import assert from 'node:assert/strict';
import {test} from 'node:test';
import {planRun,verifyPlan,planningCSV} from '../engineering/planning.mjs';
import {arunikaBaseline,baselineVersion} from '../engineering/acceptance.mjs';
import {example} from '../engineering/restoration.mjs';
import {capacityDefaults} from '../engineering/capacity.mjs';
import {importProject} from '../engineering/project-files.mjs';
import {checksum} from '../engineering/study.mjs';
import {pairCases} from '../engineering/sweep.mjs';

async function fixture(){
  const design=example('C');
  const baseline=await arunikaBaseline(design);
  return {design,baseline,kind:'sweep',options:{mode:'sweep',start:68,duration:8}};
}
test('Q.01–03 schema, reference, hash, summary, CSV injection and size guards', async()=>{
  const input=await fixture();
  input.design.name='=UNTRUSTED';
  const r=await planRun(input);
  assert.ok(planningCSV(r).includes("'=UNTRUSTED"));
  assert.equal((await verifyPlan(JSON.parse(JSON.stringify(r)))).acceptance.status,'fail');
  await assert.rejects(verifyPlan({...r,sha256:'bad'}));
  for(const mutate of [
    x=>x.schema='invalid',
    x=>x.output.summary.counts.pass++,
    x=>x.output.cases[0].asset='missing',
    x=>x.output.cases[0].ens=Infinity,
    x=>x.acceptance.status='pass',
    x=>x.output.normal.rows[0].ens=30,
  ]){
    const item=structuredClone(r);
    mutate(item);
    delete item.sha256;
    item.sha256=await checksum(item);
    await assert.rejects(verifyPlan(item));
  }
  await assert.rejects(importProject('x'.repeat(20000001)),/20 MB/);
  await assert.rejects(importProject('{"schema":"bogus"}'),/Skema/);
});
test('B.07–09 missing cases, observations, different basis and partial records never prove full acceptance',async()=>{
  const input=await fixture();
  input.design.backup.delay=0;
  input.baseline=await baselineVersion({...input.baseline,mode:'sweep',rules:input.baseline.rules.map(r=>
    ['ens','criticalEns'].includes(r.metric)?{...r,limit:100}:r)});
  const pass=await planRun(structuredClone(input));
  assert.equal(pass.acceptance.status,'pass');
  const changed=structuredClone(input);
  changed.design.basis.demands[0].critical=false;
  const second=await planRun(changed);
  assert.equal(pairCases(pass,second).complete,false);
  assert.ok(pairCases(pass,second).pairs.every(p=>p.delta===null));
  const other=structuredClone(input);
  other.options.excluded={T1:'sintetis'};
  assert.equal((await planRun(other)).acceptance.status,'unknown');
  const interrupted=new AbortController();
  interrupted.abort();
  const partial=await planRun(input,{signal:interrupted.signal});
  assert.equal((await verifyPlan(partial)).acceptance.status,'unknown');
  input.baseline=await baselineVersion({...input.baseline,rules:[...input.baseline.rules,
    {id:'required',title:'Sensor',source:'QA',family:'normal',scope:'bus',asset:'Kota',metric:'minVoltage',limit:.95,evidence:'both',window:'window',start:0,end:96}]});
  assert.equal((await planRun(input)).acceptance.status,'unknown');
});
test('C.11–12 saved search preserves acceptance boundary and partial candidate set',async()=>{
  const data=await fixture();
  data.kind='capacity';
  data.options=capacityDefaults('load');
  const controller=new AbortController();
  const record=await planRun(data,{signal:controller.signal,progress:n=>{if(n===4)controller.abort()}});
  assert.equal((await verifyPlan(record)).output.rows.length,4);
  assert.equal(record.output.summary.maximum,null);
  const next=await planRun(data,{replayOf:record.id});
  assert.equal(next.output.summary.maximum,3.3);
  assert.equal(next.replayOf,record.id);
  assert.equal(next.acceptance.status,'unknown');
  assert.equal((await verifyPlan(next)).output.following.row.asset,'T1');
});
