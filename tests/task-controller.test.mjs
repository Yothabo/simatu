import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceTask, canComplete, validateRegister } from '../scripts/task-controller.mjs';
function makeTask(){return {id:'TEST-1',status:'active',currentStage:'inspect',stageRecords:{},checkpoints:[],changedFiles:[],outstanding:[],verification:{checks:[]},finalDiffReviewed:false};}
test('validates one active task',()=>{const t=makeTask();assert.deepEqual(validateRegister({version:1,activeTaskId:t.id,tasks:[t]}),[]);});
test('rejects multiple active tasks',()=>{const a=makeTask(),b={...makeTask(),id:'TEST-2'};assert.ok(validateRegister({version:1,activeTaskId:a.id,tasks:[a,b]}).some(x=>x.includes('Only one task')));});
test('advances sequentially and requires evidence and approval',()=>{const t=makeTask();assert.throws(()=>advanceTask(t,''),/evidence/);advanceTask(t,'Inspected relevant files.');assert.equal(t.currentStage,'assess');advanceTask(t,'Findings recorded.');assert.equal(t.currentStage,'plan');assert.throws(()=>advanceTask(t,'Plan ready.'),/approval/);advanceTask(t,'Owner approved plan.',true);assert.equal(t.currentStage,'implement');});
test('requires verification, passing checks and diff review to complete',()=>{const t=makeTask();t.currentStage='verify';t.stageRecords.verify={evidence:'Verification recorded.'};t.verification.checks=[{name:'controller tests',status:'passed'}];assert.equal(canComplete(t),false);t.finalDiffReviewed=true;assert.equal(canComplete(t),true);t.verification.checks.push({name:'build',status:'failed'});assert.equal(canComplete(t),false);});
