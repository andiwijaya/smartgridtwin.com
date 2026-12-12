import {networkStudy, range, slots} from './restoration.mjs';
import {timestamp} from './project-model.mjs';
import {windows, yieldTask} from './sweep.mjs';
import {summaryDecision} from './review-rules.mjs';

export function capacityDefaults(mode) {
  const grid={load:[6,0.1,9,21,0.95],pv:[40,1,10,14,1],ev:[180,1,17,21,1]};
  const [max,step,from,to,pf]=grid[mode];
  return {mode,bus:'Pabrik',min:0,max,step,from,to,pf,charger:22,kWh:88,simultaneous:1,managed:false,
    exportMW:1000,curtail:false,curtailMWh:0,scope:'normal',duration:8,start:68,profile:null};
}

export function profileCSV(text,basis){
  const lines=text.trim().split(/\r?\n/);
  if(lines.shift()!=='timestamp,factor'||lines.length!==96) throw new Error('Perlu timestamp,factor dan 96 interval.');
  const profile=[];
  for(const [n,line] of lines.entries()){
    const [time,value,...extra]=line.split(',');
    const i=(timestamp(time.replace(/\.000(?=Z|[+-])/,''))-Date.parse(basis.start))/900000;
    if(!Number.isInteger(i)||i<0||i>=96||profile[i]!==undefined||!value?.trim()||extra.length)
      throw new Error('Waktu atau kolom salah pada baris '+(n+2));
    profile[i]=range(Number(value),0,1,'Faktor baris '+(n+2));
  }
  return profile;
}

// Old snapshots describe a regular grid only. New studies also test the requested endpoint.
export function candidateGrid(c,legacy=false){
  const ev=c.mode==='ev';
  range(c.min,0,100000,'Minimum',ev);
  range(c.max,c.min,100000,'Maksimum',ev);
  range(c.step,0.000001,100000,'Langkah',ev);
  const scaled=[c.min,c.max,c.step].map(x=>Math.round(x*1e6));
  const [a,b,d]=scaled;
  if([c.min,c.max,c.step].some((x,i)=>scaled[i]/1e6!==x)) throw new Error('Maksimum enam desimal.');
  const count=Math.floor((b-a)/d)+1;
  const extra=!legacy && (b-a)%d!==0;
  if(count+Number(extra)>501) throw new Error('Maksimum 501 kandidat termasuk target. Perbesar langkah.');
  const grid=Array.from({length:count},(_,i)=>(a+i*d)/1e6);
  if(extra)grid.push(c.max);
  return grid;
}

export function effective(c){
  const defaults=capacityDefaults(c.mode),solar=c.mode==='pv',ev=c.mode==='ev';
  return {...c,leading:solar && !!c.leading,reactive:!solar && c.reactive==='capacitive'?'capacitive':'inductive',
    managed:ev && !!c.managed,curtail:solar && !!c.curtail,
    exportMW:solar?c.exportMW:defaults.exportMW,curtailMWh:solar && c.curtail?c.curtailMWh:0,
    charger:ev?c.charger:defaults.charger,kWh:ev?c.kWh:defaults.kWh,simultaneous:ev?c.simultaneous:1};
}

export function schedule(design,c,x) {
  c=effective(c);
  if(!['load','ev','pv'].includes(c.mode) || !design.model.buses.some(b=>b.id===c.bus)) throw new Error('Mode atau bus tidak tersedia.');
  range(c.from*4,0,95,'Jam mulai',true);
  range(c.to*4,c.from*4+1,96,'Jam akhir',true);
  range(c.pf,0.01,1,'Faktor daya');
  range(c.exportMW,0,1e6,'Batas ekspor');
  range(c.curtailMWh,0,1e6,'Batas pemangkasan');
  if(c.profile!==null && (!Array.isArray(c.profile)||c.profile.length!==96)) throw new Error('Profil harus 96 interval.');
  const factor=slots.map(i=>c.profile===null?Number(i>=c.from*4 && i<c.to*4):range(c.profile[i],0,1,'Faktor'));
  const qRatio=c.pf===1?0:Math.tan(Math.acos(c.pf))*(c.leading || c.reactive==='capacitive'?-1:1);
  const mw=factor.map(k=>k*x);
  let deficit=0;
  if(c.mode==='ev'){
    if(![7,22,50].includes(c.charger)) throw new Error('Pilih charger 7, 22 atau 50 kW.');
    range(c.kWh,0.01,1000,'Energi EV');
    range(c.simultaneous,0,1,'Simultanitas');
    mw.fill(0);
    let remaining=x*c.kWh;
    const load=slots.map(i=>design.basis.demands.reduce((s,d)=>s+d.samples[i][0],0));
    const order=c.managed?[...slots].sort((a,b)=>load[a]-load[b]||a-b):slots;
    for(const i of order) {
      if(i<c.from*4||i>=c.to*4) continue;
      const kw=Math.min(remaining*4,c.charger*x*c.simultaneous*factor[i]);
      mw[i]=kw/1000;
      remaining=Math.max(0,remaining-kw/4);
    }
    deficit=remaining<1e-8?0:remaining/1000;
  }
  return {...c,mw,qRatio,q:mw.map(p=>p*qRatio),deficit};
}

export function capacitySummary(rows,expected){
  const ranges=[];
  let previous;
  for(const row of rows){
    if(row.status==='pass'){
      if(previous?.status==='pass') ranges.at(-1)[1]=row.x;
      else ranges.push([row.x,row.x]);
    }
    previous=row;
  }
  const complete=rows.length===expected && rows.every(r=>r.status!=='unknown' && r.complete);
  const empty=rows.some(r=>r.noExposure)&&!rows.some(r=>r.x>0&&!r.noExposure);
  const best=empty?null:rows.findLast(r=>r.status==='pass');
  const next=rows[rows.indexOf(best)+1];
  const label=empty?'Tidak ada tambahan efektif · kapasitas belum dapat dinilai':!complete?'Sementara · cakupan belum lengkap':!best?'Tidak ada kandidat layak':
    !next?'Setidaknya sebesar batas atas teruji':best.x===0?'Hanya nol layak':'Maksimum pada kisi teruji';
  return {ranges:empty?[]:ranges,expected,complete,label,best:best?.x??null,maximum:complete && best && next?best.x:null,next:empty?null:next?.x??null};
}

export async function search(design,c,{signal,progress=()=>{}}={}){
  c=effective(c);
  const grid=candidateGrid(c);
  if(!['normal','window','sweep'].includes(c.scope)) throw new Error('Cakupan tidak sah.');
  const events=c.scope==='normal'?[]:windows(design,{mode:c.scope,start:c.start,duration:c.duration});
  const rows=[];
  let witness=null,following=null;
  for(const x of new Set([0,...grid])){
    progress(rows.length,grid.length);
    await yieldTask();
    if(signal?.aborted) break;
    const add=schedule(design,c,x);
    const engine=networkStudy(design,add);
    const normal=engine.evaluate();
    const checks=[normal];
    if(add.deficit>0 || (normal.curtailed??0)>c.curtailMWh){
      checks.push({status:'fail',violation:add.deficit>0?{at:c.to*4,values:['Defisit EV',c.bus,add.deficit,0]}:
        {at:null,values:['Pemangkasan',c.bus,normal.curtailed,c.curtailMWh]}});
    }
    let previous;
    for(const [n,event] of events.entries()){
      if(n%128===0){
        await yieldTask();
        if(signal?.aborted) break;
      }
      if(previous!==event.asset) engine.clear();
      previous=event.asset;
      const result=engine.evaluate(event.asset,event.start,event.end,false);
      if(add.mode==='pv' && result.curtailed!==null && normal.curtailed!==null){
        const outside=normal.rows.reduce((s,r)=>s+(r.i<event.start || r.i>=event.end?r.curtailed/4:0),0);
        if(outside+result.curtailed>c.curtailMWh && !result.violation){
          result.status='fail';
          result.violation={at:event.start,values:['Pemangkasan',c.bus,outside+result.curtailed,c.curtailMWh]};
        }
      }
      checks.push(result);
    }
    if(signal?.aborted) break;
    const exposure=add.mw.filter(p=>p>0);
    const noExposure=x>0 && (!exposure.length || (c.mode==='pv' && normal.generated===0));
    const service=c.mode==='ev' && add.deficit>0?'fail':noExposure?'unknown':'pass';
    const status=summaryDecision([...checks,{status:service}]);
    const limit=checks.find(v=>v.violation)??checks.find(v=>v.status==='unknown')??normal;
    const detail=limit.asset?engine.evaluate(limit.asset,limit.start,limit.end):normal;
    const guard=limit.violation?.values;
    const row={x,status,noExposure,service,electrical:normal.status,activeSlots:exposure.length,
      peakMW:Math.max(...add.mw),peakQ:add.qRatio*Math.max(...add.mw),complete:!noExposure&&checks.every(r=>r.status!=='unknown' && r.expected===r.covered),
      cases:1+events.length,loading:normal.loading,minPu:normal.minPu,maxPu:normal.maxPu,
      energyMWh:add.mw.reduce((s,v)=>s+v/4,0),deficit:add.deficit,generated:normal.generated,
      curtailed:normal.curtailed,lossMWh:normal.lossMWh,ens:detail.ens,critical:detail.critical,
      metric:guard?.[0]??'Loading',asset:guard?.[1]??detail.branch,caseAsset:limit.asset??null,start:limit.start??null,
      at:limit.violation?.at??detail.peakTime,value:guard?.[2]??detail.loading,limit:guard?.[3]??design.basis.criteria.maxLoading};
    row.margin=row.value===null?null:(row.limit-row.value)*(row.metric==='Vmin'?-1:1);
    if(x===0) rows.base=row;
    if(x<c.min) continue;
    rows.push(row);
    if(status==='pass') {witness={row,detail,profile:add.mw};following=null;}
    else if(!following) following={row,detail,profile:add.mw};
  }
  progress(rows.length,grid.length);
  const base=rows.base??null;
  delete rows.base;
  return {base,rows,witness,following,target:rows.find(r=>r.x===c.max)??null,summary:capacitySummary(rows,grid.length),cancelled:rows.length!==grid.length};
}
