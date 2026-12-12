import {radialNetwork, solveRadial} from './radial.mjs';
import {normalizeBasis, normalizeModel} from './project-model.mjs';
import {arunikaTemplate} from './arunika.mjs';

export const slots = Array.from({length:96},(_,i)=>i);
export const clock = i => String(Math.floor(i/4)).padStart(2,'0') + ':' + String(i%4*15).padStart(2,'0');
export const standby = () => ({bus:'Kota',sourceMVA:25,ratingMVA:25,rOhm:0.1,xOhm:0.2,delay:15,
  priorMW:0,priorMvar:0,dependsOn:'',available:slots.map(()=>true),criticalOnly:true});
export function example(name='C') {
  return {...arunikaTemplate(14,name==='A'?'existing':'upgraded'),name,backup:name==='C'?standby():null};
}
export function range(x,min,max,label,integer=false) {
  if (!Number.isFinite(x) || x<min || x>max || (integer && !Number.isInteger(x))) throw new RangeError(label+' di luar batas '+min+'–'+max+'.');
  return x;
}

export function validateDesign(raw) {
  const model=normalizeModel(raw.model);
  const basis=normalizeBasis(raw.basis,model);
  const b=raw.backup;
  if (b) {
    for(const key of ['ratingMVA','sourceMVA']) range(b[key],0.001,1e5,key);
    for(const key of ['rOhm','xOhm','priorMW']) range(b[key],0,1e5,key);
    range(b.priorMvar,-1e5,1e5,'Q awal');
    range(b.delay,0,1440,'Waktu tunggu',true);
    const ids=[...model.buses,...model.branches,...model.loads].map(x=>x.id);
    if(b.delay%15 || !model.loads.some(l=>l.bus===b.bus) || b.bus===model.source ||
      ids.includes('TIE') || ids.includes('S2') || typeof b.criticalOnly!=='boolean' ||
      !Array.isArray(b.available) || b.available.length!==96 || b.available.some(x=>typeof x!=='boolean') ||
      (b.dependsOn!=='' && !model.branches.some(l=>l.id===b.dependsOn))) {
      throw new RangeError('Periksa bus penerima, ID S2/TIE, dependensi, ketersediaan dan jeda kelipatan 15 menit.');
    }
  }
  return {model,basis,backup:b??null,name:raw.name};
}

// Independent island serving only the selected group at the receiving bus.
// TIE never joins two live sources. A separate load list prevents backfeeding.
export function networkStudy(raw, addition=null) {
  const {model,basis,backup:b}=validateDesign(raw);
  const {baseKV,baseMVA}=model;
  const {minPu,maxPu,maxLoading,maxEns}=basis.criteria;
  const buses=model.buses.map(x=>x.id);
  const profiles=Object.fromEntries(basis.demands.map(d=>[d.id,d]));
  const topology=new Map(), cache=new Map();
  const tie=b && radialNetwork({source:'S2',baseKV,baseMVA,buses:['S2',b.bus],branches:[
    {id:'TIE',from:'S2',to:b.bus,rOhm:b.rOhm,xOhm:b.xOhm,ratingMVA:b.ratingMVA}]});
  function active(asset) {
    if (!topology.has(asset)) {
      if(asset && !model.branches.some(line=>line.id===asset)) throw new RangeError('Aset gangguan tidak ada.');
      const branches=model.branches.map(line=>({...line,open:asset===line.id}));
      topology.set(asset,radialNetwork({...model,buses,branches}));
    }
    return topology.get(asset);
  }
  function solve(i,asset,ready) {
    const net=active(asset);
    const loads=model.loads.map(l=>{
      const d=profiles[l.id], [p,q]=d.samples[i];
      return {id:l.id,bus:l.bus,critical:d.critical,mw:p/1000,mvar:q/1000};
    });
    if (addition && addition.mode!=='pv') loads.push({id:'@extra',bus:addition.bus,critical:false,
      mw:addition.mw[i],mvar:addition.q[i]});
    const powers=Object.create(null);
    for (const l of loads) {
      l.connected=net.reachable.has(l.bus);
      if (!l.connected) continue;
      const p=powers[l.bus]??={mw:0,mvar:0};
      p.mw+=l.mw;
      p.mvar+=l.mvar;
    }
    const pv=addition?.mode==='pv' ? addition : null;
    const available=pv?.mw[i]??0;
    const generation=available && net.reachable.has(pv.bus)?available:0;
    function dispatch(mw) {
      const injection=mw ? {[pv.bus]:{mw:(powers[pv.bus]?.mw??0)-mw,mvar:(powers[pv.bus]?.mvar??0)-mw*pv.qRatio}} : {};
      return solveRadial(net,{...powers,...injection},{sourcePu:model.sourcePu});
    }
    let used=generation, main=dispatch(used);
    if (pv?.curtail && used && main.converged && main.supplyMw < -pv.exportMW) {
      let lo=0,hi=used;
      for(let k=0;k<36;k++){
        const mid=(hi+lo)/2, trial=dispatch(mid);
        if(!trial.converged || trial.supplyMw < -pv.exportMW) hi=mid;
        else lo=mid;
      }
      used=lo;
      main=dispatch(used);
    }
    if(!main.converged) return {i,valid:false,reason:'Aliran daya tidak konvergen'};
    let cause='',island=null,attempt=null;
    const group=loads.filter(l=>b && !l.connected && l.bus===b.bus && (!b.criticalOnly||l.critical));
    if(group.length) {
      if(!ready) cause='Menunggu cadangan';
      else if(!b.available[i]) cause='S2 tidak tersedia';
      else if(b.dependsOn && !net.reachable.has(model.branches.find(l=>l.id===b.dependsOn).to)) cause='S2 bergantung pada '+b.dependsOn;
      else {
        const mw=group.reduce((s,l)=>s+l.mw,0),mvar=group.reduce((s,l)=>s+l.mvar,0);
        const trial=solveRadial(tie,{[b.bus]:{mw,mvar}});
        if(!trial.converged) return {i,valid:false,reason:'Cadangan tidak konvergen'};
        const sourceMW=trial.supplyMw+b.priorMW,sourceMvar=trial.supplyMvar+b.priorMvar;
        const mva=Math.hypot(sourceMW,sourceMvar);
        const line=trial.branches[0],pu=trial.voltage[b.bus];
        attempt={sourceMW,sourceMvar,mva,remaining:b.sourceMVA-mva,pu,loading:line.loading,currentA:line.currentA,lossMW:trial.lossMw};
        if(mva>b.sourceMVA) cause='S2 melebihi kapasitas';
        else if(line.loading>maxLoading) cause='TIE melebihi rating';
        else if(pu<minPu || pu>maxPu) cause='Tegangan di luar batas';
        else {
          island=trial;
          for(const l of group) l.connected=true;
        }
      }
    }
    const lines=[...main.branches,...(island?.branches??[])];
    const volts=Object.entries({...main.voltage,...island?.voltage});
    const low=volts.reduce((x,y)=>x[1]<y[1]?x:y),high=volts.reduce((x,y)=>x[1]>y[1]?x:y);
    const peak=lines.reduce((x,y)=>!x||x.loading<y.loading?y:x,null);
    const violations=[];
    if(low[1]<minPu) violations.push(['Vmin',low[0],low[1],minPu]);
    if(high[1]>maxPu) violations.push(['Vmax',high[0],high[1],maxPu]);
    if(peak?.loading>maxLoading) violations.push(['Loading',peak.id,peak.loading,maxLoading]);
    if(pv && -main.supplyMw>pv.exportMW) violations.push(['Ekspor',model.source,-main.supplyMw,pv.exportMW]);
    const request=loads.reduce((s,l)=>s+l.mw,0);
    const lost=loads.filter(l=>!l.connected);
    const ens=lost.reduce((s,l)=>s+l.mw/4,0);
    const critical=lost.reduce((s,l)=>s+(l.critical?l.mw/4:0),0);
    const served=request-ens*4;
    const loss=main.lossMw+(island?.lossMw??0);
    const supply=main.supplyMw+(island?.supplyMw??0);
    if(Math.abs(supply+used-served-loss)>1e-5) throw new Error('Neraca daya di luar toleransi.');
    return {i,valid:true,request,served,ens,critical,supply,loss,available,used,curtailed:available-used,
      minPu:low[1],lowBus:low[0],maxPu:high[1],highBus:high[0],loading:peak?.loading??null,branch:peak?.id??null,
      mainMW:main.supplyMw,reverse:lines.filter(l=>l.mw<0).map(l=>l.id),
      recovered:island?group.reduce((s,l)=>s+l.mw,0):0,transfer:!!island,cause,attempt,violations,
      interrupted:lost.map(l=>l.id),loadENS:Object.fromEntries(loads.map(l=>[l.id,l.connected?0:l.mw/4]))};
  }

  function interval(i,asset,start) {
    const ready=!!b && i-start>=b.delay/15;
    const key=[asset,i,ready].join(':');
    if(!cache.has(key)) cache.set(key,solve(i,asset,ready));
    return cache.get(key);
  }
  function evaluate(asset=null,start=0,end=96,detail=true){
    range(start,0,95,'Mulai',true);
    range(end,start+1,96,'Akhir',true);
    const rows=[];
    for(let i=start;i<end;i++) rows.push(interval(i,asset,start));
    const valid=rows.filter(r=>r.valid);
    const complete=valid.length===rows.length;
    const sum=key=>valid.reduce((s,r)=>s+r[key],0);
    const extreme=(key,min=false)=>valid.reduce((best,r)=>Number.isFinite(r[key]) && (!best || (min?r[key]<best[key]:r[key]>best[key]))?r:best,null);
    const peak=extreme('loading'),low=extreme('minPu',true),high=extreme('maxPu');
    const ens=sum('ens'),critical=sum('critical');
    const first=valid.find(r=>r.violations.length);
    const lastOff=rows.findLastIndex(r=>!r.transfer);
    const violation=first?{at:first.i,values:first.violations[0]}:ens>maxEns?
      {at:valid.find(r=>r.ens>0).i,values:['ENS',asset??'Jaringan',ens,maxEns]}:null;
    const unavailable=!complete || valid.some(r=>r.loading===null);
    const status=violation?'fail':unavailable?'unknown':'pass';
    const partial=complete||!valid.length?null:{ens,critical};
    const out={asset,start,end,status,covered:valid.length,loadingCovered:valid.filter(r=>r.loading!==null).length,expected:rows.length,ens:complete?ens:null,
      critical:complete?critical:null,partial,violation,
      minPu:low?.minPu??null,minBus:low?.lowBus??null,minTime:low?.i??null,maxPu:high?.maxPu??null,maxBus:high?.highBus??null,maxTime:high?.i??null,
      loading:peak?.loading??null,branch:peak?.branch??null,peakTime:peak?.i??null,
      restored:valid.find(r=>r.transfer)?.i??null,sustained:rows[lastOff+1]?.i??null,
      lostMinutes:valid.filter(r=>r.ens>0).length*15,criticalMinutes:valid.filter(r=>r.critical>0).length*15,
      recoveryMW:extreme('recovered')?.recovered??null,lossMWh:complete?sum('loss')/4:null,
      generated:complete?sum('used')/4:null,curtailed:complete?sum('curtailed')/4:null,
      reason:rows.find(r=>!r.valid)?.reason || valid.find(r=>r.cause && r.cause!=='Menunggu cadangan')?.cause || ''};
    if(detail){
      out.rows=rows;
      out.perLoad=complete?Object.fromEntries(Object.keys(rows[0].loadENS).map(id=>[id,valid.reduce((s,r)=>s+r.loadENS[id],0)])):null;
      out.before=start>0?interval(start-1,null,0):null;
      out.after=end<96?interval(end,null,0):null;
    }
    return out;
  }
  return {evaluate,model,basis,clear:()=>cache.clear()};
}
