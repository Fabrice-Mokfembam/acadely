'use client';
import {classLabel} from '../lib/education';
import {useEffect,useState} from 'react';
import {assessmentLabel,assessmentTerm} from '../lib/model';
import type {Snapshot,Subject,Operation} from '../lib/model';
import {getSupabase} from '../lib/supabase';
import type {AcademicData} from '../lib/academic-management';
import {offline,cacheKey} from '../lib/offline';

export default function BulkSubmission({snapshot, subjects, sequence, busy, demo, pending, onSubmit}:{
 snapshot:Snapshot; subjects:Subject[]; sequence:number; busy:boolean; demo:boolean; pending:boolean; onSubmit:(operation:Operation)=>Promise<unknown>;
}){
 const [deadline,setDeadline]=useState<string>();
 const [selection,setSelection]=useState<string[]>([]);
 const [error,setError]=useState('');
 const [working,setWorking]=useState(false);
 useEffect(()=>{
  let active=true;
  setSelection([]);setDeadline(undefined);
  if(!demo)void getSupabase()?.rpc('academic_management',{p_school:snapshot.school.id}).then(({data})=>{
    if(active)setDeadline((data as AcademicData|undefined)?.deadlines.find(item=>item.sequence===sequence)?.closes_at);
  });
  return()=>{active=false};
 },[snapshot,sequence,demo]);
 const ready=subjects.filter(subject=>{
  const roster=snapshot.students.filter(student=>student.class_id===subject.class_id);
  return roster.length>0&&!snapshot.submissions.some(item=>item.subject_id===subject.id&&item.sequence===sequence&&item.status==='submitted')&&!snapshot.approvals.some(item=>item.class_id===subject.class_id&&item.term===assessmentTerm(sequence))&&!snapshot.approval_locks?.some(item=>item.subject_id===subject.id&&item.sequence===sequence)&&!snapshot.approved_classes?.some(item=>item.class_id===subject.class_id&&item.term===assessmentTerm(sequence))&&roster.some(student=>snapshot.marks.some(mark=>mark.student_id===student.id&&mark.subject_id===subject.id&&mark.sequence===sequence));
 });
 const selected=selection.filter(id=>ready.some(subject=>subject.id===id));
 return <section className="panel"><div className="section-heading"><div><h2>Bulk submission</h2><p>{assessmentLabel(sequence)} · Submit saved assignments together. Leave unassessed students blank.</p>{deadline&&<p>Deadline: {new Date(deadline).toLocaleString()}</p>}</div></div>
 <div className="academic-form"><button type="button" className="button secondary" onClick={()=>setSelection(ready.map(subject=>subject.id))}>Select all ready</button><button type="button" className="button primary" disabled={busy||working||pending||demo||!selected.length||(snapshot.role!=='admin'&&!!deadline&&Date.parse(deadline)<=Date.now())} onClick={async()=>{if(!window.confirm(`Submit ${selected.length} assignments?`))return;setWorking(true);setError('');try{
  const key=cacheKey(snapshot.user_id,snapshot.school.id);
  if((await offline.drafts.bulkGet(selected.map(id=>`${key}:${id}:${sequence}`))).some(Boolean))throw Error('Save local drafts for the selected assignments before submitting.');
  await onSubmit({kind:'bulk_submit',sequence,subject_ids:selected});setSelection([]);
 }catch(e){setError(String((e as {message?:string})?.message||e))}finally{setWorking(false)}}}>Submit selected ({selected.length})</button></div>
 {pending&&<p className="form-hint">Save and sync pending drafts before bulk submission.</p>}{error&&<p className="form-hint" role="alert">{error}</p>}
 <div className="table-scroll"><table><thead><tr><th>Select</th><th>Class</th><th>Subject</th></tr></thead><tbody>{ready.map(subject=><tr key={subject.id}><td><input type="checkbox" aria-label={`Select ${subject.name}`} checked={selected.includes(subject.id)} onChange={event=>setSelection(current=>event.target.checked?[...current,subject.id]:current.filter(id=>id!==subject.id))}/></td><td>{snapshot.classes.filter(room=>room.id===subject.class_id).map(classLabel)[0]}</td><td>{subject.name}</td></tr>)}</tbody></table></div>{!ready.length&&<p className="form-hint">No saved assignments are ready for submission.</p>}</section>
}
