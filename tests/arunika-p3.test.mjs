import {test} from 'node:test';
import assert from 'node:assert/strict';
import {example, networkStudy, slots} from '../engineering/restoration.mjs';
import {sweep,windows,pairCases} from '../engineering/sweep.mjs';
import {capacityDefaults,search,capacitySummary,candidateGrid,schedule,profileCSV} from '../engineering/capacity.mjs';
const close=(x,y,t=1e-6)=>assert.ok(Math.abs(x-y)<t,x+' ≠ '+y);
function event(overrides={},asset='F1'){
  const d=example();
  Object.assign(d.backup,overrides);
  return networkStudy(d).evaluate(asset,68,76);
}
// Two-bus receiving-voltage quadratic, independent of the iterative solver.
function analytical(p,q,r,x) {
  const z=r*r+x*x,s=p*p+q*q,a=400-2*(r*p+x*q);
  const v2=(a+Math.sqrt(a*a-4*z*s))/2;
  return {pu:Math.sqrt(v2)/20,amps:1000*Math.sqrt(s/(3*v2)),mw:p+r*s/v2,mvar:q+x*s/v2};
}
test('A.01–05,12 isolated transfer, energy accounting and independent voltage reference',()=>{
  assert.deepEqual(networkStudy(example()).evaluate(),networkStudy(example('B')).evaluate());
  const r=event();
  assert.deepEqual([r.before.i,r.after.i,r.restored,r.sustained,r.criticalMinutes,r.covered],[67,76,69,69,15,8]);
  assert.deepEqual([r.ens,r.critical,r.status,r.perLoad['PABRIK-BEBAN']],[33,5,'fail',28]);
  const a=analytical(20,20*Math.tan(Math.acos(.98)),.1,.2);
  for(const row of r.rows){
    close(row.request,row.served+row.ens*4);
    close(row.supply,row.served+row.loss);
    if(row.i===68) {assert.equal(row.served,0); continue;}
    const t=row.attempt;
    close(t.pu,a.pu);
    close(t.currentA,a.amps);
    close(t.sourceMW,a.mw);
    close(t.sourceMvar,a.mvar);
    close(t.lossMW,a.mw-20);
    close(t.remaining,25-Math.hypot(a.mw,a.mvar));
    close(t.loading,82.218208);
  }
});
test('A.06–11 outage paths, restoration delay and rejected transfers',()=>{
  for(const [delay,ens] of [[0,28],[30,38],[120,68],[135,68]]) assert.equal(event({delay}).ens,ens);
  for(const delay of [-15,7]) assert.throws(()=>event({delay}));
  for(const [asset,ens,critical] of [['T1',33,5],['F-KOTA',5,5],['F-PABRIK',28,0]]){
    const r=event({},asset);
    assert.deepEqual([r.ens,r.critical],[ens,critical]);
  }
  assert.equal(event({dependsOn:'T1'},'T1').ens,68);
  for(const [b,msg] of [[{sourceMVA:15},/S2/],[{ratingMVA:15},/TIE/],[{priorMW:10},/S2/],[{rOhm:1.1},/Tegangan/],[{available:slots.map(()=>false)},/tersedia/]]){
    const r=event(b);
    assert.equal(r.ens,68);
    assert.match(r.reason,msg);
  }
  const gap=event({available:slots.map(i=>i!==70)});
  assert.deepEqual([gap.restored,gap.sustained,gap.critical],[69,71,10]);
  for(const b of [{dependsOn:'unknown'},{bus:'Sumber'},{bus:'ghost'}]) assert.throws(()=>event(b));
  assert.equal(event({rOhm:100}).ens,null);
  for(const duplicate of [true,false]){
    const d=example();
    d.model.branches.push({...d.model.branches[0],from:duplicate?'Sumber':'Kota',to:'Kota',id:duplicate?'TIE':'CYCLE'});
    assert.throws(()=>networkStudy(d));
  }
});
test('B.01–09 whole day sweep equals 1068 single runs without shared cache',async()=>{
  for(const [duration,n] of [[1,96],[8,89],[96,1]]) assert.equal(windows(example(),{duration}).length,n*4);
  for(const duration of [0,1.5,97]) assert.throws(()=>windows(example(),{duration}));
  for(const name of ['A','B','C']){
    const d=example(name);
    const {cases,summary}=await sweep(d);
    assert.equal(summary.counts.completed,356);
    assert.equal(cases.at(-1).end,96);
    assert.equal(new Set(cases.map(x=>x.asset+x.start)).size,356);
    for (const r of cases) assert.deepEqual(r,networkStudy(d).evaluate(r.asset,r.start,r.end,false));
    if(name!=='C'){
      assert.equal(summary.worst.ens.value,68);
      assert.equal(summary.worst.critical.value,40);
      assert.deepEqual(summary.worst.ens.ties.filter(([a])=>a==='F1').map(x=>x[1]),slots.slice(68,77));
    }
    assert.equal(cases.find(r=>r.asset==='F-PABRIK'&&r.start===0).ens,0);
  }
  const d=example(),controller=new AbortController();
  const r=await sweep(d,{}, {signal:controller.signal,progress:n=>{if(n>=32)controller.abort()}});
  assert.equal(r.cancelled,true);
  assert.equal(r.summary.complete,false);
  const run={input:{design:d},output:await sweep(d,{duration:96})};
  const other=structuredClone(run);
  other.input.design.model.branches[0].from='changed';
  assert.equal(pairCases(run,other).unpaired.length,2);
  const excluded=await sweep(d,{excluded:{T1:'QA'}});
  assert.equal(excluded.summary.counts.excluded,89);
  assert.equal(excluded.summary.complete,false);
});
test('B.10 79 branches × 89 windows and cancellation',async t=>{
  const d=example('B');
  for(let n=4;n<79;n++){
    const id='B'+n;
    d.model.buses.push({id,label:'QA'});
    d.model.branches.push({id:'L'+n,label:'QA',from:'Sumber',to:id,kind:'feeder',rOhm:.01,xOhm:.03,ratingMVA:10});
  }
  const heap=process.memoryUsage().heapUsed,time=performance.now();
  const output=await sweep(d);
  assert.equal(output.summary.counts.completed,7031);
  const controller=new AbortController();
  let requested;
  const partial=await sweep(d,{}, {signal:controller.signal,progress:n=>{if(n>=64&&!requested){requested=performance.now();controller.abort()}}});
  const cancelMs=performance.now()-requested;
  assert.ok(partial.cancelled && cancelMs<2000);
  t.diagnostic(JSON.stringify({ms:performance.now()-time,cancelMs,heap,after:process.memoryUsage().heapUsed,bytes:Buffer.byteLength(JSON.stringify(output)),counts:output.summary.counts}));
});
test('C.01–04,08 complete grids identify each limiting asset, raw value and interval',async()=>{
  const b=example('B');
  const source=b.basis.start;
  const csv=['timestamp,factor',...slots.map(i=>new Date(Date.parse(source)+i*900000).toISOString()+',1')];
  assert.equal(profileCSV(csv.join('\n'),b.basis).length,96);
  for(const bad of [csv.slice(0,-1),[...csv.slice(0,-1),csv[1]],[...csv.slice(0,-1),csv.at(-1)+'NaN']]) assert.throws(()=>profileCSV(bad.join('\n'),b.basis));
  for(const step of [0,1e-7,NaN,.00001]) assert.throws(()=>candidateGrid({...capacityDefaults('ev'),step}));
  for(const [mode,n,max,next,id,at,pass,fail] of [
    ['load',61,3.3,3.4,'T1',68,99.77544,100.05844],['pv',41,33,34,'F-PABRIK',40,98.55180,103.39735],
    ['ev',181,168,169,'T1',68,99.9574,100.01413]]){
    const a=await search(b,capacityDefaults(mode));
    assert.deepEqual([a.rows.length,a.summary.maximum,a.summary.next,a.following.row.asset,a.following.row.at],[n,max,next,id,at]);
    close(a.witness.row.loading,pass,.00001);
    close(a.following.row.loading,fail,.00001);
  }
});
test('C.05–07 reverse power, overvoltage, export, curtailment, isolated PV and EV deadlines',async()=>{
  const b=example('B'),pv={...capacityDefaults('pv'),exportMW:0,min:34,max:34};
  const d=structuredClone(b);
  d.model.buses=d.model.buses.filter(x=>['Sumber','Pabrik'].includes(x.id));
  d.model.branches=[{...d.model.branches[0],from:'Sumber',to:'Pabrik',rOhm:1,xOhm:.1,ratingMVA:100}];
  d.model.loads=d.model.loads.filter(x=>x.bus==='Pabrik');
  d.basis.demands=d.basis.demands.filter(x=>x.id==='PABRIK-BEBAN');
  const g=networkStudy(d,schedule(d,pv,40));
  const a=g.evaluate().rows[40],ref=analytical(-26,14*Math.tan(Math.acos(.95)),1,.1);
  close(a.mainMW,ref.mw);
  close(a.maxPu,ref.pu);
  assert.deepEqual(a.violations.map(v=>v[0]),['Vmax','Ekspor']);
  assert.equal(g.evaluate(d.model.branches[0].id,40,41).rows[0].used,0);
  const cut=await search(d,{...pv,curtail:true,curtailMWh:100});
  const r=cut.witness.row;
  close(r.generated+r.curtailed,34*4);
  assert.ok(r.curtailed>0);
  assert.equal((await search(d,{...pv,curtail:true})).following.row.metric,'Pemangkasan');
  for(const charger of [7,22,50]){
    const cfg={...capacityDefaults('ev'),charger,kWh:12,from:6,to:22};
    const scheduleA=schedule(b,cfg,20),scheduleB=schedule(b,{...cfg,managed:true},20);
    for(const v of [scheduleA,scheduleB]){
      close(v.mw.reduce((s,m)=>s+m*250,0),240);
      assert.ok(v.mw.every(m=>m<=charger*.02));
    }
    assert.ok(schedule(b,{...cfg,kWh:500,to:7},20).deficit>0);
  }
});
test('C.09–12 nonmonotonic, incomplete, base violation and full sweep capacity',async()=>{
  const summary=s=>capacitySummary([...s].map((v,x)=>({x,status:({p:'pass',f:'fail',u:'unknown'})[v],complete:true})),s.length);
  assert.deepEqual(summary('pfppf').ranges,[[0,0],[2,3]]);
  assert.equal(summary('pfupf').maximum,null);
  assert.equal(summary('fff').best,null);
  assert.equal(summary('ppp').maximum,null);
  assert.equal(summary('pff').maximum,0);
  const b=example('B'),c={...capacityDefaults('load'),max:.2,scope:'window'};
  assert.equal((await search(b,c)).summary.best,null);
  const d=example('C');
  d.basis.criteria.maxEns=100;
  d.backup.delay=0;
  c.scope='sweep';
  const result=await search(d,c);
  for(const r of result.rows){
    const engine=networkStudy(d,schedule(d,c,r.x));
    assert.equal(r.status,windows(d).every(e=>engine.evaluate(e.asset,e.start,e.end).status==='pass')?'pass':'fail');
  }
  assert.equal(result.summary.best,.2);
  const controller=new AbortController();
  assert.equal((await search(b,c,{signal:controller.signal,progress:()=>controller.abort()})).cancelled,true);
});
