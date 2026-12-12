import {report,session,save,close} from './planning-browser.mjs';
export async function cold(width){
  const samples=[];
  for(let i=0;i<3;i++){
    const p=await session(width);
    await p.goto('/');
    await p.waitForFunction(()=>performance.getEntriesByName('first-contentful-paint').length>0);
    const metrics=await p.evaluate(()=>{
      const assets=performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation'));
      return {primary:performance.getEntriesByName('first-contentful-paint')[0].startTime,
        bytes:assets.reduce((n,x)=>n+x.transferSize,0),load:assets.at(-1).loadEventEnd,urls:assets.map(x=>x.name)};
    });
    samples.push(metrics);
    await p.context().close();
  }
  const median=k=>samples.map(s=>s[k]).sort((a,b)=>a-b)[1];
  return {width,samples,primary:median('primary'),bytes:median('bytes'),load:median('load')};
}
if(import.meta.main){
  try{for(const w of [1360,360])report.checks.push(await cold(w));report.passed=true;await save('perf.json',report);console.log(report.checks)}
  finally{await close()}
}
