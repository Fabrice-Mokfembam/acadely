import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveObjectURL} from 'node:buffer';
import {PDFDocument} from 'pdf-lib';
import {downloadReports,downloadReportBatches} from '../lib/pdf.ts';
import {demoData} from '../lib/demo.ts';
import {calculate} from '../lib/model.ts';
import {reportLayout,reportPage} from '../lib/report-layout.ts';
import type {ReportTemplate} from '../lib/model.ts';

test('four new templates fit A4 and contain no student portraits',()=>{
 const s=demoData(),room=s.classes[1],base=calculate(s,room.id,1)[0];
 const result={...base,rows:Array.from({length:35},(_,i)=>({...base.rows[i%base.rows.length],subject_id:String(i)}))};
 const templates:ReportTemplate[]=['modern','executive','evaluation','progress'];
 for(const template of templates)for(const period of ['term','first','second'] as const){
  const layout=reportLayout(result,s.school,room,2,false,false,{template,period,withPhoto:true,photos:{[result.student.id]:'data:image/png;base64,portrait'},preEvaluations:{[result.student.id]:{'0':[12.34,15.67]}}});
  assert.ok(!layout.some(item=>item.kind==='image'));
  for(const item of layout){assert.ok(item.x>=0&&item.x+item.width<=reportPage.width+.01);assert.ok(item.y>=0&&item.y+('height' in item?item.height:0)<=reportPage.height)}
  if(template==='evaluation'||template==='progress')assert.ok(layout.some(item=>item.kind==='text'&&item.value===(period==='second'?'15.67':'12.34')));
 }
});

test('dense academic reports fit a single A4 page in both formats',()=>{
 const snapshot=demoData(),room=snapshot.classes[1],base=calculate(snapshot,room.id,1)[0];
 const result={...base,rows:Array.from({length:35},(_,i)=>({...base.rows[i%base.rows.length],subject_id:String(i)}))};
 for(const withPhoto of [true,false]){
  const items=reportLayout(result,snapshot.school,room,3,true,false,{withPhoto,photos:{[result.student.id]:'data:image/png;base64,portrait'}});
  assert.equal(items.filter(item=>item.kind==='image'&&item.source.endsWith(',portrait')).length,withPhoto?1:0);
  for(const item of items){
   assert.ok(item.x>=0&&item.x+item.width<=reportPage.width);
   assert.ok(item.y>=0&&item.y+('height' in item?item.height:0)<reportPage.height);
  }
 }
});

test('report highlights the term average and puts the class master above the marks',()=>{
 const snapshot=demoData(),room=snapshot.classes[1],result=calculate(snapshot,room.id,1)[0];
 const items=reportLayout(result,snapshot.school,room,1,false,false,{classMasterName:'Mary Neba'});
 const labels=items.filter(item=>item.kind==='text');
 const heading=labels.find(item=>item.value==='Class Master / Mistress: Mary Neba');
 const marks=labels.find(item=>item.value==='Subject / Teacher');
 const average=labels.find(item=>item.value.startsWith('Overall term average'));
 assert.ok(heading&&marks&&heading.y<marks.y);
 assert.ok(average&&!average.bold&&average.size===10.5);
 assert.ok(labels.some(item=>item.value===result.average?.toFixed(2)&&item.bold&&item.size===13));
 assert.ok(labels.some(item=>item.value==='Seq. 1'));
 assert.ok(labels.every(item=>!/^Sequence \d+ =|^Principal:|^Parent \/ Guardian$|^Class teacher:/.test(item.value)));
});
test('classic detailed report shows four raw marks and consistent borders',()=>{
 const s=demoData(),room=s.classes[1];s.school.assessment_structure='pre_evaluation';
 s.marks.push(...s.marks.filter(mark=>mark.sequence<=2).map(mark=>({...mark,sequence:mark.sequence+6,value:11.25})));
 const result=calculate(s,room.id,1)[0],items=reportLayout(result,s.school,room,1,false,true,{template:'evaluation'});
 const labels=items.filter(item=>item.kind==='text');
 assert.equal(labels.filter(item=>item.value==='Pre-eval. /20').length,2);
 assert.equal(labels.filter(item=>item.value==='Exam /20').length,2);
 assert.ok(labels.some(item=>item.value==='11.25'));
 assert.ok(labels.every(item=>!item.value.startsWith('Born on')));
 assert.ok(items.filter(item=>item.kind==='box').every(item=>item.strokeWidth===.45));
});
test('report coefficients appear only for assessed subjects in the selected period',()=>{
 const s=demoData(),room=s.classes[1],result=calculate(s,room.id,1)[0];
 const row={...result.rows[0],coefficient:73,seq1:null,seq2:0,average:0,pre1:null,rawSeq1:null,pre2:0,rawSeq2:0,points:0};
 const single={...result,rows:[row],totalCoef:73};
 for(const period of ['term','first','second'] as const){
  const items=reportLayout(single,s.school,room,1,false,true,{template:'evaluation',period});
  const subject=items.find(item=>item.kind==='text'&&item.value===row.name);
  assert.ok(subject);
  assert.equal(items.some(item=>item.kind==='text'&&item.value==='73'&&Math.abs(item.y-subject.y)<1),period!=='first');
 }
 const blank={...single,rows:[{...row,seq2:null,average:null,pre2:null,rawSeq2:null}],totalCoef:0};
 assert.ok(!reportLayout(blank,s.school,room,1,false,true,{template:'classic'}).some(item=>item.kind==='text'&&item.value==='73'));
});
test('sequence reports show only selected assessment rankings and statistics',()=>{
 const s=demoData(),room=s.classes[1];
 s.school.assessment_structure='pre_evaluation';
 const base=calculate(s,room.id,1)[0];
 const makeResult=(id:string,pre:number|null,exam:number|null,other:number)=>({
  ...base,student:{...base.student,id},size:2,seq1:pre==null?exam:exam==null?pre:(pre+exam)/2,seq2:other,average:19,
  rows:[{...base.rows[0],pre1:pre,rawSeq1:exam,pre2:other,rawSeq2:other,seq1:pre==null?exam:exam==null?pre:(pre+exam)/2,seq2:other}]
 });
 const result=makeResult('a',12,18,4),peer=makeResult('b',16,10,20);
 for(const template of ['evaluation','progress'] as const)for(const period of ['first','second'] as const){
  const items=reportLayout(result,s.school,room,3,false,false,{template,period,classResults:[result,peer]});
  const labels=items.filter(item=>item.kind==='text');
  const sequence=period==='first'?5:6;
  const row=(label:string)=>{const item=labels.find(item=>item.value===label);assert.ok(item);return labels.filter(value=>Math.abs(value.y-item.y)<.01&&value.x>=item.x).map(value=>value.value)};
  assert.deepEqual(row(`Pre-evaluation ${sequence}`),period==='first'?['Pre-evaluation 5','12.00','2']:['Pre-evaluation 6','4.00','2']);
  assert.deepEqual(row(`Sequence ${sequence} exam`),period==='first'?['Sequence 5 exam','18.00','1']:['Sequence 6 exam','4.00','2']);
  assert.ok(labels.some(item=>item.value===`Class average: ${period==='first'?'14.00':'12.00'}`));
  assert.ok(labels.every(item=>!/^Term [123] results|Annual average/.test(item.value)));
 }
 const items=reportLayout(result,s.school,room,3,false,false,{template:'evaluation',period:'term',classResults:[result,peer]});
 assert.ok(items.some(item=>item.kind==='text'&&item.value==='Term 3 results'));
 assert.ok(items.some(item=>item.kind==='text'&&item.value.startsWith('Annual average')));
});
test('English and French batch PDFs create valid A4 pages for every student',async()=>{const s=demoData(),room=s.classes[1],results=calculate(s,room.id,1);let blob:import('node:buffer').Blob|undefined;const oldDoc=globalThis.document;Object.assign(globalThis,{document:{createElement:()=>({href:'',download:'',click(){blob=resolveObjectURL(this.href)}})}});try{for(const french of [false,true]){await downloadReports(results,s.school,room,1,french);assert.ok(blob);const doc=await PDFDocument.load(await blob.arrayBuffer());assert.equal(doc.getPageCount(),results.length);assert.ok(Math.abs(doc.getPage(0).getWidth()-595.28)<.01);assert.ok(Math.abs(doc.getPage(0).getHeight()-841.89)<.01);}}finally{Object.assign(globalThis,{document:oldDoc})}});
test('school-wide PDF mixes class languages and compact layouts with one page per student',async()=>{
 const s=demoData(),school={...s.school,report_email:'school@example.com',report_phone:'+237600000000',report_principal:'Principal'};
 const batches=s.classes.slice(1).map(room=>({school,room,results:calculate(s,room.id,1),term:1,french:room.section==='French',options:{template:'compact' as const}}));
 let blob:import('node:buffer').Blob|undefined;
 const oldDoc=globalThis.document;
 Object.assign(globalThis,{document:{createElement:()=>({href:'',download:'',click(){blob=resolveObjectURL(this.href)}})}});
 try{
  await downloadReportBatches(batches,'all-classes.pdf');
  assert.ok(blob);
  const doc=await PDFDocument.load(await blob.arrayBuffer());
  assert.equal(doc.getPageCount(),batches.reduce((sum,batch)=>sum+batch.results.length,0));
  for(const page of doc.getPages()){assert.ok(Math.abs(page.getWidth()-595.28)<.01);assert.ok(Math.abs(page.getHeight()-841.89)<.01)}
 }finally{Object.assign(globalThis,{document:oldDoc})}
});
