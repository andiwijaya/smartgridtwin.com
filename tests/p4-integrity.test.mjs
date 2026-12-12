import {test} from 'node:test';
import assert from 'node:assert/strict';
import {capacityDefaults,candidateGrid,schedule,search} from '../engineering/capacity.mjs';
import {example,slots} from '../engineering/restoration.mjs';
import {planRun,verifyPlan,planningCSV} from '../engineering/planning.mjs';

const design=example('B'),cfg={...capacityDefaults('load'),max:3.4};
const check=(a,b)=>assert.ok(Math.abs(a-b)<.0001,a+' ≠ '+b);
test('I.01 I.02 I.03 F01 exact off-grid target, aligned control and cancellation',async()=>{
  for(const [step,n] of [[.3,13],[.1,35]]){
    const c={...cfg,step};
    assert.equal(candidateGrid(c).length,n);
    const out=await search(design,c);
    assert.equal(out.target.x,3.4);
    assert.equal(out.target.status,'fail');
    check(out.target.loading,100.05844);
    check(out.witness.row.x,3.3);
    const signal=new AbortController();
    const p=await search(design,c,{signal:signal.signal,progress:i=>{if(i===n-1)signal.abort()}});
    assert.equal(p.target,null);
    assert.equal(p.summary.maximum,null);
  }
  assert.deepEqual(candidateGrid({...cfg,min:3.4}),[3.4]);
  assert.throws(()=>candidateGrid({...cfg,max:50.01}));
  assert.throws(()=>candidateGrid({...capacityDefaults('ev'),max:1.5}));
});
test('I.04 I.05 I.06 F02 inactive solar parameters never flip load Q',async()=>{
  const opts={...cfg,leading:true,curtail:true,managed:true,min:3.4};
  const on=schedule(design,opts,3.4);
  check(on.q[68],1.11753);
  assert.equal(schedule(design,{...opts,pf:1},3.4).q[68],0);
  const neg=await search(design,{...opts,reactive:'capacitive'});
  check(neg.target.loading,98.41472);
  const record=await planRun({design,options:opts,kind:'capacity',baseline:null});
  assert.equal(record.input.options.leading,false);
  assert.match(planningCSV(await verifyPlan(record)),/targetStatus/);
});
test('I.09 I.10 F04 zero exposure and single active interval',async()=>{
  const c={...cfg,max:100,step:10,profile:slots.map(()=>0)};
  const a=await search(design,c);
  assert.equal(a.base.status,'pass');
  assert.equal(a.summary.best,null);
  assert.equal(a.target.status,'unknown');
  c.profile[0]=1;
  const b=await search(design,{...c,max:1});
  assert.equal(b.target.activeSlots,1);
  assert.equal(b.target.energyMWh,.25);
});
test('I.13 I.14 F06 separate electrical and service decisions',async()=>{
  for(const charger of [7,22]){
    const r=await search(design,{...capacityDefaults('ev'),min:1,max:1,charger});
    assert.equal(r.target.electrical,'pass');
    assert.equal(r.target.deficit,charger===7?.06:0);
    assert.equal(r.target.service,charger===7?'fail':'pass');
  }
});
