import {emptyRemark, type Snapshot, type Operation, calculate, assessmentTerm,assessmentPeriods,classHasSavedMarks, validateMark, teachesSubject} from './model.ts';
export function demoData():Snapshot {
 const school={id:'demo-school',name:'Excellence Bilingual Academy',address:'Douala, Cameroon',year:'2026/2027'};
 const classes=[{id:'c1',name:'Form 1A',level:'Form 1',section:'English' as const},{id:'c2',name:'Form 1B',level:'Form 1',section:'English' as const},{id:'c3',name:'Sixième A',level:'Sixième',section:'French' as const}];
 const members=[{user_id:'admin',name:'School Administrator',email:'admin@example.com',role:'admin' as const},{user_id:'t1',name:'Mary Neba',email:'mary@example.com',role:'teacher' as const},{user_id:'t2',name:'Peter Tabi',email:'peter@example.com',role:'teacher' as const}];
 const names=['Amadou John','Alice Nfor','Brian Atem','Diane Ewane','Eric Mbah','Grace Akum','Mary Fonyuy','Peter Tabi'];
 const students=classes.flatMap((c,k)=>names.map((name,i)=>({id:`s${k}-${i}`,class_id:c.id,code:`ST${k+1}${String(i+1).padStart(3,'0')}`,name,dob:'2013-03-14'})));
 const subjects=classes.flatMap((c,k)=>['Mathematics','English Language','French','Physics','Chemistry','Biology','History','Computer Science'].map((name,i)=>({id:`sub${k}-${i}`,class_id:c.id,name,coefficient:[4,3,3,2,2,2,2,2][i],teacher_id:i%2?'t2':'t1'})));
 const marks=students.flatMap((student,j)=>subjects.filter(x=>x.class_id===student.class_id).flatMap((sub,i)=>[1,2].filter(q=>!(student.class_id==='c1'&&i===4&&q===2&&j%8===2)).map(sequence=>({student_id:student.id,subject_id:sub.id,sequence,value:Math.min(20,8+((j*3+i*2+sequence)%11)),status:'mark' as const,revision:1}))));
 const submissions=subjects.flatMap(sub=>[1,2].filter(q=>!(sub.class_id==='c1'&&sub.name==='Chemistry'&&q===2)).map(sequence=>({subject_id:sub.id,sequence,status:'submitted' as const,note:''})));
 return {school,role:'admin',user_id:'admin',classes,students,subjects,members,marks,submissions,remarks:students.map(s=>emptyRemark(s.id,1)),approvals:[]};
}
export function demoOperation(s:Snapshot,op:Operation):Snapshot{const next=structuredClone(s);const term=Number(op.term||1);
 if(op.kind==='import_academic')return (op.items as Operation[]).reduce(demoOperation,next);
 if(op.kind==='assign_class_master'){
  const item=op.item as {class_id:string;teacher_id:string|null};
  const room=next.classes.find(room=>room.id===item.class_id);
  if(!room)throw Error('Unknown class');
  if(item.teacher_id&&!next.subjects.some(subject=>subject.class_id===room.id&&teachesSubject(next,subject,item.teacher_id!)))throw Error('The class master or mistress must teach a subject in this class');
  room.class_master_id=item.teacher_id;
 }
 if(op.kind==='assign_subject_teachers'){
  const item=op.item as {id:string;teacher_id:string;co_teacher_ids:string[]};
  const subject=next.subjects.find(subject=>subject.id===item.id);
  if(!subject)throw Error('Unknown subject');
  subject.teacher_id=item.teacher_id;
  next.co_teachers=(next.co_teachers||[]).filter(assignment=>assignment.subject_id!==subject.id);
  for(const user_id of new Set(item.co_teacher_ids)){
   if(user_id!==item.teacher_id)next.co_teachers.push({subject_id:subject.id,user_id});
  }
 }
 if(op.kind==='save_marks'){const subject=next.subjects.find(x=>x.id===op.subject_id);if(!subject)throw Error('Unknown assignment');if(next.approvals.some(a=>a.class_id===subject.class_id&&a.term===assessmentTerm(Number(op.sequence))))throw Error('Results are approved. Reopen first.');if(next.approval_locks?.some(a=>a.subject_id===subject.id&&a.sequence===op.sequence)||next.submissions.some(a=>a.subject_id===subject.id&&a.sequence===op.sequence&&a.status==='submitted'))throw Error('Submission is locked. Reopen first.');for(const m of op.marks as Snapshot['marks']){if(m.status==='mark')validateMark(m.value);const old=next.marks.find(x=>x.student_id===m.student_id&&x.subject_id===subject.id&&x.sequence===op.sequence);if((old?.revision||0)!==m.revision)throw Error('Conflict: another device changed these marks. Refresh and review.');next.marks=next.marks.filter(x=>!(x.student_id===m.student_id&&x.subject_id===subject.id&&x.sequence===op.sequence));next.marks.push({...m,subject_id:subject.id,sequence:Number(op.sequence),revision:m.revision+1});}}
 if(op.kind==='save_marks')for(const m of (op.removed||[]) as Snapshot['marks'])next.marks=next.marks.filter(x=>!(x.student_id===m.student_id&&x.subject_id===op.subject_id&&x.sequence===op.sequence));
 if(op.kind==='submit'){const sub=next.subjects.find(x=>x.id===op.subject_id)!;if(next.approvals.some(a=>a.class_id===sub.class_id&&a.term===assessmentTerm(Number(op.sequence)))||next.approval_locks?.some(a=>a.subject_id===sub.id&&a.sequence===op.sequence))throw Error('Assessment locked.');if(!next.students.some(x=>x.class_id===sub.class_id))throw Error('This class needs students.');next.submissions=next.submissions.filter(x=>!(x.subject_id===op.subject_id&&x.sequence===op.sequence));next.submissions.push({subject_id:String(op.subject_id),sequence:Number(op.sequence),status:'submitted',note:''});}
 if(op.kind==='reopen_subject'){const sub=next.subjects.find(x=>x.id===op.subject_id)!;const term=assessmentTerm(Number(op.sequence));if(next.approvals.some(a=>a.class_id===sub.class_id&&a.term===term)){next.approval_locks=[...next.approval_locks||[],...next.subjects.filter(s=>s.class_id===sub.class_id).flatMap(s=>assessmentPeriods(next.school,term).map(sequence=>({subject_id:s.id,sequence})))];next.approvals=next.approvals.filter(a=>!(a.class_id===sub.class_id&&(a.term===term||a.term===3)));}next.approval_locks=next.approval_locks?.filter(a=>!(a.subject_id===sub.id&&a.sequence===op.sequence));next.submissions=next.submissions.filter(x=>!(x.subject_id===op.subject_id&&x.sequence===op.sequence));next.submissions.push({subject_id:String(op.subject_id),sequence:Number(op.sequence),status:'returned',note:String(op.note||'Please review marks.')});}
 if(op.kind==='approve'){if(!classHasSavedMarks(next,String(op.class_id),term))throw Error('Save at least one mark before approving results');if(term===3&&![1,2].every(previous=>next.approvals.some(a=>a.class_id===op.class_id&&a.term===previous)))throw Error('Approve terms 1 and 2 first');const results=calculate(next,String(op.class_id),term);next.approvals=next.approvals.filter(x=>!(x.class_id===op.class_id&&x.term===term));next.approvals.push({class_id:String(op.class_id),term,approved_at:new Date().toISOString(),results});}
 if(op.kind==='reopen_class'){
  const ids=new Set((op.class_ids as string[]|undefined)??[String(op.class_id)]);
  const periods=assessmentPeriods(next.school,term);
  for(const subject of next.subjects.filter(s=>ids.has(s.class_id))){
   for(const sequence of periods){
    const submission=next.submissions.find(s=>s.subject_id===subject.id&&s.sequence===sequence);
    const wasLocked=next.approvals.some(a=>a.class_id===subject.class_id&&a.term===term)||next.approval_locks?.some(a=>a.subject_id===subject.id&&a.sequence===sequence);
    if(submission?.status==='submitted'||(wasLocked&&next.marks.some(m=>m.subject_id===subject.id&&m.sequence===sequence))){
     if(submission){submission.status='returned';submission.note='Class results reopened for correction.';}
     else next.submissions.push({subject_id:subject.id,sequence,status:'returned',note:'Class results reopened for correction.'});
    }
   }
  }
  next.approval_locks=next.approval_locks?.filter(a=>!(periods.includes(a.sequence)&&next.subjects.some(s=>s.id===a.subject_id&&ids.has(s.class_id))));
  next.approvals=next.approvals.filter(a=>!(ids.has(a.class_id)&&(a.term===term||a.term===3)));
 }
 if(op.kind==='remark'){const r=op.remark as Snapshot['remarks'][number];if(next.approvals.some(a=>a.class_id===next.students.find(s=>s.id===r.student_id)?.class_id&&a.term===r.term))throw Error('Reopen results before editing remarks.');next.remarks=next.remarks.filter(x=>!(x.student_id===r.student_id&&x.term===r.term));next.remarks.push(r);}
 for(const entity of ['student','subject']){const table=entity==='student'?'students':'subjects';if(op.kind===`update_${entity}`){const item=op.item as {id:string};(next[table] as unknown as {id:string}[])=(next[table] as unknown as {id:string}[]).map(x=>x.id===item.id?item:x);}if(op.kind===`delete_${entity}`){const id=(op.item as {id:string}).id;(next[table] as unknown as {id:string}[])=(next[table] as unknown as {id:string}[]).filter(x=>x.id!==id);next.marks=next.marks.filter(m=>entity==='student'?m.student_id!==id:m.subject_id!==id);}}
 if(op.kind==='import_students')next.students.push(...op.items as Snapshot['students']);
 if(op.kind==='school')next.school={...next.school,...op.school as object};
 if(op.kind==='class')next.classes.push(op.item as Snapshot['classes'][number]);
 if(op.kind==='class_classification'){
  const item=op.item as Pick<Snapshot['classes'][number],'id'|'education_type'|'specialization'>;
  const room=next.classes.find(room=>room.id===item.id);
  if(!room)throw Error('Unknown class');
  Object.assign(room,item);
 }
 if(op.kind==='student')next.students.push(op.item as Snapshot['students'][number]);
 if(op.kind==='subject')next.subjects.push(op.item as Snapshot['subjects'][number]);
 if(op.kind==='assign_subject_teachers'||op.kind==='delete_subject'){
  for(const room of next.classes){
   const master=room.class_master_id;
   if(master&&!next.subjects.some(subject=>subject.class_id===room.id&&teachesSubject(next,subject,master)))room.class_master_id=null;
  }
 }
 return next;}
