import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,rank,validateMark,type Snapshot} from '../lib/model.ts';
function fixture():Snapshot{return {school:{id:'s',name:'School',address:'',year:'2026/2027'},role:'admin',user_id:'a',classes:[{id:'c',name:'Form 1A',level:'Form 1',section:'English'}],students:[{id:'st',class_id:'c',code:'1',name:'John',dob:''}],subjects:[{id:'m',class_id:'c',name:'Maths',coefficient:4,teacher_id:'t'},{id:'e',class_id:'c',name:'English',coefficient:3,teacher_id:'t'}],members:[],marks:[{student_id:'st',subject_id:'m',sequence:1,value:12,status:'mark',revision:1},{student_id:'st',subject_id:'m',sequence:2,value:16,status:'mark',revision:1},{student_id:'st',subject_id:'e',sequence:1,value:14,status:'mark',revision:1},{student_id:'st',subject_id:'e',sequence:2,value:12,status:'mark',revision:1}],submissions:[],remarks:[],approvals:[]};}
test('weighted term and sequence averages preserve full precision',()=>{const r=calculate(fixture(),'c',1)[0];assert.equal(r.totalPoints,95);assert.equal(r.totalCoef,7);assert.equal(r.average,95/7);assert.equal(r.seq1,90/7);assert.equal(r.seq2,100/7);});
test('missing is not zero, absence is zero, exemption changes denominator',()=>{const s=fixture();s.marks.pop();assert.throws(()=>calculate(s,'c',1),/Missing/);const x=fixture();x.marks[0]={...x.marks[0],value:null,status:'absent'};assert.equal(calculate(x,'c',1)[0].rows[0].average,8);const y=fixture();y.marks.filter(m=>m.subject_id==='e').forEach(m=>{m.status='exempt';m.value=null});assert.equal(calculate(y,'c',1)[0].average,14);assert.equal(calculate(y,'c',1)[0].totalCoef,4);});
test('exemption must cover both sequences',()=>{const s=fixture();s.marks[0].status='exempt';s.marks[0].value=null;assert.throws(()=>calculate(s,'c',1),/Exemption/);});
test('ties use competition ranking',()=>{assert.equal(rank([18,16,16,12],16),2);assert.equal(rank([18,16,16,12],12),4);});
test('invalid marks are rejected while zero is valid',()=>{assert.equal(validateMark(0),0);for(const v of [-1,21,NaN,Infinity,'12',null])assert.throws(()=>validateMark(v));});
test('annual results require prior approved terms',()=>{const s=fixture();s.marks=s.marks.map(m=>({...m,sequence:m.sequence+4}));assert.throws(()=>calculate(s,'c',3),/Approve terms/);});
test('pre-evaluations contribute half of each sequence and support a standalone sequence report',()=>{
 const s=fixture();s.school.assessment_structure='pre_evaluation';
 s.marks.push(...s.marks.map(mark=>({...mark,sequence:mark.sequence+6,value:10})));
 const result=calculate(s,'c',1)[0];
 assert.equal(result.rows[0].seq1,11);assert.equal(result.rows[0].seq2,13);
 assert.equal(result.rows[0].rawSeq1,12);assert.equal(result.rows[0].pre1,10);
 assert.equal(result.average,82.5/7);
 s.marks=s.marks.filter(mark=>mark.sequence===1||mark.sequence===7);
 assert.equal(calculate(s,'c',1,1)[0].average,80/7);
 assert.throws(()=>calculate(s,'c',1),/Missing/);
});
