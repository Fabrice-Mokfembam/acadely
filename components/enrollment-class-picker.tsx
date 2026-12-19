'use client';
import {useState} from 'react';
import type {ClassRoom,EducationType,Section} from '../lib/model';
import {educationTypes,subsystems,trades,classification} from '../lib/education';

export default function EnrollmentClassPicker({classes,initial,locked=false}:{classes:ClassRoom[];initial?:ClassRoom;locked?:boolean}){
 const [section,setSection]=useState<Section>(initial?.section||'English');
 const [type,setType]=useState<EducationType>(initial?.education_type||'General');
 const [trade,setTrade]=useState(initial?.specialization||'');
 const [id,setId]=useState(initial?.id||'');
 const options=[...new Set([...trades[type],...classes.filter(room=>room.section===section&&room.education_type===type).map(room=>room.specialization||'').filter(Boolean)])];
 const matching=classes.filter(room=>room.section===section&&(room.education_type||'General')===type&&(type==='General'||(room.specialization||'')===trade));
 const selected=matching.find(room=>room.id===id);
 if(locked&&initial)return <div className="field"><span>Class</span><strong>{initial.name} · {classification(initial)}</strong><input type="hidden" name="class_id" value={initial.id}/></div>;
 return <>
  <label className="field"><span>Subsystem</span><select value={section} onChange={event=>{setSection(event.target.value as Section);setTrade('');setId('')}}>{subsystems.map(item=><option key={item}>{item}</option>)}</select></label>
  <label className="field"><span>Education type</span><select value={type} onChange={event=>{setType(event.target.value as EducationType);setTrade('');setId('')}}>{educationTypes.map(item=><option key={item}>{item}</option>)}</select></label>
  {type!=='General'&&<label className="field"><span>{type==='Technical'?'Trade':'Specialization'}</span><select value={trade} onChange={event=>{setTrade(event.target.value);setId('')}} required={type==='Technical'}><option value="">{type==='Technical'?'Choose a trade':'General commercial'}</option>{options.map(item=><option key={item}>{item}</option>)}</select></label>}
  <label className="field"><span>Class</span><select name="class_id" required value={selected?.id||''} onChange={event=>setId(event.target.value)}><option value="">Choose a class</option>{matching.map(room=><option key={room.id} value={room.id}>{room.name}</option>)}</select></label>
  {!matching.length&&<p className="form-hint">Create a class for this classification in Academic setup first.</p>}
 </>;
}
