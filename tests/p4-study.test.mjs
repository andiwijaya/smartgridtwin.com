import {test} from 'node:test';
import assert from 'node:assert/strict';
import {template,layer,validate,revision,readRevision} from '../engineering/proposal.mjs';
import {simulate,scan,capacity,reliability,compare} from '../engineering/integrated.mjs';
const near=(a,b,t=.00001)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<t,a+' ≠ '+b);
const base=async()=>{const d=await template();d.layers=[layer('load',3.3,'plant'),layer('ev',168,'ev')];return d};
test('A.01–05 A.12–18 multi-layer demand, all bottlenecks and independent reinforcement',async()=>{
 const d=await base();
 const r=simulate(d);near(r.rows[68].request,40.996);near(r.loading,112.91454);
 assert.equal(r.ens,0);assert.equal(r.status,'fail');
 const overloads=r.findings.filter(a=>a.metric==='loading');
 assert.deepEqual(overloads.map(a=>a.asset).sort(),['F-PABRIK','F1','T1']);
 for(const e of overloads){near(e.value,e.asset==='F-PABRIK'?112.91454:109.30733);assert.equal(e.first,61200);assert.equal(e.duration,14400)}
 d.layers.push(layer('pv',1,'solar'));const pv=simulate(d);near(pv.available,4);near(pv.loading,r.loading);
 d.layers[2].bus='Kota';near(simulate(d).loading,r.loading);
 d.design.model.branches.find(b=>b.id==='F-PABRIK').ratingMVA=24;near(simulate(d).loading,109.30733);
 for(const b of d.design.model.branches)if(['F1','T1'].includes(b.id))b.ratingMVA=48;
 const improved=simulate(d);near(improved.loading,94.09545);assert.equal(improved.status,'pass');
 near(simulate(d,{...d.event,asset:'F-KOTA'}).ens,40);
 const rev=await revision(d,'Test');await readRevision(rev);
 rev.input.layers[0].x=0;await assert.rejects(readRevision(rev));
});
test('A.06–11 A.19–22 combined search and controls',async()=>{
 const d=await base();const c=await capacity(d,'ev',{min:0,max:180,step:1});
 assert.equal(c.best,3);near(c.rows[4].loading,100.00106);
 const p=await template();p.layers=[layer('pv',40)];p.policy={exportMW:0,curtail:true,curtailMWh:100};
 const solar=simulate(p);near(solar.generated+solar.curtailed,160);assert.ok(solar.curtailed>0);
 const copy=structuredClone(d);copy.layers[1].x=1;
 assert.equal((await compare(d,copy)).comparable,false);
 const ctrl=new AbortController();ctrl.abort();assert.equal((await capacity(d,'ev',{min:0,max:8,step:1},{signal:ctrl.signal})).best,null);
});
test('B.01–12 B.16–18 service per event and timing',async()=>{
 for(const [i,k] of [...'ABCDEF'].entries()){
   const d=await template(k),r=simulate(d,d.event);
   near(r.ens,[68,68,33,20.75,8.5,3.5][i]);near(r.critical,[40,40,5,5,5,0][i]);
   assert.equal(r.status,'fail');assert.equal(r.covered,86400);
   if(k==='F')near(r.rows.find(x=>x.t===61200).stored,9-5/.95);
 }
 const c=await template('C');const l=c.links[0];
 for(const [sec,mwh] of [[0,28],[90,28.5],[900,33],[1800,38],[7200,68]]){
   l.delay=sec;near(simulate(c,c.event).ens,mwh);
 }
 l.delay=900;l.off=[[63000,64800]];const cut=simulate(c,c.event);near(cut.ens,43);near(cut.critical,15);
 l.off=[];l.dependsOn='T1';near(simulate(c,{...c.event,asset:'T1'}).ens,68);
 l.dependsOn='S2';assert.throws(()=>validate(c));
});
test('B.13–22 energy depletion, control and annual weights',async()=>{
 const d=await template('F');d.battery.initial=30;
 const r=simulate(d,d.event);near(r.critical,4.05);assert.ok(r.rows.some(a=>a.t===61371));
 const e=await template('E');e.links.forEach(l=>l.delay=0);near(simulate(e,e.event).ens,0);
 const data={customers:100,groups:[{rate:2,cases:[{weight:1,interrupted:20,minutes:30,ens:1}]}]};
 assert.deepEqual(reliability(data),{saifi:.4,saidi:12,eens:2});assert.equal(reliability({}),null);
 const result=await scan(await template('C'),{mode:'window'});assert.equal(result.rows.length,4);
});
