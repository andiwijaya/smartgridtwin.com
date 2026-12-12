import {networkStudy, range} from './restoration.mjs';
import {summaryDecision} from './review-rules.mjs';

export function windows(design,{duration=8,start=68,mode='sweep',excluded={}}={}) {
  range(duration,1,96,'Durasi',true);
  if (mode==='window') range(start,0,96-duration,'Mulai',true);
  else if(mode!=='sweep') throw new Error('Mode waktu tidak dikenal.');
  const assets=design.model.branches.map(b=>b.id).sort();
  for (const [id,reason] of Object.entries(excluded)) {
    if(!assets.includes(id) || typeof reason!=='string' || !reason.trim()) throw new Error('Pengecualian perlu aset dan alasan.');
  }
  const times=mode==='window'?[start]:Array.from({length:97-duration},(_,s)=>s);
  return assets.flatMap(asset=>times.map(s=>({asset,start:s,end:s+duration,exclude:Object.hasOwn(excluded,asset)?excluded[asset]:null})));
}

export function sweepSummary(cases,total,excluded) {
  const counts={planned:total,excluded,attempted:cases.length,completed:0,partial:0,failed:0,
    unstarted:total-excluded-cases.length,pass:0,fail:0,unknown:0};
  for(const r of cases){
    counts[r.status]++;
    counts[r.covered===r.expected?'completed':r.covered?'partial':'failed']++;
  }
  const complete=counts.completed===total && counts.unknown===0;
  const worst={};
  for(const metric of ['ens','critical','loading','minPu','maxPu','criticalMinutes']){
    const available=cases.filter(r=>r.covered===r.expected && Number.isFinite(r[metric]));
    const value=available.reduce((a,r)=>a===null?r[metric]:(metric==='minPu'?Math.min:Math.max)(a,r[metric]),null);
    worst[metric]={value,ties:available.filter(r=>r[metric]===value).sort((a,b)=>a.start-b.start||a.asset.localeCompare(b.asset,'en'))
      .map(r=>[r.asset,r.start])};
  }
  return {counts,complete,worst,status:summaryDecision(complete?cases:[...cases,{status:'unknown'}])};
}

export const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
export async function sweep(design,options={}, {signal,progress=()=>{}}={}) {
  const engine=networkStudy(design);
  const normal=engine.evaluate();
  const schedule=windows(design,options);
  const cases=[], excluded=schedule.filter(x=>x.exclude).length;
  let previous;
  for (const {asset,start,end,exclude} of schedule) {
    if(exclude) continue;
    if(previous!==asset || cases.length%32===0){
      if(asset!==previous) engine.clear();
      previous=asset;
      progress(cases.length,schedule.length-excluded);
      await yieldTask();
    }
    if(signal?.aborted) break;
    cases.push(engine.evaluate(asset,start,end,false));
  }
  const summary=sweepSummary(cases,schedule.length,excluded);
  const critical=summary.worst.critical.ties[0];
  const detail=critical ? engine.evaluate(critical[0],critical[1],critical[1]+(options.duration??8)) : null;
  progress(cases.length,schedule.length-excluded);
  return {normal,cases,summary,detail,cancelled:!!summary.counts.unstarted};
}

export function pairCases(left,right) {
  const a=left.input.design,b=right.input.design;
  const pairs=[],unpaired=[];
  const key=(d,row)=>{
    const branch=d.model.branches.find(x=>x.id===row.asset);
    return [row.asset,branch?.kind,branch?.from,branch?.to,row.start,row.end].join(':');
  };
  const remaining=new Map(right.output.cases.map(row=>[key(b,row),row]));
  for(const l of left.output.cases){
    const k=key(a,l),r=remaining.get(k);
    if(!r) {unpaired.push(k);continue;}
    remaining.delete(k);
    const comparable=left.basisHash===right.basisHash && left.policyHash===right.policyHash &&
      [l,r].every(x=>x.covered===x.expected && x.status!=='unknown');
    pairs.push({key:k,comparable,delta:comparable?r.ens-l.ens:null});
  }
  unpaired.push(...remaining.keys());
  return {pairs,unpaired,complete:!unpaired.length && !!pairs.length && pairs.every(x=>x.comparable) &&
    left.output.summary.complete && right.output.summary.complete};
}
