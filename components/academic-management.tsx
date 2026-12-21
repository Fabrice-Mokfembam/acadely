'use client';
import {classLabel} from '../lib/education';
import {useEffect,useState} from 'react';
import type {Operation,Snapshot} from '../lib/model';
import {academicTemplate,readAcademicRows,type AcademicData} from '../lib/academic-management';
import {getSupabase} from '../lib/supabase';

export default function AcademicManagement({snapshot, transact, provision, busy, demo}:{
  snapshot:Snapshot;transact:(operation:Operation)=>Promise<void>;provision:(name:string,email:string,password:string)=>Promise<string>;busy:boolean;demo:boolean;
}){
  const [data,setData]=useState<AcademicData>();
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [working,setWorking]=useState(false);
  const [rows,setRows]=useState<string[][]>([]);
  const [classId,setClassId]=useState('');
  const [templateId,setTemplateId]=useState('');
  const [historySearch,setHistorySearch]=useState('');
  const [targets,setTargets]=useState<Record<string,string>>({});
  const [studentId,setStudentId]=useState('');
  const [destination,setDestination]=useState('');
  useEffect(()=>{
    let active=true;
    if(demo){setData({deadlines:[],templates:[],history:[]});return}
    void getSupabase()?.rpc('academic_management',{p_school:snapshot.school.id}).then(({data,error})=>{
      if(active){if(error)setError(error.message);else setData(data as AcademicData)}
    });
    return()=>{active=false};
  },[snapshot,demo]);
  async function action(work:()=>Promise<unknown>){
    setWorking(true);setError('');setNotice('');
    try{await work();setNotice('Saved successfully.')}catch(e){setError(e instanceof Error?e.message:String((e as {message?:string})?.message||e))}finally{setWorking(false)}
  }
  const disabled=busy||working||demo;
  const history=data?.history??[];
  const activeLearners=new Set(history.filter(row=>row.year===snapshot.school.year&&!row.withdrawn).map(row=>row.learner_id));
  const latest=new Map<string,AcademicData['history'][number]>();
  for(const row of history){if(row.year<snapshot.school.year&&!row.withdrawn&&(!latest.has(row.learner_id)||latest.get(row.learner_id)!.year<row.year))latest.set(row.learner_id,row)}
  const candidates=[...latest.values()].filter(row=>row.annual_average!==null&&!activeLearners.has(row.learner_id));
  const levels=['Form 1','Form 2','Form 3','Form 4','Form 5','Lower Sixth','Upper Sixth'];
  const frenchLevels=['Sixième','Cinquième','Quatrième','Troisième','Seconde','Première','Terminale'];
  function suggest(){
    const next:Record<string,string>={};
    for(const row of candidates){
      const order=row.section==='French'?frenchLevels:levels;
      const index=order.findIndex(level=>level.toLowerCase()===row.level.toLowerCase());
      const wanted=(row.annual_average??0)>=10?order[index+1]:row.level;
      if(index>=0&&wanted){const matches=snapshot.classes.filter(room=>room.section===row.section&&room.level.toLowerCase()===wanted.toLowerCase());if(matches.length===1)next[row.id]=matches[0].id}
    }
    setTargets(next);
  }
  async function importRows(){
    const teachers=new Map(snapshot.members.filter(member=>member.role==='teacher'&&member.email).map(member=>[member.email.toLowerCase(),member.user_id]));
    const classes=new Map(snapshot.classes.map(room=>[room.name.toLowerCase()+'|'+room.section,room.id]));
    const operations:Operation[]=[];
    for(const [type,name,level,section] of rows){
      if(type.toLowerCase()!=='class')continue;
      if(!name||!level||!['English','French'].includes(section))throw Error('Each Class row needs name, level and English/French section.');
      const key=name.toLowerCase()+'|'+section;
      if(classes.has(key))throw Error(`Duplicate class: ${name}`);
      const id=crypto.randomUUID();classes.set(key,id);operations.push({kind:'class',item:{id,name,level,section}});
    }
    // Validate workbook references before creating accounts.
    const teacherRows=rows.filter(row=>row[0].toLowerCase()==='teacher');
    const planned=new Set(teachers.keys());
    const workbookEmails=new Set<string>();
    for(const row of teacherRows){const email=row[6].toLowerCase();if(!/^\S+@\S+\.\S+$/.test(email)||row[7].length<2||row[8].length<6)throw Error('Teacher rows need a valid email, name and password of at least 6 characters.');if(workbookEmails.has(email))throw Error(`Duplicate teacher email: ${email}`);workbookEmails.add(email);planned.add(email)}
    const subjectKeys=new Set(snapshot.subjects.map(subject=>subject.class_id+'|'+subject.name.toLowerCase()));
    for(const [type,name,,section,subject,coefficient,email] of rows){
      const kind=type.toLowerCase();if(!['teacher','class','subject','assignment'].includes(kind))throw Error(`Unknown row type: ${type}`);
      if(kind==='subject'||kind==='assignment'){
        const id=classes.get(name.toLowerCase()+'|'+section);
        if(!id||!subject||!planned.has(email.toLowerCase()))throw Error(`Unknown class, subject or teacher: ${name} / ${subject} / ${email}`);
        const key=id+'|'+subject.toLowerCase();
        if(kind==='subject'){if(subjectKeys.has(key)||!Number.isFinite(Number(coefficient))||Number(coefficient)<=0||Number(coefficient)>100)throw Error(`Invalid or duplicate subject: ${subject}`);subjectKeys.add(key)}
        else if(!snapshot.subjects.some(existing=>existing.class_id===id&&existing.name.toLowerCase()===subject.toLowerCase()))throw Error('Assignment rows must refer to existing subjects.');
      }
    }
    // Auth accounts use the protected provisioning endpoint, which is separate from the SQL batch.
    for(const row of teacherRows){if(teachers.has(row[6].toLowerCase()))continue;const id=await provision(row[7],row[6],row[8]);teachers.set(row[6].toLowerCase(),id);setNotice(`Created teacher ${row[6]}. Academic rows have not been imported yet.`)}
    for(const [type,name,,section,subject,coefficient,email] of rows){
      const kind=type.toLowerCase(),id=classes.get(name.toLowerCase()+'|'+section);
      if(kind==='subject')operations.push({kind:'subject',item:{id:crypto.randomUUID(),class_id:id,name:subject,coefficient:Number(coefficient),teacher_id:teachers.get(email.toLowerCase())}});
      if(kind==='assignment'){const existing=snapshot.subjects.find(item=>item.class_id===id&&item.name.toLowerCase()===subject.toLowerCase())!;operations.push({kind:'assign_subject_teachers',item:{id:existing.id,teacher_id:teachers.get(email.toLowerCase()),co_teacher_ids:(snapshot.co_teachers??[]).filter(co=>co.subject_id===existing.id).map(co=>co.user_id)}})}
    }
    if(operations.length)await transact({kind:'import_academic',items:operations});
    setRows([]);
  }
  return <>
    {demo&&<p className="notice">Academic management changes require a connected school account.</p>}
    {error&&<p className="notice" role="alert">{error}</p>}{notice&&<p className="notice" role="status">{notice}</p>}
    <section className="panel"><div className="section-heading"><div><h2>Curriculum templates</h2><p>Save a class’s subjects and coefficients, then reuse them in another class.</p></div></div>
      <form className="academic-form" onSubmit={event=>{event.preventDefault();const name=String(new FormData(event.currentTarget).get('name'));void action(()=>transact({kind:'save_curriculum',item:{id:crypto.randomUUID(),class_id:classId,name}}))}}><select aria-label="Template source class" value={classId} onChange={event=>setClassId(event.target.value)} required><option value="">Class</option>{snapshot.classes.map(room=><option key={room.id} value={room.id}>{classLabel(room)}</option>)}</select><input name="name" placeholder="Template name" required/><button className="button primary" disabled={disabled}>Save template</button></form>
      <div className="academic-form"><select aria-label="Curriculum template" value={templateId} onChange={event=>setTemplateId(event.target.value)}><option value="">Choose saved template</option>{data?.templates.map(template=><option key={template.id} value={template.id}>{template.name} ({template.subjects.length} subjects)</option>)}</select><button className="button secondary" disabled={disabled||!templateId||!classId} onClick={()=>void action(()=>transact({kind:'apply_curriculum',item:{template_id:templateId,class_id:classId}}))}>Apply to selected class</button></div>
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Bulk academic import</h2><p>Use Type: Teacher, Class, Subject or Assignment. Teacher accounts are created before the class/subject transaction.</p></div><button className="button secondary" onClick={()=>void action(academicTemplate)}>Download Excel template</button></div>
      <div className="academic-form"><input aria-label="Import academic workbook" type="file" accept=".xlsx" onChange={event=>{const file=event.target.files?.[0];if(file)void action(async()=>setRows(await readAcademicRows(file)));event.target.value=''}}/><button className="button primary" disabled={disabled||!rows.length} onClick={()=>void action(importRows)}>Import {rows.length} rows</button></div>
      {!!rows.length&&<div className="table-scroll"><table><thead><tr><th>Type</th><th>Class</th><th>Subject</th><th>Teacher</th></tr></thead><tbody>{rows.map((row,index)=><tr key={index}><td>{row[0]}</td><td>{row[1]}</td><td>{row[4]}</td><td>{row[6]}</td></tr>)}</tbody></table></div>}
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Transfer or withdraw a student</h2><p>Class changes are allowed before marks are recorded. Existing results must be preserved.</p></div></div>
      <div className="academic-form"><select aria-label="Student" value={studentId} onChange={event=>setStudentId(event.target.value)}><option value="">Choose student</option>{snapshot.students.map(student=><option key={student.id} value={student.id}>{student.name} · {snapshot.classes.find(room=>room.id===student.class_id)?.name}</option>)}</select><select aria-label="Target class" value={destination} onChange={event=>setDestination(event.target.value)}><option value="">Choose target class</option>{snapshot.classes.map(room=><option key={room.id} value={room.id}>{classLabel(room)}</option>)}</select><button className="button secondary" disabled={disabled||!studentId||!destination} onClick={()=>void action(()=>transact({kind:'move_student',item:{student_id:studentId,class_id:destination}}))}>Transfer</button><button className="button secondary" disabled={disabled||!studentId} onClick={()=>{if(window.confirm('Withdraw this enrollment?'))void action(()=>transact({kind:'withdraw_student',item:{student_id:studentId}}))}}>Withdraw</button></div>
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Promotion and repetition</h2><p>After switching to a new year and creating its classes, select destinations for students with approved annual results.</p></div><button className="button secondary" onClick={suggest}>Suggest promotions / repeats</button></div>
      <div className="table-scroll"><table><thead><tr><th>Student</th><th>Previous class</th><th>Annual average</th><th>New class</th></tr></thead><tbody>{candidates.map(row=><tr key={row.id}><td>{row.name}</td><td>{row.class_name} · {row.year}</td><td>{row.annual_average?.toFixed(2)}</td><td><select aria-label={`New class for ${row.name}`} value={targets[row.id]||''} onChange={event=>setTargets(current=>({...current,[row.id]:event.target.value}))}><option value="">Skip</option>{snapshot.classes.filter(room=>room.section===row.section).map(room=><option key={room.id} value={room.id}>{classLabel(room)}</option>)}</select></td></tr>)}</tbody></table></div>
      <div className="academic-form"><button className="button primary" disabled={disabled||!candidates.some(row=>targets[row.id])} onClick={()=>void action(async()=>{await transact({kind:'promote_students',items:candidates.filter(row=>targets[row.id]).map(row=>({student_id:row.id,class_id:targets[row.id]}))});setTargets({})})}>Confirm progression</button></div>
    </section>
    <section className="panel"><div className="section-heading"><div><h2>Student academic history</h2><p>Enrollment and annual results across academic years.</p></div><input aria-label="Search history" placeholder="Search name or student ID" value={historySearch} onChange={event=>setHistorySearch(event.target.value)}/></div>
      <div className="table-scroll"><table><thead><tr><th>Student</th><th>Year</th><th>Class</th><th>Annual average</th><th>Status</th></tr></thead><tbody>{history.filter(row=>(row.name+' '+row.code).toLowerCase().includes(historySearch.toLowerCase())).sort((a,b)=>a.name.localeCompare(b.name)||b.year.localeCompare(a.year)).map(row=><tr key={row.id}><td>{row.name}<small>{row.code}</small></td><td>{row.year}</td><td>{row.class_name}</td><td>{row.annual_average?.toFixed(2)??'—'}</td><td>{row.withdrawn?'Withdrawn':row.year===snapshot.school.year?'Enrolled':'Historical'}</td></tr>)}</tbody></table></div>
    </section>
  </>;
}
