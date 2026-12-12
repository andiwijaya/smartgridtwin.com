import {template,layer} from './proposal.mjs';
import {simulate} from './integrated.mjs';

export async function cases(){
  const data={};
  for(const code of ['A','B','C','D']){
    const d=await template(code);
    for(const asset of ['F1','T1'])for(const delay of d.links.length?[0,15,30]:[0]){
      d.event.asset=asset;
      d.links.forEach(l=>l.delay=delay*60);
      const r=simulate(d,d.event);
      const samples=[60300,61200,61200+60*delay,68400].map(t=>{
        const v=r.rows.find(a=>a.t===t);
        return [t,...['Kota','Pabrik'].map(bus=>v.loads.find(a=>a.bus===bus).served)];
      });
      data[code+'-'+asset+'-'+delay]=[r.ens,r.critical,r.status,...samples];
    }
  }
  const b=await template();
  for(const [load,x,pass] of [[0,168,true],[0,169,false],[3.3,3,true],[3.3,4,false]]){
    b.layers=[layer('load',load,'load'),layer('ev',x,'ev')];
    if((simulate(b).status==='pass')!==pass)throw Error('Batas charger berubah');
  }
  return data;
}
export function initHome(data){
  const $=id=>document.getElementById(id);
  const fmt=v=>Number(v).toLocaleString('id-ID',{maximumFractionDigits:3});
  const clock=t=>String(Math.floor(t/3600)).padStart(2,'0')+(document.documentElement.lang==='en'?':':'.')+String(t%3600/60).padStart(2,'0');
  function render(){
    const code=$('design-home').value,asset=$('outage-home').value,backup='CD'.includes(code);
    $('delay-home').disabled=!backup;
    const delay=backup?+$('delay-home').value:0,key=[code,asset,delay].join('-');
    const [ens,critical,status,...rows]=data[key];
    const state=+$('stage-home').value,[t,city,plant]=rows[state];
    const down=state===1||state===2;
    $('case-name').textContent='Diagram satu garis · '+code+' / '+clock(t)+' WIB';
    $('city-mw').textContent=fmt(city)+' MW';
    $('plant-mw').textContent=fmt(plant)+' MW';
    $('main-line').setAttribute('stroke-dasharray',down?'5 6':'none');
    $('city-link').style.visibility=backup?'visible':'hidden';
    $('s3').style.visibility=code==='D'?'visible':'hidden';
    $('tie-contact').setAttribute('d',down&&city?'M313 28H351':'M313 28l32-16');
    $('fault').style.visibility=down?'visible':'hidden';
    $('fault').setAttribute('transform','translate('+(asset==='T1'?120:213)+' 155)');
    $('case-reading').textContent=clock(t)+' WIB · '+(down?asset+' lepas':'Jaringan utuh')+' · Kota '+fmt(city)+' MW · Pabrik '+fmt(plant)+' MW';
    $('case-result').textContent='ENS '+fmt(ens)+' MWh · kritis '+fmt(critical)+' MWh · '+(status==='fail'?'Melanggar':status==='pass'?'Memenuhi':'Belum lengkap');
    $('case-hint').textContent=backup?'Alih pertama '+clock(rows[2][0])+' WIB · tunda '+delay+' menit':'Tanpa jalur kedua. Tunda tidak berlaku.';
    $('open-case').href='/workspace/usulan/#'+key;
  }
  $('case-controls').hidden=false;
  $('case-controls').onchange=render;
  window.addEventListener('pageshow',render);render();
  const links=[...document.querySelectorAll('main a[href]')].filter(a=>a.pathname!=='/');
  const extra=[['N-1 ENS pemulihan Kota','/workspace/usulan/#C'],['Kapasitas EV PLTS dan beban','/workspace/usulan/#gabungan'],['Validasi pengukuran','/workspace/usulan/#lab'],['Metode dan asumsi P4','/metodologi/#arunika-p4']];
  const catalog=extra.concat(links.map(a=>[a.textContent.trim(),a.href]));
  $('finder').hidden=false;
  $('query4').oninput=e=>{
    const query=e.target.value.trim().toLowerCase();
    const results=$('matches4');results.replaceChildren();
    if(!query)return;
    const hits=catalog.filter(([name])=>name.toLowerCase().includes(query)).slice(0,8);
    if(!hits.length)results.textContent='Tidak ada hasil. Coba N-1, EV atau validasi.';
    for(const [text,url] of hits){
      const a=document.createElement('a');a.href=url;a.textContent=text;results.append(a);
    }
  };
  $('query4').onkeydown=e=>{
    if(e.key==='ArrowDown'||e.key==='Enter')$('matches4').querySelector('a')?.focus();
    if(e.key==='Escape'){e.target.value='';$('matches4').replaceChildren()}
  };
}
