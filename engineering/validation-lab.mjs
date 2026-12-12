import {simulate} from './integrated.mjs';
import {checksum} from './study.mjs';
import {times} from './proposal.mjs';
import {yieldTask} from './sweep.mjs';
import {candidateGrid} from './capacity.mjs';

const total=a=>a.reduce((s,v)=>s+v,0);
const mean=a=>a.length?total(a)/a.length:null;
export function statistics(model,values){
  if(model.length!==values.length||!model.length)return null;
  const errors=values.map((v,i)=>v-model[i]);
  const avg=mean(values),sse=total(errors.map(x=>x*x)),sst=total(values.map(x=>(x-avg)**2));
  const absolute=errors.map(Math.abs),max=Math.max(...absolute);
  return {errors,bias:mean(errors),mae:mean(absolute),rmse:Math.sqrt(sse/errors.length),max,index:absolute.indexOf(max),
    r2:sst&&values.length>1?1-sse/sst:null};
}
const units={
  V:{kV:1,V:.001},I:{A:1,kA:1000},P:{MW:1,kW:.001},Q:{MVAr:1,kvar:.001},status:{state:1}
};
const head='timestamp,asset_id,metric,value,unit';
function modelAt(d,r,t,asset,metric){
  const row=r.rows.find(a=>a.t<=t&&a.end>t);
  if(!row?.valid)return null;
  if(metric==='status')return Number(row.asset!==asset);
  if(metric==='V')return Object.hasOwn(row.volts,asset)?row.volts[asset]*d.design.model.baseKV:null;
  const f=row.flows.find(b=>b.id===asset);
  return f?.[{I:'currentA',P:'mw',Q:'mvar'}[metric]]??null;
}
const stamp=(d,t)=>new Date(Date.parse(d.design.basis.start)+t*1000).toISOString().replace('.000','');
export function synthetic(d,r){
  const {model}=d.design;
  const line=model.branches.find(b=>b.from===model.source)?.id;
  const csv=[head],required=[];
  for(const metric of Object.keys(units)){
    const asset=metric==='V'?model.source:metric==='status'?d.event.asset:line;
    const seconds=times.map(i=>i*900);
    if(metric==='status')for(const t of [d.event.start,d.event.end])if(t<86400&&!seconds.includes(t))seconds.push(t);
    required.push({asset,metric,seconds});
    for(const t of seconds){
      const v=modelAt(d,r,t,asset,metric);
      if(v!==null)csv.push([stamp(d,t),asset,metric,v,Object.keys(units[metric])[0]].join(','));
    }
  }
  return {csv:csv.join('\n'),required,event:d.event,source:'Profil sintetis',origin:'synthetic',instrument:'SIM-01',resolution:.0001,
    uncertainty:.0001,tolerance:.01,clock:1,expires:'2099-01-01',requireField:false};
}
function epoch(s){
  const m=/^(\d{4}-\d\d-\d\dT\d\d:\d\d)(?::(\d\d)(?:\.000)?)?(Z|[+-]\d\d:\d\d)$/.exec(s);
  if(!m)throw Error('Waktu harus berzona');
  const zone=m[3],offset=zone==='Z'?0:(zone[0]==='+'?1:-1)*(+zone.slice(1,3)*60+ +zone.slice(4));
  const e=Date.parse(s);
  if(!Number.isFinite(e)||Math.abs(offset)>840||new Date(e+offset*60000).toISOString().slice(0,16)!==m[1])throw Error('Tanggal salah');
  return e;
}
export async function observe(d,r,s){
  const [h,...lines]=s.csv.trim().split(/\r?\n/);
  if(h!==head||lines.length>20000)throw Error('Periksa header dan batas 20.000 baris');
  const reasons=[],channels=new Map(),seen=new Set(),rejected=[];
  const basis=Date.parse(d.design.basis.start);
  function add(asset,metric,seconds=times.map(i=>i*900)){
    const key=asset+'|'+metric;
    if(!channels.has(key))channels.set(key,{asset,metric,unit:Object.keys(units[metric])[0],seconds,available:0,rejected:0,pairs:[]});
    return channels.get(key);
  }
  for(const a of s.required??[])add(a.asset,a.metric,a.seconds);
  const {model}=d.design;
  for(const [n,line] of lines.entries()){
    const [at,asset,name,raw,unit,...extra]=line.split(',');
    const metric=({voltage_ll:'V',voltage_rms:'V',voltage_ll_rms:'V',current_rms:'I'})[name]??name;
    let channel;
    try{
      if(!Object.hasOwn(units,metric)||!(metric==='V'?model.buses:model.branches).some(a=>a.id===asset))throw Error('Aset atau kanal salah');
      channel=add(asset,metric);channel.available++;
      const t=(epoch(at)-basis)/1000;
      if(t<0||t>=86400||(metric!=='status'&&t%900!==0))throw Error('Di luar grid waktu');
      if(extra.length||!Object.hasOwn(units[metric],unit))throw Error('Satuan atau kolom salah');
      const value=Number(raw)*units[metric][unit];
      if(!raw.trim()||!Number.isFinite(value)||(['V','I'].includes(metric)&&value<0)||(metric==='status'&&![0,1].includes(value)))throw Error('Nilai salah');
      const key=[asset,metric,t].join('|');
      if(seen.has(key))throw Error('Duplikat atau bukti bertentangan');
      seen.add(key);
      const sim=modelAt(d,r,t,asset,metric);
      if(sim===null)throw Error('Bus terisolasi atau tahap tidak terhitung');
      channel.pairs.push({t,sim,value,error:value-sim});
    }catch(e){if(channel)channel.rejected++;rejected.push({line:n+2,reason:e.message})}
  }
  if(!s.source?.trim()||!s.instrument?.trim())reasons.push('Sumber atau alat kosong');
  if(s.origin==='field'&&s.instrument.startsWith('SIM-'))reasons.push('Alat sintetis tidak memenuhi bukti lapangan');
  if(s.requireField&&s.origin!=='field')reasons.push('Observasi lapangan wajib');
  if(!['synthetic','field'].includes(s.origin)||!Number.isFinite(Date.parse(s.expires))||Date.parse(s.expires)+86400000<basis+86400000)reasons.push('Kalibrasi tidak berlaku');
  if(![s.resolution,s.tolerance,s.uncertainty,s.clock].every(x=>Number.isFinite(x)&&x>=0)||!s.tolerance||!s.resolution||
    s.resolution>s.tolerance||s.uncertainty>s.tolerance)reasons.push('Resolusi atau ketidakpastian melampaui toleransi');
  if(await checksum(s.event)!==await checksum(d.event))reasons.push('Kejadian berbeda');
  let failure=false;
  for(const c of channels.values()){
    const p=c.pairs.sort((a,b)=>a.t-b.t);
    const actual=new Set(p.map(a=>a.t));
    c.expected=c.seconds.length;c.paired=p.length;c.missing=c.seconds.filter(t=>!actual.has(t)).length;
    if(c.metric==='status'){
      c.matrix=[0,0,0,0];
      for(const a of p)c.matrix[a.sim*2+a.value]++;
      const changes=key=>p.filter((a,i)=>i&&p[i-1][key]!==a[key]);
      const measured=changes('value');
      c.transitions=changes('sim').map((a,i)=>({t:a.t,delay:measured[i]?.value===a.sim?measured[i].t-a.t:null,clock:s.clock}));
      c.fail=!!(c.matrix[1]+c.matrix[2]);
    }else{
      c.stats=statistics(p.map(a=>a.sim),p.map(a=>a.value));
      c.worst=p[c.stats?.index]?.t??null;
      c.fail=!!c.stats&&c.stats.max>s.tolerance;
    }
    failure||=c.fail;
  }
  const list=[...channels.values()];
  const invalid=reasons.length||!list.length||list.some(c=>c.missing)||rejected.length;
  return {status:failure?'fail':invalid?'unknown':'pass',reasons,rejected,channels:list,source:await checksum(s.csv),normalized:await checksum(list),metadata:s};
}

export function calibrated(d,parameter,factor){
  return {...structuredClone(d),fit:{parameter,factor}};
}
export function sample(d){
  const r=simulate(d);
  const asset=d.design.model.branches.find(b=>b.from===d.design.model.source).id;
  return times.map(i=>({t:i*900,asset,metric:'P',weight:1,value:modelAt(d,r,i*900,asset,'P')}));
}
export async function fit(d,points,{parameter='load',min=.9,max=1.1,step=.01,split=64,signal}={}){
  if(!['load','impedance'].includes(parameter)||!(min>0&&min<max&&max<=2)||!Number.isInteger(split)||split<2||split>94)throw Error('Pilih satu parameter dengan rentang valid');
  if(points.some(p=>!Number.isFinite(p.value)||!(p.weight>0)||p.t%900||!['P','Q','V','I'].includes(p.metric)))throw Error('Data fit tidak sah');
  function score(factor){
    const c=calibrated(d,parameter,factor),r=simulate(c);
    const terms=[[],[]];
    for(const p of points){
      const m=modelAt(c,r,p.t,p.asset,p.metric);
      if(!Number.isFinite(m))throw Error('Titik tidak dapat dipasangkan');
      terms[Number(p.t>=split*900)].push((m-p.value)**2*p.weight);
    }
    if(terms.some(a=>a.length<2))throw Error('Data fit atau validasi kurang');
    return {factor,train:Math.sqrt(mean(terms[0])),test:Math.sqrt(mean(terms[1]))};
  }
  const before=score(1),scores=[];
  for(const x of candidateGrid({min,max,step})){
    if(signal?.aborted)throw Error('Fit dibatalkan');
    scores.push(score(x));if(scores.length%4===0)await yieldTask();
  }
  const best=scores.reduce((a,b)=>a.train<b.train?a:b);
  if(scores.filter(s=>Math.abs(s.train-best.train)<1e-10).length!==1)throw Error('Tidak teridentifikasi');
  return {parameter,split,min,max,step,seed:null,method:'Enumerasi deterministik · RMSE berbobot',points,
    scores,before,...best,boundary:[min,max].includes(best.factor),worse:best.test>before.test+1e-10};
}
