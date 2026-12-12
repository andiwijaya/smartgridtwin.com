import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {template,layer,importProfile,validate,line,revision} from '../engineering/proposal.mjs';
import {capacity,simulate,scan,reliability,compare} from '../engineering/integrated.mjs';
import {synthetic,observe,calibrated,fit,sample} from '../engineering/validation-lab.mjs';
import {execute,update,readSnapshot} from '../engineering/decision.mjs';
import {reportHTML,reportCSV} from '../engineering/decision-report.mjs';
import {cases} from '../engineering/home-study.mjs';
const near=(a,b,t=.00002)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<t,a+' != '+b);
const load=(p=3.3)=>layer('load',p,'demand');
const ev=(n=168)=>layer('ev',n,'ev');
const pv=(x=1)=>layer('pv',x,'pv');
const run=d=>simulate(d,d.event);
const trial=(d,patch)=>{const c=structuredClone(d);patch(c);return c};
const stamp=(d,i)=>new Date(Date.parse(d.design.basis.start)+i*900000).toISOString();
test('A.02 A.03 A.04 P/Q, factor, exact time, malformed, duplicate and units',async()=>{
 const d=await template(),a=load(),b=d.design.basis;
 const times=Array.from({length:96},(_,i)=>stamp(d,i));
 const csv=['timestamp,kW,kvar',...times.map(t=>t+',3300,-100')].join('\n');
 const valid=importProfile(a,b,csv);
 d.layers=[valid];near(simulate(d).rows[68].loads.at(-1).q,-.1);
 for(const s of [csv.replace('kvar','kW'),csv.split('\n').slice(0,-1).join('\n'),csv.replace('3300','NaN'),csv.replace(times[2],times[1]),csv.replace(times[0],stamp(d,97)),csv.replace(times[0],times[0].slice(0,19))])assert.throws(()=>importProfile(a,b,s));
 assert.equal(a.profile,null);
 for(const patch of [c=>c.layers.push(a),c=>c.layers[0].bus='missing',c=>c.layers[0].pf=0,c=>c.layers[0].x=-1,c=>c.layers.push(ev(.2))])assert.throws(()=>validate(trial(d,patch)));
});
test('A.05 A.06 A.11 A.17 C.23 Q.12 independent OpenDSS 10 snapshots, reverse power and two-bus island',async()=>{
 const frozen=JSON.parse(readFileSync('engineering/validation/arunika-p4.json'));
 const d=await template();assert.equal(frozen.rows.length,10);
 for(const row of frozen.rows){
   d.layers=[{...load(row.loadMW),reactive:row.loadMVAr<0?'capacitive':'inductive'},ev(row.evCount)];
   const v=simulate(d).rows[68];near(v.request,row.MW);
   for(const f of v.flows)near(f.loading,row.loadingPct[f.id],.00003);
 }
 d.layers=[pv(34)];let n=simulate(d);near(n.loading,103.39735);assert.equal(n.peak.t,36000);assert.ok(n.peak.mw<0);
 const ref=JSON.parse(readFileSync('engineering/validation/arunika-islands.json'));
 for(const f of n.rows[40].flows)near(f.loading,ref.reverse.loadingPct[f.id],.0001);
 for(const [i,code] of [...'CDE'].entries()){
   const f=run(await template(code)).rows[69].flows.find(f=>f.id===(i?'tie:S3':'tie:S2'));
   near(f.loading,ref.islands[i].loadingPct.tie,.0001);near(f.currentA,ref.islands[i].amps,.06);
 }
 assert.throws(()=>near(n.loading,103.39));
 d.policy={exportMW:0,curtail:true,curtailMWh:0};
 n=simulate(d);assert.equal(n.status,'fail');assert.ok(n.curtailed>0);near(n.available,n.generated+n.curtailed);near(n.rows[40].supplies[0].p,0);
 d.policy.curtailMWh=1000;assert.equal(simulate(d).status,'pass');
 d.layers=[load(3.4)];for(const id of ['T1','F1']){
   d.design.model.branches.find(b=>b.id===id).ratingMVA=48;
   near(simulate(d).loading,id==='T1'?100.05844:94.82544);
 }
 const c=await template('C'),r=run(c).rows[69],f=r.flows.find(v=>v.id==='tie:S2');
 near(r.volts.Kota,.992878,.000001);near(f.currentA,593.35881);near(f.loading,82.21821);near(f.lossMw,.1056224,.000001);
});
test('I.10 I.13 I.14 A.07 A.08 B.15 flexible and inflexible demand, EV loss is not added to ENS',async()=>{
 const d=await template();const a=ev(1);d.layers=[a];
 for(const [kw,energy] of [[7,.028],[22,.088],[50,.088]]){
   a.charger=kw;near(simulate(d).deficits[0].served,energy);
 }
 a.charger=22;
 for(const x of [0,.5,1]){a.simultaneous=x;near(simulate(d).deficits[0].served,.088*x)}
 const loss=run(d);near(loss.deficits[0].shortage,.044);near(loss.ens,68.044);
 a.managed=true;near(run(d).deficits[0].shortage,.044);
 a.kWh=44;a.to=24;a.managed=false;const first=simulate(d);
 a.managed=true;const second=simulate(d);
 near(first.deficits[0].served,.044);near(second.deficits[0].served,.044);
 assert.ok(first.rows[68].request>second.rows[68].request);
 assert.deepEqual(second,simulate(d));
 const f=await template('F');f.layers=[a,{...pv(),from:17,to:19}];const k=run(f);
 near(k.generated,0);near(k.curtailed,2);near(k.ens,3.5);
});
test('A.09 A.10 A.19 A.20 A.21 A.22 Q.10 exact combinations, strict outage, comparisons, cancel',async t=>{
 const d=await template();d.layers=[load(),ev()];const opts={combinations:[[3.3,4],[0,168],[3.3,3]]};
 const r=await capacity(d,'ev',opts);assert.deepEqual(r.rows.map(v=>v.status),['fail','pass','pass']);
 const q=await capacity(d,'ev',{scope:'window',min:0,max:2,step:1});assert.equal(q.best,null);
 const ctrl=new AbortController();let cancelled;const start=performance.now(),heap=process.memoryUsage().heapUsed;
 const partial=await capacity(d,'ev',{min:0,max:500,step:1},{signal:ctrl.signal,progress:n=>{if(n>=4&&!cancelled){cancelled=performance.now();ctrl.abort()}}});
 const cancelMs=performance.now()-cancelled;
 assert.ok(cancelMs<=2000);
 assert.equal(partial.rows.length,4);assert.equal(partial.best,null);
 const complete=await capacity(d,'ev',{min:0,max:500,step:1});assert.equal(complete.rows.length,501);assert.equal(complete.best,3);
 const scan=await capacity(d,'ev',{scope:'sweep',min:0,max:1,step:1});assert.ok(scan.complete);assert.equal(scan.best,null);
 t.diagnostic(JSON.stringify({candidates:complete.rows.length,progress:partial.rows.length,cancelMs,heap,after:process.memoryUsage().heapUsed,
   peakRSS:process.resourceUsage().maxRSS,ms:performance.now()-start,bytes:Buffer.byteLength(JSON.stringify(complete)),combinations:r.rows.length,sweep:scan.rows.length}));
 d.cost={currency:'IDR',year:2026,amount:100};
 for(const change of [a=>a.layers[1].to=22,a=>a.layers[0].critical=true,a=>a.event.start=0,a=>a.policy.exportMW=0,a=>a.scope='sweep',a=>a.evidence='other',a=>a.layers[1].bus='Kota'])assert.equal((await compare(d,trial(d,change))).comparable,false);
 const changed=trial(d,a=>{a.layers[1].managed=true;a.cost.amount+=1});assert.equal((await compare(d,changed)).costDelta,1);
 for(const change of [a=>a.cost.year++,a=>a.cost.currency='USD',a=>a.cost=null])assert.equal((await compare(d,trial(d,change))).costDelta,null);
});
test('B.01 B.02 B.03 B.04 B.05 B.08 B.09 B.10 B.11 B.12 transfer infeasibility and topology',async()=>{
 const c=await template('C');
 for(const bad of [a=>a.links[0].sourceMVA=0,a=>a.links[0].delay=-1,a=>a.links[0].rOhm=-1,a=>a.links[0].dependsOn='unknown',a=>a.links.push(a.links[0]),a=>a.event.end=86401,a=>a.event.start=-1,a=>a.design.model.branches[0].from=a.design.model.branches[0].to])assert.throws(()=>run(trial(c,bad)));
 for(const patch of [{sourceMVA:20},{ratingMVA:20},{priorMW:8},{priorMvar:20},{rOhm:1.3},{off:[[0,86400]]},{delay:7201}]){
   const r=run(trial(c,d=>Object.assign(d.links[0],patch)));near(r.ens,68);near(r.critical,40);
 }
 const invalid=run(trial(c,d=>d.links[0].rOhm=200));assert.equal(invalid.ens,null);assert.ok(invalid.covered<86400);assert.equal(invalid.status,'fail');
 const duplicate=run(trial(c,d=>d.links.push(line('S4','Kota'))));near(duplicate.ens,33);
 for(const [asset,ens,critical] of [['F1',33,5],['T1',33,5],['F-KOTA',5,5],['F-PABRIK',28,0]]){
   const r=run(trial(c,d=>d.event.asset=asset));near(r.ens,ens);near(r.critical,critical);
 }
 near(run(trial(c,d=>{d.links[0].ratingMVA=50;d.links[0].sourceMVA=50})).ens,33);
 const d=await template('D');near(run(trial(d,a=>a.links[1].sourceMVA=5)).ens,33);
 const l=d.design.model.loads.find(a=>a.bus==='Pabrik'),p=d.design.basis.demands.find(a=>a.id===l.id);
 p.samples=p.samples.map(row=>row.map(v=>v/2));d.design.model.loads.push({...l,id:'P2'});d.design.basis.demands.push({...p,id:'P2'});
 const split=run(d);near(split.ens,20.75);near(split.rows[69].request,34);near(split.rows[69].served,27);
});
test('B.13 B.14 B.16 B.17 B.20 B.21 BESS, unavailable source and annual controls',async()=>{
 const f=await template('F');
 for(const patch of [{mva:20},{kw:19999},{initial:20}])near(run(trial(f,d=>Object.assign(d.battery,patch))).critical,5);
 f.links[0].off=[[63000,64800]];f.battery.chargeMW=1;
 const r=run(f);assert.ok(r.rows.some(a=>a.charge>0));assert.ok(r.critical>0);
 for(const a of r.rows){assert.ok(!a.charge||!a.discharge);near(a.residual,0);assert.ok(a.ens>=a.critical);assert.ok(a.stored>=2-1e-8&&a.stored<=10+1e-8)}
 const data={customers:100,groups:[{rate:2,cases:[{interrupted:20,minutes:30,ens:1,weight:1}]}]};
 for(const change of [a=>a.horizon=2,a=>a.groups[0].rate=null,a=>a.groups[0].cases[0].weight=.5,a=>a.groups[0].cases[0].ids=Array(20).fill('dup'),a=>a.groups[0].cases.push(a.groups[0].cases[0])])assert.equal(reliability(trial(data,change)),null);
});
test('B.18 B.19 B.22 A through F, independent profile integral and denominators',async()=>{
 const totals={};
 for(const code of 'ABCDEF'){
  const d=await template(code);
  const result=await scan(d,{mode:'sweep'});assert.equal(result.rows.length,356);
  assert.ok(result.complete);
  for(const a of d.design.model.branches)assert.equal(result.rows.filter(r=>r.asset===a.id).length,89);
  for(const row of result.rows){
    const profiles=d.design.basis.demands;
    let ens=0,critical=0,stored=code==='F'?7*.95:0;
    for(let t=row.start;t<row.end;t+=900){
      for(const l of d.design.model.loads){
        const city=l.bus==='Kota';
        if((city&&row.asset==='F-PABRIK')||(!city&&row.asset==='F-KOTA'))continue;
        const mw=profiles.find(x=>x.id===l.id).samples[t/900][0]/1000;
        let loss=mw/4;
        if(t>row.start){
          if(city&&'CDEF'.includes(code))loss=0;
          if(!city&&'DEF'.includes(code))loss=Math.max(0,mw-(code==='D'?7:14))/4;
        }
        if(city&&stored){const take=Math.min(stored,loss);stored-=take;loss-=take}
        ens+=loss;if(city)critical+=loss;
      }
    }
    near(row.ens,ens);near(row.critical,critical);
  }
  totals[code]=result.rows;
 }
 const {A,B,C}=totals;
 for(const rows of [A,B,C]){
   assert.equal(rows.filter(v=>v.ens===0).length,34);
   assert.equal(rows.filter(v=>v.status==='pass').length,34);
 }
 assert.equal(C.filter((v,i)=>B[i].ens>v.ens).length,267);
 assert.equal(C.filter((v,i)=>B[i].ens===v.ens).length,89);
 assert.equal(C.filter((v,i)=>B[i].status!==v.status).length,0);
});
test('C.01 C.02 C.03 C.04 C.05 C.06 C.08 C.11 individual rejection controls, status timing and impedance',async()=>{
 const d=await template('C'),r=run(d),s=synthetic(d,r);
 const header=s.csv.split('\n')[0],a=stamp(d,0),line=d.design.model.branches.find(b=>b.from===d.design.model.source).id;
 const signals=['V','I','P','Q'].map(k=>s.csv.split('\n').find(v=>v.includes(','+k+',')));
 for(const [i,m] of ['voltage_ll_rms','current_rms','P','Q'].entries()){
   const [timestamp,id,,value]=signals[i].split(',');
   const raw=Number(value)*[1000,.001,1000,1000][i];
   const result=await observe(d,r,{...s,required:[],csv:header+'\n'+[timestamp,id,m,raw,['V','kA','kW','kvar'][i]].join(',')});
   near(result.channels[0].pairs[0].error,0);
 }
 for(const v of [signals[0].replace(a,'2026-12-11T00:00:00+07:00'),signals[0].replace('kV','MW'),signals[0].replace(',V,',',I,'),[a,line,'Q','Infinity','MVAr'].join(','),signals[0].replace(a,stamp(d,96))]){
   assert.ok((await observe(d,r,{...s,csv:s.csv+'\n'+v})).rejected.length);
 }
 for(const patch of [{instrument:''},{expires:'2000-01-01'},{resolution:1},{requireField:true},{event:{...s.event,start:0}},{csv:s.csv.replace(signals[0]+'\n','')}]){
   assert.equal((await observe(d,r,{...s,...patch})).status,'unknown');
 }
 const off=await observe(d,r,{...s,csv:s.csv+'\n'+stamp(d,68)+',Kota,V,20,kV'});assert.equal(off.rejected.length,1);
 const bad=s.csv.replace(signals[0],[a,d.design.model.source,'V',12,'kV'].join(','));
 assert.equal((await observe(d,r,{...s,csv:bad,requireField:true})).status,'fail');
 const z=await fit(d,sample(calibrated(d,'impedance',1.1)),{parameter:'impedance'});assert.equal(z.factor,1.1);assert.ok(z.boundary);
 await assert.rejects(fit(d,z.points,{min:2,max:1}));
 const timed=trial(d,x=>x.event.start+=90),model=run(timed);
 const status=await observe(timed,model,synthetic(timed,model));assert.equal(status.channels.find(a=>a.metric==='status').transitions[0].delay,0);
});
test('C.19 C.20 C.21 C.22 H.02 H.04 H.05 Q.09 build, safe HTML, replay and assets',async()=>{
 const data=await cases();assert.equal(Object.keys(data).length,16);
 near(data['D-F1-15'][0],20.75);near(data['C-F1-15'][1],5);
 const d=await template('E');d.links.forEach(l=>l.delay=0);d.code='<img src=x>';
 const r=await execute(await revision(d,'<script>'));
 assert.equal(r.project.status,'unknown');
 const html=reportHTML(r);assert.equal(html.split('<section>').length-1,13);assert.ok(!html.includes('<img')&&!html.includes('<script>'));
 assert.ok(reportCSV(r).includes(r.sha256));await readSnapshot(await update(r));
});
