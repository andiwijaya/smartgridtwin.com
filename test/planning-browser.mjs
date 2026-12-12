import assert from 'node:assert/strict';
import {mkdir, readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const runtime=process.env.SMARTGRID_QA_PLAYWRIGHT;
const {chromium}=await import(runtime?pathToFileURL(runtime).href:'playwright');
export const origin=process.env.SMARTGRID_ENGINEERING_URL??'http://127.0.0.1:4192';
export const smoke=process.argv.includes('--smoke');
if(smoke)assert.equal(origin,'https://smartgridtwin.com');
export const browser=await chromium.launch({executablePath:process.env.SMARTGRID_QA_CHROMIUM,args:['--disable-webgl']});
const dir=process.env.SMARTGRID_QA_EVIDENCE;
export const report={origin,transport:'network',smoke,time:new Date().toISOString(),checks:[],errors:[],leaks:[],downloads:[]};
export async function save(name,data){
  if(!dir)return;
  await mkdir(dir,{recursive:true});
  await writeFile(join(dir,name),Buffer.isBuffer(data)?data:JSON.stringify(data,null,2));
}
export async function session(width=1360,js=true){
  const ctx=await browser.newContext({baseURL:origin,viewport:{width,height:920},javaScriptEnabled:js,reducedMotion:'reduce',acceptDownloads:true});
  ctx.on('request',request=>{
    const wire=[request.url(),request.postData(),JSON.stringify(request.headers())].join('');
    if(/PRIVATE-P[34]|INSTRUMENT-P[34]|SECRET-P[34]/.test(wire)) report.leaks.push(request.url());
  });
  await ctx.route('https://www.googletagmanager.com/**',r=>r.abort());
  await ctx.route('https://www.google-analytics.com/**',r=>r.abort());
  await ctx.route('https://static.cloudflareinsights.com/**',r=>r.abort());
  await ctx.route('**/cdn-cgi/rum*',r=>r.abort());
  const page=await ctx.newPage();
  page.on('pageerror',err=>report.errors.push(err.message));
  page.on('response',res=>{if(res.url().startsWith(origin)&&res.status()>=400)report.errors.push(res.status()+' '+res.url())});
  const release=await ctx.request.get('/release.json');
  assert.ok(release.ok());
  const sha=(await release.json()).commit;
  if(report.sha)assert.equal(sha,report.sha);
  report.sha=sha;
  return page;
}
export async function download(page,selector,name){
  const promise=page.waitForEvent('download');
  await page.locator(selector).click();
  const bytes=await readFile(await (await promise).path());
  await save(name,bytes);
  report.downloads.push(name);
  return bytes;
}
export async function fits(page){
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),page.url());
}
export async function finish(){
  assert.deepEqual(report.errors,[]);
  assert.deepEqual(report.leaks,[]);
  report.passed=true;
  console.log(JSON.stringify(report));
}
export async function close(){
  for(const ctx of browser.contexts())for(const p of ctx.pages()){
    if(!report.passed)await save('failure-'+browser.contexts().indexOf(ctx)+'.png',await p.screenshot().catch(()=>Buffer.alloc(0)));
  }
  await save('report.json',report);
  await browser.close();
}
