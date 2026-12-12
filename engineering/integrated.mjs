import {radialNetwork,solveRadial} from './radial.mjs';
import {candidateGrid,schedule,capacitySummary} from './capacity.mjs';
import {validate,identities} from './proposal.mjs';
import {yieldTask} from './sweep.mjs';

const byPriority=(a,b)=>a.priority-b.priority||a.id.localeCompare(b.id,'en');
const sum=(a,fn)=>a.reduce((n,x)=>n+fn(x),0);
const off=(s,t)=>s.off.some(([a,b])=>t>=a&&t<b);
const toFlow=({id,mw,mvar,currentA,loading,lossMw})=>({id,mw,mvar,currentA,loading,lossMw});
function compile(input){
  validate(input);
  const {model,basis}=structuredClone(input.design);
  if(input.fit){
    const {parameter,factor}=input.fit;
    if(!['load','impedance'].includes(parameter)||!(Number.isFinite(factor)&&factor>0&&factor<=2))throw Error('Parameter fit tidak sah');
    if(parameter==='impedance')for(const b of model.branches){b.rOhm*=factor;b.xOhm*=factor}
    else for(const d of basis.demands)d.samples=d.samples.map(r=>r.map(v=>v*factor));
  }
  const bus=model.buses.map(x=>x.id);
  const profiles=new Map(basis.demands.map(d=>[d.id,d]));
  const demand=model.loads.map(l=>({...l,...profiles.get(l.id)}));
  const additions=input.layers.map(c=>{
    const result=schedule(input.design,c,c.x);
    if(c.pq)result.q=c.pq.map(v=>v[1]*c.x);
    return result;
  });
  const links=[...input.links].sort(byPriority).map(l=>({...l,network:radialNetwork({
    source:l.id,buses:[l.id,l.bus],baseKV:model.baseKV,baseMVA:model.baseMVA,branches:[
      {id:'tie:'+l.id,from:l.id,to:l.bus,rOhm:l.rOhm,xOhm:l.xOhm,ratingMVA:l.ratingMVA}
    ]})}));
  const trees=new Map();
  function tree(id){
    if(!trees.has(id))trees.set(id,radialNetwork({...model,buses:bus,branches:model.branches.map(b=>({...b,open:id===b.id}))}));
    return trees.get(id);
  }
  return {model,basis,demand,additions,links,tree};
}
function powerAt(bus,p,q,table){
  const v=table[bus]??={mw:0,mvar:0};
  v.mw+=p;v.mvar+=q;
}
function stage(input,ctx,event,t,end,stored){
  const {model,basis,demand,additions,links,tree}=ctx;
  const {minPu,maxPu,maxLoading}=basis.criteria;
  const {battery:b,policy}=input;
  const i=Math.floor(t/900),active=event&&t>=event.start&&t<event.end;
  const net=tree(active?event.asset:null);
  const on=bus=>net.reachable.has(bus);
  const loads=demand.map(d=>({id:d.id,bus:d.bus,critical:d.critical,p:d.samples[i][0]/1000,q:d.samples[i][1]/1000}));
  const solar=[];
  for(const a of additions){
    const item={id:a.id,bus:a.bus,critical:!!a.critical,p:a.mw[i],q:a.q[i]};
    if(a.mode==='pv')solar.push(item);else loads.push(item);
  }
  const nodes=Object.create(null);
  for(const a of loads){
    a.served=on(a.bus)?a.p:0;
    a.source=on(a.bus)?model.source:null;
    if(a.source)powerAt(a.bus,a.p,a.q,nodes);
  }
  let charge=0,discharge=0;
  if(b.enabled&&on(b.bus)&&b.chargeMW>0&&stored<b.mwh-1e-10){
    charge=b.chargeMW;
    end=Math.min(end,t+(b.mwh-stored)*3600/(charge*b.chargeEfficiency));
    powerAt(b.bus,charge,0,nodes);
  }
  const dispatch=k=>{
    const n=Object.assign(Object.create(null),structuredClone(nodes));
    for(const a of solar)if(on(a.bus))powerAt(a.bus,-a.p*k,-a.q*k,n);
    return solveRadial(net,n,{sourcePu:model.sourcePu});
  };
  let factor=1,main=dispatch(1);
  if(policy.curtail&&main.converged&&-main.supplyMw>policy.exportMW){
    let low=0,hi=1;
    for(let k=0;k<40;k++){
      const mid=(low+hi)/2,trial=dispatch(mid);
      if(trial.converged&&-trial.supplyMw<=policy.exportMW)low=mid;else hi=mid;
    }
    factor=low;main=dispatch(factor);
  }
  const invalid=reason=>({valid:false,reason,t,end,stored});
  if(!main.converged)return invalid('Aliran utama gagal konvergen');
  const flows=main.branches.map(toFlow),volts={...main.voltage};
  const supplies=[{id:model.source,p:main.supplyMw,q:main.supplyMvar}];
  const attempts=[];
  const sourceReady=(link)=>{
    if(!active||t<event.start+link.delay)return 'Menunggu';
    if(off(link,t))return 'Tidak tersedia';
    if(link.dependsOn){
      const ref=links.find(r=>r.id===link.dependsOn);
      if(ref?sourceReady(ref):!on(model.branches.find(r=>r.id===link.dependsOn).to))return 'Dependensi '+link.dependsOn;
    }
    return '';
  };
  const isolated=new Set();
  for(const l of links){
    if(on(l.bus))continue;
    let reason=sourceReady(l);
    if(isolated.has(l.bus))reason='Bus sudah disuplai';
    const group=loads.filter(a=>a.bus===l.bus&&(!l.criticalOnly||a.critical))
      .sort((a,b)=>Number(b.critical)-Number(a.critical)||a.id.localeCompare(b.id,'en'));
    if(!group.length)reason='Tidak ada kelompok yang sesuai';
    if(reason){attempts.push({id:l.id,reason});continue}
    let p=0,q=0;
    const trialLoads=group.map(a=>{
      const serve=Math.min(a.p,Math.max(0,l.limit-p));
      p+=serve;q+=a.p?a.q*serve/a.p:a.q;
      return serve;
    });
    const trial=solveRadial(l.network,{[l.bus]:{mw:p,mvar:q}});
    if(!trial.converged)return invalid('Cadangan gagal konvergen '+l.id);
    const mva=Math.hypot(l.priorMW+trial.supplyMw,l.priorMvar+trial.supplyMvar);
    const v=trial.voltage[l.bus],line=trial.branches[0];
    if(mva>l.sourceMVA)reason='Sumber melebihi MVA';
    else if(line.loading>maxLoading)reason='Penghubung melebihi rating';
    else if(v<minPu||v>maxPu)reason='Tegangan di luar batas';
    attempts.push({id:l.id,reason,mva,remaining:l.sourceMVA-mva,v,loading:line.loading});
    if(reason)continue;
    isolated.add(l.bus);
    group.forEach((a,k)=>{a.served=trialLoads[k];a.source=l.id});
    flows.push(toFlow(line));volts[l.bus]=v;
    supplies.push({id:l.id,p:trial.supplyMw,q:trial.supplyMvar,priorMW:l.priorMW,priorMvar:l.priorMvar,mva});
  }
  const floor=b.mwh*b.min/100;
  if(active&&b.enabled&&!on(b.bus)&&!isolated.has(b.bus)&&stored>floor+1e-9){
    let q=0;
    for(const a of loads.filter(a=>a.bus===b.bus&&a.critical&&a.p>0)){
      if(discharge+a.p>b.kw/1000||Math.hypot(discharge+a.p,q+a.q)>b.mva){
        attempts.push({id:'BESS',reason:'Batas daya atau MVA'});continue;
      }
      discharge+=a.p;q+=a.q;a.served=a.p;a.source='BESS';
    }
    if(discharge>0){
      volts[b.bus]=1;
      end=Math.min(end,t+(stored-floor)*b.efficiency*3600/discharge);
      supplies.push({id:'BESS',p:discharge,q});
    }
  }
  const hours=(end-t)/3600;
  stored+=hours*(charge*b.chargeEfficiency-discharge/b.efficiency);
  const available=sum(solar,a=>a.p),generated=sum(solar,a=>on(a.bus)?a.p*factor:0);
  const request=sum(loads,a=>a.p),served=sum(loads,a=>a.served),loss=sum(flows,a=>a.lossMw);
  const residual=sum(supplies,a=>a.p)+generated-served-charge-loss;
  if(Math.abs(residual)>1e-5||charge*discharge||end<=t)throw Error('Neraca energi tahap tidak sah');
  const issues=[];
  const violation=(asset,metric,value,limit,unit,lower=false)=>{
    if(lower?value<limit:value>limit)issues.push({asset,metric,value,limit,unit,margin:(limit-value)*(lower?-1:1)});
  };
  for(const f of flows)violation(f.id,'loading',f.loading,maxLoading,'%');
  for(const [id,v] of Object.entries(volts)){
    violation(id,'Vmin',v,minPu,'pu',true);violation(id,'Vmax',v,maxPu,'pu');
  }
  violation(model.source,'Ekspor',-main.supplyMw,policy.exportMW,'MW');
  const lost=loads.filter(a=>a.p>a.served+1e-10);
  const critical=sum(lost,a=>a.critical?a.p-a.served:0)*hours;
  return {valid:true,t,end,asset:active?event.asset:null,volts,flows,supplies,attempts,request,served,loads,loss,
    solar:solar.map(a=>({...a,used:on(a.bus)?a.p*factor:0,qUsed:on(a.bus)?a.q*factor:0})),
    available,generated,curtailed:available-generated,charge,discharge,stored,residual,issues,
    ens:sum(lost,a=>a.p-a.served)*hours,critical};
}

export function summarize(rows,input,ctx,event=null){
  const good=rows.filter(r=>r.valid);
  const covered=sum(good,r=>r.end-r.t);
  const full=Math.abs(covered-86400)<1e-6;
  const energy=key=>full?sum(good,r=>r[key]*(r.end-r.t)/3600):null;
  const partial=sum(good,r=>r.ens);
  const findings=new Map(),customers=new Map();
  function collect(issue,t,end){
    const key=issue.asset+'|'+issue.metric;
    if(!findings.has(key))findings.set(key,{...issue,first:t,worst:t,duration:0,longest:0,windows:[]});
    const f=findings.get(key);
    if(issue.margin<f.margin)Object.assign(f,issue,{worst:t});
    const last=f.windows.at(-1);
    if(last&&last[1]===t)last[1]=end;else f.windows.push([t,end]);
    f.longest=Math.max(f.longest,end-f.windows.at(-1)[0]);f.duration+=end-t;
  }
  let peak=null,minPu=null,maxPu=null;
  for(const r of good){
    for(const f of r.flows)if(!peak||f.loading>peak.loading)peak={...f,t:r.t};
    for(const v of Object.values(r.volts)){minPu=Math.min(minPu??v,v);maxPu=Math.max(maxPu??v,v)}
    for(const i of r.issues)if(!event||r.asset)collect(i,r.t,r.end);
    for(const a of r.loads){
      let c=customers.get(a.id);
      if(!c){c={id:a.id,critical:a.critical,requested:0,served:0,ens:0,firstLoss:null,restored:null,sustained:null,interruptions:0,seconds:0,down:false};customers.set(a.id,c)}
      const h=(r.end-r.t)/3600;
      c.requested+=a.p*h;c.served+=a.served*h;
      if(a.served+1e-10<a.p){
        if(!c.down)c.interruptions++;
        c.down=true;c.firstLoss??=r.t;c.sustained=null;c.seconds+=r.end-r.t;
        c.ens+=(a.p-a.served)*h;
        if(input.design.basis.criteria.maxEns===0)collect({asset:a.id,metric:'Layanan hilang',value:a.p-a.served,limit:0,unit:'MW',margin:a.served-a.p},r.t,r.end);
      }else if(c.down){c.restored??=r.t;c.sustained=r.t;c.down=false}
    }
  }
  const deficits=[];
  for(const a of ctx.additions)if(a.mode==='ev'){
    const served=customers.get(a.id)?.served??0;
    const shortage=Math.max(0,a.x*a.kWh/1000-served);
    deficits.push({id:a.id,served,shortage:full?shortage:null});
    if((full&&shortage>1e-9)||a.deficit>0){
      const v=full?shortage:a.deficit;
      collect({asset:a.id,metric:'Defisit EV',value:v,unit:'MWh',limit:0,margin:-v},a.to*3600,a.to*3600);
    }
  }
  const maxEns=input.design.basis.criteria.maxEns;
  if(partial>maxEns && maxEns>0)collect({asset:'Jaringan',metric:'ENS',value:partial,limit:maxEns,margin:maxEns-partial,unit:'MWh'},0,86400);
  const cut=energy('curtailed');
  if(cut!==null&&cut>input.policy.curtailMWh+1e-9)collect({asset:'PLTS',metric:'Pemangkasan',value:cut,limit:input.policy.curtailMWh,margin:input.policy.curtailMWh-cut,unit:'MWh'},0,86400);
  const empty=ctx.additions.some(a=>a.x>0&&!a.mw.some(v=>v>0))||
    (ctx.additions.some(a=>a.mode==='pv'&&a.x>0)&&energy('generated')===0);
  const status=findings.size?'fail':!full||empty||!peak?'unknown':'pass';
  return {status,covered,partial,empty,rows,findings:[...findings.values()],customers:[...customers.values()],deficits,
    ens:full?partial:null,critical:full?sum(good,r=>r.critical):null,peak,loading:peak?.loading??null,minPu,maxPu,
    available:energy('available'),generated:energy('generated'),curtailed:cut,loss:energy('loss'),delivered:energy('served')};
}

function timeline(input,event,ctx,reference){
  const times=Array.from({length:97},(_,i)=>i*900);
  if(event){
    times.push(event.start,event.end);
    for(const l of input.links)times.push(event.start+l.delay,...l.off.flat());
  }
  let t=0,stored=input.battery.initial*input.battery.mwh/100;
  const rows=[];
  for(const boundary of [...new Set(times)].sort((a,b)=>a-b)){
    if(boundary>86400)break;
    while(t<boundary){
      const ref=reference?.rows[Math.floor(t/900)];
      const reuse=ref&&ref.t===t&&ref.end===boundary&&(t<event.start||t>=event.end)&&
        (!input.battery.enabled||input.battery.chargeMW===0);
      const r=reuse?(input.battery.enabled?{...ref,stored}:ref):stage(input,ctx,event,t,boundary,stored);
      rows.push(r);t=r.end;stored=r.stored;
    }
  }
  // Evaluate network constraints within the outage window. The independent
  // normal study still covers every interval, including the pre-event peak.
  return summarize(rows,input,ctx,event);
}
export function simulate(input,event=null){
  return timeline(input,event,compile(event?{...input,event}:input));
}
const decision=checks=>checks.some(x=>x.status==='fail')?'fail':checks.every(x=>x.status==='pass')?'pass':'unknown';
export async function scan(input,{mode='window',signal,progress=()=>{}}={}){
  const ctx=compile(input);
  if(!['window','sweep'].includes(mode))throw Error('Lingkup N-1 tidak sah');
  const {start,end}=input.event,duration=end-start;
  const starts=mode==='window'?[start]:Array.from({length:Math.floor((86400-duration)/900)+1},(_,i)=>i*900);
  const expected=ctx.model.branches.length*starts.length;
  const normal=timeline(input,null,ctx),rows=[];
  outer:for(const {id:asset} of ctx.model.branches)for(const t of starts){
    if(rows.length%12===0){progress(rows.length,expected);await yieldTask()}
    if(signal?.aborted)break outer;
    const event={asset,start:t,end:t+duration};
    const {rows:detail,customers,...result}=timeline(input,event,ctx,normal);
    rows.push({...event,...result,restored:customers.map(({id,restored,sustained,interruptions})=>({id,restored,sustained,interruptions}))});
  }
  progress(rows.length,expected);
  const failed=rows.filter(r=>r.status==='fail').length,passed=rows.filter(r=>r.status==='pass').length;
  const complete=expected===failed+passed&&rows.every(r=>Math.abs(r.covered-86400)<1e-6);
  return {mode,rows,expected,passed,failed,complete,cancelled:rows.length!==expected,status:failed?'fail':complete?'pass':'unknown'};
}

export async function capacity(input,id,options,{signal,progress=()=>{}}={}){
  const d=structuredClone(input),a=d.layers.find(l=>l.id===id);
  const {scope='normal',combinations}=options;
  if(!['window','sweep','normal'].includes(scope)||!a)throw Error('Variabel atau cakupan salah');
  const grid=combinations??candidateGrid({...a,...options});
  if(!Array.isArray(grid)||grid.length<1||grid.length>501)throw Error('Perlu 1–501 kandidat');
  const rows=[];
  const cases=1+(scope==='normal'?0:d.design.model.branches.length*(scope==='sweep'?1+Math.floor((86400-d.event.end+d.event.start)/900):1));
  if(cases*grid.length>200000)throw Error('Maksimum 200.000 studi per pencarian');
  for(const item of grid){
    if(rows.length%4===0){progress(rows.length,grid.length);await yieldTask()}
    if(signal?.aborted)break;
    if(combinations){
      if(!Array.isArray(item)||item.length!==d.layers.length)throw Error('Tentukan semua lapisan');
      item.forEach((v,i)=>d.layers[i].x=v);
    }else a.x=item;
    const n=simulate(d);
    const s=scope==='normal'?null:await scan(d,{mode:scope,signal,progress:(i,m)=>progress(rows.length+i/m,grid.length)});
    if(signal?.aborted)break;
    const checks=s?[n,s]:[n];
    rows.push({x:a.x,combination:item,status:decision(checks),complete:n.covered===86400&&!n.empty&&(s?.complete??true),
      noExposure:n.empty,loading:n.loading,peak:n.peak,margin:n.loading==null?null:d.design.basis.criteria.maxLoading-n.loading,
      loss:n.loss,ens:n.ens,critical:n.critical,deficits:n.deficits,curtailed:n.curtailed,generated:n.generated,
      findings:n.findings,failed:s?.failed??0,worst:s?.rows.reduce((max,r)=>r.ens>max.ens?r:max,{ens:-1})??null});
  }
  progress(rows.length,grid.length);
  const summary=capacitySummary(rows,grid.length);
  return {...summary,scope,rows,id,options,project:'unknown',cancelled:rows.length!==grid.length,
    best:summary.complete&&!combinations?summary.best:null,...(combinations?{maximum:null,next:null,ranges:[],label:'Daftar eksplisit tanpa urutan kapasitas'}:{})};
}
export async function compare(a,b){
  const x=await identities(a),y=await identities(b);
  const differences=Object.keys(x).filter(k=>x[k]!==y[k]);
  for(const k of ['fit','evidence','scope'])if(JSON.stringify(a[k])!==JSON.stringify(b[k]))differences.push(k);
  const comparable=!differences.some(k=>['base','demand','policy','topology','fit','evidence','scope'].includes(k));
  const costDelta=comparable&&a.cost&&b.cost&&a.cost.year===b.cost.year&&a.cost.currency===b.cost.currency?b.cost.amount-a.cost.amount:null;
  return {comparable,differences,costDelta};
}
export function reliability({customers,groups,horizon=1}){
  if(horizon!==1||!Number.isInteger(customers)||customers<=0||!groups?.length)return null;
  let saifi=0,saidi=0,eens=0;
  const nonnegative=v=>Number.isFinite(v)&&v>=0;
  for(const {rate,cases} of groups){
    if(!nonnegative(rate)||!cases?.length||Math.abs(sum(cases,c=>c.weight)-1)>1e-9)return null;
    const starts=new Set();
    for(const {weight,interrupted,minutes,ens,start,ids} of cases){
      if(![weight,interrupted,minutes,ens].every(nonnegative)||!Number.isInteger(interrupted)||interrupted>customers||
        (ids&&(ids.length!==interrupted||new Set(ids).size!==ids.length))||starts.has(start))return null;
      starts.add(start);
      const frequency=weight*rate;
      saifi+=frequency*interrupted/customers;saidi+=frequency*minutes*interrupted/customers;eens+=frequency*ens;
    }
  }
  return {saifi,saidi,eens};
}
