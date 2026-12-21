'use client';
import {useState,useEffect} from 'react';
import {Building2,Users,GraduationCap,FileCheck2,Download,Search,KeyRound,RefreshCw,Pencil,X} from 'lucide-react';
import {getSupabase} from '../lib/supabase';
import {generateTemporaryPassword} from '../lib/passwords';
import {saveBlob} from '../lib/excel';

export type SchoolInsight={school_id:string;classes:number;students:number;subjects:number;active_teachers:number;inactive_teachers:number;last_activity_at:string|null;sequence_submissions:Record<string,number>;term_reports:Record<string,{classes:number;reports:number}>};
type School={id:string;name:string;year:string;address:string};
type Member={user_id:string;name:string;email:string;phone_number?:string|null;role:'admin'|'teacher';active:boolean;assigned_classes:number};
const number=(value:number)=>value.toLocaleString();
export function PlatformInsights({schools,insights}:{schools:School[];insights:SchoolInsight[]}){
 const [sequence,setSequence]=useState(1),[query,setQuery]=useState('');
 const term=Math.ceil(sequence/2);
 const rows=schools.flatMap(school=>{const metrics=insights.find(item=>item.school_id===school.id);return metrics?[{school,metrics}]:[]});
 const visible=rows.filter(({school})=>[school.name,school.address,school.year].join(' ').toLowerCase().includes(query.toLowerCase()));
 const sum=(key:'classes'|'students'|'active_teachers'|'subjects')=>rows.reduce((total,{metrics})=>total+metrics[key],0);
 const reports=rows.reduce((total,{metrics})=>total+(metrics.term_reports[term]?.reports||0),0);
 async function exportSchools(){
  const {default:ExcelJS}=await import('exceljs');const workbook=new ExcelJS.Workbook(),sheet=workbook.addWorksheet('School overview');
  sheet.addRow(['School','Academic year','Classes','Students','Active teachers','Inactive teachers','Subjects','Submitted sequence '+sequence,'Approved student reports term '+term]);
  for(const {school,metrics} of visible)sheet.addRow([school.name,school.year,metrics.classes,metrics.students,metrics.active_teachers,metrics.inactive_teachers,metrics.subjects,metrics.sequence_submissions[sequence]||0,metrics.term_reports[term]?.reports||0]);
  sheet.getRow(1).font={bold:true};sheet.columns.forEach(column=>{column.width=25});sheet.views=[{state:'frozen',ySplit:1}];
  saveBlob(new Blob([await workbook.xlsx.writeBuffer() as ArrayBuffer]),'Acadely-school-overview.xlsx');
 }
 return <section className="owner-panel owner-insights">
  <div className="owner-panel-head"><div><h2>Current academic year</h2><p>Enrolment, active staff and submission progress across registered schools.</p></div><button className="button secondary" onClick={()=>void exportSchools()}><Download size={15}/> Excel</button></div>
  <div className="owner-insight-metrics">{[[Building2,'Classes',sum('classes')],[Users,'Students',sum('students')],[GraduationCap,'Active teachers',sum('active_teachers')],[FileCheck2,'Approved reports',reports]].map(([Icon,label,value])=>{const MetricIcon=Icon as typeof Building2;return <article key={String(label)}><MetricIcon size={18}/><small>{String(label)}</small><strong>{number(Number(value))}</strong></article>})}</div>
  <div className="owner-insight-filters"><label className="owner-search"><Search size={15}/><input placeholder="Find school" aria-label="Find school" value={query} onChange={event=>setQuery(event.target.value)}/></label><label>Sequence <select value={sequence} onChange={event=>setSequence(Number(event.target.value))}>{Array.from({length:6},(_,i)=><option key={i+1} value={i+1}>{i+1}</option>)}</select></label></div>
  <div className="table-scroll"><table><thead><tr><th>School</th><th>Classes</th><th>Students</th><th>Teachers</th><th>Submitted</th><th>Approved reports</th></tr></thead><tbody>{visible.map(({school,metrics})=>{const submitted=metrics.sequence_submissions[sequence]||0,percent=metrics.subjects?Math.round(submitted/metrics.subjects*100):0;return <tr key={school.id}><td><strong>{school.name}</strong><small>{school.year}</small></td><td>{metrics.classes}</td><td>{metrics.students}</td><td>{metrics.active_teachers}<small>{metrics.inactive_teachers} inactive</small></td><td><strong>{submitted}/{metrics.subjects}</strong><div className="owner-insight-track"><i style={{width:percent+'%'}}/></div><small>{percent}%</small></td><td>{metrics.term_reports[term]?.reports||0}</td></tr>})}</tbody></table>{!visible.length&&<p className="owner-empty">No matching schools.</p>}</div>
 </section>;
}

export function PlatformSchoolMembers({schoolId,token,onUpdated}:{schoolId:string;token:string;onUpdated:()=>Promise<void>}){
 const [members,setMembers]=useState<Member[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[query,setQuery]=useState(''),[target,setTarget]=useState<Member|null>(null),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[editing,setEditing]=useState<Member|null>(null);
 useEffect(()=>{let current=true;setLoading(true);setError('');setTarget(null);setEditing(null);setNotice('');setMembers([]);getSupabase()!.rpc('platform_school_members',{p_school:schoolId}).then(({data,error})=>{if(!current)return;if(error)setError(error.message);else setMembers(data);setLoading(false)});return()=>{current=false}},[schoolId]);
 async function editAdministrator(event:React.FormEvent<HTMLFormElement>){
  event.preventDefault();
  if(!editing||busy)return;
  const form=new FormData(event.currentTarget);
  setBusy(true);setError('');setNotice('');
  try{
   const name=String(form.get('name')).trim(),email=String(form.get('email')).trim().toLowerCase();
   const response=await fetch('/api/platform-admin/schools',{method:'PATCH',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({kind:'administrator',school_id:schoolId,user_id:editing.user_id,name,email})});
   const data=await response.json();if(!response.ok)throw Error(data.error);
   setMembers(current=>current.map(member=>member.user_id===editing.user_id?{...member,name,email}:member));
   setEditing(null);setNotice('Administrator details saved.');await onUpdated();
  }catch(reason){setError((reason as Error).message)}finally{setBusy(false)}
 }
 async function reset(){
  if(!target||busy)return;setBusy(true);setError('');setNotice('');
  try{const response=await fetch('/api/platform-admin/reset-password',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({school_id:schoolId,user_id:target.user_id,password})});const data=await response.json();if(!response.ok)throw Error(data.error);setNotice('Password reset. Share the new credentials privately.');}
  catch(error){setError((error as Error).message)}finally{setBusy(false)}
 }
 return <section className="owner-member-section"><div className="owner-panel-head"><div><h2>School accounts</h2><p>Administrators and teachers in this workspace.</p></div><label className="owner-search"><Search size={15}/><input placeholder="Search members" aria-label="Search members" value={query} onChange={event=>setQuery(event.target.value)}/></label></div>
 {loading?<p className="owner-empty">Loading accounts…</p>:<div className="table-scroll"><table><thead><tr><th>Name</th><th>Role</th><th>Status</th><th>Classes</th><th>Action</th></tr></thead><tbody>{members.filter(member=>[member.name,member.email,member.phone_number].join(' ').toLowerCase().includes(query.toLowerCase())).map(member=><tr key={member.user_id}><td><strong>{member.name}</strong><small>{[member.email,member.phone_number].filter(Boolean).join(' · ')}</small></td><td>{member.role==='admin'?'Administrator':'Teacher'}</td><td>{member.active?'Active':'Inactive'}</td><td>{member.assigned_classes}</td><td>{member.role==='admin'&&<div className="inline-controls"><button className="text-button" disabled={busy} onClick={()=>{setEditing(member);setTarget(null);setNotice('');setError('')}}><Pencil size={14}/> Edit</button><button className="text-button" disabled={busy} onClick={()=>{setEditing(null);setTarget(member);setPassword(generateTemporaryPassword());setNotice('');setError('')}}><KeyRound size={14}/> Reset</button></div>}</td></tr>)}</tbody></table></div>}
 {error&&!editing&&<p className="inline-error" role="alert">{error}</p>}
 {editing&&<div className="modal-backdrop" onClick={()=>{if(!busy)setEditing(null)}}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-admin-title" onClick={event=>event.stopPropagation()}>
  <header><h2 id="edit-admin-title">Edit administrator details</h2><button type="button" className="icon-button" aria-label="Close" disabled={busy} onClick={()=>setEditing(null)}><X size={18}/></button></header>
  <form key={editing.user_id} onSubmit={editAdministrator}>
   <label className="field"><span>Full name</span><input name="name" defaultValue={editing.name} autoFocus required minLength={2} maxLength={120}/></label>
   <label className="field"><span>Login email</span><input name="email" type="email" defaultValue={editing.email} required maxLength={254}/></label>
   {error&&<p className="inline-error" role="alert">{error}</p>}
   <div className="modal-actions"><button type="button" className="button secondary" disabled={busy} onClick={()=>setEditing(null)}>Cancel</button><button className="button primary" disabled={busy}>{busy?'Saving…':'Save changes'}</button></div>
  </form>
 </section></div>}
 {!target&&notice&&<p className="notice" role="status">{notice}</p>}
 {target&&<form className="owner-reset-form" onSubmit={event=>{event.preventDefault();void reset()}}><strong>Reset password for {target.name}</strong><span>{target.email}</span><label className="field"><span>Temporary password</span><input type="text" minLength={6} maxLength={128} required value={password} onChange={event=>setPassword(event.target.value)}/></label><div className="inline-controls"><button type="button" className="button secondary" disabled={busy} onClick={()=>setPassword(generateTemporaryPassword())}><RefreshCw size={14}/> Generate</button><button className="button primary" disabled={busy}>Reset password</button><button type="button" className="button secondary" disabled={busy} onClick={()=>{setTarget(null);setPassword('');setNotice('')}}>Close</button></div>{notice&&<p className="notice" role="status">{notice}</p>}</form>}
 </section>;
}
