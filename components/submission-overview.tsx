'use client';

import {useState} from 'react';
import {ArrowRight,CheckCircle2,Clock,Search,RotateCcw,Pencil} from 'lucide-react';
import {assessmentLabel,teachesSubject,type Snapshot,type ClassRoom} from '../lib/model';
import {classLabel} from '../lib/education';

const statuses = {
 empty: {label:'No marks entered',color:'gray',icon:Clock},
 entered: {label:'Marks entered',color:'amber',icon:Pencil},
 submitted: {label:'Submitted',color:'green',icon:CheckCircle2},
 returned: {label:'Reopened',color:'violet',icon:RotateCcw},
} as const;

export default function SubmissionOverview({snapshot,classes,term,sequence,onOpen}:{snapshot:Snapshot;classes:ClassRoom[];term:number;sequence:number;onOpen:(classId:string,subjectId:string,sequence:number)=>void}){
 const [classId,setClassId]=useState(''),[status,setStatus]=useState('all'),[query,setQuery]=useState('');
 const selectedClass=classes.find(room=>room.id===classId);
 const studentsByClass=new Map<string,Set<string>>();
 for(const student of snapshot.students){
  const students=studentsByClass.get(student.class_id)??new Set<string>();
  students.add(student.id);
  studentsByClass.set(student.class_id,students);
 }
 const marksBySubject=new Map<string,Set<string>>();
 for(const mark of snapshot.marks){
  if(mark.sequence!==sequence||(mark.status==='mark'&&mark.value==null))continue;
  const students=marksBySubject.get(mark.subject_id)??new Set<string>();
  students.add(mark.student_id);
  marksBySubject.set(mark.subject_id,students);
 }
 const rows=classes.filter(room=>!selectedClass||room.id===selectedClass.id).flatMap(room=>snapshot.subjects.filter(subject=>subject.class_id===room.id).map(subject=>{
  const teachers=snapshot.members.filter(member=>member.role==='teacher'&&teachesSubject(snapshot,subject,member.user_id));
  const submission=snapshot.submissions.find(item=>item.subject_id===subject.id&&item.sequence===sequence);
  const submittedBy=snapshot.members.find(member=>member.user_id===submission?.submitted_by);
  const roster=studentsByClass.get(room.id);
  const entered=[...(marksBySubject.get(subject.id)??[])].filter(studentId=>roster?.has(studentId)).length;
  const state: keyof typeof statuses=submission?.status??(entered?'entered':'empty');
  return {room,subject,teachers,state,entered,total:roster?.size??0,submittedBy,submittedAt:submission?.updated_at};
 })).sort((a,b)=>a.room.name.localeCompare(b.room.name)||a.subject.name.localeCompare(b.subject.name));
 const visible=rows.filter(row=>(status==='all'||row.state===status)&&[classLabel(row.room),row.subject.name,...row.teachers.map(teacher=>teacher.name+' '+teacher.email+' '+(teacher.phone_number||'')),row.submittedBy?.name].join(' ').toLowerCase().includes(query.toLowerCase()));
 return <section className="panel submission-overview">
  <div className="section-heading"><div><h2>Submission overview</h2><p>Term {term} · {assessmentLabel(sequence)} · {selectedClass?classLabel(selectedClass):'All classes'}</p></div></div>
  <div className="submission-overview-filters">
   <label className="field"><span>Class</span><select aria-label="Class" value={selectedClass?.id||''} onChange={event=>setClassId(event.target.value)}><option value="">All classes</option>{classes.map(room=><option key={room.id} value={room.id}>{classLabel(room)}</option>)}</select></label>
   <label className="field"><span>Status</span><select aria-label="Status" value={status} onChange={event=>setStatus(event.target.value)}><option value="all">All statuses</option>{Object.entries(statuses).map(([key,item])=><option key={key} value={key}>{item.label}</option>)}</select></label>
   <label className="field"><span>Search</span><span className="search-box"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Teacher or subject…" /></span></label>
  </div>
  <div className="submission-overview-metrics">
   {Object.entries(statuses).map(([key,item])=><article key={key}><span><item.icon size={17}/> {item.label}</span><strong>{rows.filter(row=>row.state===key).length}</strong><small>Subjects</small></article>)}
  </div>
  <div className="table-scroll"><table aria-label="Teacher and subject submission overview"><thead><tr><th>Class</th><th>Subject</th><th>Assigned teachers</th><th>Status</th><th>Students with marks</th><th>Submitted by</th><th>Action</th></tr></thead><tbody>
   {visible.map(row=><tr key={row.subject.id}><td><strong>{classLabel(row.room)}</strong></td><td><strong>{row.subject.name}</strong></td><td>{row.teachers.length?row.teachers.map(teacher=><div key={teacher.user_id} className="submission-overview-teacher">{teacher.name}{teacher.active===false?' (Inactive)':''}</div>):'Unassigned'}</td><td><span className="status"><i className={'status-dot '+statuses[row.state].color}/>{statuses[row.state].label}</span>{row.state==='entered'&&<small>Saved, awaiting submission</small>}</td><td><strong>{row.entered}</strong> of {row.total}</td><td>{row.state==='submitted'?<>{row.submittedBy?.name||'—'}{row.submittedAt&&<small>{new Date(row.submittedAt).toLocaleString()}</small>}</>:'—'}</td><td><button className="text-button" onClick={()=>onOpen(row.room.id,row.subject.id,sequence)}>View marks <ArrowRight size={14}/></button></td></tr>)}
   {!visible.length&&<tr><td colSpan={7}>No subjects match these filters.</td></tr>}
  </tbody></table></div>
  <p className="submission-overview-note">Student counts include saved marks, recorded absences and exemptions. Blank marks are allowed.</p>
 </section>;
}
