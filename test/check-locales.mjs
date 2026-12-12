import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from 'parse5';

const root=fileURLToPath(new URL('../dist/',import.meta.url));
const domain='https://smartgridtwin.com';
const live=process.argv.includes('--live');
const files=new Set((await readdir(root,{recursive:true})).map(f=>'/'+f.replaceAll('\\','/')));
const local=async path=>readFile(join(root,path));
const get=async path=>{
  if(!live)return local(file(path));
  let last;
  for(let i=0;i<3;i++){
    try{
      const response=await fetch(domain+path,{redirect:'manual',signal:AbortSignal.timeout(30000)});
      assert.equal(response.status,200,path+' HTTP '+response.status);
      return Buffer.from(await response.arrayBuffer());
    }catch(error){last=error}
  }
  throw last;
};
function file(path){return path==='/article'?'/article.html':path.endsWith('/')?path+'index.html':path}
function* entries(node){
  yield node;
  for(const child of node.childNodes??[])yield*entries(child);
}
const attr=(n,key)=>n.attrs?.find(a=>a.name===key)?.value;
const xml=(await get('/sitemap.xml')).toString();
assert.equal(xml,(await local('/sitemap.xml')).toString());
const paths=[...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map(([,url])=>{
  assert.equal(new URL(url).origin,domain);
  return new URL(url).pathname;
});
assert.equal(paths.length,56);
assert.equal(new Set(paths).size,56);
assert.equal(paths.filter(p=>p.startsWith('/en/')).length,28);
assert.equal(xml.match(/<xhtml:link /g)?.length,paths.length*3);
assert.ok((await get('/robots.txt')).toString().includes('Sitemap: '+domain+'/sitemap.xml'));
const release=JSON.parse(await get('/release.json'));
assert.deepEqual(release,JSON.parse(await local('/release.json')));
const map=new Map(),assets=new Set();
const queue=paths.slice();
if(!live)queue.push('/404.html','/en/404.html');
async function inspect(){
 for(let path;path=queue.shift();){
  const lang=path.startsWith('/en/')?'en':'id';
  const html=(await get(path)).toString();
  const doc=parse(html,{scriptingEnabled:false});
  const all=[...entries(doc)];
  const tags=tag=>all.filter(n=>n.tagName===tag);
  const one=(tag,k,v)=>{
    const found=tags(tag).filter(n=>attr(n,k)===v);
    assert.equal(found.length,1,path+' '+tag+' '+k+'='+v);
    return found[0];
  };
  assert.equal(attr(tags('html')[0],'lang'),lang,path);
  const opposite=lang==='en'?'id':'en';
  const switcher=one('a','data-language',opposite);
  const text=all.flatMap(n=>[
    n.nodeName==='#text'&&!['script','style','code'].includes(n.parentNode.tagName)?n.value:'',
    ...['alt','aria-label','placeholder','title'].map(k=>attr(n,k)??'')
  ]).join(' ').replace(/\b(?:F-KOTA|F-PABRIK|KOTA-BEBAN|PABRIK-BEBAN|U\.S\. Department of Energy)\b/gi,'');
  const leak=lang==='en'?/\b(?:beranda|pengukuran|listrik|tombol|pada|pabrik|dan|jaringan|beban|daya|atau|panduan|metodologi|perhitungan|perubahan|pembangkit|menggunakan|sampai|kembali|waktu|tambah|profil|penyulang|sintetis|proyek|buka|ruang|terlayani|menit|dengan|bandingkan|tegangan|studi|untuk|sumber|percabangan|gardu|kritis|tunda|pilih|kondisi|hasil|batas|aktifkan|aktif|pemasangan|belum|simulasi|energi|perangkat|pasokan|masukan|perbaiki|sambungan|wib)\b/i:
    /\b(?:workspace|engineering|screening|snapshot|energy|feeder|hosting capacity|power flow|wind lab|solar lab|home|upgrade|loading|try again|launch|click|open|restore|outage|replay|privacy|zoom|choose files?|results|validation lab|measured data|single.line diagram|game|tutorial|select|power|grid forming|and|the|from|with)\b/i;
  assert.equal(text.match(leak)?.[0],undefined,path+' possible untranslated text: '+text.match(leak)?.[0]);
  if(path.includes('404')){
    assert.equal(attr(one('meta','name','robots'),'content'),'noindex');
    continue;
  }
  const canonical=attr(one('link','rel','canonical'),'href');
  assert.equal(canonical,domain+path);
  const title=tags('title')[0].childNodes[0].value;
  const summary=attr(one('meta','name','description'),'content');
  assert.ok(title.length>5&&summary.length>18,path);
  assert.equal(attr(one('meta','property','og:url'),'content'),canonical);
  assert.equal(attr(one('meta','property','og:locale'),'content'),lang==='en'?'en_US':'id_ID');
  const schema=JSON.parse(one('script','type','application/ld+json').childNodes[0].value);
  assert.equal(schema.inLanguage,lang);
  assert.equal(schema.url??schema.mainEntityOfPage,canonical);
  const versions=Object.fromEntries(['id','en','x-default'].map(key=>[key,attr(one('link','hreflang',key),'href')]));
  assert.equal(versions[lang],canonical);
  assert.equal(versions['x-default'],versions.id);
  assert.equal(domain+attr(switcher,'href'),versions[opposite]);
  map.set(canonical,{versions,title,summary});
  for(const img of tags('img')){
    const src=attr(img,'src');
    if(path.endsWith('/tutorial/')&&src)assert.ok(src.startsWith('/guides/'+lang+'_'),src);
    if(lang==='en'&&src)assert.ok(!src.includes('/promo/'),src);
  }
  const restricted=/^\/(?:en\/)?(?:workspace\/|(?:studi|studies)\/.+|privacy\/)/.test(path);
  assert.equal(tags('script').filter(n=>attr(n,'src')==='/analytics.js').length,restricted?0:1,path);
  for(const n of all.filter(n=>n.tagName)){
    for(const k of ['src','href','data-worker','poster']){
      const value=attr(n,k);
      if(!value||value.startsWith('#')||value.startsWith('data:'))continue;
      const u=new URL(value,canonical);
      if(u.origin!==domain)continue;
      const target=u.pathname;
      if(n.tagName==='a'&&paths.includes(target)){
        if(!attr(n,'data-language'))assert.equal(target.startsWith('/en/'),lang==='en',path+' -> '+target);
      }else{
        assert.ok(files.has(file(target)),path+' missing '+target);
        if(!paths.includes(target))assets.add(target);
      }
    }
  }
 }
}
await Promise.all(Array.from({length:5},inspect));
for(const [path,p] of map){
  const {id,en}=p.versions;
  assert.deepEqual(map.get(id)?.versions,map.get(en)?.versions,path);
  assert.notEqual(map.get(id)?.title,map.get(en)?.title,path);
  assert.notEqual(map.get(id)?.summary,map.get(en)?.summary,path);
}
if(live){
 const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
 const queue=[...assets];
 async function verify(){
  for(let path;path=queue.shift();)assert.equal(hash(await get(path)),hash(await local(path)),path);
 }
 await Promise.all(Array.from({length:5},verify));
}
console.log(JSON.stringify({live,release,pages:map.size,pairs:map.size/2,assets:assets.size,verified:true}));
