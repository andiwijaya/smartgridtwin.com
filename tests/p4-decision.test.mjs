import {test} from 'node:test';
import assert from 'node:assert/strict';
import {template,revision,seal} from '../engineering/proposal.mjs';
import {execute,readSnapshot,action,update,partition,unpack} from '../engineering/decision.mjs';
import {reportHTML} from '../engineering/decision-report.mjs';
const info={owner:'A',note:'Perbaiki',due:'2027-01-01'};
test('C.13–19 corrective action, rejection, retest, new evidence',async()=>{
 const a=await template('A');
 let old=await execute(await revision(a,'Asal'));
 const key='F1|loading|normal';
 old=await action(old,key,info);old=await action(old,key,info);
 const state=r=>r.findings.find(f=>f.key===key).state;
 for(const change of ['same','demand','criteria','unmapped','measurement','partial','pass']){
   const b=await template(change==='same'?'A':'B');
   if(change==='demand')b.design.basis.demands[0].samples[68][0]-=100;
   if(change==='criteria')b.design.basis.criteria.maxLoading=150;
   if(change==='unmapped'){
     b.design.model.branches.find(a=>a.id==='F1').id='Replacement';
     b.event.asset='Replacement';
   }
   if(change==='measurement')b.requireField=true;
   const c=new AbortController();c.abort();
   const run=await execute(await revision(b,'Retest',old.revision),{previous:old,mode:change==='partial'?'window':'single',signal:c.signal});
   const next=await action(run,key,info,old);
   assert.equal(state(next),change==='pass'?'Ditutup':'Menunggu uji ulang',change);
   assert.equal(state(await readSnapshot(JSON.parse(JSON.stringify(next)))),state(next));
   if(change!=='pass'){
     const note=next.findings.find(a=>a.key===key).history.at(-1);
     assert.equal(note.state,'Ditolak');assert.ok(reportHTML(next).includes(note.reason));
   }
   if(change==='pass'){
     assert.equal(next.project.status,'fail');
     assert.equal(state(await update(next,{lab:{status:'unknown',normalized:'new',metadata:{origin:'synthetic'}}})),'Tinjau ulang');
     await readSnapshot(next);
   }
 }
});
test('Q.07 parts, history and contradictory decisions',async()=>{
 const snapshot=await execute(await revision(await template(),'Asal'));
 const parts=await partition(snapshot,50000);
 assert.deepEqual(await unpack(parts),snapshot);
 await assert.rejects(unpack(parts.slice(1)));await assert.rejects(unpack([...parts,parts[0]]));
 await assert.rejects(unpack(parts.reverse()));
 const {sha256,...r}=snapshot;
 await assert.rejects(readSnapshot(await seal({...r,project:{status:'pass'}})));
 await assert.rejects(readSnapshot(await seal({...r,schema:'future'})));
 const invalid=structuredClone(r);invalid.event.status='pass';
 await assert.rejects(readSnapshot(await seal(invalid)));
 const changed=structuredClone(parts);changed[0].body+='!';
 await assert.rejects(unpack(changed));
 await assert.rejects(unpack([{schema:'unknown'}]));
});
