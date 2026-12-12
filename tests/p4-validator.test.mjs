import {test} from 'node:test';
import assert from 'node:assert/strict';
import {digest,checkIndex,checklist,publicOrigin,fileEntry} from '../tools/verify-arunika-p4.mjs';
test('Q.01 Q.14 release guard rejects omissions, duplicates, early close, stale SHA, wrong origins and hash substitution',()=>{
 const sha='a'.repeat(40);
 const subcases=[{assertion:'control',observed:'reject',passed:true}];
 const rows=checklist().map(({id,expected})=>({
   id,expected,phase:id[0],sha:id[0]==='0'?'7123faaca2ee390b50b0cdf5fae8925a7c1ee712':sha,
   status:'passed',exitCode:0,actual:'fixture',reason:'known',command:'node',scope:'unit',run:'test',attempt:'00',
   browser:'test',versions:{},transport:'network',origin:publicOrigin,deployment:'f'.repeat(36),
   utc:'2026-12-12T00:00:00Z',timeWIB:'2026-12-12T07:00:00+07:00',fixtureHash:'sha',
   subcases,caseDigest:digest(JSON.stringify(subcases)),files:[{path:({R:'release',S:'production'}[id[0]]??'candidate')+'/'+sha+'/00/fixture',bytes:1}]
 }));
 assert.equal(checkIndex(rows,sha),150);
 assert.throws(()=>checkIndex(rows.slice(0,122),sha,'S',true));
 assert.throws(()=>fileEntry('engineering','../package.json'));
 for(const mutate of [a=>a.pop(),a=>a[149]=a[148],a=>a[149].status='fail',a=>a[149].subcases=[],a=>a[149].sha='x',
  a=>a[149].origin='http://127.0.0.1',a=>a[149].exitCode=null,a=>a[149].files[0].bytes=0,a=>a[149].files[0].path='../foo',
  a=>a[149].subcases[0].observed='tamper',a=>a[149].actual=a[149].expected]){
    const forged=structuredClone(rows);mutate(forged);assert.throws(()=>checkIndex(forged,sha));
 }
});
