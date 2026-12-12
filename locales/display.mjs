// Text coming from the shared simulation or from an archived run is localized
// only when it is displayed. IDs, formulas and serialized input remain unchanged.
import pages from './pages.en.json' with {type:'json'};
import english from './interface.en.json' with {type:'json'};
import indonesian from './interface.id.json' with {type:'json'};
import common from './labels.json' with {type:'json'};
const lang=globalThis.document?.documentElement.lang;
const messages={...(lang==='en'?{...pages,...english}:indonesian),...common[lang]};
const exact=s=>Object.hasOwn(messages,s)?messages[s]:s;

export function display(value){
  if(!lang||typeof value!=='string'||!value)return value;
  if(Object.hasOwn(messages,value))return messages[value];
  return value.split(/( · | ─ | [→×○] |, | \/ )/).map(s=>{
    if(Object.hasOwn(messages,s))return messages[s];
    const m=/^(Gangguan wajib|Di luar batas|N-1 wajib|Baris|Pilih|PLTA|PLTB|PLTS|PLTN|PLTMH|F1 ·|Uji|Jalur|Cakupan|Menghitung) (.+)$/.exec(s);
    return m?exact(m[1])+' '+exact(m[2]):s;
  }).join('');
}
