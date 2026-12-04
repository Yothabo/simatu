import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT=process.cwd();
const REGISTER=path.join(ROOT,'tasks','register.json');
export const STAGES=['inspect','assess','plan','implement','verify'];

export function validateRegister(data){
 const errors=[];
 if(!data||data.version!==1||!Array.isArray(data.tasks)) return ['Register must have version 1 and a tasks array.'];
 const ids=new Set(); let active=0;
 for(const task of data.tasks){
  if(!task||typeof task.id!=='string'||!task.id.trim()) errors.push('Every task requires an ID.');
  if(ids.has(task.id)) errors.push('Duplicate task ID: '+task.id);
  ids.add(task.id);
  if(!['queued','active','complete','blocked'].includes(task.status)) errors.push('Invalid status for '+task.id+'.');
  if(task.status==='active') active++;
  if(task.status==='active'&&!STAGES.includes(task.currentStage)) errors.push('Invalid current stage for '+task.id+'.');
  if(!task.stageRecords||typeof task.stageRecords!=='object') errors.push('Missing stage records for '+task.id+'.');
  if(!Array.isArray(task.checkpoints)||!Array.isArray(task.changedFiles)||!Array.isArray(task.outstanding)) errors.push('Malformed tracking arrays for '+task.id+'.');
 }
 if(active>1) errors.push('Only one task may be active at a time.');
 if(data.activeTaskId&&!data.tasks.some(t=>t.id===data.activeTaskId&&t.status==='active')) errors.push('activeTaskId must reference the active task.');
 if(!data.activeTaskId&&active!==0) errors.push('An active task must be referenced by activeTaskId.');
 return errors;
}
export function advanceTask(task,evidence,approved=false){
 if(typeof evidence!=='string'||!evidence.trim()) throw new Error('Stage advancement requires non-empty evidence.');
 const index=STAGES.indexOf(task.currentStage);
 if(index<0||index===STAGES.length-1) throw new Error('Task is at the final stage; use complete after verification.');
 if(task.currentStage==='plan'&&!approved) throw new Error('Implementation requires explicit owner approval; pass --approved only after authorization.');
 task.stageRecords[task.currentStage]={evidence:evidence.trim(),completedAt:new Date().toISOString(),...(task.currentStage==='plan'?{approvedToImplement:true}:{})};
 task.currentStage=STAGES[index+1];
 task.updatedAt=new Date().toISOString();
 return task;
}
export function canComplete(task){
 const checks=task.verification?.checks??[];
 return task.status==='active'&&task.currentStage==='verify'&&Boolean(task.stageRecords?.verify?.evidence)&&checks.length>0&&checks.every(c=>c.status==='passed')&&task.finalDiffReviewed===true;
}
function read(){return JSON.parse(fs.readFileSync(REGISTER,'utf8'));}
function write(data){
 const errors=validateRegister(data); if(errors.length) throw new Error(errors.join('\n'));
 data.updatedAt=new Date().toISOString();
 fs.mkdirSync(path.dirname(REGISTER),{recursive:true});
 const temp=REGISTER+'.tmp'; fs.writeFileSync(temp,JSON.stringify(data,null,2)+'\n'); fs.renameSync(temp,REGISTER);
}
function options(args){
 const out={};
 for(let i=0;i<args.length;i++){if(!args[i].startsWith('--'))continue;const key=args[i].slice(2),value=args[i+1];if(value&&!value.startsWith('--')){out[key]=value;i++;}else out[key]=true;}
 return out;
}
function required(o,key){if(typeof o[key]!=='string'||!o[key].trim())throw new Error('Missing required --'+key+' value.');return o[key].trim();}
function active(data){const t=data.tasks.find(x=>x.id===data.activeTaskId&&x.status==='active');if(!t)throw new Error('There is no active task.');return t;}
function gitState(){
 const run=args=>{try{return execFileSync('git',args,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();}catch{return 'unavailable';}};
 const status=run(['status','--short','--untracked-files=all']);
 const names=[run(['diff','--name-only','HEAD']),run(['diff','--cached','--name-only']),status.split('\n').map(x=>x.slice(3).trim()).join('\n')].join('\n');
 return {branch:run(['branch','--show-current']),status,files:[...new Set(names.split('\n').filter(Boolean))].sort()};
}
function execute(command,args){
 const data=read(),errors=validateRegister(data);if(errors.length)throw new Error(errors.join('\n'));
 const o=options(args);
 if(command==='validate'){console.log('Task register structure and lifecycle invariants are valid.');return;}
 if(command==='status'){
  const t=data.tasks.find(x=>x.id===data.activeTaskId);
  console.log('Active: '+(t?t.id+' — '+t.title+' ['+t.currentStage.toUpperCase()+']':'none'));
  for(const x of data.tasks)if(x.status!=='active')console.log(x.status+': '+x.id+' — '+x.title);
  return;
 }
 if(command==='create'){
  const id=args[0],title=args.slice(1).filter(x=>!x.startsWith('--')).join(' ').trim();
  if(!id||!title)throw new Error('Usage: task:create -- ID "title" [--scope "item;item"]');
  if(data.tasks.some(x=>x.id===id))throw new Error('Task already exists: '+id);
  data.tasks.push({id,title,status:'queued',currentStage:null,scope:(o.scope||'').split(';').map(x=>x.trim()).filter(Boolean),acceptanceCriteria:[],stageRecords:{},checkpoints:[],changedFiles:[],verification:{checks:[]},finalDiffReviewed:false,outstanding:[],createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()});
  write(data);console.log('Created queued task '+id+'.');return;
 }
 if(command==='activate'){
  if(data.activeTaskId)throw new Error('Task '+data.activeTaskId+' is already active.');
  const t=data.tasks.find(x=>x.id===args[0]&&x.status==='queued');if(!t)throw new Error('Queued task not found: '+args[0]);
  t.status='active';t.currentStage='inspect';t.activatedAt=new Date().toISOString();data.activeTaskId=t.id;write(data);console.log('Activated '+t.id+' at INSPECT.');return;
 }
 const t=active(data);
 if(command==='advance'){advanceTask(t,required(o,'evidence'),Boolean(o.approved));write(data);console.log('Advanced '+t.id+' to '+t.currentStage.toUpperCase()+'.');return;}
 if(command==='checkpoint'){
  const g=gitState();if(g.branch!=='codex/simatu-work'&&g.branch!=='unavailable')throw new Error('Refusing checkpoint on unauthorized branch: '+g.branch);
  t.checkpoints.push({note:required(o,'note'),stage:t.currentStage,createdAt:new Date().toISOString(),branch:g.branch,gitStatus:g.status});
  t.changedFiles=[...new Set([...t.changedFiles,...g.files])].sort();write(data);console.log('Checkpoint saved; captured '+g.files.length+' changed paths.');return;
 }
 if(command==='record-check'){
  const name=required(o,'name'),status=required(o,'status');if(!['passed','failed','not-run'].includes(status))throw new Error('Status must be passed, failed, or not-run.');
  t.verification.checks=t.verification.checks.filter(x=>x.name!==name);t.verification.checks.push({name,status,details:o.details||'',recordedAt:new Date().toISOString()});write(data);console.log('Recorded '+name+': '+status+'.');return;
 }
 if(command==='review-diff'){if(o.confirmed!==true)throw new Error('Confirm diff review with --confirmed.');t.finalDiffReviewed=true;t.diffReviewedAt=new Date().toISOString();write(data);console.log('Final diff review recorded.');return;}
 if(command==='complete'){
  const evidence=required(o,'evidence');if(!canComplete(t))throw new Error('Cannot complete: VERIFY evidence, passing checks and final diff review are required.');
  t.stageRecords.verify.completedAt=new Date().toISOString();t.stageRecords.verify.evidence=evidence;t.status='complete';t.completedAt=new Date().toISOString();t.outstanding=(o.outstanding||'').split(';').map(x=>x.trim()).filter(Boolean);
  data.activeTaskId=null;data.nextTaskId=data.tasks.find(x=>x.status==='queued')?.id??null;write(data);console.log('Completed '+t.id+'. Next queued task: '+(data.nextTaskId||'none')+'.');return;
 }
 if(command==='block'){t.status='blocked';t.blockReason=required(o,'reason');t.blockedAt=new Date().toISOString();data.activeTaskId=null;data.nextTaskId=t.id;write(data);console.log('Blocked '+t.id+'; progress preserved.');return;}
 throw new Error('Unknown command. Supported: status, validate, create, activate, advance, checkpoint, record-check, review-diff, complete, block.');
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{execute(process.argv[2]||'status',process.argv.slice(3));}catch(error){console.error('Task controller: '+error.message);process.exitCode=1;}
}
