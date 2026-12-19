import test from 'node:test';
import assert from 'node:assert/strict';
import {demoData} from '../lib/demo.ts';
import {createTeacherList,createTeacherListPdf} from '../lib/teacher-lists.ts';
import {PDFDocument} from 'pdf-lib';

test('teacher list groups subjects by class, including co-teachers and unassigned accounts',()=>{
 const snapshot=demoData();
 snapshot.classes[0].class_master_id='t2';
 snapshot.co_teachers=[{subject_id:snapshot.subjects[0].id,user_id:'t2'}];
 snapshot.members.push({user_id:'t3',name:'Amina',email:'',phone_number:'+237676000001',role:'teacher'});
 const list=createTeacherList(snapshot);
 assert.deepEqual(list.map(entry=>entry.teacher.name),['Amina','Mary Neba','Peter Tabi']);
 assert.equal(list[0].classes.length,0);
 const room=list[2].classes.find(item=>item.id==='c1')!;
 assert.ok(room.subjects.includes('Mathematics'));
 assert.equal(room.classMaster,true);
});

test('teacher list PDF paginates large school directories',async()=>{
 const snapshot=demoData();
 snapshot.members.push(...Array.from({length:40},(_,i)=>({user_id:`extra${i}`,name:`Teacher ${i}`,email:'',role:'teacher' as const,phone_number:'+237676000001'})));
 const pdf=await PDFDocument.load(await (await createTeacherListPdf(snapshot)).save());
 assert.ok(pdf.getPageCount()>1);
 assert.ok(pdf.getPages().every(page=>Math.abs(page.getWidth()-841.89)<.01&&Math.abs(page.getHeight()-595.28)<.01));
});
