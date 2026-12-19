'use client';
import {useState,type FormEvent} from 'react';
import type {ClassRoom,EducationType,Section} from '../lib/model';
import {educationTypes,subsystems,trades} from '../lib/education';

export default function ClassSetupForm({room,onSubmit,busy}:{room?:ClassRoom;onSubmit:(event:FormEvent<HTMLFormElement>)=>void;busy:boolean}){
 const [section,setSection]=useState<Section>(room?.section||'English');
 const [education,setEducation]=useState<EducationType>(room?.education_type||'General');
 const [specialization,setSpecialization]=useState(room?.specialization||'');
 const options=[...new Set([...trades[education],...(room?.specialization&&education===room.education_type?[room.specialization]:[])])];
 return <form onSubmit={onSubmit}>
  <label className="field"><span>Subsystem</span><select name="section" value={section} disabled={!!room} onChange={event=>{setSection(event.target.value as Section);setSpecialization('')}}>{subsystems.map(value=><option key={value}>{value}</option>)}</select></label>
  <label className="field"><span>Education type</span><select name="education_type" value={education} onChange={event=>{setEducation(event.target.value as EducationType);setSpecialization('')}}>{educationTypes.map(type=><option key={type}>{type}</option>)}</select></label>
  {education!=='General'&&<label className="field"><span>{education==='Technical'?'Trade':'Specialization'}</span><select name="specialization" value={specialization} onChange={event=>setSpecialization(event.target.value)} required={education==='Technical'}><option value="">{education==='Technical'?'Select a trade':'General commercial'}</option>{options.map(name=><option key={name}>{name}</option>)}</select></label>}
  {!room&&<><label className="field"><span>Level</span><input name="level" placeholder="Form 1, Upper Sixth, Sixième…" required/></label><label className="field"><span>Class name</span><input name="name" placeholder="Form 4 EE" required/></label></>}
  <button className="button primary" disabled={busy}>{room?'Save classification':'Create class'}</button>
 </form>;
}
