import {canonicalJson,checksum} from './study.mjs';
import {solverVersion,shortLabel} from './project-model.mjs';
import {defaultRules} from './review-rules.mjs';
import {gap} from './acceptance.mjs';
import {seal,readRevision,trialVersion} from './proposal.mjs';
import {simulate,scan,compare} from './integrated.mjs';

export const schema='arunika-decision/1';
const requireThat=(ok,cause)=>{if(!ok)throw Error(cause)};
const code=(asset,metric,scenario)=>[asset,metric,scenario].join('|');
const uid=()=>crypto.randomUUID();
const now=()=>new Date().toISOString();

function register(run){
  const list=[];
  for(const [scenario,result] of [['normal',run.normal],['event',run.event],...(run.sweep?.rows??[]).map(r=>[r.asset+'@'+r.start,r])]){
    for(const f of result.findings){
      const service=f.metric==='Layanan hilang'||f.metric==='Defisit EV';
      list.push({...f,scenario,key:code(f.asset,f.metric,scenario),sourceRun:run.id,level:service?'Layanan':'Listrik',
        cause:service?'Permintaan tidak terpenuhi':'Di luar batas '+f.metric,state:'Terbuka',history:[]});
    }
  }
  return list;
}
function project(run){
  const {input:d}=run.revision;
  const {normal,event,sweep,lab}=run;
  const violations=[];
  const b=d.baseline;
  const missing=[];
  if(!b)missing.push('Belum ada baseline');
  if(!sweep?.complete)missing.push('N-1 wajib belum lengkap');
  if(b){
    if(b.pending.length)missing.push('Persyaratan menunggu tinjauan');
    const tested=new Set(sweep?.rows.filter(r=>r.start===b.start*900&&r.end===b.end*900).map(r=>r.asset));
    for(const id of b.assets)if(!tested.has(id))missing.push('Gangguan wajib '+id);
    if(b.mode==='sweep'&&sweep?.mode!=='sweep')missing.push('Sapuan wajib');
    const actual=defaultRules(d.design.basis.criteria);
    for(const rule of b.rules){
      const reason=gap(rule,actual.find(r=>r.id===rule.id));
      if(reason)missing.push(rule.id+' · '+reason);
      if(rule.evidence==='measurement'||!['network','critical'].includes(rule.scope))continue;
      const key=({ens:'ens',criticalEns:'critical',loading:'loading',minVoltage:'minPu',maxVoltage:'maxPu'})[rule.metric];
      const results=rule.family==='normal'?[normal]:[event,...sweep?.rows??[]];
      if(key&&results.some(v=>Number.isFinite(v[key])&&(key==='minPu'?v[key]<rule.limit:v[key]>rule.limit)))violations.push(rule.id);
    }
    for(const r of actual)if(!b.rules.some(a=>a.id===r.id))missing.push('Aturan hilang '+r.id);
  }
  if((d.requireField||lab?.metadata.requireField)&&(!lab||lab.metadata.origin!=='field'||lab.status!=='pass'))missing.push('Perlu data lapangan yang sesuai');
  if(lab?.status==='unknown')missing.push('Data pengukuran tidak lengkap');
  if(d.fit)missing.push('Konfirmasi terpisah atas perubahan model hasil fit');
  const checks=[normal,event,sweep,lab].filter(Boolean);
  const status=violations.length||checks.some(c=>c.status==='fail')?'fail':missing.length||checks.some(c=>c.status!=='pass')?'unknown':'pass';
  return {status,missing,violations,field:lab?.metadata.origin==='field'?'Deklarasi pengguna · belum diverifikasi':'Tanpa verifikasi lapangan'};
}
export async function execute(revision,{build='local',mode='single',replay=null,previous=null,progress,signal}={}){
  await readRevision(revision);
  const d=revision.input;
  const run={schema,id:uid(),at:now(),build,solverVersion,evaluator:trialVersion,revision,replay:replay?.id??null,
    normal:simulate(d),event:simulate(d,d.event),lab:null,fit:null,search:null,sweep:null};
  if(mode!=='single')run.sweep=await scan(d,{mode,progress,signal});
  const all=register(run);
  if(previous){
    const diff=await compare(previous.revision.input,d);
    run.comparison={...diff,previous:previous.id,sha256:previous.sha256,
      ratings:d.design.model.branches.map(b=>[b.id,previous.revision.input.design.model.branches.find(a=>a.id===b.id)?.ratingMVA??null,b.ratingMVA]),
      before:metrics(previous),after:metrics(run)};
    for(const old of previous.findings){
      const current=all.find(f=>f.key===old.key);
      const prior=structuredClone(old);
      if(prior.state==='Ditutup'&&(current||!diff.comparable||previous.revision.hashes.input!==revision.hashes.input||
        previous.lab||old.scenario!=='normal'&&!run.sweep?.complete)){
        prior.history.push({state:'Tinjau ulang',at:now(),note:'Revisi, bukti atau cakupan berubah',run:run.id});
        prior.state='Tinjau ulang';
      }
      if(current)Object.assign(current,{history:prior.history,state:prior.state,sourceRun:prior.sourceRun,original:prior.original??prior.value});
      else all.push(prior);
    }
  }
  run.findings=all;
  if(replay)run.replayDiff={old:metrics(replay),current:metrics(run),version:[replay.evaluator,run.evaluator]};
  return update(run);
}
function metrics({normal:n,event:e}){
  return {loading:n.loading,margin:n.peak?100-n.loading:null,loss:n.loss,ens:e.ens,critical:e.critical,curtailed:e.curtailed,deficits:e.deficits,count:n.findings.length};
}
export async function update(previous,changes={}){
  const {sha256,...body}=previous;
  const run={...body,...changes};
  if(changes.lab&&canonicalJson(changes.lab)!==canonicalJson(previous.lab)){
    run.findings=structuredClone(previous.findings);
    for(const f of run.findings.filter(f=>f.state==='Ditutup')){
      f.state='Tinjau ulang';f.history.push({state:f.state,at:now(),run:run.id,note:'Dataset berubah'});
    }
  }
  run.project=project(run);
  return seal(run);
}
function issueResult(run,f){
  if(f.scenario==='normal')return run.normal;
  if(f.scenario==='event')return run.event;
  return run.sweep?.rows.find(r=>r.asset+'@'+r.start===f.scenario);
}
export async function closingReason(origin,run,key){
  if(!origin||origin.id===run.id)return 'Perlu run baru dari temuan yang menunggu uji ulang';
  const f=origin?.findings.find(a=>a.key===key);
  const target=run.findings.find(a=>a.key===key);
  if(!f||!target||target.asset!==f.asset||target.metric!==f.metric||target.scenario!==f.scenario)return 'Aset atau syarat berbeda';
  if(f.state!=='Menunggu uji ulang'||origin.id===run.id||origin.at>run.at||run.comparison?.sha256!==origin.sha256)return 'Perlu run baru dari temuan yang menunggu uji ulang';
  const a=origin.revision.input,b=run.revision.input;
  if(!(await compare(a,b)).comparable)return 'Kebutuhan, pemetaan atau aturan berubah';
  if((origin.lab||b.requireField||run.lab)&&(!run.lab||run.lab.status!=='pass'||((b.requireField||origin.lab?.metadata.requireField)&&run.lab.metadata.origin!=='field')))return 'Pengukuran wajib belum sah';
  const result=issueResult(run,target);
  if(!result||result.covered!==86400||result.status==='unknown'||run.sweep?.complete===false||
    (origin.sweep&&(!run.sweep?.complete||run.sweep.mode!==origin.sweep.mode)))return 'Cakupan parsial';
  if(result.findings.some(i=>i.asset===f.asset&&i.metric===f.metric))return 'Masih melanggar pada aset ini';
  if(f.metric==='loading'&&f.scenario==='normal'&&(!result.rows.every(v=>v.flows?.some(a=>a.id===f.asset&&a.loading<=f.limit))))return 'Bukti arus kurang atau tidak sesuai';
  if(f.metric==='loading'&&!b.design.model.branches.some(i=>i.id===f.asset))return 'Pemetaan aset hilang';
  return '';
}
export async function action(run,key,{owner,due,note},origin=null){
  const findings=structuredClone(run.findings),f=findings.find(a=>a.key===key);
  requireThat(f,'Temuan tidak ditemukan');
  const next={'Terbuka':'Ditangani','Tinjau ulang':'Ditangani','Ditangani':'Menunggu uji ulang','Menunggu uji ulang':'Ditutup'}[f.state];
  requireThat(next&&/^\d{4}-\d\d-\d\d$/.test(due)&&Number.isFinite(Date.parse(due)),'Periksa tenggat dan status');
  const reason=next==='Ditutup'?await closingReason(origin,run,key):'';
  f.history.push({at:now(),owner:shortLabel(owner),due,note:shortLabel(note),run:run.id,state:reason?'Ditolak':next,reason,
    before:origin?.sha256??null,after:run.sha256});
  if(!reason)f.state=next;
  return update(run,{findings});
}
function verifyResult(v,summary=false,event=false){
  requireThat(v&&Array.isArray(v.findings)&&v.covered<=86400,'Hasil tidak sah');
  const expected=v.findings.length?'fail':v.covered<86400||v.empty||!v.peak?'unknown':'pass';
  requireThat(v.status===expected,'Keputusan bertentangan');
  if(!summary){
    const valid=v.rows.filter(r=>r.valid);
    const sum=key=>valid.reduce((n,r)=>n+r[key],0);
    requireThat(v.rows[0]?.t===0&&v.rows.at(-1).end===86400&&v.rows.every((r,i)=>r.end>r.t&&(!i||v.rows[i-1].end===r.t))&&
      valid.every(r=>Math.abs(r.residual)<1e-5&&((event&&!r.asset)||r.issues.every(a=>v.findings.some(f=>f.asset===a.asset&&f.metric===a.metric))))&&
      (v.ens===null?v.covered<86400:sum('ens')===v.ens&&sum('critical')===v.critical),'Neraca atau interval rusak');
  }
}
export async function readSnapshot(data){
  const {sha256,...r}=data;
  requireThat(r.schema===schema&&r.solverVersion===solverVersion&&r.evaluator===trialVersion&&sha256===await checksum(r),'Versi atau checksum salah');
  await readRevision(r.revision);
  verifyResult(r.normal);verifyResult(r.event,false,true);
  if(r.sweep){
    for(const row of r.sweep.rows)verifyResult(row,true);
    const s=r.sweep;
    const {model}=r.revision.input.design;
    const {start,end}=r.revision.input.event;
    const per=s.mode==='sweep'?1+Math.floor((86400-end+start)/900):1;
    requireThat(s.expected===per*model.branches.length&&s.rows.length<=s.expected&&s.cancelled===(s.rows.length<s.expected)&&
      s.rows.every((v,i)=>v.asset===model.branches[Math.floor(i/per)].id&&v.start===(s.mode==='sweep'?900*(i%per):start)&&v.end-v.start===end-start),'Urutan N-1 salah');
    requireThat(s.rows.filter(a=>a.status==='pass').length===s.passed&&s.rows.filter(a=>a.status==='fail').length===s.failed&&
      s.status===(s.failed?'fail':s.complete?'pass':'unknown')&&(!s.complete||s.expected===s.passed+s.failed),'Ringkasan N-1 tidak cocok');
  }
  if(r.search){
    const q=r.search;
    requireThat(q.rows.length<=q.expected&&q.cancelled===(q.rows.length<q.expected)&&
      q.rows.every(x=>x.status!=='pass'||(x.complete&&x.margin>=0&&!x.findings.length&&!x.failed))&&
      (q.best??null)===(q.complete&&!q.options.combinations?q.rows.findLast(x=>x.status==='pass')?.x??null:null),'Pencarian bertentangan');
  }
  if(r.lab){
    const l=r.lab;
    requireThat(l.source===await checksum(l.metadata.csv)&&l.normalized===await checksum(l.channels)&&
      l.status===(l.channels.some(c=>c.fail)?'fail':l.rejected.length||l.reasons.length||!l.channels.length||l.channels.some(c=>c.missing)?'unknown':'pass'),'Bukti ukur berbeda');
  }
  for(const f of register(r)){
    const entry=r.findings.find(a=>a.key===f.key);
    requireThat(entry&&entry.state!=='Ditutup'&&entry.value===f.value,'Register salah');
  }
  requireThat(canonicalJson(project(r))===canonicalJson(r.project),'Keputusan proyek bertentangan');
  return data;
}
export async function partition(data,size=500000){
  const text=JSON.stringify(data),parts=[];
  for(let pos=0;pos<text.length;pos+=size)parts.push(await seal({schema:'arunika-part/1',id:data.id,index:parts.length,
    count:Math.ceil(text.length/size),archive:data.sha256,body:text.slice(pos,pos+size)}));
  return parts;
}
export async function unpack(items){
  requireThat(items.length&&JSON.stringify(items).length<=64000000,'Ukuran melebihi batas');
  if(items[0].schema===schema){requireThat(items.length===1,'Paket tunggal');return readSnapshot(items[0])}
  let raw='';
  for(const [index,{sha256,...p}] of items.entries()){
    requireThat(p.schema==='arunika-part/1'&&p.count===items.length&&p.index===index&&p.id===items[0].id&&
      p.archive===items[0].archive&&await checksum(p)===sha256,'Urutan atau checksum bagian salah');
    raw+=p.body;
  }
  const data=JSON.parse(raw);
  requireThat(data.id===items[0].id&&data.sha256===items[0].archive,'Referensi silang salah');
  return readSnapshot(data);
}
