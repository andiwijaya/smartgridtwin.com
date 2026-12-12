import {readFileSync,readdirSync,statSync,realpathSync} from 'node:fs';
import {join,relative,resolve,isAbsolute} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {readSnapshot} from '../engineering/decision.mjs';
import {verifyPlan} from '../engineering/planning.mjs';

export const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export const publicOrigin='https://smartgridtwin.com';
const read=(root,f)=>readFileSync(join(root,f),'utf8').replace(/^\uFEFF/,'');
const json=(root,f)=>JSON.parse(read(root,f));
export const expectedSuites=prod=>['engineering','workspace','review','browser','home','arunika-p3','arunika-p4',...prod?[]:['analytics']];
export function fileEntry(root,file){
  const native=realpathSync(join(root,file)),path=relative(realpathSync(root),native).replaceAll('\\','/');
  assert.ok(!isAbsolute(path)&&!path.startsWith('..')&&file.replaceAll('\\','/')===path,'Invalid relative path '+file);
  const bytes=readFileSync(native);
  return {path,bytes:bytes.length,sha256:digest(bytes)};
}
export function manifest(root,sha){
  const release=json(root,'release.json');
  assert.equal(release.commit,sha);
  assert.equal(release.engine,json('.','package-lock.json').packages['node_modules/@andiwijaya/common-engine'].version);
  const files=readdirSync(root,{recursive:true}).filter(f=>statSync(join(root,f)).isFile()).sort().map(f=>{
    assert.ok(!/(^|[\\/])(qa|\.git|\.env|node_modules|tests?|\.npmrc)([\\/]|$)|\.(?:pem|key|log|ps1|py|sqlite|zip|map)$/i.test(f),f);
    return fileEntry(root,f);
  });
  for(const path of ['index.html','workspace/index.html','workspace/usulan/index.html','workspace/perencanaan/index.html','workspace/arunika/index.html',
    'engineering/arunika-grid.png','engineering/validation/arunika-p4.json','home.css','sitemap.xml','metodologi/index.html','studi/index.html']){
    assert.ok(files.find(f=>f.path===path&&f.bytes>0),path);
  }
  for(const name of ['proposal','planning','workspace','study','engineering'])assert.ok(files.some(f=>f.path.startsWith('engineering/'+name+'-')),name);
  assert.ok(files.some(f=>/worker/i.test(f.path)));
  assert.ok(read(root,'workspace/usulan/index.html').includes(sha));
  assert.ok(!read(root,'index.html').includes('{{'));
  return {sha,release,files};
}
export async function suites(root,sha,prod){
  const list=expectedSuites(prod);
  const results=read(root,'results.txt').trim().split(/\r?\n/).sort();
  assert.deepEqual(results,list.map(x=>x+' 0').sort());
  let origin;
  for(const name of list){
    const log=read(root,name+'.log');
    assert.match(log,/node test\/browser-/);
    assert.doesNotMatch(log,/TimeoutError|AssertionError|ERR_CONNECTION|InvalidOperation|Error: /);
    const exit=json(root,name+'/exit.json');
    assert.equal(exit.suite,name);assert.equal(exit.exitCode,0);assert.equal(exit.sha,sha);
    assert.ok(Date.parse(exit.end)>Date.parse(exit.start));
    if(name==='analytics'){assert.equal(exit.origin,'simulated');continue}
    origin??=exit.origin;
    assert.equal(exit.origin,origin);
    if(prod)assert.equal(origin,publicOrigin);else assert.match(origin,/^http:\/\/127\.0\.0\.1:\d+$/);
    if(['arunika-p3','arunika-p4','home'].includes(name)){
      const r=json(root,name+'/report.json');
      assert.equal(r.origin,origin);assert.equal(r.sha,sha);assert.equal(r.transport,'network');
      assert.equal(r.smoke,prod);assert.ok(r.passed&&r.checks.length);assert.deepEqual(r.errors,[]);assert.deepEqual(r.leaks,[]);
      for(const f of r.downloads)assert.ok(fileEntry(root,name+'/'+f).bytes>0);
      assert.ok(log.includes('"passed":true'));
    }
  }
  const pilot=read(root,'browser.log');
  assert.ok(pilot.includes(prod?'"profiles"':'"combined"')&&pilot.includes('"desktop"')&&pilot.includes('"portrait"'));
  if(prod)assert.ok(pilot.includes('"homepage": true')&&pilot.includes('"tutorial": true')&&pilot.includes('"article": true'));
  const eng=json(root,'engineering/engineering-browser-report.json');
  assert.equal(eng.requests,'network');assert.equal(eng.origin.replace(/\/$/,''),origin);assert.ok(eng.evidenceFiles.length>=4);
  const ws=json(root,'workspace/workspace-browser-report.json');
  assert.equal(ws.origin,origin);assert.equal(ws.transport,'network');assert.ok(ws.checks.length>=3);
  if(!prod)assert.match(read(root,'analytics.log'),/Verified four distinct homepage clicks/);
  const review=json(root,'review/review-browser-report.json');
  assert.equal(review.origin,origin);assert.equal(review.build,sha);assert.equal(review.transport,'network');
  const p=json(root,'arunika-p3/report.json'),h=json(root,'home/report.json');
  for(const size of [360,390,768,1360])assert.ok(h.checks.some(v=>v.width===size&&!v.perf.heavy));
  for(const k of ['SMARTGRID_P2_FIXTURE','SMARTGRID_REVIEW_FIXTURE'])assert.ok(p.checks.includes(k));
  for(const [name,value] of [['deleted','fail'],['ens','fail'],['corrected','pass'],['invalid','fail']])assert.ok(p.checks.some(a=>a.id===name&&a.status===value));
  for(const id of ['A','B','C']){
    const v=json(root,'arunika-p3/sweep-'+id+'.json');
    await verifyPlan(v);assert.equal(v.build,sha);assert.equal(v.output.cases.length,356);
    assert.equal(v.output.summary.counts.pass,34);assert.equal(v.output.summary.counts.fail,322);
  }
  for(const [id,val] of [['load',3.3],['pv',33],['ev',168]])assert.equal(json(root,'arunika-p3/capacity-'+id+'.json').output.summary.maximum,val);
  const dir=join(root,'arunika-p4'),report=json(dir,'report.json');
  assert.deepEqual(report.checks.map(x=>x.name).sort(),['beranda','bukti','gabungan','integritas','pemulihan']);
  const raw=f=>json(dir,f+'.json');
  for(const [f,value] of [['off-grid','fail'],['aligned','fail'],['target-pass','pass'],['negative-q','pass'],['correct-ev','pass'],['deficit','fail']]){
    const s=raw(f);await verifyPlan(s);assert.equal(s.output.target.status,value);assert.equal(s.build,sha);
  }
  assert.equal(raw('off-grid').output.rows.length,13);
  assert.equal(raw('zero-profile').output.summary.best,null);
  for(const [f,total,critical] of [['outage-C',33,5],['outage-D',20.75,5],['outage-E',8.5,5],['outage-F',3.5,0],['dependent',68,40],['interrupted',43,15],['delay-90',28.5,0.5]]){
    const r=await readSnapshot(raw(f));assert.equal(r.build,sha);assert.equal(r.event.ens,total);assert.equal(r.event.critical,critical);
  }
  const joint=await readSnapshot(raw('joint'));
  assert.equal(joint.search.best,3);assert.equal(joint.search.rows[4].status,'fail');assert.equal(joint.normal.findings.length,3);
  assert.ok(Math.abs(raw('all-ratings').normal.loading-94.09545)<.00002);
  assert.equal(raw('sweep-D').sweep.rows.length,356);assert.equal(raw('partial').sweep.complete,false);
  const snapshot=await readSnapshot(raw('report-snapshot'));
  assert.equal(raw('imported').sha256,snapshot.sha256);
  assert.equal(raw('replayed').replay,snapshot.id);
  assert.equal(snapshot.fit.factor,1.05);assert.equal(snapshot.lab.status,'pass');
  assert.equal(read(dir,'report.html').split('<section>').length-1,13);
  for(const ext of ['csv','html'])assert.ok(read(dir,'report.'+ext).includes(snapshot.sha256));
  assert.equal(readFileSync(join(dir,'report.pdf')).subarray(0,4).toString(),'%PDF');
  return {sha,origin,production:prod,suites:list,downloads:report.downloads.length+p.downloads.length,passed:true};
}
export const checklist=()=>[...read('.','ARUNIKA_P4_CHECKLIST.md').matchAll(/^- \[([ x])\] \*\*([0IABCHQRS]\.\d{2})\*\* (.+)$/gm)]
  .map(([,mark,id,expected])=>({id,mark,expected:expected.trim()}));
export function checkIndex(rows,sha,through='S',closed=false){
  const count={Q:122,R:130,S:150}[through];
  assert.ok(count);
  const all=checklist();assert.equal(all.length,150);assert.equal(new Set(all.map(v=>v.id)).size,150);
  const expected=all.slice(0,count);
  assert.equal(rows.length,count);assert.equal(new Set(rows.map(v=>v.id)).size,count);
  for(const {id,mark,expected:definition} of expected){
    if(closed)assert.equal(mark,'x',id);
    const row=rows.find(x=>x.id===id);
    assert.ok(row&&row.status==='passed'&&row.exitCode===0&&row.phase===id[0],id);
    assert.equal(row.expected,definition,id);
    assert.ok(row.actual&&row.actual!==row.expected&&row.reason&&row.command&&row.scope&&row.run&&row.attempt&&row.browser&&row.versions&&row.transport,id);
    assert.ok(row.subcases?.length&&row.subcases.every(c=>c.assertion&&c.observed&&c.passed===true),id);
    assert.equal(row.caseDigest,digest(JSON.stringify(row.subcases)),id);
    assert.equal(row.sha,id[0]==='0'?'7123faaca2ee390b50b0cdf5fae8925a7c1ee712':sha,id);
    assert.ok(row.files?.length&&row.fixtureHash&&Date.parse(row.utc)===Date.parse(row.timeWIB)&&row.timeWIB.endsWith('+07:00'),id);
    if(id[0]==='S'||id[0]==='R'){
      assert.equal(row.origin,publicOrigin);assert.equal(row.transport,'network');assert.match(row.deployment,/^[a-f0-9-]{36}$/);
      assert.ok(row.files.some(f=>f.path.startsWith((id[0]==='S'?'production/':'release/')+sha+'/')),id);
    }else if(id[0]!=='0')assert.ok(row.files.some(f=>f.path.startsWith('candidate/'+sha+'/')),id);
    assert.ok(row.files.every(f=>f.bytes>0&&!isAbsolute(f.path)&&!f.path.split(/[\\/]/).includes('..')),id);
  }
  return count;
}
export async function verifyIndex(root,sha,through,closed){
  const rows=json(root,'evidence-index.json');
  const count=checkIndex(rows,sha,through,closed);
  const fixtures=json(root,'baseline/hashes.json'),hash=fileEntry(root,'baseline/hashes.json').sha256;
  for(const f of fixtures){
    const file='baseline/'+f.Path.replaceAll('\\','/').split('/baseline/').at(-1);
    assert.equal(fileEntry(root,file).sha256,f.Hash.toLowerCase(),file);
  }
  const verified=new Map();
  for(const item of rows){
    assert.equal(item.fixtureHash,hash);
    for(const f of item.files){
      if(!verified.has(f.path))verified.set(f.path,fileEntry(root,f.path));
      assert.deepEqual(verified.get(f.path),f,f.path);
    }
  }
  const stage=k=>join(root,k,sha,rows.find(i=>i.id===({candidate:'Q.04',release:'R.05',production:'S.01'})[k]).attempt);
  const q=stage('candidate');
  await suites(q,sha,false);
  const build=json(q,'manifest-before.json');
  assert.deepEqual(build,json(q,'manifest-after.json'));
  assert.equal(build.sha,sha);
  assert.deepEqual(build,manifest('dist',sha));
  const unit=read(q,'unit.log');assert.match(unit,/pass [1-9]\d+/);assert.match(unit,/fail 0/);assert.match(unit,/skipped 0/);assert.match(unit,/cancelled 0/);
  if(through!=='Q'){
    const release=json(stage('release'),'receipt.json');
    assert.equal(release.sha,sha);assert.equal(release.main,sha);
    assert.equal(release.project,'smartgridtwin-com');assert.equal(release.origin,publicOrigin);
    for(const row of rows.filter(r=>r.phase==='R'||r.phase==='S'))assert.equal(row.deployment,release.deployment);
    const verifyPublic=data=>{
      assert.equal(data.sha,sha);assert.equal(data.deployment,release.deployment);
      assert.ok(data.files.length>=10);
      for(const f of data.files){
        const candidate=build.files.find(a=>a.path===f.path);
        assert.equal(f.normalized,candidate.sha256,f.path);
        assert.equal(f.deployed,candidate.sha256,f.path);
      }
    };
    verifyPublic(json(stage('release'),'public.json'));
    if(through==='S'){
      const p=stage('production');
      await suites(p,sha,true);
      verifyPublic(json(p,'public-after.json'));
      const final=json(p,'release-summary.json');
      assert.equal(final.deployment,release.deployment);assert.equal(final.publicSha,sha);
      assert.equal(final.smokePassed,true);assert.equal(final.suites.length,7);
      assert.equal(final.origin,publicOrigin);assert.equal(final.before,sha);assert.equal(final.after,sha);
      const bundle=json(p,'bundle-check.json');
      assert.equal(fileEntry(root,bundle.path).sha256,bundle.sha256);
      assert.ok(bundle.verified&&bundle.entries>=20);
    }
  }
  return {verified:count,sha,through,closed,files:verified.size};
}
if(import.meta.main){
 const [mode,root,sha,...flags]=process.argv.slice(2);
 assert.match(sha,/^[a-f0-9]{40}$/);
 const closed=flags.includes('--closed'),through=closed?'S':flags[flags.indexOf('--through')+1];
 const result=mode==='manifest'?manifest(root,sha):mode==='suites'?await suites(root,sha,flags.includes('--production')):
  mode==='index'?await verifyIndex(root,sha,through,closed):null;
 assert.ok(result,'Use manifest, suites or index');
 console.log(JSON.stringify(result,null,2));
}
