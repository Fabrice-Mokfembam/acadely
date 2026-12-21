'use client';

import {classLabel} from '../lib/education';
import {useState} from 'react';
import {teachesSubject,type Member,type Operation,type Snapshot} from '../lib/model';

type AssignmentRole='none'|'primary'|'additional';

export default function TeacherAssignmentEditor({snapshot,teacher,onSave,busy}:{
 snapshot:Snapshot;
 teacher:Member;
 onSave:(operations:Operation[])=>Promise<void>;
 busy:boolean;
}){
 const [roles,setRoles]=useState<Record<string,AssignmentRole>>({});
 const [newSubjects,setNewSubjects]=useState<Snapshot['subjects']>([]);
 const [classFilter,setClassFilter]=useState('');
 const [name,setName]=useState('');
 const [coefficient,setCoefficient]=useState('2');
 const [error,setError]=useState('');
 const teacherId=teacher.user_id;
 const currentRole=(subject:Snapshot['subjects'][number]):AssignmentRole=>subject.teacher_id===teacherId?'primary':teachesSubject(snapshot,subject,teacherId)?'additional':'none';
 const coTeachers=(id:string)=>(snapshot.co_teachers||[]).filter(co=>co.subject_id===id).map(co=>co.user_id);
 const isActive=(id:string)=>snapshot.members.some(member=>member.user_id===id&&member.active!==false);
 const changes=snapshot.subjects.filter(subject=>roles[subject.id]!==undefined&&roles[subject.id]!==currentRole(subject));
 const operations=changes.map(subject=>{
  const role=roles[subject.id], previous=currentRole(subject);
  const others=coTeachers(subject.id).filter(id=>id!==teacherId&&isActive(id));
  let primary=subject.teacher_id;
  if(role==='primary')primary=teacherId;
  else if(previous==='primary'){
   primary=others[0];
  }
  if(role==='additional')others.push(teacherId);
  return {kind:'assign_subject_teachers',item:{id:subject.id,teacher_id:primary,co_teacher_ids:others.filter(id=>id!==primary)}};
 });
 const pending=changes.length+newSubjects.length;
 return <div className="teacher-assignment-editor">
  <p className="dialog-copy"><strong>{teacher.name}</strong><br/>Select subjects across classes. Primary teachers appear on report cards. Additional teachers share mark entry access.</p>
  <label className="field"><span>Filter by class</span><select value={classFilter} onChange={event=>setClassFilter(event.target.value)}><option value="">All classes</option>{snapshot.classes.map(room=><option key={room.id} value={room.id}>{classLabel(room)}</option>)}</select></label>
  <div className="teacher-assignment-list">
   {snapshot.classes.filter(room=>!classFilter||room.id===classFilter).map(room=><section key={room.id}>
    <h3>{classLabel(room)}</h3>
    {snapshot.subjects.filter(subject=>subject.class_id===room.id).map(subject=>{
     const previous=currentRole(subject), hasReplacement=coTeachers(subject.id).some(id=>id!==teacherId&&isActive(id));
     const canRemove=previous!=='primary'||hasReplacement;
     return <label className="teacher-assignment-option" key={subject.id}><span>{subject.name}<small>{previous==='none'?'Currently '+(snapshot.members.find(member=>member.user_id===subject.teacher_id&&member.role==='teacher')?.name||'unassigned'):previous==='primary'?'Primary teacher':'Additional teacher'}</small></span><select aria-label={room.name+' '+subject.name} value={roles[subject.id]??previous} onChange={event=>setRoles(old=>({...old,[subject.id]:event.target.value as AssignmentRole}))}><option value="none" disabled={!canRemove||previous==='additional'&&!isActive(subject.teacher_id)}>Unassigned</option><option value="primary">Primary teacher</option><option value="additional" disabled={!canRemove||previous!=='primary'&&!isActive(subject.teacher_id)}>Additional teacher</option></select></label>;
    })}
    {newSubjects.filter(subject=>subject.class_id===room.id).map(subject=><div className="teacher-assignment-option" key={subject.id}><span>{subject.name}<small>New subject · coefficient {subject.coefficient}</small></span><button className="text-button" onClick={()=>setNewSubjects(old=>old.filter(item=>item.id!==subject.id))}>Remove</button></div>)}
    {!snapshot.subjects.some(subject=>subject.class_id===room.id)&&!newSubjects.some(subject=>subject.class_id===room.id)&&<p className="form-hint">No subjects in this class yet.</p>}
   </section>)}
   {!snapshot.classes.length&&<p className="form-hint">Create a class in Academic setup first.</p>}
  </div>
  {classFilter&&<form className="teacher-new-subject" onSubmit={event=>{
   event.preventDefault();setError('');
   const trimmed=name.trim(),weight=Number(coefficient);
   if(!trimmed||!Number.isFinite(weight)||weight<0.1||weight>100)return;
   if([...snapshot.subjects,...newSubjects].some(subject=>subject.class_id===classFilter&&subject.name.toLowerCase()===trimmed.toLowerCase())){setError('This subject already exists in the selected class.');return;}
   setNewSubjects(old=>[...old,{id:crypto.randomUUID(),class_id:classFilter,name:trimmed,coefficient:weight,teacher_id:teacherId}]);setName('');
  }}><h3>Add a subject to this class</h3><label className="field"><span>Subject name</span><input required value={name} onChange={event=>setName(event.target.value)}/></label><label className="field"><span>Coefficient</span><input type="number" min="0.1" max="100" step="0.1" required value={coefficient} onChange={event=>setCoefficient(event.target.value)}/></label><button className="button secondary" disabled={busy}>Add subject</button></form>}
  {error&&<p className="form-hint" role="alert">{error}</p>}
  <p className="form-hint">Changing a primary teacher replaces the existing primary assignment. Existing additional teachers remain assigned. A primary teacher can only be removed if another teacher can take over.</p>
  <button className="button primary" disabled={busy||!pending} onClick={()=>onSave([...operations,...newSubjects.map(item=>({kind:'subject',item}))].map(operation=>({...operation,operation_id:crypto.randomUUID()})))}>Save {pending||''} {pending===1?'change':'changes'}</button>
 </div>;
}
