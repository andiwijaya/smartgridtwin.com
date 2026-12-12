(() => {
  const link=document.querySelector('a[data-language]');
  if(!link)return;
  const target=link.pathname;
  function sync() {
    link.href=target+location.search+location.hash;
  }
  sync();
  for (const event of ['hashchange','popstate','pageshow'])addEventListener(event,sync);
  link.addEventListener('click',sync);

  // Native file control captions use the browser language. Keep the accessible
  // input and its labels while showing the site's choice of language.
  const en=document.documentElement.lang==='en';
  function filePicker(input){
    if(input.closest('.local-file')||input.hidden)return;
    const wrap=document.createElement('span');
    wrap.className='local-file';
    const caption=document.createElement('span');
    caption.setAttribute('aria-hidden','true');
    input.before(wrap);
    wrap.append(input,caption);
    const refresh=()=>{
      caption.textContent=input.files.length?[...input.files].map(file=>file.name).join(', '):
        en?(input.multiple?'Choose files':'Choose file'):'Pilih berkas';
    };
    refresh();
    input.addEventListener('change',()=>setTimeout(refresh,0));
  }
  const files='input[type="file"]';
  document.querySelectorAll(files).forEach(filePicker);
  if(document.getElementById('proposal')){
    new MutationObserver(changes=>{
      for(const change of changes)for(const node of change.addedNodes){
        if(node.matches?.(files))filePicker(node);
        node.querySelectorAll?.(files).forEach(filePicker);
      }
    }).observe(document.getElementById('proposal'),{subtree:true,childList:true});
  }
})();
