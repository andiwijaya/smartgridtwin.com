import {canonicalJson,checksum} from './study.mjs';
import {capacityDefaults,effective,schedule,candidateGrid,profileCSV} from './capacity.mjs';
import {timestamp} from './project-model.mjs';
import {example,validateDesign,range} from './restoration.mjs';
import {arunikaBaseline,checkVersions} from './acceptance.mjs';
import {assetId,shortLabel} from './project-model.mjs';

export const proposalSchema='arunika-proposal/1';
export const trialVersion='arunika-integrated/1.0.0';
export const ref=id=>({A:'Eksisting',B:'Penguatan F1',C:'Cadangan Kota',D:'Pemulihan sebagian',E:'Pemulihan penuh',F:'Penyimpanan Kota'})[id];
export const times=Array.from({length:96},(_,i)=>i);
export function importProfile(a,basis,raw){
  const text=raw.trim();
  if(text.startsWith('timestamp,factor'))return {...a,profile:profileCSV(text,basis),pq:null,source:'CSV faktor'};
  const [header,...data]=text.split(/\r?\n/);
  if(a.mode==='ev'||!['timestamp,MW,MVAr','timestamp,kW,kvar'].includes(header)||data.length!==96||!(a.x>0))
    throw Error('Perlu 96 baris timestamp,factor atau timestamp,MW,MVAr pada target positif');
  const divisor=a.x*(header.includes('kW')?1000:1),pq=[];
  for(const row of data){
    const [at,p,q,...extra]=row.split(',');
    const i=(timestamp(at.replace(/\.000(?=Z|[+-])/,''))-Date.parse(basis.start))/900000;
    if(!Number.isInteger(i)||i<0||i>=96||pq[i]||extra.length||!p?.trim()||!q?.trim())throw Error('Duplikasi atau data P/Q tidak sah');
    pq[i]=[range(Number(p)/divisor,0,1,'P per unit'),range(Number(q)/divisor,-100,100,'Q per unit')];
  }
  return {...a,profile:pq.map(r=>r[0]),pq,source:'CSV P/Q per '+a.x+' MW'};
}
export function layer(mode,x,id=crypto.randomUUID()){
  return {id,...capacityDefaults(mode),x,critical:false,source:'Profil jam aktif',reactive:'inductive'};
}
export async function template(code='B'){
  if(!['A','B','C','D','E','F'].includes(code))throw Error('Contoh tidak dikenal');
  const second=['D','E','F'].includes(code);
  const design=example(second?'C':code);
  design.name=code;
  const links=[];
  if(design.backup)links.push(fromBackup(design.backup));
  if(second)links.push({...line('S3','Pabrik'),limit:code==='D'?7:14});
  return {code,design,baseline:await arunikaBaseline(design),links,layers:[],battery:{enabled:code==='F',bus:'Kota',
    kw:20000,mva:25,mwh:10,initial:90,min:20,efficiency:.95,chargeMW:0,chargeEfficiency:.95},
    event:{asset:'F1',start:61200,end:68400},cost:null,policy:{exportMW:1000,curtail:false,curtailMWh:0}};
}
export function line(id,bus){
  return {id,bus,limit:1000,sourceMVA:20,ratingMVA:20,rOhm:.1,xOhm:.2,delay:900,priorMW:0,
    priorMvar:0,dependsOn:'',criticalOnly:false,priority:2,off:[]};
}
export function fromBackup(b){
  const {available,...spec}=b;
  return {...line('S2',b.bus),...spec,delay:b.delay*60,priority:1,off:times.filter(i=>!available[i]).map(i=>[i*900,i*900+900])};
}
export function fromPlanning(design,baseline,options){
  const c=effective(options);
  return {code:design.name,design,baseline,links:design.backup?[fromBackup(design.backup)]:[],
    layers:[{...c,x:c.max,id:crypto.randomUUID(),source:c.profile?'CSV P3':'Profil jam aktif',critical:false}],
    event:{asset:design.model.branches.find(r=>r.id==='F1')?.id??design.model.branches[0].id,start:c.start*900,end:(c.start+c.duration)*900},
    battery:{enabled:false,bus:design.model.loads[0].bus,kw:20000,mva:25,mwh:10,initial:90,min:20,efficiency:.95,chargeMW:0,chargeEfficiency:.95},
    policy:{exportMW:c.exportMW,curtail:c.curtail,curtailMWh:c.curtailMWh},cost:null};
}
const requireThat=(ok,reason)=>{if(!ok)throw new Error(reason)};
export function validate(input){
  const {design,layers,links,battery:b,event,policy}=input;
  const {model}=validateDesign(design);
  const ids=new Set([...model.buses,...model.loads,...model.branches].map(x=>x.id));
  const newId=id=>{assetId(id);requireThat(!ids.has(id),'ID ganda '+id);ids.add(id)};
  const bus=id=>requireThat(model.buses.some(v=>v.id===id)&&id!==model.source,'Periksa bus '+id);
  requireThat(layers.length<=40&&links.length<=12,'Maksimum 40 lapisan dan 12 jalur');
  for(const a of layers){
    newId(a.id);bus(a.bus);shortLabel(a.source);
    requireThat(['pv','ev','load'].includes(a.mode),'Jenis tidak sah');
    range(a.x,0,100000,'Target',a.mode==='ev');
    if(a.pq){
      requireThat(a.mode!=='ev'&&a.pq.length===96&&a.pq.every(([p,q],i)=>a.profile?.[i]===p&&Number.isFinite(q)&&Math.abs(q)<=100),'Periksa profil P/Q');
    }
    candidateGrid({...a,min:a.x,max:a.x});
    schedule(design,a,a.x);
  }
  const map=new Map(links.map(s=>[s.id,s]));
  for(const l of links){
    newId(l.id);bus(l.bus);
    requireThat(typeof l.criticalOnly==='boolean'&&typeof l.dependsOn==='string','Periksa aturan transfer');
    for(const k of ['limit','sourceMVA','ratingMVA'])range(l[k],.000001,1e5,k);
    for(const k of ['rOhm','xOhm','priorMW','priority'])range(l[k],0,1e5,k);
    range(l.priorMvar,-1e5,1e5,'Beban awal Q');range(l.delay,0,86400,'Tunda detik',true);
    requireThat(Array.isArray(l.off)&&l.off.length<=96,'Periksa ketersediaan');
    for(const [a,z] of l.off){range(a,0,86399,'Mulai',true);range(z,a+1,86400,'Akhir',true)}
    let dep=l.dependsOn;
    const seen=new Set([l.id]);
    while(dep){
      requireThat(!seen.has(dep),'Siklus dependensi '+dep);seen.add(dep);
      if(model.branches.some(e=>e.id===dep))break;
      requireThat(map.has(dep),'Dependensi tak dikenal '+dep);
      dep=map.get(dep).dependsOn;
    }
  }
  if(b.enabled){
    bus(b.bus);
    for(const k of ['kw','mva','mwh'])range(b[k],.001,1e6,k);
    range(b.initial,0,100,'SOC');range(b.min,0,b.initial,'SOC minimum');
    range(b.efficiency,.001,1,'Efisiensi');range(b.chargeEfficiency,.001,1,'Efisiensi isi');
    range(b.chargeMW,0,Math.min(b.kw/1000,b.mva),'Daya isi');
  }
  if(event){
    range(event.start,0,86399,'Awal',true);range(event.end,event.start+1,86400,'Akhir',true);
    requireThat(model.branches.some(x=>x.id===event.asset),'Gangguan tidak dikenal');
  }
  range(policy.exportMW,0,1e6,'Ekspor');range(policy.curtailMWh,0,1e6,'Pemangkasan');
  requireThat(typeof policy.curtail==='boolean'&&typeof b.enabled==='boolean','Mode operasi salah');
  if(input.cost){range(input.cost.amount,0,1e15,'Biaya');range(input.cost.year,1900,3000,'Tahun',true);requireThat(/^[A-Z]{3}$/.test(input.cost.currency),'Mata uang')}
  return input;
}

export async function identities(input){
  const {design,layers,baseline,policy,links,battery,event}=validate(input);
  const ordered=[...layers].sort((a,b)=>a.id.localeCompare(b.id,'en'));
  return {
    base:await checksum(design.basis),model:await checksum(design.model),
    demand:await checksum(ordered.map(({id,mode,bus,x,pf,reactive,from,to,charger,kWh,simultaneous,profile,critical,leading,pq})=>
      [id,mode,bus,x,pf,reactive,from,to,charger,kWh,simultaneous,profile,critical,leading??false,pq??null])),
    schedule:await checksum(ordered),supply:await checksum({links,battery}),policy:await checksum({policy,event,baseline}),
    topology:await checksum([design.model.loads,design.model.branches.map(v=>[v.id,v.kind,v.from,v.to])]),input:await checksum(input)
  };
}
export async function seal(data){
  const body=JSON.parse(JSON.stringify(data));
  return {...body,sha256:await checksum(body)};
}
export async function revision(input,reason,parent=null){
  const data=JSON.parse(JSON.stringify(input));
  const hashes=await identities(data);
  if(data.baseline)await checkVersions([data.baseline]);
  return seal({schema:proposalSchema,id:crypto.randomUUID(),project:parent?.project??crypto.randomUUID(),
    parent:parent?.id??null,origin:parent?.sha256??null,at:new Date().toISOString(),
    reason:shortLabel(reason),input:data,hashes});
}
export async function readRevision(record){
  const {sha256,...data}=record;
  assetId(data.id);assetId(data.project);
  if(data.parent)assetId(data.parent);
  if(data.input.baseline)await checkVersions([data.input.baseline]);
  requireThat(data.schema===proposalSchema&&sha256===await checksum(data)&&
    canonicalJson(data.hashes)===canonicalJson(await identities(data.input)),'Identitas atau hash revisi tidak cocok');
  return record;
}

// A separate store keeps rollback to the P1–3 databases non-destructive.
function transact(mode,fn){
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('arunika-proposals',1);
    req.onupgradeneeded=()=>req.result.createObjectStore('records');
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>{
      const db=req.result,tx=db.transaction('records',mode);
      const result=fn(tx.objectStore('records'),tx);
      tx.oncomplete=()=>{db.close();resolve(result.result)};
      tx.onabort=()=>{db.close();reject(tx.error??new Error('Konflik revisi. Muat ulang sebelum menyimpan.'))};
    };
  });
}
export const allLocal=()=>transact('readonly',s=>s.getAll());
export const getLocal=id=>transact('readonly',s=>s.get(id));
export function putLocal(value,key,expected){
  return transact('readwrite',(s,tx)=>{
    if(expected===undefined)return s.add(value,key);
    const req=s.get(key);
    req.onsuccess=()=>{if((req.result?.sha256??null)!==expected)tx.abort();else s.put(value,key)};
    return req;
  });
}
export async function saveProposal(design,baseline,c){
  const entry=await revision(fromPlanning(design,baseline,c),'Dari studi kapasitas');
  await putLocal(entry,entry.id);
  return entry;
}
