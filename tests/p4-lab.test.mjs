import {test} from 'node:test';
import assert from 'node:assert/strict';
import {template} from '../engineering/proposal.mjs';
import {simulate} from '../engineering/integrated.mjs';
import {statistics,observe,fit,sample,calibrated,synthetic} from '../engineering/validation-lab.mjs';
test('C.07 signed residual and undefined variance',()=>{
 const r=statistics([10,10,10],[9,10,12]);
 assert.deepEqual(r.errors,[-1,0,2]);assert.equal(r.bias,1/3);assert.equal(r.mae,1);
 assert.equal(r.rmse,Math.sqrt(5/3));assert.equal(r.index,2);assert.ok(Math.abs(r.r2+1/14)<1e-10);
 assert.equal(statistics([2],[1]).r2,null);assert.equal(statistics([2,4],[1,1]).r2,null);
});
test('C.01–08 normalized channels and field quality',async()=>{
 const d=await template('C'),r=simulate(d,d.event);
 const s=synthetic(d,r);
 const lab=await observe(d,r,s);assert.equal(lab.status,'pass');
 assert.equal(lab.channels.length,5);
 for(const c of lab.channels)assert.equal(c.missing,0);
 assert.equal((await observe(d,r,{...s,requireField:true})).status,'unknown');
 const extra=s.csv.split('\n')[1];assert.equal((await observe(d,r,{...s,csv:s.csv+'\n'+extra})).status,'unknown');
});
test('C.09–12 chronological calibration and no leakage from holdout',async()=>{
 const d=await template();const o=sample(calibrated(d,'load',1.05));
 const x=await fit(d,o);assert.equal(x.factor,1.05);assert.equal(x.scores.length,21);
 for(const a of o.slice(64))a.value*=.8;
 const y=await fit(d,o);assert.equal(y.factor,1.05);assert.ok(y.worse);
 await assert.rejects(fit(d,[]));await assert.rejects(fit(d,o,{parameter:'both'}));
});
