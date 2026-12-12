import {display} from '../locales/display.mjs';
import {example,standby,networkStudy,clock,slots,validateDesign} from './restoration.mjs';
import {candidateGrid,capacityDefaults,profileCSV,search,effective} from './capacity.mjs';
import {designTable,planRun,planningCSV,verifyPlan} from './planning.mjs';
import {pairCases,windows} from './sweep.mjs';
import {arunikaBaseline} from './acceptance.mjs';
import {listProjects,openProject} from './project-storage.mjs';
import {decisions as decisionText} from './review-rules.mjs';
import {canonicalJson} from './study.mjs';
import {el,saveFile} from './engineering-ui.mjs';

const decisions=Object.fromEntries(Object.entries(decisionText).map(([id,name])=>[id,display(name)]));
const $=id=>document.getElementById(id);
const build=$('planning').dataset.build;
const num=id=>$(id).valueAsNumber;
const text=(id,v)=>$(id).textContent=display(v);
const fmt=value=>Number.isFinite(value)?value.toLocaleString('id-ID',{maximumFractionDigits:4}):'—';
const at=i=>i==null?'—':clock(i);
const say=v=>text('progress-status',v);
const models=new Map(),records=new Map();
let active,controller,profile=null,generation=0;
function changed(){
  generation++;
  if($('option-results').childElementCount)text('option-results','Perbandingan kedaluwarsa. Bandingkan lagi untuk memakai target baru.');
  $('paired').replaceChildren();
  if(active)text('identity','Input berubah · hasil historis '+active.sha256.slice(0,12)+'. Jalankan studi kembali.');
}
const option=(id,label)=>new Option(display(label),id);
const button=(label,fn)=>{
  const node=el('button',label);
  node.onclick=()=>safe(fn);
  return node;
};
async function safe(fn){
  try {await fn();} catch(e){say(display(e.message));$('progress-status').scrollIntoView({block:'center'});}
}
function table(headers,rows,label='Nilai studi') {
  const box=el('div',undefined,'table-wrap');
  box.tabIndex=0;
  box.setAttribute('role','region');
  box.setAttribute('aria-label',label);
  const t=el('table'),head=t.createTHead().insertRow();
  for(const h of headers) head.append(el('th',h));
  const body=t.createTBody();
  for(const values of rows){
    const row=body.insertRow();
    for(const v of values) row.insertCell().append(v??'—');
  }
  box.append(t);
  return box;
}
function ratio(a,b){return !Number.isFinite(a)||!Number.isFinite(b)||!a?'—':fmt((a-b)/a*100)+'%';}
function database(mode,key,value){
  return new Promise((resolve,reject)=>{
    const request=indexedDB.open('arunika-planning',1);
    request.onupgradeneeded=()=>request.result.createObjectStore('entries');
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result,tx=db.transaction('entries',mode);
      const store=tx.objectStore('entries');
      const result=mode==='readonly'?store.getAll():store.add(value,key);
      tx.oncomplete=()=>{db.close();resolve(result.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
function register(id,design,baseline) {
  models.set(id,{design,baseline});
  $('design').add(option(id,design.name));
}
function selectModel(id) {
  changed();
  const {design}=models.get(id);
  $('design').value=id;
  const {model,backup}=design;
  const b=backup??standby();
  const branches=model.branches.map(l=>l.id);
  for(const field of ['trip','dependency']){
    $(field).replaceChildren(...branches.map(k=>option(k,k)));
  }
  $('dependency').prepend(option('','Independen'));
  $('dependency').value=b.dependsOn;
  if(branches.includes('F1')) $('trip').value='F1';
  const buses=[...new Set(model.loads.map(l=>l.bus))];
  $('receiving').replaceChildren(...buses.map(k=>option(k,k)));
  $('bus').replaceChildren(...model.buses.map(l=>option(l.id,l.id)));
  if(buses.includes(b.bus)) $('receiving').value=b.bus;
  const factory = 'Pabrik';
  if(buses.includes(factory)) $('bus').value=factory;
  $('branch-settings').replaceChildren();
  for(const l of model.branches.filter(l=>['F1','T1'].includes(l.id))){
    for(const key of ['ratingMVA','rOhm','xOhm']){
      const label=el('label',l.id+' · '+({ratingMVA:'Rating MVA',rOhm:'R Ω',xOhm:'X Ω'})[key]);
      const field=el('input');
      field.type='number'; field.step='any'; field.value=l[key];field.id=l.id+'-'+key;
      label.append(field);$('branch-settings').append(label);
    }
  }
  $('backup').checked=!!backup;
  $('standby').hidden=!backup;
  $('critical-only').checked=b.criticalOnly;
  $('unavailable').value=slots.filter(i=>!b.available[i]).join(',');
  for(const key of ['sourceMVA','ratingMVA','rOhm','xOhm','delay','priorMW','priorMvar']) $(key).value=b[key];
  profile=null;
  $('extra-profile').value='';
  text('profile-status','Profil bawaan');
  text('basis',display(design.basis.provenance)+' · Awal '+design.basis.start+' · jam relatif terhadap awal profil · '+model.branches.length+' cabang.');
  estimates();
}
function draft(){
  const {design,baseline}=structuredClone(models.get($('design').value));
  for(const l of design.model.branches) for(const key of ['ratingMVA','rOhm','xOhm']) {
    if($(l.id+'-'+key)) l[key]=num(l.id+'-'+key);
  }
  design.backup=null;
  if($('backup').checked){
    const b=standby();
    for(const key of ['sourceMVA','ratingMVA','rOhm','xOhm','delay','priorMW','priorMvar']) b[key]=num(key);
    b.bus=$('receiving').value;
    b.criticalOnly=$('critical-only').checked;
    b.dependsOn=$('dependency').value;
    for(const v of $('unavailable').value.split(',').map(x=>x.trim()).filter(Boolean)){
      const [a,z=a]=v.replace('–','-').split('-').map(Number);
      if(!/^\d+([–-]\d+)?$/.test(v)||a<0||z>95||a>z) throw new Error('Indeks tidak tersedia harus 0–95.');
      b.available.fill(false,a,z+1);
    }
    design.backup=b;
  }
  return {design:validateDesign(design),baseline};
}
function timing(){
  return {start:num('start')*4,duration:num('duration')/15};
}
function settings(){
  const c=capacityDefaults($('mode').value);
  for(const key of ['from','to','min','max','step','pf','exportMW','curtailMWh','kWh','simultaneous']) c[key]=num(key);
  for(const key of ['curtail','managed','leading']) c[key]=$(key).checked;
  return effective({...c,...timing(),reactive:$('reactive').value,bus:$('bus').value,charger:Number($('charger').value),scope:$('scope-mode').value,profile});
}
function estimates(){
  const d=models.get($('design').value)?.design;
  if(!d) return;
  try{
    const count=windows(d,{...timing(),mode:'sweep'}).length;
    text('scope',d.model.branches.map(b=>b.id).join(', ')+' · '+count+' gangguan dalam profil 24 jam. TIE siaga diuji lewat ketersediaan sumber. Mulai terakhir '+at(96-timing().duration)+'. Tidak melintasi hari.');
    const c=settings(),grid=candidateGrid(c);
    text('estimate',grid.length+' kandidat · '+fmt(grid[0])+' sampai '+fmt(grid.at(-1))+' · '+(grid.length+(c.min>0?1:0))*(1+(c.scope==='normal'?0:c.scope==='window'?d.model.branches.length:count))+' evaluasi termasuk kondisi awal.');
  }catch(e){text('estimate',e.message);}
}
function comparison(){
  const rows=designTable(['A','B','C'].map(example),'F1',68,76);
  $('comparison').replaceChildren(table(['Desain','Normal · %','ENS · MWh','Kritis · MWh','Pulih','Gangguan'],
    rows.map(({name,normal,event})=>[button(name+' · '+({A:'Eksisting',B:'Penguatan',C:'Cadangan'})[name],()=>{
      selectModel(name);$('start').value=17;$('duration').value=120;estimates();preview();
    }),fmt(normal.loading),fmt(event.ens),fmt(event.critical),at(event.restored),decisions[event.status]])));
  const [{},{event:b},{event:c}]=rows;
  text('insight','C mengurangi ENS sebesar '+fmt(b.ens-c.ens)+' MWh ('+ratio(b.ens,c.ens)+') dan ENS kritis '+ratio(b.critical,c.critical)+'. Batas ENS nol masih dilanggar.');
}
function preview(){
  const {design}=draft(),{start,duration}=timing();
  const asset=$('trip').value;
  const r=networkStudy(design).evaluate(asset,start,start+duration);
  $('preview').replaceChildren(el('p',design.name+' · Lepas '+asset+' · '+at(start)+'–'+at(start+duration)+' · ENS '+fmt(r.ens)+' MWh · kritis '+fmt(r.critical)+' MWh'),diagram(r,design));
}
function diagram(r,design){
  const div=el('div',undefined,'diagram-p3');
  const timeline=el('div',undefined,'jump'),path=el('div'),description=el('p');
  function view(row,label){
    path.replaceChildren();
    const down=new Set();
    for(const line of design.model.branches) if(r.asset===line.id && row.i>=r.start && row.i<r.end)down.add(line.to);
    for(let i=0;i<design.model.branches.length;i++) for(const line of design.model.branches) if(down.has(line.from)) down.add(line.to);
    for(const line of design.model.branches){
      const open=down.has(line.to);
      path.append(el('span',line.from+' ─ '+line.id+(open?' × ':' → ')+line.to+(open?' · terputus':''),open?'off':'on'));
    }
    if(design.backup) path.append(el('span','S2 ─ TIE '+(row.transfer?'→ ':'○ ')+design.backup.bus+(row.transfer?' · pulih':' · terbuka'),row.transfer?'on':'off'));
    description.textContent=label+' · '+at(row.i)+' · '+(row.valid?'Layanan '+fmt(row.served)+' MW · '+(display(row.cause)||'ENS '+fmt(row.ens)+' MWh'):row.reason);
  }
  const states=[[r.before,'Sebelum'],[r.rows[0],'Awal'],[r.rows.find(row=>row.transfer),'Cadangan'],[r.after,'Sesudah']];
  for(const [row,label] of states) if(row) timeline.append(button(label,()=>view(row,label)));
  div.append(timeline,path,description);view(r.rows[0],'Awal');
  return div;
}
function detail(r,design,profile){
  const node=$('detail');
  if(!r){node.replaceChildren();return;}
  const head=el('h3',(r.asset?'Lepas '+r.asset:'Normal')+' · '+at(r.start)+'–'+at(r.end)+' · Jaringan '+decisions[r.status]);
  head.tabIndex=-1;
  const totals=el('p','ENS '+fmt(r.ens)+' MWh · kritis '+fmt(r.critical)+' MWh · '+r.covered+'/'+r.expected+' interval · '+(r.reason||'')+
    (r.partial?' Subtotal '+fmt(r.partial.ens)+' MWh':'')+' · '+Object.entries(r.perLoad??{}).map(([key,x])=>key+' '+fmt(x)+' MWh').join(' · '));
  const time=el('p','Pulih pertama '+at(r.restored)+' · berkelanjutan '+at(r.sustained)+' · dipulihkan '+fmt(r.recoveryMW)+' MW · defisit layanan '+r.lostMinutes+' menit · kritis '+r.criticalMinutes+' menit.');
  const electrical=el('p','Vmin '+fmt(r.minPu)+' p.u. di '+(r.minBus??'—')+' '+at(r.minTime)+' · Vmax '+fmt(r.maxPu)+' p.u. di '+(r.maxBus??'—')+' '+at(r.maxTime)+' · '+(r.branch??'—')+' '+fmt(r.loading)+'% '+at(r.peakTime));
  node.replaceChildren(head,totals,time,electrical,diagram(r,design));
  if(r.asset && design.backup){
    const without=networkStudy({...design,backup:null}).evaluate(r.asset,r.start,r.end);
    node.append(el('p','Penurunan terhadap desain sama tanpa cadangan · ENS '+ratio(without.ens,r.ens)+' · kritis '+ratio(without.critical,r.critical)));
  }
  node.append(table(['Jam','Kondisi','Diminta MW','Layanan MW','ENS MWh','Kritis MWh','Vmin pu','Maks %','Pulih MW','S2 MW','S2 MVAr','Sisa MVA','TIE A','TIE %','Kota / bus pu','Rugi MW','Tambahan MW','PV MW','Pangkas MW','Sumber MW','Aliran balik'],
    [r.before,...r.rows,r.after].filter(Boolean).map(x=>[at(x.i),x.reason||x.cause||(x.transfer?'Pulih':x.interrupted?.join(', ')||'Normal'),
      ...[x.request,x.served,x.ens,x.critical,x.minPu,x.loading,x.recovered,x.attempt?.sourceMW,x.attempt?.sourceMvar,x.attempt?.remaining,x.attempt?.currentA,
      x.attempt?.loading,x.attempt?.pu,x.loss,profile?.[x.i],x.used,x.curtailed,x.mainMW].map(fmt),x.reverse?.join(', ')]),'Interval dan hasil percobaan cadangan'));
  return head;
}

function matrix(record) {
  const node=$('matrix');node.replaceChildren();
  const {cases}=record.output;
  if(!cases?.length)return;
  const starts=[...new Set(cases.map(r=>r.start))];
  const assets=[...new Set(cases.map(r=>r.asset))];
  const lookup=new Map(cases.map(r=>[r.asset+':'+r.start,r]));
  const heat=table(['Aset',...starts.map(at)],assets.map(asset=>[asset,...starts.map(start=>{
    const r=lookup.get(asset+':'+start);
    if(!r) return '—';
    const cell=button(fmt(r.ens),()=>inspect(r));
    cell.className='heat '+r.status;
    cell.setAttribute('aria-label',asset+' '+at(start)+' · '+decisions[r.status]+' · '+fmt(r.ens)+' MWh');
    return cell;
  })]),'Matriks waktu mulai');
  node.append(el('h3','ENS per gangguan · MWh'),heat);
}
function inspect(row){
  const {design,options}=active.input;
  if(active.input.kind==='capacity'){
    const data=[active.output.witness,active.output.following].find(t=>t?.row.x===row.x);
    if(data)detail(data.detail,design,data.profile).focus();
    else safe(async()=>{
      const record=active;
      const trial=await search(design,{...options,min:row.x,max:row.x});
      const d=trial.witness??trial.following;
      if(active===record)detail(d.detail,design,d.profile).focus();
    });
  } else detail(networkStudy(design).evaluate(row.asset,row.start,row.end),design).focus();
}
function results(){
  const {output}=active;
  const filter=$('filter').value,asset=$('asset-filter').value;
  const data=(output.rows??output.cases).filter(r=>(!filter||r.status===filter)&&(!asset||r.asset===asset));
  const view=$('results');
  let page=0;
  const paint=()=>{
    const slice=data.slice(page,page+100);
    const body=output.rows?table(['Kandidat','Status','Syarat','Aset','Gangguan','Jam','Nilai','Batas','Margin','Vmin','Vmax','Maks %','Energi MWh','PV MWh','Dipangkas MWh','Defisit MWh','Rugi MWh'],
      slice.map(r=>[button(fmt(r.x),()=>inspect(r)),decisions[r.status],r.metric,r.asset,r.caseAsset??'—',at(r.at),
        ...[r.value,r.limit,r.margin,r.minPu,r.maxPu,r.loading,r.energyMWh,r.generated,r.curtailed,r.deficit,r.lossMWh].map(fmt)])):
      table(['Kasus','Mulai','Status','Cakupan','ENS MWh','Kritis MWh','Kritis menit','Vmin pu','Maks %','Pembatas','Pulih'],
        slice.map(r=>[button(r.asset+' · '+at(r.start),()=>inspect(r)),at(r.start),decisions[r.status],r.covered+'/'+r.expected,
          fmt(r.ens),fmt(r.critical),r.criticalMinutes,fmt(r.minPu),fmt(r.loading),r.violation?.values.join(' ')||r.reason||'—',at(r.restored)]));
    const nav=el('div',undefined,'actions');
    if(page)nav.append(button('Sebelumnya',()=>{page-=100;paint();}));
    nav.append(el('span',data.length+' hasil · halaman '+(1+page/100)));
    if(page+100<data.length)nav.append(button('Berikutnya',()=>{page+=100;paint();}));
    view.replaceChildren(nav,body);
  };
  paint();
}
function show(record,snapshot=false){
  active=record;
  const {input,output,acceptance}=record;
  const {design,options}=input;
  const state=output.summary;
  const info=$('specifics');info.replaceChildren();
  if(record.schema==='smartgridtwin-planning/1')info.append(el('p','Arsip P3 · periksa ulang target dan arah Q. Replay memakai aturan baru.'));
  $('hasil').hidden=false;
  text('result-heading',(snapshot?'Snapshot · ':'')+design.name+' · '+(output.rows?'Kapasitas '+options.mode:'Screening N-1'));
  text('identity',record.build+' · '+record.evaluatorVersion+' · '+record.createdAt+' · SHA-256 '+record.sha256.slice(0,14)+
    (record.replayOf?' · replay '+record.replayOf:''));
  text('decision',(output.cancelled?'Parsial · dibatalkan. ':'')+'Penerimaan proyek '+decisions[acceptance.status]+' · '+display(acceptance.reason));
  if(output.rows){
    const unit=options.mode==='ev'?'unit':'MW';
    text('summary',state.label+' · '+fmt(state.best)+' '+unit+' · langkah '+fmt(options.step)+' · '+output.rows.length+'/'+state.expected+
      ' kandidat · berikutnya '+fmt(state.next)+' · tanpa tambahan '+(decisions[output.base?.status]??'—')+
      ' · rentang lulus '+(state.ranges.map(pair=>pair.map(fmt).join('–')).join(', ')||'—')+
      ' · '+options.bus+' · '+options.scope+' · PF '+options.pf+' · '+options.from+'–'+options.to+' jam · '+(options.managed?'terkelola':'langsung'));
    const goal=output.target;
    info.append(el('p','Target '+fmt(options.max)+' '+unit+' · '+(goal?decisions[goal.status]:'belum diuji')+
      (goal?' · jaringan normal '+decisions[goal.electrical]+' · layanan '+decisions[goal.service]+' · defisit '+fmt(goal.deficit*1000)+' kWh · puncak tambahan '+fmt(goal.peakMW)+' MW · Q '+fmt(goal.peakQ)+' MVAr · '+goal.activeSlots+' interval · '+fmt(goal.energyMWh)+' MWh'+(goal.noExposure?' · Tanpa paparan efektif':''):'')));
    const best=output.witness??output.following;
    detail(best?.detail,design,best?.profile);
  } else {
    const x=state.counts,w=state.worst;
    text('summary','Normal '+decisions[output.normal.status]+' · N-1 '+decisions[state.status]+' · '+x.completed+'/'+x.planned+
      ' lengkap · dicoba '+x.attempted+' · parsial '+x.partial+' · gagal hitung '+x.failed+' · tersisa '+x.unstarted+' · dikecualikan '+x.excluded+
      ' · memenuhi '+x.pass+' · melanggar '+x.fail+' · belum dinilai '+x.unknown+' · '+(state.complete?'Maksimum':'Maksimum teramati sementara')+
      ' ENS '+fmt(w.ens.value)+' MWh · kritis '+fmt(w.critical.value)+' MWh. Loading lengkap pada '+output.cases.filter(r=>r.loadingCovered===r.expected).length+' kasus. '+Object.entries(options.excluded??{}).map(([k,v])=>k+' · '+v).join(', '));
    for(const [key,label] of Object.entries({ens:'ENS',critical:'Kritis',loading:'Loading',minPu:'Vmin',maxPu:'Vmax',criticalMinutes:'Menit kritis'})){
      const {ties,value}=w[key];
      if(!ties.length)continue;
      const [asset,start]=ties[0];
      info.append(button(label+' '+fmt(value)+' · '+asset+' '+at(start)+' · '+ties.length+' seri',()=>inspect(output.cases.find(r=>r.asset===asset&&r.start===start))));
    }
    detail(output.detail??output.normal,design);
  }
  $('filter').value='';
  $('asset-filter').replaceChildren(option('','Semua'),...[...new Set((output.rows??output.cases).map(x=>x.asset).filter(Boolean))].map(a=>option(a,a)));
  matrix(record);
  results();
  $('result-heading').focus();
}
function archive(){
  $('archive').replaceChildren(...[...records.values()].reverse().map(r=>{
    const node=el('div',undefined,'jump');
    node.append(button('Buka '+r.input.design.name+' · '+r.input.options.mode+' · '+r.sha256.slice(0,8),()=>show(r,true)),el('span',r.createdAt));
    if(r.output.cases)node.append(button('Bandingkan kasus',()=>{
      if(!active?.output.cases)throw new Error('Buka hasil screening pembanding dahulu.');
      const paired=pairCases(active,r);
      $('paired').replaceChildren(el('p',(paired.complete?'Cakupan setara':'Perbandingan agregat ditahan')+
        ' · '+paired.pairs.length+' pasangan · tanpa pasangan '+paired.unpaired.join(', ')),
        table(['Kasus','Δ ENS arsip − aktif (MWh)'],paired.pairs.map(p=>[p.key,p.comparable?fmt(p.delta):'Tidak setara'])));
    }));
    return node;
  }));
}
async function busy(fn){
  if(controller)return;
  controller=new AbortController();
  $('controls').disabled=true;
  $('progress').hidden=false;
  $('replay').disabled=true;
  const progress=(n,total)=>{
    $('meter').max=Math.max(total,1);$('meter').value=n;
    say('Menghitung '+n+' dari '+total+'…');
  };
  try {await fn({signal:controller.signal,progress});}
  finally {controller=null;$('controls').disabled=false;$('progress').hidden=true;$('replay').disabled=false;}
}
async function run(kind,mode,replay){
  return busy(async ctx=>{
    const current=generation;
    const data=replay?.input??draft();
    if(!replay){
      data.kind=kind;
      if(kind==='capacity')data.options=settings();
      else {
        const ids=$('exclude').value.split(',').map(s=>s.trim()).filter(Boolean);
        const excluded=Object.fromEntries(ids.map(id=>[id,$('why').value.trim()]));
        if(mode==='window')for(const b of data.design.model.branches) {
          if(b.id!==$('trip').value)excluded[b.id]='Di luar pilihan satu aset';
        }
        data.options={mode,...timing(),excluded};
      }
    }
    const record=await planRun(data,{...ctx,build,replayOf:replay?.id??null});
    await verifyPlan(record);
    if(generation!==current)return say('Input berubah. Hasil sebelumnya tidak mengganti studi aktif.');
    show(record);
    try{
      await database('readwrite',record.id,{record});
      records.set(record.id,record);archive();
      say(record.output.cancelled?'Studi parsial tersimpan.':'Studi tersimpan.');
    }catch(e){say('Belum tersimpan. Unduh JSON untuk memulihkan hasil. '+e.message);}
  });
}
async function saveDesign(design,baseline){
  const id=crypto.randomUUID();
  const saved={...design,name:'Revisi '+id.slice(0,8)+' · '+design.name.slice(-24)};
  await database('readwrite',id,{id,design:saved,baseline});
  register(id,saved,baseline); selectModel(id);preview();say('Salinan desain tersimpan.');
}
async function compareOptions(){
  const current=generation;
  const {design,baseline}=draft(),c=settings();
  const list = [{design:{...design,name:'Draf aktif'},baseline},...[...models.values()].filter(m=>canonicalJson(m.design.basis)===canonicalJson(design.basis))];
  await busy(async ctx=>{
    const options=[];
    for(const m of list){
      const output=await search(m.design,c,ctx);
      if(ctx.signal.aborted){say('Perbandingan dibatalkan.');return;}
      const last=output.target;
      if(!last || current!==generation)return say('Target belum dihitung untuk input aktif.');
      const ratings=['F1','T1'].map(id=>m.design.model.branches.find(l=>l.id===id));
      options.push({m,ratings,last,output});
    }
    $('option-results').replaceChildren(table(['Desain','F1 MVA · R/X','T1 MVA · R/X','Cadangan','Terbesar lulus','Target','Aset','Margin','Simpan'],
      options.map(({m,ratings,last,output})=>[m.design.name,...ratings.map(r=>r?r.ratingMVA+' · '+r.rOhm+'/'+r.xOhm:'—'),
        m.design.backup?'Ya':'Tidak',output.summary.complete?fmt(output.summary.best):'Sementara',decisions[last.status],
        last.asset,fmt(last.margin),button('Salin jaringan '+m.design.name,()=>saveDesign(m.design,m.baseline)),
        button('Simpan usulan lengkap '+m.design.name,async()=>{
          if(current!==generation)throw new Error('Target kedaluwarsa');
          const {saveProposal}=await import('./proposal.mjs');
          const entry=await saveProposal(m.design,m.baseline,c);
          location.href='/workspace/usulan/#'+entry.id;
        })])));
    for(const id of ['F1','T1']){
      const fixed=d=>canonicalJson({...d,name:'',model:{...d.model,branches:d.model.branches.map(l=>l.id===id?{...l,ratingMVA:0}:l)}});
      const eligible=options.filter(x=>x.last.status==='pass' && x.output.summary.complete && fixed(x.m.design)===fixed(design));
      const ratings=eligible.map(x=>x.m.design.model.branches.find(l=>l.id===id)?.ratingMVA).filter(Number.isFinite);
      $('option-results').append(el('p',id+' minimum pada target dan parameter lain sama · '+(ratings.length?fmt(Math.min(...ratings))+' MVA':'tidak ada opsi layak')));
    }
    $('option-results').querySelector('table thead tr').append(el('th','Usulan'));
    $('option-results').prepend(el('p','Target diuji '+fmt(c.max)+(c.mode==='ev'?' unit':' MW')+' · PF '+c.pf+' · Q '+(c.leading||c.reactive==='capacitive'?'−':'+')+' · margin loading dalam poin persentase.'));
    say('Perbandingan selesai.');
  });
}

function setMode(){
  const mode=$('mode').value;
  $('q-direction').hidden=mode==='pv';
  $('reactive').value='inductive';
  for(const id of ['leading','managed','curtail'])$(id).checked=false;
  profile=null;$('extra-profile').value='';text('profile-status','Profil bawaan');
  const defaults=capacityDefaults(mode);
  for(const k of ['from','to','pf','min','max','step','charger','kWh','simultaneous','exportMW','curtailMWh']) $(k).value=defaults[k];
  $('ev-settings').hidden=mode!=='ev';
  $('solar-settings').hidden=mode!=='pv';
  estimates();
}
async function init(){
  const baseline = await arunikaBaseline(example());
  for(const id of ['A','B','C']) models.set(id,{design:example(id),baseline});
  comparison();
  try{
    for(const p of await listProjects()){
      const project=await openProject(p.id);
      for(const r of project.revisions)register(r.id,{name:p.name.slice(0,45)+' · '+r.label.slice(0,45),model:r.model,basis:r.basis,backup:null},project.baselines?.at(-1)??null);
    }
    for(const entry of await database('readonly')){
      if(entry.record)records.set(entry.record.id,entry.record);
      else register(entry.id,entry.design,entry.baseline);
    }
    archive();
  }catch(e){say('Penyimpanan lokal belum tersedia. '+e.message);}
  const hash=location.hash.slice(1);
  selectModel(['A','B','C'].includes(hash)?hash:'C');
  setMode();
  preview();
  $('controls').disabled=false;
  window.addEventListener('hashchange',()=>{
    const id=location.hash.slice(1);
    if(['A','B','C'].includes(id)){selectModel(id);preview();}
  });
  $('design').onchange=()=>safe(()=>{selectModel($('design').value);preview();});
  $('backup').onchange=()=>{$('standby').hidden=!$('backup').checked;};
  $('mode').onchange=setMode;
  $('controls').oninput=()=>{
    changed();
    estimates();
    if(active)text('identity','Input berubah · hasil historis '+active.sha256.slice(0,12)+'. Jalankan studi kembali.');
  };
  $('controls').onchange=()=>safe(preview);
  $('cancel').onclick=()=>controller?.abort();
  $('search').onclick=()=>safe(()=>run('capacity'));
  $('scan').onclick=()=>safe(()=>run('sweep','sweep'));
  $('simulate').onclick=()=>safe(()=>run('sweep','window'));
  $('options').onclick=()=>safe(compareOptions);
  $('save-design').onclick=()=>safe(()=>{const {design,baseline}=draft();return saveDesign(design,baseline);});
  $('json').onclick=()=>saveFile(active.id+'.json',JSON.stringify(active),'application/json');
  $('csv').onclick=()=>saveFile(active.id+'.csv',planningCSV(active),'text/csv');
  $('replay').onclick=()=>safe(()=>run(null,null,active));
  $('filter').onchange=results;
  $('asset-filter').onchange=results;
  $('extra-profile').onchange=()=>safe(async()=>{
    const f=$('extra-profile').files[0];
    if(!f)return;
    const epoch=generation;
    if(f.size>100000)throw new Error('Batas profil 100 kB.');
    const imported=await f.text();
    if(epoch!==generation||$('extra-profile').files[0]!==f)return;
    profile=profileCSV(imported,draft().design.basis);changed();
    text('profile-status','96 faktor valid · '+f.name);
  });
  $('clear-profile').onclick=()=>{changed();profile=null;$('extra-profile').value='';text('profile-status','Profil bawaan');};
  $('read-package').onchange=()=>safe(async()=>{
    const f=$('read-package').files[0];
    if(!f)return;
    if(f.size>20000000)throw new Error('Batas paket 20 MB.');
    const parsed=await verifyPlan(JSON.parse(await f.text()));
    show(parsed,true);say('Snapshot terverifikasi. Replay membuat hasil baru.');
  });
  if(['kapasitas','sapuan','bukti','pemulihan'].includes(hash))$(hash).scrollIntoView();
}
await safe(init);
