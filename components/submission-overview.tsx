'use client';

import {useState} from 'react';
import {ArrowRight,CheckCircle2,Clock,Search,RotateCcw} from 'lucide-react';
import {assessmentLabel,teachesSubject,type Snapshot,type ClassRoom} from '../lib/model';
import {classification} from '../lib/education';

export default function SubmissionOverview({snapshot,classes,term,sequence,onOpen}:{snapshot:Snapshot;classes:ClassRoom[];term:number;sequence:number;onOpen:(classId:string,subjectId:string,sequence:number)=>void}){
 const [classId,setClassId]=useState(''),[status,setStatus]=useState('all'),[query,setQuery]=useState('');
 const selectedClass=classes.find(room=>room.id===classId);
 const rows=classes.filter(room=>!selectedClass||room.id===selectedClass.id).flatMap(room=>snapshot.subjects.filter(subject=>subject.class_id===room.id).map(subject=>{
  const teachers=snapshot.members.filter(member=>teachesSubject(snapshot,subject,member.user_id));
  const submission=snapshot.submissions.find(item=>item.subject_id===subject.id&&item.sequence===sequence);
  const submittedBy=snapshot.members.find(member=>member.user_id===submission?.submitted_by);
  return {room,subject,teachers,state:submission?.status||'outstanding',submittedBy,submittedAt:submission?.updated_at};
 })).sort((a,b)=>a.room.name.localeCompare(b.room.name)||a.subject.name.localeCompare(b.subject.name));
 const submitted=rows.filter(row=>row.state==='submitted').length;
 const returned=rows.filter(row=>row.state==='returned').length;
 const visible=rows.filter(row=>(status==='all'||(status==='pending'?row.state!=='submitted':row.state===status))&&[row.room.name,row.subject.name,...row.teachers.map(teacher=>teacher.name+' '+teacher.email+' '+(teacher.phone_number||'')),row.submittedBy?.name].join(' ').toLowerCase().includes(query.toLowerCase()));
 const progress=rows.length?Math.round(submitted/rows.length*100):0;
 return <section className="panel submission-overview">
  <div className="section-heading"><div><h2>Submission overview</h2><p>Term {term} · {assessmentLabel(sequence)} · {selectedClass?.name||'All classes'}</p></div></div>
  <div className="submission-overview-filters">
   <label className="field"><span>Class</span><select aria-label="Class" value={selectedClass?.id||''} onChange={event=>setClassId(event.target.value)}><option value="">All classes</option>{classes.map(room=><option key={room.id} value={room.id}>{room.name} · {classification(room)}</option>)}</select></label>
   <label className="field"><span>Status</span><select aria-label="Status" value={status} onChange={event=>setStatus(event.target.value)}><option value="all">All statuses</option><option value="submitted">Submitted</option><option value="pending">All outstanding</option><option value="outstanding">Not submitted</option><option value="returned">Returned for correction</option></select></label>
   <label className="field"><span>Search</span><span className="search-box"><Search size={16}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Teacher or subject…" /></span></label>
  </div>
  <div className="submission-overview-metrics">
   <article><span><CheckCircle2 size={17}/> Submitted</span><strong>{submitted} / {rows.length}</strong><div className="progress-track"><i style={{width:progress+'%'}}/></div><small>{progress}% completion</small></article>
   <article><span><Clock size={17}/> Outstanding</span><strong>{rows.length-submitted}</strong><small>{rows.length-submitted-returned} awaiting submission</small></article>
   <article><span><RotateCcw size={17}/> Returned</span><strong>{returned}</strong><small>Awaiting corrections</small></article>
  </div>
  <div className="table-scroll"><table aria-label="Teacher and subject submission overview"><thead><tr><th>Class</th><th>Subject</th><th>Assigned teachers</th><th>Status</th><th>Submitted by</th><th>Action</th></tr></thead><tbody>
   {visible.map(row=><tr key={row.subject.id}><td><strong>{row.room.name}</strong><small>{row.room.section}</small></td><td><strong>{row.subject.name}</strong></td><td>{row.teachers.length?row.teachers.map(teacher=><div key={teacher.user_id} className="submission-overview-teacher">{teacher.name}{teacher.active===false?' (Inactive)':''}</div>):'Unassigned'}</td><td><span className="status"><i className={`status-dot ${row.state==='submitted'?'green':row.state==='returned'?'violet':'amber'}`}/>{row.state==='submitted'?'Submitted':row.state==='returned'?'Returned':'Not submitted'}</span></td><td>{row.state==='submitted'?<>{row.submittedBy?.name||'—'}{row.submittedAt&&<small>{new Date(row.submittedAt).toLocaleString()}</small>}</>:'—'}</td><td><button className="text-button" onClick={()=>onOpen(row.room.id,row.subject.id,sequence)}>View marks <ArrowRight size={14}/></button></td></tr>)}
   {!visible.length&&<tr><td colSpan={6}>No submissions match these filters.</td></tr>}
  </tbody></table></div>
  <p className="submission-overview-note">One submission is counted per subject and sequence, including subjects shared by several teachers.</p>
 </section>;
}
