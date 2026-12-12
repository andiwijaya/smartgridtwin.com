import {parse as parseJS} from 'acorn';
import {readFile} from 'node:fs/promises';
import {relative, sep} from 'node:path';
import labels from '../locales/labels.json' with {type:'json'};
import pages from '../locales/pages.en.json' with {type:'json'};
import english from '../locales/interface.en.json' with {type:'json'};
import indonesian from '../locales/interface.id.json' with {type:'json'};
import article from '../locales/article.id.json' with {type:'json'};

const aliases = {
  '/article':'article/', '/belajar/':'learn/', '/panduan-komponen-energi/':'energy-components/',
  '/metodologi/':'methodology/', '/workspace/perencanaan/':'workspace/planning/',
  '/workspace/usulan/':'workspace/proposals/', '/studi/':'studies/',
  '/studi/angin-pompa/':'studies/wind-pump/', '/studi/ev-baterai/':'studies/ev-battery/',
  '/studi/gangguan-arunika/':'studies/arunika-outage/', '/studi/mikrohidro-debit/':'studies/micro-hydro-flow/',
  '/studi/padam-mikrogrid/':'studies/microgrid-blackout/', '/studi/sambungan-arunika/':'studies/arunika-connection/',
  '/studi/sensitivitas-arunika/':'studies/arunika-sensitivity/', '/studi/surya-baterai/':'studies/solar-battery/'
};
export function route(path,lang){
  if(lang==='id')return path;
  return '/en/'+(aliases[path]??path.slice(1));
}
const catalog={en:{...pages,...english,...labels.en,'id-ID':'en-US','WIB · tunda':'UTC+7 · delay','WIB':'UTC+7','WIB ·':'UTC+7 ·','WIB.':'UTC+7.'},id:{...indonesian,...labels.id}};
const spaces=s=>s.trim().replace(/\s+/g,' ');
export function translate(text,lang){
  const key=spaces(text);
  if(!key)return text;
  if(lang==='id' && Object.hasOwn(article,key))return text.replace(key,article[key]);
  const messages=catalog[lang];
  let answer=Object.hasOwn(messages,key)?messages[key]:key;
  if(lang==='en')answer=answer.replace(/\bWIB\b/g,'UTC+7').replace(/(\d),(\d)/g,'$1.$2');
  return answer===key?text:text.replace(/\S[\s\S]*\S|\S/,()=>answer);
}

// Translate only presentation modules. Serialized results, keys, worker messages,
// user edits and the model's calculations must stay identical across languages.
const presentation=/^(?:engineering\/(?:app|telemetry|workspace|planning-ui|proposal-ui|engineering-ui|decision-report|project-editor|review-editor)|play\/(?:game|pilot)|(?:solar|wind|micro-hydro)-lab\/(?:lab|diorama)|micro-hydro-lab\/model)\.mjs$/;
export function localePlugin(root,lang){
  return {name:'localized-views',setup(build){
    build.onLoad({filter:/\.mjs$/}, async ({path})=>{
      const file=relative(root,path).split(sep).join('/');
      if(!presentation.test(file))return;
      return {contents:localizeJS(await readFile(path,'utf8'),lang),loader:'js'};
    });
  }};
}

function fragment(value,lang){
  if(/^\/(?:[a-z0-9-]+\/)*(?:#[-\w]*)?$/.test(value)){
    const path=value.split('#')[0];
    if(Object.hasOwn(aliases,path) || /^\/(?:workspace|privacy|play|microgrid|tutorial|[^/]+-lab)\//.test(path))
      return route(path,lang)+value.slice(path.length);
  }
  // Quasis often contain partial tags. Keep markup, IDs, input values and
  // event bindings intact, including across interpolation boundaries.
  if(!/[<>|]/.test(value))return translate(value,lang);
  const markup=value.replace(/((?:aria-label|title|placeholder|alt)=")([^"]+)"/g,
    (_,a,s)=>a+translate(s,lang).replaceAll('"','&quot;')+'"')
    .replace(/<html lang="id"/g,'<html lang="'+lang+'"')
    .replace(/href="(\/[\w/-]*\/)(#[\w-]*)?"/g,(_,path,hash)=>'href="'+route(path,lang)+(hash??'')+'"');
  return markup.replace(/(^|>|\||\n)([^<>|\n]+)(?=<|\||\n|$)/g,
    (_,before,str)=>before+translate(str,lang));
}

export function localizeJS(code,lang){
  const edits=[];
  function visit(node,parent){
    if(!node||typeof node!=='object')return;
    if(Array.isArray(node))return node.forEach(n=>visit(n,parent));
    const quasi=node.type==='TemplateElement';
    if(!quasi&&!(node.type==='Literal'&&typeof node.value==='string')){
      for(const child of Object.values(node))visit(child,node);
      return;
    }
    if(parent.key===node||parent.source===node||parent.type==='SwitchCase'||
       parent.type==='BinaryExpression'&&['===','!==','==','!='].includes(parent.operator))return;
    const before=quasi?node.value.cooked:node.value;
    if(!before)return;
    if(parent.type==='VariableDeclarator'&&parent.id.name==='factory')return;
    if(before==='/'||before==='lab'||before==='gabungan'||before==='laporan'||before==='en'||before==='id')return;
    if(before.trim()===before&&/^[a-z][a-zA-Z0-9_-]*$/.test(before)&&Object.hasOwn(labels[lang],before))return;
    // These states are also option values and part of the project file schema.
    if(/^(Terbuka|Ditutup|Tinjau ulang|Ditangani|Menunggu uji ulang)$/.test(before))return;
    const result=fragment(before,lang);
    if(result===before)return;
    const replacement=quasi?result.replaceAll('\\','\\\\').replaceAll('\x60','\\\x60').replaceAll('$'+'{','\\$'+'{'):JSON.stringify(result);
    edits.push({start:node.start,end:node.end,replacement});
  }
  visit(parseJS(code,{sourceType:'module',ecmaVersion:'latest'}));
  for(const {start,end,replacement} of edits.sort((a,b)=>b.start-a.start))code=code.slice(0,start)+replacement+code.slice(end);
  return code;
}
