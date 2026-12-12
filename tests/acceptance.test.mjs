import {test} from 'node:test';
import assert from 'node:assert/strict';
import {arunikaTemplate} from '../engineering/arunika.mjs';
import {newProject, newRevision, importProject} from '../engineering/project-files.mjs';
import {assessRules, normalizePlan, relatedIntervals} from '../engineering/review-rules.mjs';
import {baselineVersion} from '../engineering/acceptance.mjs';
import {runReview} from '../engineering/review-run.mjs';
import {reviewCsv} from '../engineering/review-archive.mjs';
import {solveDay} from '../engineering/project-model.mjs';
import {checksum} from '../engineering/study.mjs';

async function exercise(change, opts={}) {
  const p = await newProject('QA');
  const base = p.baselines[0];
  const draft = arunikaTemplate(14,opts.b ? 'upgraded' : 'existing');
  if (opts.fail) draft.model.branches.find(b=>b.id==='F1').rOhm=100;
  const rev=await newRevision('Uji',draft);
  p.revisions.push(rev);
  const rules = structuredClone(base.rules);
  change(rules);
  p.reviewPlans=[await normalizePlan({name:'Studi',id:'UJI',rules})];
  if(opts.baseline) p.baselines.push(await baselineVersion({...base,id:'NEXT',parentId:base.id,...opts.baseline}));
  const request={referenceId:rev.id, alternativeId:rev.id,referencePlanId:'UJI',alternativePlanId:'UJI',
    datasetIds:[], exclusions:[], screen:true,start:68,end:76,...opts.request};
  const r=await runReview(p,request);
  const copy=await importProject(JSON.stringify(r));
  const replay=await runReview(copy,request,{replayOf:r.id});
  assert.deepEqual(replay.acceptance,r.acceptance);
  assert.equal(r.sha256,copy.reviews[0].sha256);
  assert.ok(reviewCsv(r).includes('"mandatory"'));
  return r;
}
const remove=(rules,id)=> rules.splice(rules.findIndex(rule=>rule.id===id),1);
for(const [name,change] of Object.entries({
  'I.04 deleted':rules=>remove(rules,'normal-loading'),
  'I.05 relaxed':rules=>rules.find(rule=>rule.id==='normal-loading').limit=150,
  'I.06 reassigned':rules=>Object.assign(rules.find(rule=>rule.id==='normal-loading'),{scope:'branch',asset:'F-KOTA'}),
  'I.07 narrowed':rules=>rules.find(rule=>rule.id==='normal-loading').end=8
})) test(name+' · project overload survives weaker identical plans',async()=>{
  const r=await exercise(change);
  const result=r.cases[0].results.alternative;
  assert.equal(result.status,'pass');
  assert.equal(result.projectStatus,'fail');
  assert.equal(r.acceptance.alternative.normal,'fail');
  assert.ok(result.mandatory.find(a=>a.ruleId==='normal-loading').difference);
});
test('I.08–09 independent ENS checks remain binding',async()=>{
  for(const keys of [['outage-ens'],['outage-critical'],['outage-critical','outage-ens']]){
    const r=await exercise(rules=>keys.forEach(key=>remove(rules,key)),{b:true});
    const x=r.cases.find(c=>c.asset===(keys.length===1 && keys[0]==='outage-ens'?'F-PABRIK':'F1')).results.alternative;
    assert.equal(x.projectStatus,'fail');
    assert.ok(x.mandatory.some(check=>check.status==='fail' && keys.includes(check.ruleId)));
  }
});
test('I.10–11 separated control rejects pending, missing, exclusions, and passes with full evidence',async()=>{
  const control={assets:['F-PABRIK'],start:0,end:8};
  for(const [pending,request,status] of [[[],{},'pass'],[['normal-vmin'],{},'unknown'],[[],{screen:false},'unknown'],
    [[],{exclusions:[{asset:'F-PABRIK',reason:'QA'}]},'unknown']]){
    const r=await exercise(()=>{},{b:true,baseline:{...control,pending},request:{start:0,end:8,...request}});
    assert.equal(r.acceptance.alternative.status,status);
  }
});
test('I.13 no samples yield null and prevent comparison, forged status rejected',async()=>{
  const r=await exercise(()=>{},{fail:true});
  const c=r.cases.find(c=>c.asset==='F-KOTA');
  assert.equal(c.numeric,false);
  const x=c.results.alternative;
  assert.deepEqual([x.coverage.completed,x.service.covered,x.service.ens,x.service.subtotal,x.status],[0,0,null,null,'unknown']);
  x.status='pass';
  delete r.sha256;
  r.sha256=await checksum(r);
  await assert.rejects(importProject(JSON.stringify(r)),/konsisten/);
});
test('I.14–15 partial energy subtotal and genuine zero remain distinct',async()=>{
  const p=await newProject('QA'),revision=p.revisions[0];
  for(const start of [0,68]){
    const scenario={type:'outage',asset:'F-PABRIK',start,end:start+8};
    const r=solveDay(revision.model,revision.basis,scenario);
    assert.equal(relatedIntervals(r,{scenario,revision}).ens,start?28:0);
    r.rows=r.rows.filter(row=>row.minute<(start+4)*15);
    const service=relatedIntervals(r,{scenario,revision});
    assert.deepEqual([service.covered,service.ens,service.subtotal.ens],[4,null,start?14:0]);
    const check=assessRules(p.baselines[0].rules,{scenario,revision},r.rows,[]).find(a=>a.ruleId==='outage-ens');
    assert.deepEqual([check.status,check.simulation.value,check.simulation.subtotal],[start?'fail':'unknown',null,start?14:0]);
  }
});
