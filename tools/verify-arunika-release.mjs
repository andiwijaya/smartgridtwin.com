// Read-only release checks. Evidence stays outside dist and the repository history.
import {readFileSync,existsSync,readdirSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,relative,resolve} from 'node:path';
import assert from 'node:assert/strict';
const digest=b=>createHash('sha256').update(b).digest('hex');
const [mode,root,sha]=process.argv.slice(2);
assert.match(sha,/^[a-f0-9]{40}$/);
const json=file=>JSON.parse(readFileSync(join(root,file),'utf8').replace(/^\uFEFF/,''));
if(mode==='manifest'){
  assert.equal(json('release.json').commit,sha);
  const files=readdirSync(root,{recursive:true}).filter(f=>statSync(join(root,f)).isFile()).sort().map(f=>{
    const bytes=readFileSync(join(root,f));
    assert.ok(!/(^|[\\/])(qa|\.git|\.env|node_modules)([\\/]|$)/.test(f),f);
    return {path:f.replaceAll('\\','/'),bytes:bytes.length,sha256:digest(bytes)};
  });
  assert.ok(files.some(f=>f.path==='workspace/perencanaan/index.html'));
  console.log(JSON.stringify({sha,files},null,2));
}else if(mode==='suites'){
  const production=process.argv.includes('--production');
  const suites=['engineering','workspace','review','browser','arunika-p3','home'];
  if(!production)suites.push('analytics');
  const results=readFileSync(join(root,'results.txt'),'utf8').trim().split(/\r?\n/);
  for(const s of suites){
    assert.equal(results.filter(l=>l.startsWith(s+' ')).at(-1),s+' 0',s);
    const log=readFileSync(join(root,s+'.log'),'utf8');
    assert.match(log,/node test\/browser-/);
    assert.doesNotMatch(log,/TimeoutError|AssertionError|InvalidOperation|ERR_CONNECTION/);
  }
  for(const s of ['home','arunika-p3']){
    const r=json(s+'/report.json');
    assert.equal(r.sha,sha);
    assert.equal(r.transport,'network');
    assert.ok(r.passed && r.smoke===production && r.errors.length===0 && r.leaks.length===0);
    if(production)assert.equal(r.origin,'https://smartgridtwin.com');
  }
  const p=json('arunika-p3/report.json');
  for(const key of ['SMARTGRID_P2_FIXTURE','SMARTGRID_REVIEW_FIXTURE'])assert.ok(p.checks.includes(key));
  const review=json('review/review-browser-report.json');
  assert.equal(review.build,sha);
  assert.equal(review.transport,'network');
  const event=json('arunika-p3/C-F1.json');
  assert.equal(event.build,sha);
  assert.equal(event.output.cases[0].ens,33);
  assert.equal(event.output.cases[0].critical,5);
  for(const mode of ['B','C'])assert.equal(json('arunika-p3/sweep-'+mode+'.json').output.cases.length,356);
  for(const [id,val] of [['load',3.3],['pv',33],['ev',168]])assert.equal(json('arunika-p3/capacity-'+id+'.json').output.summary.maximum,val);
  console.log(JSON.stringify({sha,suites,production,passed:true,downloads:p.downloads.length}));
}else if(mode==='index'){
  const ids=[...readFileSync('ARUNIKA_P3_CHECKLIST.md','utf8').matchAll(/^- \[([ x])\] \*\*([0IABCHQRS]\.\d{2})\*\*/gm)];
  assert.equal(ids.length,90);
  assert.equal(new Set(ids.map(m=>m[2])).size,90);
  const entries=json('evidence-index.json');
  assert.equal(entries.length,90);
  for(const [,mark,id] of ids){
    if(process.argv.includes('--closed'))assert.equal(mark,'x');
    const entry=entries.find(item=>item.id===id);
    assert.ok(entry && entry.expected && entry.actual && entry.timeWIB && entry.command && entry.sha===sha && entry.exitCode===0 &&
      entry.status==='passed' && entry.files.length,id);
    for(const {path,sha256} of entry.files){
      const f=resolve(root,path);
      assert.ok(!relative(resolve(root),f).startsWith('..') && existsSync(f)&&statSync(f).size>0,path);
      assert.equal(digest(readFileSync(f)),sha256,path);
      if(id.startsWith('S.'))assert.ok(path.startsWith('production/'));
    }
  }
  const receipt=json('production/'+sha+'/release-summary.json');
  assert.ok(receipt.smokePassed && receipt.publicSha===sha && receipt.deployment);
  console.log(JSON.stringify({verified:ids.length,sha,closed:ids.every(m=>m[1]==='x')}));
}else throw new Error('Use manifest, suites or index.');
