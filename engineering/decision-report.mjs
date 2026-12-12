import {display} from '../locales/display.mjs';
import {csvValue} from './study.mjs';
export const fmt=(x,p=5)=>Number.isFinite(x)?x.toLocaleString('id-ID',{maximumFractionDigits:p}):'—';
export const time=t=>t==null?'—':[Math.floor(t/3600),Math.floor(t/60)%60,Math.floor(t%60)].map(a=>('0'+a).slice(-2)).join(':');
export const label=k=>({pass:'PASS · Memenuhi',fail:'FAIL · Melanggar',unknown:'UNKNOWN · Belum lengkap'})[k]??'—';
export const esc=v=>String(v??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const val=v=>typeof v==='number'?fmt(v,6):esc(display(v));
export const table=(titles,rows,none='Belum tersedia pada run ini')=>!rows.length?'<p>'+esc(none)+'</p>':
 '<div class="table-wrap" tabindex="0"><table><thead><tr>'+titles.split('|').map(h=>'<th scope="col">'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
 rows.map(r=>'<tr>'+r.map(v=>'<td>'+val(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
export function diagram(r){
  if(!r?.valid)return '<p>Tahap belum terhitung</p>';
  return '<figure class="power-tree"><figcaption>'+time(r.t)+' WIB · '+esc(r.asset?r.asset+' lepas':'Normal')+'</figcaption>'+
    r.supplies.map(s=>'<div><b>'+esc(display(s.id))+' · '+fmt(s.p,3)+' MW</b> → '+r.loads.filter(a=>a.source===s.id).map(a=>esc(display(a.bus))+' '+fmt(a.served)+' MW').join(' + ')+'</div>').join('')+
    '<div>Tanpa layanan · '+(r.loads.filter(a=>a.p-a.served>1e-9).map(a=>esc(a.id)+' '+fmt(a.p-a.served)+' MW').join(' + ')||'Tidak ada')+'</div></figure>';
}
export function stages(result){
  return table('Awal WIB|Akhir|Lepas|Minta MW|Layanan MW|PV MW|Rugi MW|ENS MWh|BESS MWh',result.rows.map(r=>[
    time(r.t),time(r.end),r.valid?r.asset??'Utuh':display(r.reason),r.request,r.served,r.generated,r.loss,r.ens,r.stored]));
}
function dump(v){
  if(v==null||typeof v!=='object')return '<p>'+esc(v)+'</p>';
  if(Array.isArray(v)&&!v.length)return '';
  return table('Parameter|Nilai',Object.entries(v).map(([key,val])=>[display(key),val!==null&&typeof val==='object'?JSON.stringify(val):typeof val==='boolean'?display(String(val)):val]));
}
function compareReport(r,d){
  const c=r.comparison,z=r.fit;
  const comparisons=c?'<p>'+esc(c.comparable?'Kebutuhan setara':'Basis berbeda · delta ditahan')+' · '+esc(c.differences.join(', '))+'</p>'+
    table('Aset|Sebelum MVA|Sesudah MVA',c.ratings)+
    table('Metrik|Sebelum|Sesudah|Selisih',[['loading','Loading %'],['loss','Rugi MWh'],['ens','ENS MWh'],['critical','Kritis MWh'],['curtailed','Pemangkasan MWh']].map(([k,title])=>{
      const a=c.before[k],b=c.after[k];
      return [title,a,b,c.comparable&&Number.isFinite(a)&&Number.isFinite(b)?b-a:null];
    })):'<p>Belum ada alternatif berpasangan</p>';
  return comparisons+dump(d.cost??'Biaya belum diberikan')+(z?
    '<p>'+esc(z.method)+' · '+esc(z.source)+' · '+esc(z.parameter)+' × '+fmt(z.factor)+' · '+(z.worse?'Galat uji memburuk':'Periksa ketidakpastian')+'</p>'+
    table('Faktor|Galat fit|Galat uji',z.scores.map(a=>[a.factor,a.train,a.test])):'<p>Belum ada kalibrasi</p>');
}
export function sections(r){
  const {revision:rev,normal:n,event:e,sweep:s,search:q,lab:l,project:p}=r;
  const d=rev.input,b=d.design;
  const info=(...a)=>'<p>'+a.map(val).join(' · ')+'</p>';
  const views=e.rows.filter((v,i,rows)=>!i||i===rows.length-1||[d.event.start-900,d.event.start,d.event.end].includes(v.t)||
    JSON.stringify(v.loads?.map(a=>a.source))!==JSON.stringify(rows[i-1]?.loads?.map(a=>a.source)));
  const groups=[
    ['Keputusan studi',info('Penerimaan proyek',label(p.status),p.field)+info('Normal',label(n.status),'Gangguan',label(e.status),'ENS total / kritis',fmt(e.ens)+' / '+fmt(e.critical)+' MWh')+
      info([...p.violations,...p.missing].map(display).join(' · ')||'Semua kewajiban tersedia',r.findings.filter(f=>f.state!=='Ditutup').length+' temuan belum ditutup')],
    ['Basis desain dan syarat',info(b.name,rev.reason,new Date(b.basis.start).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB','96 × 15 menit',b.model.baseKV+' kV')+info(d.baseline?.id,d.baseline?.reason)+
      table('Syarat|Sumber|Batas|Bukti',d.baseline?.rules.map(v=>[v.id,v.source,v.limit,v.evidence])??[])+info('Vmin / Vmax (pu)',b.basis.criteria.minPu,b.basis.criteria.maxPu,'Loading (%)',b.basis.criteria.maxLoading,'ENS (MWh)',b.basis.criteria.maxEns)],
    ['Diagram pasokan',views.map(diagram).join('')],
    ['Register aset',table('Aset|Dari|Ke|MVA|R Ω|X Ω',b.model.branches.map(a=>[a.id,a.from,a.to,a.ratingMVA,a.rOhm,a.xOhm]))+
      table('Sumber|Bus|Tunda s|MVA|TIE MVA|Batas MW|Dependensi',d.links.map(a=>[a.id,a.bus,a.delay,a.sourceMVA,a.ratingMVA,a.limit,a.dependsOn||'Independen']),'Tanpa penghubung cadangan')+dump(d.battery.enabled?d.battery:'BESS tidak diaktifkan')],
    ['Permintaan dan pembangkitan',table('ID|Jenis|Bus|MW atau EV|PF|Jam WIB|Sumber',d.layers.map(a=>[a.id,a.mode,a.bus,a.x,a.pf,a.from+'–'+a.to,a.source]),'Profil dasar tanpa tambahan')+
      info('PV tersedia, terpakai, dipangkas (MWh)',n.available,n.generated,n.curtailed)+dump(d.policy)+stages(n)],
    ['Aliran dan pelanggaran',info('Loading maksimum (%)',n.loading,'Rugi (MWh)',n.loss)+
      table('Kasus|Aset|Metrik|Nilai|Batas|Unit|Margin|Terburuk|Detik',r.findings.map(f=>[f.scenario,f.asset,f.metric,f.value,f.limit,f.unit,f.margin,time(f.worst),f.duration]))],
    ['Kontingensi dan pemulihan',info(d.event.asset,time(d.event.start),time(d.event.end),e.covered+' s terhitung','Subtotal ENS (MWh)',e.partial)+
      table('Grup|Minta MWh|Terlayani MWh|ENS MWh|Putus|Pulih|Bertahan|Detik',e.customers.map(a=>[a.id,a.requested,a.served,a.ens,time(a.firstLoss),time(a.restored),time(a.sustained),a.seconds]))+
      stages(e)+info(s?s.rows.length+' / '+s.expected+' kasus':'Belum menjalankan sapuan')+
      table('Aset|Mulai WIB|ENS MWh|Kritis MWh|Status',s?.rows.map(v=>[v.asset,time(v.start),v.ens,v.critical,label(v.status)])??[])+dump(r.annual??'Indikator tahunan memerlukan frekuensi, bobot dan pelanggan')],
    ['Kapasitas dan target',q?info(q.id,q.label,q.best,'Target',q.options.max)+table('Target|Keputusan|Loading %|Margin pp|ENS MWh|Gagal N-1',q.rows.map(v=>[JSON.stringify(v.combination),label(v.status),v.loading,v.margin,v.ens,v.failed])):info('Belum dilakukan pencarian') ],
    ['Alternatif dan sensitivitas',compareReport(r,d)],
    ['Temuan dan uji ulang',table('Aset|Dampak|Sebab|Status|Run asal',r.findings.map(f=>[f.asset,f.level,f.cause,f.state,f.sourceRun]))+
      table('Kunci|Waktu|Pemilik|Tenggat|Tindakan|Keputusan',r.findings.flatMap(f=>f.history.map(h=>[f.key,h.at,h.owner,h.due,h.note,display(h.state)+' '+display(h.reason||'')])),'Belum ada tindakan lokal')],
    ['Validasi pengukuran',!l?info('Belum ada bukti pengukuran'):info(l.metadata.instrument,l.metadata.source,l.metadata.origin,label(l.status),l.source,l.normalized)+
       info('Resolusi',l.metadata.resolution,'Ketidakpastian',l.metadata.uncertainty,'Toleransi',l.metadata.tolerance,l.reasons.join(', '))+
       table('Aset|Kanal|Unit|Wajib|Pasangan|Hilang|Ditolak|MAE|RMSE',l.channels.map(c=>[c.asset,c.metric,c.unit,c.expected,c.paired,c.missing,c.rejected,c.stats?.mae,c.stats?.rmse]))+dump(l.rejected)],
    ['Rekomendasi dan risiko',info(p.status==='pass'?'Periksa sensitivitas dan validasi independen':'Periksa semua pembatas dan uji ulang pada permintaan yang sama')+
      info('Tanggung jawab sesuai catatan pemilik lokal. Model seimbang kuasi-statis. Perlu kajian proteksi, transien dan validasi lapangan tersendiri.')],
    ['Lampiran dan replay',info('Buka JSON lewat Workspace → Usulan → Buka paket, lalu pilih Replay. Hash memeriksa integritas konten.')+
      dump({id:r.id,at:r.at,sha256:r.sha256,build:r.build,solver:r.solverVersion,evaluator:r.evaluator,schema:r.schema,revision:rev.id,project:rev.project,
        parent:rev.parent,...rev.hashes,origin:rev.origin,replay:r.replay,diff:r.replayDiff})]
  ];
  return groups.map(([title,body],i)=>'<section><h2>'+(i+1)+'. '+title+'</h2>'+body+'</section>').join('');
}
export function reportHTML(r){
  return '<!doctype html><html lang="id"><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Arunika · '+esc(r.id)+'</title><style>'+
  'body{font:15px/1.45 system-ui;color:#143d32;max-width:1040px;margin:2em auto;padding:0 1em}h1,h2{break-after:avoid}h2{border-top:2px solid #468368;padding-top:.6em}pre,figure{padding:1em;background:#edf4ee;margin:1em 0;white-space:pre-wrap}*{overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;text-align:left;font-variant-numeric:tabular-nums;font-size:.89em}th,td{padding:.45em;border-bottom:1px solid #adc4b6}th{background:#e4efdf}tr,figure{break-inside:avoid}thead{display:table-header-group}.table-wrap{overflow:auto}@page{size:A4 landscape;margin:14mm;@bottom-left{content:"Arunika  /  Studi perencanaan";font-size:9pt;color:#2a5c4a}@bottom-right{content:counter(page) " / " counter(pages);font-size:9pt}}@media print{body{font-size:10pt;margin:0;padding:0}.table-wrap{overflow:visible}table{table-layout:fixed}tr{break-inside:avoid}table{font-size:9pt}th,td{padding:.32em}h2{margin:1em 0 .5em}p{margin:.55em 0}}</style>'+
  '<body><header>SmartGridTwin / Arunika · Snapshot historis · Studi perencanaan</header><h1>'+esc(r.revision.input.code)+' · '+label(r.project.status)+'</h1>'+sections(r)+'</body></html>';
}
export function reportCSV(r){
  const rows=[['run','sha256','case','start_s','end_s','asset','quantity','value','unit','decision']];
  function record(name,v,id,k,x,unit,status){
    rows.push([r.id,r.sha256,name,v.t,v.end,id,k,x??'',unit,status]);
  }
  for(const name of ['normal','event']){
    const data=r[name];
    for(const v of data.rows){
      const add=(id,k,x,u)=>record(name,v,id,k,x,u,data.status);
      if(!v.valid){add('-',v.reason,null,'');continue}
      for(const k of ['ens','critical','stored'])add('-',k,v[k],'MWh');
      for(const k of ['request','served','generated','curtailed','available','loss','charge','discharge'])add('-',k,v[k],'MW');
      for(const a of v.loads){add(a.id,'demand',a.p,'MW');add(a.id,'Q',a.q,'MVAr');add(a.id,'served',a.served,'MW')}
      for(const a of v.flows){add(a.id,'P',a.mw,'MW');add(a.id,'Q',a.mvar,'MVAr');add(a.id,'I',a.currentA,'A');add(a.id,'loading',a.loading,'%')}
      for(const a of v.supplies){add(a.id,'P',a.p,'MW');add(a.id,'Q',a.q,'MVAr')}
      for(const [id,x] of Object.entries(v.volts))add(id,'V',x,'pu');
    }
  }
  for(const f of r.findings){
    record(f.scenario,{t:f.first,end:f.worst},f.asset,f.metric,f.value,f.unit,display(f.state));
    for(const h of f.history)record('action',{},f.key,h.owner,h.note,h.at,display(h.state));
  }
  for(const c of r.lab?.channels??[])for(const v of c.pairs)for(const k of ['value','sim','error'])record('lab',v,c.asset,c.metric+' '+k,v[k],c.unit,r.lab.status);
  for(const v of r.sweep?.rows??[])record('sweep',{...v,t:v.start},v.asset,'ENS',v.ens,'MWh',v.status);
  for(const v of r.search?.rows??[])record('search',{},r.search.id,'x='+v.x,v.loading,'%',v.status);
  return rows.map(row=>row.map(v=>csvValue(v??'')).join(',')).join('\r\n');
}
