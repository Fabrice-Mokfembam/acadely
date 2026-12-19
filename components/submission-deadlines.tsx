'use client';
import {useEffect,useState} from 'react';
import {assessmentLabel,assessmentPeriods} from '../lib/model';
import type {Operation,Snapshot} from '../lib/model';
import type {AcademicData} from '../lib/academic-management';
import {getSupabase} from '../lib/supabase';

export default function SubmissionDeadlines({snapshot,transact,busy,demo}:{
 snapshot:Snapshot;transact:(operation:Operation)=>Promise<void>;busy:boolean;demo:boolean;
}){
 const [deadlines,setDeadlines]=useState<AcademicData['deadlines']>([]);
 const [error,setError]=useState('');
 const [working,setWorking]=useState(false);
 const [ready,setReady]=useState(false);
 useEffect(()=>{
  let active=true;
  if(demo)return;
  void getSupabase()?.rpc('academic_management',{p_school:snapshot.school.id}).then(({data,error})=>{
   if(!active)return;
   if(error){setError(error.message);setReady(false)}else{setDeadlines((data as AcademicData).deadlines);setReady(true)}
  });
  return()=>{active=false};
 },[snapshot,demo]);
 async function save(sequence:number,value:string){
  setWorking(true);setError('');
  try{
   const closes_at=value?new Date(value).toISOString():null;
   await transact({kind:'set_deadline',item:{sequence,closes_at}});
   setDeadlines(current=>[...current.filter(item=>item.sequence!==sequence),...(closes_at?[{sequence,closes_at}]:[])]);
  }catch(e){setError(String((e as {message?:string})?.message||e))}finally{setWorking(false)}
 }
 return <details className="panel academic-secondary">
  <summary><strong>Submission deadlines</strong><small>Optional sequence closing dates for {snapshot.school.year}</small></summary>
  <div className="academic-form"><p className="form-hint">Set or clear closing dates. Administrators can still make authorized corrections.</p></div>
  {error&&<p className="form-hint" role="alert">{error}</p>}
  {[1,2,3].flatMap(term=>assessmentPeriods(snapshot.school,term)).map(sequence=>{
   const existing=deadlines.find(item=>item.sequence===sequence)?.closes_at;
   const date=existing?new Date(existing):null;
   const local=date?new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16):'';
   return <form key={sequence+':'+local} className="academic-form" onSubmit={event=>{event.preventDefault();void save(sequence,String(new FormData(event.currentTarget).get('deadline')||''))}}>
    <strong>{assessmentLabel(sequence)}</strong><input aria-label={`Sequence ${sequence} deadline`} type="datetime-local" name="deadline" defaultValue={local}/>
    <button className="button secondary" disabled={busy||working||demo||!ready}>Save</button>
    <button type="button" className="text-button" disabled={busy||working||demo||!ready} onClick={()=>void save(sequence,'')}>Clear</button>
   </form>
  })}
 </details>
}
