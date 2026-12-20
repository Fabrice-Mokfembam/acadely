import test from 'node:test';
import assert from 'node:assert/strict';
import {demoData} from '../lib/demo.ts';
import {groupedResults,resultGroupRooms,resultLevelKey} from '../lib/result-groups.ts';

test('technical trades share one rank while all programmes combine the level only',()=>{
 const s=demoData();
 s.classes=[{id:'g',name:'Form 3',level:'Form 3',section:'English',education_type:'General'},{id:'c',name:'Form 3 Commercial',level:'Form 3',section:'English',education_type:'Commercial'},{id:'t1',name:'Form 3 Building',level:'Form 3',section:'English',education_type:'Technical'},{id:'t2',name:'Form 3 Fashion',level:'Form 3',section:'English',education_type:'Technical'},{id:'f',name:'Form 3 French',level:'Form 3',section:'French'},{id:'next',name:'Form 4',level:'Form 4',section:'English'}];
 s.students=s.classes.map(c=>({id:c.id,class_id:c.id,name:c.name,code:c.id,dob:''}));
 s.subjects=s.classes.map(c=>({id:c.id,class_id:c.id,name:c.id==='t2'?'Fashion':'Mathematics',coefficient:c.id==='t2'?8:2,teacher_id:'admin'}));
 s.marks=s.classes.flatMap((c,i)=>[{student_id:c.id,subject_id:c.id,sequence:1,value:[12,18,11,15,20,20][i],status:'mark' as const,revision:1}]);
 const key=resultLevelKey(s.classes[0]);
 const all=groupedResults(s,resultGroupRooms(s.classes,key,'All programmes'),1);
 assert.equal(all.length,4);assert.ok(all.every(r=>r.size===4));assert.equal(all.find(r=>r.student.id==='t2')?.position,2);assert.equal(all.find(r=>r.student.id==='t2')?.totalCoef,8);
 const technical=groupedResults(s,resultGroupRooms(s.classes,key,'Technical'),1);
 assert.equal(technical.length,2);assert.equal(technical.find(r=>r.student.id==='t2')?.position,1);assert.ok(technical.every(r=>r.size===2));
});
