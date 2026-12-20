import test from 'node:test';
import assert from 'node:assert/strict';
import {calculate,rank,validateMark,type Snapshot} from '../lib/model.ts';
function fixture():Snapshot{return {school:{id:'s',name:'School',address:'',year:'2026/2027'},role:'admin',user_id:'a',classes:[{id:'c',name:'Form 1A',level:'Form 1',section:'English'}],students:[{id:'st',class_id:'c',code:'1',name:'John',dob:''}],subjects:[{id:'m',class_id:'c',name:'Maths',coefficient:4,teacher_id:'t'},{id:'e',class_id:'c',name:'English',coefficient:3,teacher_id:'t'}],members:[],marks:[{student_id:'st',subject_id:'m',sequence:1,value:12,status:'mark',revision:1},{student_id:'st',subject_id:'m',sequence:2,value:16,status:'mark',revision:1},{student_id:'st',subject_id:'e',sequence:1,value:14,status:'mark',revision:1},{student_id:'st',subject_id:'e',sequence:2,value:12,status:'mark',revision:1}],submissions:[],remarks:[],approvals:[]};}
test('weighted term and sequence averages preserve full precision',()=>{const r=calculate(fixture(),'c',1)[0];assert.equal(r.totalPoints,95);assert.equal(r.totalCoef,7);assert.equal(r.average,95/7);assert.equal(r.seq1,90/7);assert.equal(r.seq2,100/7);});
test('missing is not zero, absence is zero, exemption changes denominator',()=>{const s=fixture();s.marks.pop();const partial=calculate(s,'c',1)[0];assert.equal(partial.rows.find(r=>r.subject_id==='e')?.seq2,null);assert.equal(partial.seq2,16);assert.equal(partial.average,14);const x=fixture();x.marks[0]={...x.marks[0],value:null,status:'absent'};assert.equal(calculate(x,'c',1)[0].rows[0].average,8);const y=fixture();y.marks.filter(m=>m.subject_id==='e').forEach(m=>{m.status='exempt';m.value=null});assert.equal(calculate(y,'c',1)[0].average,14);assert.equal(calculate(y,'c',1)[0].totalCoef,4);});
test('an exempt assessment is excluded without discarding other recorded marks',()=>{const s=fixture();s.marks[0].status='exempt';s.marks[0].value=null;assert.equal(calculate(s,'c',1)[0].rows[0].average,16);});
test('ties use competition ranking',()=>{assert.equal(rank([18,16,16,12],16),2);assert.equal(rank([18,16,16,12],12),4);});
test('empty reports and pre-evaluation-only reports remain previewable',()=>{
 const s=fixture();s.marks=[];s.school.assessment_structure='pre_evaluation';
 const empty=calculate(s,'c',1)[0];assert.equal(empty.average,null);assert.equal(empty.totalCoef,0);assert.equal(empty.position,0);assert.ok(empty.rows.every(row=>row.average===null));
 s.marks.push({student_id:'st',subject_id:'m',sequence:7,value:15,status:'mark',revision:1});
 const partial=calculate(s,'c',1)[0];assert.equal(partial.average,15);assert.equal(partial.seq1,15);assert.equal(partial.seq2,null);assert.equal(partial.totalCoef,4);assert.equal(partial.rows[0].rawSeq1,null);
});
test('invalid marks are rejected while zero is valid',()=>{assert.equal(validateMark(0),0);for(const v of [-1,21,NaN,Infinity,'12',null])assert.throws(()=>validateMark(v));});
test('annual draft previews work before earlier terms are approved',()=>{const s=fixture();s.marks=s.marks.map(m=>({...m,sequence:m.sequence+4}));const result=calculate(s,'c',3)[0];assert.deepEqual(result.termAverages,[null,null,95/7]);assert.equal(result.annualAverage,95/7);});
test('pre-evaluations contribute half of each sequence and support a standalone sequence report',()=>{
 const s=fixture();s.school.assessment_structure='pre_evaluation';
 s.marks.push(...s.marks.map(mark=>({...mark,sequence:mark.sequence+6,value:10})));
 const result=calculate(s,'c',1)[0];
 assert.equal(result.rows[0].seq1,11);assert.equal(result.rows[0].seq2,13);
 assert.equal(result.rows[0].rawSeq1,12);assert.equal(result.rows[0].pre1,10);
 assert.equal(result.average,82.5/7);
 s.marks=s.marks.filter(mark=>mark.sequence===1||mark.sequence===7);
 assert.equal(calculate(s,'c',1,1)[0].average,80/7);
 assert.equal(calculate(s,'c',1)[0].seq2,null);
});

test('report rows omit administrator placeholders and keep assigned teacher names',()=>{
 const s=fixture();
 s.members=[{user_id:'a',name:'Administrator',email:'admin@example.com',role:'admin'},{user_id:'t',name:'Teacher',email:'teacher@example.com',role:'teacher'}];
 s.subjects[0].teacher_id='a';
 assert.equal(calculate(s,'c',1)[0].rows[0].teacher,'');
 assert.equal(calculate(s,'c',1)[0].rows[1].teacher,'Teacher');
 s.co_teachers=[{subject_id:'m',user_id:'t'}];
 assert.equal(calculate(s,'c',1)[0].rows[0].teacher,'Teacher');
});
