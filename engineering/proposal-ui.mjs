import {display} from '../locales/display.mjs';
import {saveFile} from './engineering-ui.mjs';
import {template,layer,line,validate,ref,revision,readRevision,importProfile,allLocal,getLocal,putLocal,proposalSchema} from './proposal.mjs';
import {execute,update,action,readSnapshot,unpack,partition,schema} from './decision.mjs';
import {capacity,reliability,simulate} from './integrated.mjs';
import {candidateGrid} from './capacity.mjs';
import {observe,synthetic,sample,fit,calibrated} from './validation-lab.mjs';
import {time,esc,fmt,table,diagram,label,sections,reportHTML,reportCSV} from './decision-report.mjs';
const $=id=>document.getElementById(id);
const build=$('proposal').dataset.build;
const stages=['Ringkasan','Model & aset','Alternatif','Studi','Temuan','Validasi','Laporan'];
const hashExamples=['A','B','C','D','E','F','gabungan','lab','laporan'];
let d,rev,run,prior,origin,ctrl,stored=null,tab=0,selected=61200,mode='Contoh sintetis',dataset=null,caseView=null;
let config={id:'',min:0,max:180,step:1,scope:'normal',combinations:''};
const tell=s=>$('message').textContent=display(s);
const stringify=x=>esc(JSON.stringify(x,null,2));
const opts=(list,value)=>list.map(item=>{
  const [id,title]=Array.isArray(item)?item:[item,item];
  return '<option value="'+esc(id)+'" '+(id===value?'selected':'')+'>'+esc(display(title))+'</option>';
}).join('');
const button=(id,text)=>'<button type="button" id="'+id+'">'+esc(text)+'</button>';
const group=(title,body)=>'<section class="panel"><h2>'+esc(title)+'</h2>'+body+'</section>';
const row=body=>'<div class="actions">'+body+'</div>';
const grid=body=>'<div class="p4-grid">'+body+'</div>';
const link=(name,index)=>'<button data-tab="'+index+'">'+esc(name)+'</button>';
const choose=(id,name,items,v)=>'<label>'+esc(name)+'<select id="'+id+'">'+opts(items,v)+'</select></label>';
const field=(id,name,v,type='text')=>'<label>'+esc(name)+'<input id="'+id+'" type="'+type+'" step="any" value="'+esc(v)+'"></label>';
const pathValue=path=>path.split('.').reduce((a,k)=>a[k],d);
const edit=(path,name,items)=>{
  const v=pathValue(path),attr='id="v-'+path+'" data-edit="'+path+'"';
  return '<label>'+esc(name)+(items?'<select '+attr+'>'+opts(items,v)+'</select>':
    typeof v==='boolean'?'<input '+attr+' type="checkbox" '+(v?'checked':'')+'>':
    '<input '+attr+' type="'+(typeof v==='number'?'number':'text')+'" step="any" value="'+esc(Array.isArray(v)?JSON.stringify(v):v)+'">')+'</label>';
};
const form=(prefix,fields)=>grid(fields.map(([key,title,items])=>edit(prefix+'.'+key,title,items)).join(''));
const buses=()=>d.design.model.buses.map(x=>x.id).filter(x=>x!==d.design.model.source);
const assets=()=>d.design.model.branches.map(b=>b.id);
const stat=(title,text)=>'<div><dt>'+esc(title)+'</dt><dd>'+esc(text)+'</dd></div>';
function identity(){
  const b=d.design.basis;
  $('verdict').textContent=run?[d.code+' · '+d.event.asset+' '+time(d.event.start)+' WIB',
    'Proyek '+label(run.project.status),'Normal '+fmt(run.normal.loading)+'%','ENS '+fmt(run.event.ens)+' MWh',
    'Kritis '+fmt(run.event.critical)+' MWh'].join('  /  '):'Draf · belum dinilai';
  const start=new Date(b.start).toLocaleString('id-ID',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'});
  $('context').textContent=[mode,d.code,start+' WIB','Batas '+b.criteria.maxLoading+'% · ENS ≤ '+b.criteria.maxEns+' MWh',
    'Proyek '+(rev?.project.slice(0,8)??'contoh'),'Revisi '+(rev?.id.slice(0,8)??'draf'),
    'Run '+(run?.id.slice(0,8)??'belum ada'),stored&&stored===run?.sha256?'Hasil tersimpan':run?'Hasil di memori':'Jalankan untuk menilai'].join(' · ');
  for(const id of ['json','replay4','save-result'])$(id).disabled=!run;
}
const quoteStatus=(k)=>'<strong class="flag '+k+'">'+esc(label(k))+'</strong>';
function summary(){
  if(!run)return group('Draf belum dihitung','<p>Studi dan keputusan lama dilepas sejak perubahan terakhir.</p>'+button('run-now','Hitung normal dan gangguan'));
  const {normal:n,event:e,project:p}=run;
  return group('Penerimaan proyek · '+d.code,quoteStatus(p.status)+'<p>'+esc([...p.violations,...p.missing].map(display).join(' · '))+' · '+esc(display(p.field))+'</p>'+
    '<dl class="p4-kpi">'+stat('Loading normal',fmt(n.loading)+'%')+stat('Permintaan puncak',fmt(Math.max(...n.rows.filter(r=>r.valid).map(r=>r.request)))+' MW')+
    stat('ENS gangguan',fmt(e.ens)+' MWh')+stat('Termasuk kritis',fmt(e.critical)+' MWh')+'</dl>'+
    table('Keadaan|Status|Cakupan s|Vmin pu|Vmax pu|Rugi MWh|Surya MWh|Dipangkas MWh|Defisit EV MWh',[n,e].map((a,i)=>[
      i?d.event.asset:'Normal',label(a.status),a.covered,a.minPu,a.maxPu,a.loss,a.generated,a.curtailed,a.deficits.map(x=>fmt(x.shortage)).join(' + ')]))+
    '<p>ENS dan defisit EV dapat beririsan. Periksa keduanya secara terpisah.</p>'+
    table('Aset|Dari|Ke|MVA|Puncak A|Puncak %|Sisa pp',d.design.model.branches.map(b=>{
      const flows=n.rows.flatMap(v=>v.flows??[]).filter(f=>f.id===b.id);
      const peak=flows.sort((x,y)=>y.loading-x.loading)[0];
      return [b.id,b.from,b.to,b.ratingMVA,peak?.currentA,peak?.loading,peak?d.design.basis.criteria.maxLoading-peak.loading:null];
    }))+
    row(link('Sunting lapisan',1)+link('Uji semua aset',3)+link('Periksa '+run.findings.length+' temuan',4)))+timeline();
}
function timeline(){
  const e=caseView??run.event;
  const a=e.rows.find(x=>x.t<=selected&&x.end>selected)??e.rows[0];
  const choices=e.rows.map(r=>[String(r.t),time(r.t)+' · '+(r.asset??'Utuh')]);
  const body=row(choose('tick','Tahap WIB',choices,String(a.t))+button('prev-t','← Sebelumnya')+button('next-t','Berikut →')+link('Lihat bukti',6))+
    diagram(a)+(a.valid?
      table('Bus|Beban|P MW|Q MVAr|Terlayani MW|Sumber',a.loads.map(v=>[v.bus,v.id,v.p,v.q,v.served,v.source]))+
      table('Aset|P MW|Q MVAr|Arus A|Loading %|Rugi MW',a.flows.map(v=>[v.id,v.mw,v.mvar,v.currentA,v.loading,v.lossMw]),'Tidak ada jalur aktif')+
      table('Sumber|P MW|Q MVAr|Awal MW|Awal MVAr|MVA',a.supplies.map(v=>[v.id,v.p,v.q,v.priorMW,v.priorMvar,v.mva]))+
      table('Jalur|Keputusan|Sisa MVA|Tegangan pu|Loading %',a.attempts.map(v=>[v.id,v.reason||'Transfer',v.remaining,v.v,v.loading]),'Tanpa alih pasokan')+
      '<p>BESS '+fmt(a.stored)+' MWh · Isi '+fmt(a.charge)+' MW · Keluar '+fmt(a.discharge)+' MW · Residu '+fmt(a.residual,9)+' MW</p>':'<p>'+esc(display(a.reason))+'</p>')+
      table('Grup|ENS MWh|Putus|Pulih penuh|Bertahan|Interupsi|Durasi s',e.customers.map(v=>[v.id,v.ens,time(v.firstLoss),time(v.restored),time(v.sustained),v.interruptions,v.seconds]));
  return group('Diagram dan layanan · '+time(a.t)+'–'+time(a.end)+' WIB',body);
}
function editor(){
  const layers=d.layers.map((a,i)=>{
    const p='layers.'+i;
    const fields=[['bus','Bus',buses()],['x',a.mode==='ev'?'Jumlah EV':'Target MW'],['pf','Faktor daya'],['from','Mulai jam WIB'],['to','Akhir jam WIB']];
    if(a.mode==='pv')fields.push(['leading','Injeksi Q negatif']);
    else fields.push(['reactive','Arah Q',[['inductive','Induktif (+)'],['capacitive','Kapasitif (−)']]],['critical','Kritis']);
    if(a.mode==='ev')fields.push(['charger','Pengisi kW',[7,22,50]],['kWh','kWh per EV'],['simultaneous','Simultanitas 0–1'],['managed','Jadwal terkelola']);
    return group(({load:'Beban',ev:'EV',pv:'PLTS'})[a.mode]+' · '+a.id,form(p,fields)+
      '<p>'+esc(a.source)+' · CSV mengganti jam aktif, kecuali batas sambung EV. P/Q CSV mengunci arah dan rasio daya.</p>'+
      row('<label>Profil 96 baris<input type="file" data-profile="'+i+'" accept=".csv"></label>'+button('reset-'+i,'Profil jam')+button('copy-'+i,'Duplikat')+button('delete-'+i,'Hapus')));
  }).join('');
  return group('Lapisan permintaan dan pembangkitan',row(button('new-load','+ Beban')+button('new-ev','+ EV')+button('new-pv','+ PLTS')+link('Cari kapasitas',3))+
    '<p>CSV berzona dengan timestamp,factor atau timestamp,MW,MVAr atau timestamp,kW,kvar. P/Q dinormalisasi pada target aktif.</p>')+layers+
    group('Rating dan impedansi',d.design.model.branches.map((v,i)=>'<h3>'+esc(v.id+' · '+display(v.from)+' → '+display(v.to))+'</h3>'+form('design.model.branches.'+i,[['ratingMVA','Rating MVA'],['rOhm','R Ω'],['xOhm','X Ω']])).join(''))+
    group('Kebijakan PLTS',form('policy',[['exportMW','Ekspor maksimum MW'],['curtail','Pangkas di sumber'],['curtailMWh','Batas pemangkasan MWh']]))+
    row(button('run-now','Uji revisi')+link('Periksa sumber dan baterai',2));
}
function alternatives(){
  return group('Gangguan tunggal · detik sejak 00.00 WIB',form('event',[['asset','Aset lepas',assets()],['start','Mulai, s'],['end','Akhir eksklusif, s']])+
    '<p>Penghubung lokal hanya memasok bus tujuan terisolasi. Urutan prioritas menaik, kritis lebih dahulu. Gunakan rentang detik seperti [[63000,64800]] untuk waktu tidak tersedia.</p>'+button('new-line','+ Jalur cadangan'))+
    d.links.map((l,i)=>group(l.id+' → '+display(l.bus),form('links.'+i,[['bus','Bus',buses()],['limit','Maksimum layanan MW'],['sourceMVA','Sumber MVA'],['ratingMVA','TIE MVA'],['rOhm','R Ω'],['xOhm','X Ω'],['delay','Tunda detik'],['priorMW','Awal MW'],['priorMvar','Awal MVAr'],['priority','Prioritas'],['criticalOnly','Hanya kritis'],['dependsOn','Dependensi',[['','Independen'],...assets(),...d.links.filter(a=>a!==l).map(a=>a.id)]],['off','Rentang tak tersedia']])+button('remove-line-'+i,'Hapus jalur'))).join('')+
    group('BESS ekuivalen',form('battery',[['enabled','Aktif'],['bus','Bus',buses()],['kw','Daya kW'],['mva','MVA'],['mwh','Energi MWh'],['initial','SOC awal %'],['min','SOC minimum %'],['efficiency','Efisiensi pelepasan'],['chargeMW','Isi ulang MW'],['chargeEfficiency','Efisiensi isi']]))+
    group('Biaya opsional',d.cost?form('cost',[['amount','Investasi'],['currency','Mata uang'],['year','Tahun harga']])+button('no-cost','Hapus biaya'):button('cost','Tambah biaya'))+
    row(button('run-now','Hitung ulang')+link('Cakupan studi',3));
}
function study(){
  const s=run?.sweep,q=run?.search;
  if(!d.layers.some(a=>a.id===config.id))config.id=d.layers.at(-1)?.id??'';
  const choices=d.layers.map(a=>[a.id,a.mode+' · '+a.id]);
  return group('Uji usulan utuh',row(button('run-now','Normal + kejadian')+button('window','Periksa baseline N-1')+button('sweep','Sapuan semua waktu'))+
    '<p>'+assets().length+' aset × '+(1+Math.floor((86400-d.event.end+d.event.start)/900))+' waktu mulai. Pengujian baru selalu memakai draf aktif.</p>'+
    (s?'<p id="sweep-result">'+label(s.status)+' · '+s.rows.length+'/'+s.expected+' · '+s.passed+' memenuhi · '+s.failed+' gagal</p>'+
      table('Aset|Mulai WIB|Keputusan|Total MWh|Kritis MWh|Loading %',s.rows.map(v=>[v.asset,time(v.start),label(v.status),v.ens,v.critical,v.loading]))+
      row(choose('case4','Telusuri kasus',s.rows.map((v,i)=>[i,v.asset+' '+time(v.start)]))+button('inspect-case','Buka diagram')):''))+
    group('Kapasitas gabungan',!choices.length?link('Tambahkan lapisan dahulu',1):
      grid(choose('variable','Variabel bebas',choices,config.id)+field('min4','Minimum',config.min,'number')+field('max4','Maksimum',config.max,'number')+
        field('step4','Langkah',config.step,'number')+choose('scope4','Cakupan',[['normal','Normal'],['window','Normal dan N-1'],['sweep','Normal dan sapuan']],config.scope))+
      '<label>Daftar eksplisit opsional, satu nilai per lapisan sesuai urutan<input id="combinations" placeholder="[[3.3,3],[3.3,4]]" value="'+esc(config.combinations)+'"></label>'+
      row(button('search4','Hitung semua kandidat')+'<output id="estimate"></output>')+
      (q?'<p id="capacity4">'+esc(display(q.label))+' · '+fmt(q.best)+' · rentang '+esc(JSON.stringify(q.ranges))+' · '+q.rows.length+'/'+q.expected+'</p>'+
        row(choose('pick4','Pilih target',q.rows.map((v,i)=>[i,JSON.stringify(v.combination)+' · '+label(v.status)]))+button('apply4','Promosikan dan uji baseline'))+
        table('Target|Keputusan|Puncak %|Margin pp|Jam WIB|Pembatas|N-1 gagal',q.rows.map(v=>[JSON.stringify(v.combination),label(v.status),v.loading,v.margin,time(v.peak?.t),v.findings.map(f=>f.asset).join(', ')||v.peak?.id,v.failed])):''))+
    group('Perkiraan tahunan bersyarat','<label>Populasi, frekuensi per tahun dan kejadian berbobot<textarea id="annual" rows="4">'+stringify(run?.annual?.input??{})+'</textarea></label>'+
      row(button('annual-example','Isi contoh 100 pelanggan')+button('annual-calc','Hitung indikator'))+'<p id="annual-output">'+(run?.annual?.result?'SAIFI '+fmt(run.annual.result.saifi)+' · SAIDI '+fmt(run.annual.result.saidi)+' menit/pelanggan/tahun · EENS '+fmt(run.annual.result.eens)+' MWh/tahun':'Perlu populasi, bobot dan frekuensi sah')+'</p>');
}
let filter='',finding='';
function findings(){
  if(!run)return summary();
  const list=run.findings.filter(f=>[f.key,display(f.level),display(f.state),time(f.worst)].join(' ').toLowerCase().includes(filter.toLowerCase()));
  const f=list.find(x=>x.key===finding)??list[0];
  return group('Register tindakan · '+list.length,row(field('filter4','Aset, dampak, jam, skenario atau status',filter)+button('filter-go','Terapkan filter'))+
    table('Skenario|Aset|Syarat|Nilai|Batas|Unit|Margin|Awal|Terburuk|Total s|Terpanjang s|Status',list.map(a=>[a.scenario,a.asset,a.metric,a.value,a.limit,a.unit,a.margin,time(a.first),time(a.worst),a.duration,a.longest,a.state]))+
    (!f?'<p>Periksa cakupan dan kewajiban sebelum menarik kesimpulan.</p>':
      row(choose('finding4','Temuan aktif',list.map(x=>[x.key,x.key.split('|').map(display).join(' · ')]),f.key)+button('locate','Telusuri diagram'))+
      '<p>'+esc(display(f.cause)+' · '+display(f.level)+' · '+f.sourceRun)+' · '+esc(display(f.state))+'</p>'+
      grid(field('owner','Pemilik lokal',f.history.at(-1)?.owner??'')+field('due','Tenggat',f.history.at(-1)?.due??'','date')+field('action-note','Catatan tindakan',''))+
      button('act',({'Terbuka':'Tangani','Tinjau ulang':'Tangani kembali','Ditangani':'Minta uji ulang','Menunggu uji ulang':'Uji penutupan','Ditutup':'Sudah ditutup'})[f.state])+
      table('Waktu|Pemilik|Tindakan|Keputusan|Alasan',f.history.map(h=>[h.at,h.owner,h.note,h.state,h.reason]))));
}
function curve(c){
  if(!c.pairs.length)return '';
  const values=c.pairs.flatMap(p=>[p.sim,p.value]),lo=Math.min(...values),hi=Math.max(...values);
  const line=(k,color,dash)=>'<polyline fill="none" stroke="'+color+'" stroke-width="2" stroke-dasharray="'+dash+'" points="'+c.pairs.map(p=>(10+p.t/86400*580)+','+(107-(p[k]-lo)/(hi-lo||1)*96)).join(' ')+'"/>';
  return '<figure><figcaption>'+esc(c.asset+' / '+c.metric)+' · '+fmt(lo)+'–'+fmt(hi)+' '+esc(c.unit)+' · 00–24 WIB · Model utuh, ukur putus</figcaption><svg viewBox="0 0 600 120" role="img" aria-label="Kurva pengukuran dan simulasi">'+line('sim','#137569','none')+line('value','#ac4e26','6 3')+'</svg></figure>';
}
function validation(){
  if(!run)return summary();
  const l=run.lab;
  const m=dataset??l?.metadata??synthetic(d,run.event);
  return group('Validation Lab · '+d.event.asset,row(button('example-data','Buat data sintetis')+'<label>CSV observasi<input type="file" accept=".csv" id="observe-file"></label>')+
    '<p>timestamp,asset_id,metric,value,unit · P dan Q bertanda di ujung kirim, V antar-fase dan I RMS. Status sakelar 0/1, unit state. Toleransi memakai kV, A, MW atau MVAr.</p>'+
    '<label>Observasi berzona<textarea rows="4" id="csv4">'+esc(m.csv)+'</textarea></label>'+
    grid(field('instrument','Alat',m.instrument)+field('source4','Sumber',m.source)+field('expires','Kalibrasi sampai',m.expires,'date')+
      ['resolution','uncertainty','tolerance','clock'].map((k,i)=>field(k,['Resolusi','Ketidakpastian','Toleransi','Ketidakpastian waktu s'][i],m[k],'number')).join('')+
      choose('origin4','Asal',m.origin==='synthetic'?[['synthetic','Sintetis']]:[['synthetic','Sintetis'],['field','Lapangan · deklarasi lokal']],m.origin)+
      '<label>Wajib lapangan<input id="need-field" type="checkbox" '+(m.requireField?'checked':'')+'></label>')+button('validate4','Pasangkan dan nilai')+
      (!l?'':'<p id="lab-status">'+label(l.status)+' · '+esc(l.reasons.map(display).join(', '))+' · '+l.rejected.length+' ditolak</p>'+
        table('Aset|Kanal|Unit|Wajib|Ada|Valid|Tolak|Hilang|Bias|MAE|RMSE|Maks|Jam|R²',l.channels.map(c=>[c.asset,c.metric,c.unit,c.expected,c.available,c.paired,c.rejected,c.missing,c.stats?.bias,c.stats?.mae,c.stats?.rmse,c.stats?.max,time(c.worst),c.stats?.r2]))+
        table('Baris|Penolakan',l.rejected.map(v=>[v.line,v.reason]),'Tidak ada penolakan')+
        l.channels.map(c=>'<details><summary>'+esc(c.asset+' · '+c.metric)+'</summary>'+curve(c)+(c.matrix?'<p>Matriks 00/01/10/11 '+c.matrix.join(' / ')+'</p><pre>'+stringify(c.transitions)+'</pre>':'')+
          table('WIB|Model|Ukur|Residual',c.pairs.map(a=>[time(a.t),a.sim,a.value,a.error]))+'</details>').join('')))+
    group('Kalibrasi terbatas','<p>Fit univariat, 64 titik awal dan 32 uji akhir. Skor RMSE per kanal. Contoh memakai skala 1,05 pada profil normal sintetis. Impor data normal terpisah untuk menguji profil sendiri.</p>'+
      grid(choose('param','Parameter',[['load','Skala beban'],['impedance','Skala impedansi']])+field('low','Bawah',.9,'number')+field('high','Atas',1.1,'number')+field('increment','Langkah',.01,'number'))+
      row(button('fit4','Fit contoh sintetis')+button('fit-user','Fit kanal P CSV terhadap normal'))+
      (run.fit?'<p id="fit-score">Faktor '+fmt(run.fit.factor)+' · Uji '+fmt(run.fit.before.test)+' → '+fmt(run.fit.test)+(run.fit.worse?' · Memburuk':'')+(run.fit.boundary?' · Di batas':'')+'</p>'+
        table('Faktor|Fit|Uji',run.fit.scores.map(a=>[a.factor,a.train,a.test]))+button('use-fit','Buat draf hasil fit'):''));
}
function report(){
  if(!run)return summary();
  return group('Snapshot · '+run.id,row(button('html4','Laporan HTML')+button('csv-export','Ekspor CSV')+button('parts4','Paket per bagian'))+
    '<p>Untuk PDF, buka laporan HTML luring dan pilih Cetak. Impor semua bagian sekaligus sesuai urutan nama berkas.</p>'+sections(run));
}
function render(i=tab){
  tab=i;identity();
  $('tabs').innerHTML=stages.map((s,k)=>'<button aria-current="'+(k===i?'step':'false')+'" data-tab="'+k+'">'+s+'</button>').join('');
  $('content4').innerHTML=[summary,editor,alternatives,study,findings,validation,report][i]();
  if($('estimate'))estimate();
}
function invalidate(){
  prior=run??prior;caseView=null;run=null;mode='Draf belum disimpan';stored=null;identity();
  tell('Input berubah. Hitung ulang untuk menerbitkan hasil baru.');
}
function number(id){
  const value=Number($(id).value);
  if(!$(id).value.trim()||!Number.isFinite(value))throw Error('Periksa '+id);
  return value;
}
async function task(fn){
  if(ctrl)return;
  ctrl=new AbortController();
  const signal=ctrl.signal;
  const progress=(n,m)=>{$('progress4').max=m;$('progress4').value=n;tell(fmt(n)+' / '+m)};
  $('busy').hidden=false;$('progress4').removeAttribute('value');
  for(const el of [$('content4'),$('tabs'),$('proposal').querySelector('.panel')])el.inert=true;
  tell('Memeriksa…');
  try{await fn({signal,progress});if($('message').textContent==='Memeriksa…')tell('Siap.')}
  catch(e){tell('Belum selesai · '+display(e.message))}
  finally{
    ctrl=null;$('busy').hidden=true;
    for(const el of [$('content4'),$('tabs'),$('proposal').querySelector('.panel')])el.inert=false;
  }
}
function compute(payload,{progress,signal}){
  return new Promise((resolve,reject)=>{
    const worker=new Worker($('proposal').dataset.worker,{type:'module'});
    const abort=()=>worker.postMessage({abort:true});
    function done(error,result){
      signal?.removeEventListener('abort',abort);worker.terminate();
      if(error)reject(Error(error));else resolve(result);
    }
    worker.onerror=e=>done(e.message||'Worker tidak tersedia');
    worker.onmessage=({data})=>data.progress?progress?.(...data.progress):done(data.error,data.value);
    signal?.addEventListener('abort',abort,{once:true});
    if(signal?.aborted)abort();
    worker.postMessage(payload);
  });
}
async function calculate(kind='single',ctx={},replay=false){
  validate(d);
  const last=run??prior;
  const r=rev&&JSON.stringify(rev.input)===JSON.stringify(d)?rev:await revision(d,$('reason').value,rev);
  const options={build,mode:kind,previous:replay?null:last,replay:replay?last:null};
  const next=kind==='single'?await execute(r,{...options,...ctx}):await compute({revision:r,options},ctx);
  rev=r;run=next;origin=last;stored=null;caseView=null;prior=null;selected=d.event.start;
  if(replay&&last.search&&!ctx.signal?.aborted){
    const result=await capacity(d,last.search.id,last.search.options,ctx);
    run=await update(run,{search:result});
  }
  if(replay&&last.lab)run=await update(run,{lab:await observe(d,run.event,last.lab.metadata)});
  tell(run.sweep?.cancelled?'Sapuan dibatalkan · hasil parsial':replay?'Replay dengan ID baru':'Perhitungan selesai');
}
function estimate(){
  const id=$('variable').value,a=d.layers.find(x=>x.id===id);
  try{
    config={id,min:number('min4'),max:number('max4'),step:number('step4'),scope:$('scope4').value,combinations:$('combinations').value};
    const n=config.combinations?JSON.parse(config.combinations).length:candidateGrid({...a,...config}).length;
    const events=config.scope==='normal'?0:assets().length*(config.scope==='sweep'?1+Math.floor((86400-d.event.end+d.event.start)/900):1);
    if(!Number.isInteger(n)||n<1||n>501||n*(1+events)>200000)throw Error('Batas 501 kandidat dan 200.000 kasus');
    $('estimate').textContent=n+' kandidat · '+n*(events+1)+' studi';$('search4').disabled=false;
  }catch(e){$('estimate').textContent=display(e.message);$('search4').disabled=true}
}
async function refresh(){
  const items=await allLocal();
  $('local').innerHTML=opts([['','Pilih arsip'],...items.filter(x=>[proposalSchema,schema].includes(x.schema)).map(x=>[x.id,
    (x.schema===schema?'Hasil ':'Revisi ')+(x.input??x.revision.input).code+' · '+x.id.slice(0,8)+' · '+x.at.slice(0,16)])],'');
}
async function open(key,ctx){
  let active=0;
  config={id:'',min:0,max:180,step:1,scope:'normal',combinations:''};
  const example=/^([A-F])(?:-(F1|T1)-(0|15|30))?$/.exec(key);
  if(!example&&!hashExamples.includes(key)){
    const entry=/^[a-f\d-]{36}$/.test(key)&&await getLocal(key);
    if(!entry){await open('C',ctx);tell('Tautan tidak dikenal. Dibuka contoh C.');return}
    if(entry.schema===schema){
      run=await readSnapshot(entry);rev=run.revision;stored=run.sha256;mode='Arsip lokal';
    }else{
      rev=await readRevision(entry);run=null;stored=null;mode='Revisi tersimpan';
    }
    d=structuredClone(rev.input);origin=prior=dataset=caseView=null;
    if(!run)await calculate('single',ctx);
  }else{
    const code=example?.[1]??(key==='gabungan'?'B':'C');
    const data=await template(code);
    if(example?.[2]){
      data.event.asset=example[2];
      for(const l of data.links)l.delay=Number(example[3])*60;
    }
    if(key==='gabungan'){data.layers=[layer('load',3.3,'tambahan'),layer('ev',168,'ev')];active=3}
    run=prior=rev=origin=dataset=caseView=null;d=data;mode='Contoh sintetis';stored=null;
    $('preset').value=hashExamples.includes(key)?key:code;
    await calculate('single',ctx);
    if(key==='lab'||key==='laporan'){
      dataset=synthetic(d,run.event);run=await update(run,{lab:await observe(d,run.event,dataset)});
      active=key==='lab'?5:6;
    }
  }
  if(!example&&!hashExamples.includes(key))$('preset').selectedIndex=-1;
  selected=d.event.start;filter=finding='';render(active);
}
function navigate(key){
  history.pushState(null,'','#'+key);
  return task(ctx=>open(key,ctx));
}
async function saveRevision(){
  const entry=await revision(d,$('reason').value,rev);
  await putLocal(entry,entry.id);
  rev=entry;prior=run??prior;run=null;stored=null;mode='Revisi tersimpan';
  history.replaceState(null,'','#'+entry.id);await refresh();render();tell('Revisi tersimpan · jalankan kembali untuk hasil terikat');
}
async function saveResult(){
  if(!run)return;
  if(stored!==run.sha256)await putLocal(run,run.id,stored);
  stored=run.sha256;mode='Arsip lokal';history.replaceState(null,'','#'+run.id);
  await refresh();identity();tell('Hasil tersimpan');
}
function getDataset(){
  const m=dataset??run.lab?.metadata??synthetic(d,run.event);
  return {...m,csv:$('csv4').value,origin:$('origin4').value,instrument:$('instrument').value,source:$('source4').value,
    requireField:$('need-field').checked,tolerance:number('tolerance'),resolution:number('resolution'),uncertainty:number('uncertainty'),clock:number('clock'),expires:$('expires').value};
}
async function click(id,ctx){
  const [key,n]=id.split('-');
  if(id==='persist')return saveRevision();
  if(id==='save-result')return saveResult();
  if(id==='restore'){d=structuredClone(rev.input);invalidate();render();return}
  if(id==='replay4'||id==='run-now'||id==='window'||id==='sweep'){
    const kind=id==='replay4'?run.sweep?.mode??'single':id==='run-now'?'single':id;
    await calculate(kind,ctx,id==='replay4');render(kind==='single'?0:3);return;
  }
  if(['json','html4','csv-export','parts4'].includes(id)){
    if(!run)throw Error('Belum ada hasil aktif');
    const name='Arunika-'+run.id;
    if(id==='json')saveFile(name+'.json',JSON.stringify(run),'application/json');
    if(id==='html4')saveFile(name+'.html',reportHTML(run),'text/html');
    if(id==='csv-export')saveFile(name+'.csv',reportCSV(run),'text/csv');
    if(id==='parts4')for(const p of await partition(run))saveFile(name+'-'+String(p.index).padStart(3,'0')+'.json',JSON.stringify(p),'application/json');
    return;
  }
  if(tab===1||tab===2){
    if(id==='new-line')d.links.push(line('S-'+crypto.randomUUID().slice(0,6),buses()[0]));
    else if(key==='new')d.layers.push(layer(n,{load:3.3,ev:168,pv:1}[n]));
    else if(key==='delete')d.layers.splice(+n,1);
    else if(key==='reset')Object.assign(d.layers[n],{profile:null,pq:null,source:'Profil jam aktif'});
    else if(key==='copy')d.layers.push({...structuredClone(d.layers[n]),id:crypto.randomUUID()});
    else if(key==='remove')d.links.splice(+id.split('-')[2],1);
    else if(id==='cost')d.cost={amount:0,year:2026,currency:'IDR'};
    else if(id==='no-cost')d.cost=null;
    invalidate();render();return;
  }
  if(id==='search4'){
    estimate();if($('search4').disabled)throw Error('Periksa kisi');
    if(!run)await calculate('single',ctx);
    const {id:variable,combinations,...range}=config;
    if(combinations)range.combinations=JSON.parse(combinations);
    run=await update(run,{search:await compute({input:d,id:variable,range},ctx)});
    tell(run.search.cancelled?'Pencarian parsial':'Pencarian selesai · promosi memerlukan uji baseline');
  }
  if(id==='apply4'){
    const q=run.search,v=q.rows[+$('pick4').value];
    if(!q.complete||!v)throw Error('Pencarian belum lengkap');
    if(q.options.combinations)v.combination.forEach((x,i)=>d.layers[i].x=x);
    else d.layers.find(a=>a.id===q.id).x=v.x;
    invalidate();await calculate('window',ctx);
    run=await update(run,{search:q});
  }
  if(id==='inspect-case'||id==='locate'){
    const f=id==='locate'?run.findings.find(x=>x.key===$('finding4').value):null;
    const v=f?run.sweep?.rows.find(v=>v.asset+'@'+v.start===f.scenario):run.sweep.rows[+$('case4').value];
    caseView=v?simulate(d,v):f?.scenario==='normal'?run.normal:run.event;
    selected=f?.worst??v.start;render(0);return;
  }
  if(id==='next-t'||id==='prev-t'){
    const list=(caseView??run.event).rows;
    const pos=list.findIndex(x=>x.t<=selected&&selected<x.end);
    selected=list[Math.min(list.length-1,Math.max(0,pos+(key==='next'?1:-1)))].t;
  }
  if(id==='annual-example'){$('annual').value=JSON.stringify({customers:100,groups:[{rate:2,cases:[{weight:1,interrupted:20,minutes:30,ens:1}]}]});return}
  if(id==='annual-calc'){
    const input=JSON.parse($('annual').value);
    if(!run)await calculate('single',ctx);
    run=await update(run,{annual:{input,result:reliability(input)}});
  }
  if(id==='filter-go')filter=$('filter4').value;
  if(id==='act'){
    finding=$('finding4').value;
    run=await action(run,finding,{owner:$('owner').value,due:$('due').value,note:$('action-note').value},origin);
    tell(run.findings.find(x=>x.key===finding).history.at(-1).reason||'Tindakan tercatat di memori');
  }
  if(id==='example-data')dataset=synthetic(d,run.event);
  if(id==='validate4'){
    dataset=getDataset();
    run=await update(run,{lab:await observe(d,run.event,dataset)});
  }
  if(['fit4','fit-user'].includes(id)){
    const parameter=$('param').value;
    const points=id==='fit4'?sample(calibrated(d,parameter,1.05)):
      (await observe(d,run.normal,getDataset())).channels.filter(c=>c.metric==='P').flatMap(c=>c.pairs.map(p=>({...p,metric:c.metric,asset:c.asset,weight:1})));
    const result=await fit(d,points,{signal:ctx.signal,parameter,min:number('low'),max:number('high'),step:number('increment')});
    run=await update(run,{fit:{...result,source:id==='fit4'?'Profil sintetis':'CSV · kanal P'}});
  }
  if(id==='use-fit'){d=calibrated(d,run.fit.parameter,run.fit.factor);invalidate();render(1);return}
  render();
}
$('preset').innerHTML=opts(hashExamples.map(k=>[k,ref(k)?k+' · '+ref(k):k]),'C');
$('preset').onchange=e=>navigate(e.target.value);
$('local').onchange=e=>{if(e.target.value)navigate(e.target.value)};
$('stop4').onclick=()=>ctrl?.abort();
$('proposal').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b||b.id==='stop4')return;
  if(b.dataset.tab!=null){render(+b.dataset.tab);return}
  task(ctx=>click(b.id,ctx));
});
$('content4').addEventListener('input',e=>{
  const a=e.target;
  if(a.dataset.edit){
    invalidate();
    const keys=a.dataset.edit.split('.'),k=keys.pop();
    const obj=pathValue(keys.join('.'));
    if(k==='off'){try{obj[k]=JSON.parse(a.value)}catch{obj[k]=null;tell('Periksa rentang JSON')}}
    else obj[k]=a.type==='checkbox'?a.checked:typeof obj[k]==='number'?(a.value===''?NaN:Number(a.value)):a.value;
  }else if($('estimate')&&a.id!=='annual')estimate();
});
$('content4').addEventListener('change',e=>{
  const v=e.target;
  if(v.id==='tick'){selected=+v.value;render()}
  if(v.id==='finding4'){finding=v.value;render()}
  if(v.files?.length)task(async()=>{
    const f=v.files[0];if(f.size>5000000)throw Error('Batas CSV 5 MB');
    const raw=await f.text();
    if(v.id==='observe-file'){dataset={...synthetic(d,run.event),required:[],origin:'import',instrument:'',source:f.name,csv:raw};render();return}
    const i=+v.dataset.profile;
    d.layers[i]=importProfile(d.layers[i],d.design.basis,raw);invalidate();render();
  });
});
$('package').onchange=e=>task(async()=>{
  const files=[...e.target.files].sort((a,b)=>a.name.localeCompare(b.name));
  if(!files.length)return;
  if(files.reduce((n,f)=>n+f.size,0)>64000000)throw Error('Paket melebihi 64 MB');
  const data=await unpack(await Promise.all(files.map(async f=>JSON.parse(await f.text()))));
  run=data;rev=data.revision;d=structuredClone(rev.input);stored=null;prior=origin=caseView=dataset=null;selected=d.event.start;
  $('preset').selectedIndex=-1;$('local').value='';
  mode='Snapshot impor · '+run.build.slice(0,10);render(0);tell('Dibuka tanpa hitung ulang. Pilih Replay untuk run baru.');
});
window.addEventListener('hashchange',()=>task(ctx=>open(location.hash.slice(1)||'C',ctx)));
task(async ctx=>{await open(location.hash.slice(1)||'C',ctx);await refresh()});
