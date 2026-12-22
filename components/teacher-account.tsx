'use client';
import {useState} from 'react';
import {Eye,EyeOff,RefreshCw,ShieldCheck} from 'lucide-react';
import type {Member} from '../lib/model';
import {getSupabase} from '../lib/supabase';
import {generateTemporaryPassword} from '../lib/passwords';

export default function TeacherAccount({teacher,schoolId,token,demo,onSaved}:{teacher:Member;schoolId:string;token:string;demo:boolean;onSaved:()=>Promise<unknown>}){
 const [whatsapp,setWhatsapp]=useState(teacher.whatsapp_number||'');
 const [password,setPassword]=useState(''),[visible,setVisible]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[active,setActive]=useState(teacher.active!==false);
 async function action(work:()=>Promise<void>){setBusy(true);setError('');setNotice('');try{await work()}catch(e){setError(String((e as {message?:string})?.message||e))}finally{setBusy(false)}}
 return <div className="teacher-account">
  <p className="dialog-copy"><strong>{teacher.name}</strong><br/>{[teacher.email,teacher.phone_number].filter(Boolean).join(' · ')}</p>
  <section><h3>Account access</h3><p>Deactivation blocks access to this school and retains marks and assignments. Replace or reassign subjects when needed.</p>
   <button className="button secondary" disabled={demo||busy} onClick={()=>{if(active&&!window.confirm(`Deactivate ${teacher.name}?`))return;void action(async()=>{
    const {error}=await getSupabase()!.rpc('set_teacher_active',{p_school:schoolId,p_user:teacher.user_id,p_active:!active});
    if(error)throw error;setActive(!active);setNotice(active?'Account deactivated.':'Account reactivated.');await onSaved();
   })}}>{active?'Deactivate account':'Reactivate account'}</button>
  </section>
  <section><h3>WhatsApp contact</h3><p>Academic notifications use this number when available, or the teacher's email otherwise.</p>
   <form onSubmit={event=>{event.preventDefault();void action(async()=>{
    const {error}=await getSupabase()!.rpc('notification_preferences',{p_school:schoolId,p_user:teacher.user_id,p_number:whatsapp.trim(),p_whatsapp:!!whatsapp.trim(),p_email:!!teacher.email});
    if(error)throw error;await onSaved();setNotice('Contact updated.');
   })}}>
    <label className="field"><span>WhatsApp number (optional)</span><input type="tel" value={whatsapp} onChange={event=>setWhatsapp(event.target.value)} pattern="[+][1-9][0-9]{7,14}" placeholder="+237676178054"/></label>
    <button className="button secondary" disabled={busy||demo}>Save contact</button>
   </form>
  </section>
  <section><h3>Reset password</h3><p>Choose a new password and share it privately with the teacher. Password changes remain optional after sign-in.</p>
   <form onSubmit={event=>{event.preventDefault();if(!window.confirm(`Reset the password for ${teacher.name}?`))return;void action(async()=>{
    const response=await fetch('/api/teacher-account',{method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},body:JSON.stringify({school_id:schoolId,user_id:teacher.user_id,password})});
    const data=await response.json();if(!response.ok)throw Error(data.error||'Reset failed');setNotice('Password reset. Share the new password securely.');setVisible(true);
   })}}>
    <label className="field"><span>New password</span><div className="password-input"><input required type={visible?'text':'password'} value={password} onChange={event=>setPassword(event.target.value)} minLength={6} maxLength={128} autoComplete="new-password"/><button type="button" aria-label={visible?'Hide password':'Show password'} onClick={()=>setVisible(!visible)}>{visible?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
    <div className="inline-controls"><button type="button" className="button secondary" onClick={()=>{setPassword(generateTemporaryPassword());setVisible(true)}}><RefreshCw size={15}/>Generate</button><button className="button primary" disabled={busy||demo}>Reset password</button></div>
   </form>
  </section>
  {error&&<p role="alert" className="inline-error">{error}</p>}{notice&&<p role="status" className="notice"><ShieldCheck size={18}/>{notice}</p>}
 </div>
}
