import test from 'node:test';
import assert from 'node:assert/strict';
import {demoData} from '../lib/demo.ts';
import {createClassList,createClassListPdf,createClassListWorkbook} from '../lib/class-lists.ts';
import {PDFDocument} from 'pdf-lib';

test('class lists keep alphabetical student order, blank cells and saved mark statuses',()=>{
 const snapshot=demoData(),room=snapshot.classes[0],subject=snapshot.subjects.find(item=>item.class_id===room.id)!;
 const students=snapshot.students.filter(item=>item.class_id===room.id);
 snapshot.marks=snapshot.marks.filter(mark=>mark.subject_id!==subject.id);
 snapshot.marks.push({student_id:students[0].id,subject_id:subject.id,sequence:1,status:'mark',value:0,revision:1},{student_id:students[0].id,subject_id:subject.id,sequence:2,status:'absent',value:null,revision:1},{student_id:students[0].id,subject_id:subject.id,sequence:3,status:'exempt',value:null,revision:1});
 const options={room,subject,sequences:[1,2,3,4,5,6],french:false};
 const blank=createClassList(snapshot,{...options,prefill:false});
 assert.equal(blank.rows.length,students.length);assert.ok(blank.rows.every(row=>row.slice(3).every(value=>value==='')));
 const filled=createClassList(snapshot,{...options,prefill:true});
 assert.deepEqual(filled.rows.find(row=>row[1]===students[0].code)?.slice(3),[0,'ABS','EX','','','']);
 assert.deepEqual(filled.rows.map(row=>row[2]),students.map(student=>student.name).sort((a,b)=>a.localeCompare(b)));
});
test('class list exports support large classes, repeated PDF pages and editable Excel cells',async()=>{
 const snapshot=demoData(),room=snapshot.classes[0];
 snapshot.students=Array.from({length:40},(_,index)=>({id:String(index),class_id:room.id,code:'ST'+index,name:'Student '+index,dob:''}));
 const list=createClassList(snapshot,{room,sequences:[1,2,3,4,5,6],prefill:false,french:false});
 const pdf=await PDFDocument.load(await (await createClassListPdf(list)).save());
 assert.equal(pdf.getPageCount(),3);
 assert.ok(pdf.getPages().every(page=>Math.abs(page.getWidth()-841.89)<.01&&Math.abs(page.getHeight()-595.28)<.01));
 const workbook=await createClassListWorkbook(list),sheet=workbook.worksheets[0];
 assert.equal(sheet.rowCount,45);assert.equal(sheet.getRow(5).getCell(9).value,'Seq. 6 /20');
 assert.equal(sheet.getRow(6).getCell(4).value,'');assert.equal(sheet.getRow(45).getCell(1).value,40);
});
