import parameters from '../locales/parameters.json' with {type:'json'};
import {build} from 'esbuild';
import {parse,serialize,parseFragment} from 'parse5';
import {readFile,readdir,writeFile,mkdir,cp} from 'node:fs/promises';
import {join,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {route,translate,localizeJS} from './language.mjs';

const host='https://smartgridtwin.com';
const languages=['id','en'];
const field=(el,key)=>el.attrs?.find(a=>a.name===key)?.value;
function set(el,key,value){
  const attr=el.attrs.find(a=>a.name===key);
  if(attr)attr.value=value;
  else el.attrs.push({name:key,value});
}
function* descendants(node){
  yield node;
  for(const child of node.childNodes??[])yield*descendants(child);
}
const esc=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const pathFor=file=>'/'+file.replace(/index\.html$/,'').replace(/^article\.html$/,'article');
const url=(path,lang)=>host+route(path,lang);
const alternatives=path=>[['id',url(path,'id')],['en',url(path,'en')],['x-default',url(path,'id')]];
const fragment=s=>parseFragment(s).childNodes;
const localizedAttrs=['title','alt','aria-label','aria-description','aria-valuetext','placeholder','aria-roledescription'];
function switcher(path,lang){
  const labels=lang==='en'?['Language','Indonesian','English']:['Bahasa','Bahasa Indonesia','Bahasa Inggris'];
  const controls=languages.map((l,i)=>l===lang?
    `<span aria-current="page" aria-label="${labels[i+1]}">${l.toUpperCase()}</span>`:
    `<a aria-label="${labels[i+1]}" title="${labels[i+1]}" data-language="${l}" hreflang="${l}" href="${route(path,l)}">${l.toUpperCase()}</a>`);
  return fragment(`<div class="locale" role="group" aria-label="${labels[0]}">${controls.join('')}</div>`);
}

function page(html,path,lang,paths,files){
  const doc=parse(html,{scriptingEnabled:false});
  const nodes=[...descendants(doc)];
  const first=tag=>nodes.find(n=>n.tagName===tag);
  const head=first('head');
  const missing=path==='/404.html';
  const self=url(path,lang);
  const message=text=>translate(text,lang);
  // Render a localized, read-only profile. Keep study.fixture and the export
  // schema intact for calculations, checksums and interchange.
  function describe(value,depth=0){
    if(typeof value==='number')return value.toLocaleString(lang==='id'?'id-ID':'en-US',{useGrouping:false,maximumFractionDigits:12});
    if(Array.isArray(value))return value.map(v=>describe(v,depth)).join(typeof value[0]==='object'?'\n': ' · ');
    if(value && typeof value==='object')return Object.entries(value).map(([key,v])=>
      '  '.repeat(depth)+(parameters[key]?.[lang]??key)+'  '+(v&&typeof v==='object'&&!Array.isArray(v)?'\n':'')+describe(v,depth+1)).join('\n');
    return message(String(value));
  }
  const localLink=link=>{
    if(!link||link.startsWith('#')||link.startsWith('data:'))return link;
    const u=new URL(link,host+path);
    if(u.origin!==host)return link;
    let name=u.pathname.replace(/\/index\.html$/,'/').replace(/^\/article\.html$/,'/article');
    if(paths.has(name))name=route(name,lang);
    else name=files.get(name)??name;
    return (link.startsWith(host)?host:'')+name+u.search+u.hash;
  };
  set(first('html'),'lang',lang);
  const tags=head.childNodes;
  for(const n of [...tags]){
    if(n.tagName==='link'&&['alternate','canonical'].includes(field(n,'rel'))||
       n.tagName==='meta'&&/^(og:|twitter:)/.test(field(n,'property')||field(n,'name')))tags.splice(tags.indexOf(n),1);
  }
  for(const n of nodes){
    if(n.nodeName==='#text'){
      const parent=n.parentNode;
      if(parent.tagName==='pre' && field(parent.parentNode,'class')==='fixture'){
        n.value=describe(JSON.parse(n.value));
      }else if(parent.tagName==='script'){
        if(field(parent,'type')==='application/ld+json'){
          const data=JSON.parse(n.value);
          Object.assign(data,{headline:message(data.headline),description:message(data.description),mainEntityOfPage:self,inLanguage:lang});
          n.value=JSON.stringify(data).replaceAll('<','\\u003c');
        }else if(n.value.trim())n.value=localizeJS(n.value,lang);
      }else if(!['style','code','pre'].includes(parent.tagName)){
        const translated=message(n.value);
        if(parent.tagName==='option'&&translated!==n.value&&field(parent,'value')==null)set(parent,'value',n.value.trim());
        n.value=translated;
      }
    }
    if(n.tagName==='img' && path.endsWith('/tutorial/') && field(n,'src')){
      const shot=field(n,'src').split('/').at(-1).replace('.webp','');
      const lab=path.split('/')[1]==='tutorial'?'play':path.split('/')[1];
      const compact=shot==='hp'||(lab==='solar-lab'&&shot==='peringatan');
      set(n,'src','/guides/'+lang+'_'+lab+'_'+shot+'.jpg');
      set(n,'width',compact?'414':'1264');
      set(n,'height',compact?'895':'930');
    }
    for(const attr of n.attrs??[]){
      if(localizedAttrs.includes(attr.name)||attr.name==='content'&&field(n,'name')==='description')attr.value=message(attr.value);
      if(['src','href','data-worker','poster','action'].includes(attr.name)&&!attr.prefix)attr.value=localLink(attr.value);
      if(attr.name==='srcset')attr.value=attr.value.split(',').map(part=>part.trim().replace(/^\S+/,localLink)).join(', ');
      if(attr.name==='value'&&n.tagName==='input'&&['text','search',undefined,'url'].includes(field(n,'type')))
        attr.value=attr.value.startsWith(host)?localLink(attr.value):message(attr.value);
    }
  }
  const brand=nodes.find(n=>n.tagName==='a'&&/(^| )(site-)?brand( |$)/.test(field(n,'class')));
  const container=brand?.parentNode??first('main');
  container.childNodes.splice(brand?container.childNodes.indexOf(brand)+1:0,0,...switcher(missing?'/':path,lang));
  if(brand)set(container,'data-has-locale','');
  if(!missing){
    const title=first('title').childNodes[0].value;
    const desc=nodes.find(n=>n.tagName==='meta'&&field(n,'name')==='description');
    const description=desc?field(desc,'content'):title;
    if(!desc)tags.push(...fragment(`<meta name="description" content="${esc(description)}">`));
    tags.push(...fragment(`<link rel="canonical" href="${self}">`+alternatives(path).map(([code,href])=>
      `<link rel="alternate" hreflang="${code}" href="${href}">`).join('')));
    const visual=host+(lang==='id'?'/engineering/arunika-grid.png':'/guides/en-arunika-grid.png');
    const og={title,description,url:self,type:path==='/article'||path.includes('panduan-')?'article':'website',site_name:'SmartGridTwin',
      locale:lang==='en'?'en_US':'id_ID','locale:alternate':lang==='en'?'id_ID':'en_US',image:visual,
      'image:alt':lang==='en'?'Arunika distribution network':'Diagram jaringan distribusi Arunika'};
    for(const [key,val]of Object.entries(og))tags.push(...fragment(`<meta property="og:${key}" content="${esc(val)}">`));
    for(const [key,val]of Object.entries({card:'summary_large_image',title,description,image:visual}))
      tags.push(...fragment(`<meta name="twitter:${key}" content="${esc(val)}">`));
    if(!nodes.some(n=>field(n,'type')==='application/ld+json')){
      const data={'@context':'https://schema.org','@type':path==='/article'?'Article':'WebPage',
        name:title,description,inLanguage:lang,url:self,isPartOf:{'@type':'WebSite',name:'SmartGridTwin',url:url('/',lang)}};
      if(path==='/article')data.headline=title;
      tags.push(...fragment('<script type="application/ld+json">'+JSON.stringify(data).replaceAll('<','\\u003c')+'</script>'));
    }
    if(!/^\/(?:workspace\/|studi\/.+|privacy\/)/.test(path)&&!nodes.some(n=>field(n,'src')==='/analytics.js'))
      tags.push(...fragment('<script defer src="/analytics.js"></script>'));
  }
  tags.push(...fragment('<link rel="stylesheet" href="/language.css"><script defer src="/language.js"></script>'));
  return serialize(doc,{scriptingEnabled:false});
}

export async function publishLanguages(root,dist,enAssets){
  const pages=(await readdir(dist,{recursive:true})).filter(x=>x.endsWith('.html')).map(x=>x.replaceAll('\\','/')).sort();
  const paths=new Set(pages.map(pathFor));
  const assets={en:enAssets,id:new Map()};
  for(const name of ['solar-lab','wind-lab','micro-hydro-lab','play']){
    enAssets.set('/promo/'+(name==='play'?'tawaran-arunika':name)+'.webp','/guides/map-'+name+'.jpg');
  }
  await cp(join(root,'locales/guides'),join(dist,'guides'),{recursive:true});
  await build({absWorkingDir:root,entryPoints:['locales/display.mjs'],bundle:true,minify:true,format:'esm',target:'es2022',outfile:join(dist,'locales/display.mjs')});
  for(const name of ['language.css','language.js'])await writeFile(join(dist,name),await readFile(join(root,'locales',name)));
  for(const file of ['play/game.mjs','tutorial/tutorial.js']){
    const source=await readFile(join(root,file),'utf8');
    const digest=src=>createHash('sha256').update(src).digest('hex').slice(0,12);
    const initial=file.includes('tutorial')?file.replace('.js','-'+digest(source)+'.js'):file;
    for(const lang of languages){
      const code=localizeJS(source,lang);
      const path=file.replace(/\.(m?js)$/,'-'+digest(code)+'.$1');
      assets[lang].set('/'+initial,'/'+path);
      await writeFile(join(dist,path),code);
    }
  }
  const urls=[];
  for(const file of pages){
    const source=await readFile(join(dist,file),'utf8');
    const path=pathFor(file);
    for(const lang of languages){
      const target=route(path,lang);
      const dest=lang==='id'?join(dist,file):join(dist,target,target.endsWith('/')?'index.html':'');
      await mkdir(dirname(dest),{recursive:true});
      await writeFile(dest,page(source,path,lang,paths,assets[lang]));
      if(!path.includes('404'))urls.push('  <url><loc>'+url(path,lang)+'</loc>'+alternatives(path).map(([l,href])=>
        `<xhtml:link rel="alternate" hreflang="${l}" href="${href}"/>`).join('')+'</url>');
    }
  }
  await writeFile(join(dist,'sitemap.xml'),'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+urls.join('\n')+'\n</urlset>\n');
}
