import {networkStudy,validateDesign,clock} from './restoration.mjs';
import {capacitySummary,candidateGrid,search,effective} from './capacity.mjs';
import {sweep,windows,sweepSummary} from './sweep.mjs';
import {canonicalJson,checksum,csvValue} from './study.mjs';
import {solverVersion,assetId,shortLabel} from './project-model.mjs';
import {evaluatorVersion,summaryDecision,defaultRules} from './review-rules.mjs';
import {checkVersions} from './acceptance.mjs';

const legacySchema='smartgridtwin-planning/1';
const schema='smartgridtwin-planning/2';
const same=(a,b)=>canonicalJson(a)===canonicalJson(b);

// A simulation cannot discharge an observation requirement or expand its own scope.
export function projectDecision(input,output) {
  const {baseline,design}=input;
  if(!baseline) return {status:'unknown',reason:'Belum ada versi wajib pada proyek asal.'};
  if(input.kind==='capacity') return {status:'unknown',reason:'Pencarian teknis. Uji revisi terpilih terhadap seluruh syarat proyek.'};
  const expected=defaultRules(design.basis.criteria);
  const required=baseline.rules;
  const uncovered=[];
  const checks=[];
  for(const rule of required) {
    const rows=rule.family==='normal'?[output.normal]:output.cases.filter(r=>baseline.assets.includes(r.asset) &&
      (baseline.mode==='sweep'?r.end-r.start===baseline.end-baseline.start:r.start===baseline.start&&r.end===baseline.end));
    const count=rule.family==='normal'?1:baseline.assets.length*(baseline.mode==='sweep'?97-baseline.end+baseline.start:1);
    if(rows.length!==count || baseline.pending.includes(rule.id) || rule.evidence!=='simulation') uncovered.push(rule.id);
    if(!expected.some(e=>e.metric===rule.metric && e.scope===rule.scope && e.window===rule.window &&
      e.family===rule.family && e.start===rule.start && e.end===rule.end) || rule.evidence==='measurement') {
      uncovered.push(rule.id);
      continue;
    }
    const key=({ens:'ens',criticalEns:'critical',loading:'loading',minVoltage:'minPu',maxVoltage:'maxPu'})[rule.metric];
    for(const r of rows) {
      const value=r[key]??r.partial?.[key];
      const fail=Number.isFinite(value) && (key==='minPu'?value<rule.limit:value>rule.limit);
      if(!fail && (r.covered!==r.expected || !Number.isFinite(value) || (key==='loading'&&r.loadingCovered!==r.expected))) uncovered.push(rule.id);
      checks.push({status:fail?'fail':'pass'});
    }
  }
  if(uncovered.length) checks.push({status:'unknown'});
  const status=summaryDecision(checks);
  return {status,reason:uncovered.length?'Belum lengkap · '+[...new Set(uncovered)].join(', '):'Cakupan sesuai versi wajib.'};
}

export async function planRun(input,{build='local',replayOf=null,signal,progress}={}) {
  if(input.kind==='capacity')input={...input,options:effective(input.options)};
  const {design,kind,options}=input;
  validateDesign(design);
  if(input.baseline) await checkVersions([input.baseline]);
  const output=kind==='capacity'?await search(design,options,{signal,progress}):await sweep(design,options,{signal,progress});
  const record={schema,id:crypto.randomUUID(),createdAt:new Date().toISOString(),build,solverVersion,evaluatorVersion,
    replayOf,input,output,acceptance:projectDecision(input,output),inputHash:await checksum(input),
    modelHash:await checksum(design.model),basisHash:await checksum(design.basis),backupHash:await checksum(design.backup),
    policyHash:await checksum({baseline:input.baseline,options})};
  return {...record,sha256:await checksum(record)};
}

export async function verifyPlan(record) {
  const {sha256,...data}=record;
  if(![legacySchema,schema].includes(record.schema) || sha256!==await checksum(data)) throw new Error('Skema atau checksum paket studi tidak cocok.');
  assetId(record.id);
  shortLabel(record.build);
  const {input,output}=record;
  const {design,kind,options}=input;
  validateDesign(design);
  shortLabel(design.name);
  if(input.baseline) await checkVersions([input.baseline]);
  if(record.inputHash!==await checksum(input)|| record.basisHash!==await checksum(design.basis) ||
    record.modelHash!==await checksum(design.model)||record.backupHash!==await checksum(design.backup)||
    record.policyHash!==await checksum({baseline:input.baseline,options})) throw new Error('Identitas input berbeda.');
  const fail=()=>{throw new Error('Ringkasan, keputusan atau cakupan bukti tidak konsisten.');};
  function checkRow(r){
    if(!['pass','fail','unknown'].includes(r.status) || r.covered>r.expected || r.expected!==r.end-r.start ||
      (r.covered===r.expected ? !Number.isFinite(r.ens)||!Number.isFinite(r.critical) : r.ens!==null||r.critical!==null) ||
      r.status!==(r.violation?'fail':r.covered!==r.expected||r.loadingCovered!==r.expected?'unknown':'pass')) fail();
    if(r.rows && (r.rows.length!==r.expected || r.rows.filter(x=>x.valid).length!==r.covered ||
      (r.ens!==null && r.rows.reduce((s,x)=>s+x.ens,0)!==r.ens))) fail();
  }
  if(kind==='capacity'){
    const grid=candidateGrid(options,record.schema===legacySchema);
    if(record.schema===schema && (!same(options,effective(options)) ||
      !same(output.target,output.rows.find(r=>r.x===options.max)??null)))fail();
    if(output.rows.length>grid.length || output.cancelled!==(output.rows.length!==grid.length) ||
      output.rows.some((r,i)=>r.x!==grid[i] || !['pass','fail','unknown'].includes(r.status) ||
        (r.status==='pass' && (r.margin<0 || !r.complete))) || !same(output.summary,capacitySummary(output.rows,grid.length))) fail();
    for(const witness of [output.witness,output.following]) if(witness) {
      checkRow(witness.detail);
      if(!same(witness.row,output.rows.find(r=>r.x===witness.row.x))) fail();
    }
  } else if(kind==='sweep'){
    const all=windows(design,options),included=all.filter(e=>!e.exclude);
    checkRow(output.normal);
    if(output.cases.length>included.length || output.cancelled!==(output.cases.length!==included.length)) fail();
    for(const [i,r] of output.cases.entries()) {
      if(['asset','start','end'].some(k=>r[k]!==included[i][k])) fail();
      checkRow(r);
    }
    if(output.detail) checkRow(output.detail);
    if(!same(output.summary,sweepSummary(output.cases,all.length,all.length-included.length))) fail();
  } else fail();
  if(!same(record.acceptance,projectDecision(input,output))) fail();
  return record;
}

export function planningCSV(record){
  const {output,input}=record;
  const fields=['asset','x','start','end','status','covered','expected','ens','critical','loading','minPu','maxPu','branch','peakTime',
    'criticalMinutes','lostMinutes','restored','sustained','recoveryMW','energyMWh','generated','curtailed','deficit','lossMWh','metric','at','value','limit','margin','caseAsset','reason'];
  const current=record.schema===schema;
  if(current)fields.push('peakMW','peakQ','activeSlots','electrical','service','noExposure');
  const rows=[['run','sha256','design','mode','unit','project','partial','subtotal_MWh','violation','start_local','end_local',...fields,
    ...(current?['requested','tested','targetStatus','metricUnit','ensUnit','loadingUnit']:[])]];
  for(const r of output.cases?[output.normal,...output.cases]:output.rows){
    rows.push([record.id,record.sha256,input.design.name,input.options.mode,input.options.mode==='ev'?'unit':'MW',record.acceptance.status,
      output.cancelled,r.partial?.ens,r.violation?.values.join(' '),r.start==null?'':clock(r.start),r.end==null?'':clock(r.end),
      ...fields.map(k=>r[k]),...(current?[input.options.max,output.target?.x,output.rows?(output.target?.status??'unknown'):'',
        ({Loading:'%',Vmin:'pu',Vmax:'pu',Ekspor:'MW'})[r.metric]??'MWh','MWh','%']:[])]);
  }
  return rows.map(row=>row.map(csvValue).join(',')).join('\r\n')+'\r\n';
}

export function designTable(designs,asset,start,end){
  return designs.map(design=>{
    const engine=networkStudy(design);
    return {name:design.name,normal:engine.evaluate(),event:engine.evaluate(asset,start,end)};
  });
}
