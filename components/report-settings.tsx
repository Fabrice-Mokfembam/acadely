'use client';
import {useState} from 'react';
import type {ReportTemplate,School} from '../lib/model';

export default function ReportSettings({school,busy,onSave}:{school:School;busy:boolean;onSave:(settings:{template:ReportTemplate;email:string;phone:string;principal:string})=>Promise<void>}){
 const [template,setTemplate]=useState<ReportTemplate>(school.report_template||'classic');
 return <form onSubmit={event=>{event.preventDefault();const data=new FormData(event.currentTarget);void onSave({template,email:String(data.get('email')),phone:String(data.get('phone')),principal:String(data.get('principal'))})}}>
  <label className="field"><span>Default report format</span><select value={template} onChange={event=>setTemplate(event.target.value as ReportTemplate)}><option value="classic">Classic · without photo</option><option value="photo">Classic · with photo</option><option value="compact">Compact · without photo</option></select></label>
  <label className="field"><span>School email</span><input name="email" type="email" maxLength={200} defaultValue={school.report_email||''}/></label>
  <label className="field"><span>Telephone</span><input name="phone" type="tel" maxLength={60} defaultValue={school.report_phone||''}/></label>
  <label className="field"><span>Principal name (optional)</span><input name="principal" maxLength={150} defaultValue={school.report_principal||''}/></label>
  <button className="button primary" disabled={busy}>Save report settings</button>
 </form>;
}
