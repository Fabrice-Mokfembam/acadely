'use client';
import {classLabel} from '../lib/education';
import type {Snapshot} from '../lib/model';
import {useEffect,useState} from 'react';
import {getSupabase} from '../lib/supabase';
import {combineScores} from '../lib/statistics';
import {average,distribution,fmt,groupSubjects,passRate,periodLabel,periods,type IntelligenceData,type IntelligenceRow} from '../lib/intelligence';
import {exportStatistics,type ExportSection} from '../lib/statistics-export';
import {BarChart3,Download,TrendingDown,Users,CheckCircle2,GraduationCap} from 'lucide-react';
const percentage=(value:number|null)=>value===null?'—':`${value.toFixed(1)}%`;

export default function AcademicIntelligence({schoolId,section,term,admin,refreshKey,demo}:{schoolId:string;section:string;term:number;admin:boolean;refreshKey:Snapshot;demo:boolean}){
 const [year,setYear]=useState(''),[period,setPeriod]=useState(''),[kind,setKind]=useState<'class'|'subject'>('class'),[classId,setClassId]=useState(''),[subjectName,setSubjectName]=useState('');
 const [loaded,setLoaded]=useState<{schoolId:string;year:string;data:IntelligenceData}>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const data=loaded?.schoolId===schoolId&&loaded.year===year?loaded.data:undefined;
 useEffect(()=>{
  if(demo)return;
  const supabase=getSupabase();
  if(!supabase)return;
  const controller=new AbortController();
  void (async()=>{
   try{
    const {data,error}=await supabase.rpc('academic_intelligence',{p_school:schoolId,p_year:year||null}).abortSignal(controller.signal);
    if(controller.signal.aborted)return;
    if(error)throw error;
    setLoaded({schoolId,year,data:data as IntelligenceData});
    setError('');
   }catch(reason){
    if(!controller.signal.aborted)setError('Statistics could not be refreshed. Use Refresh school data to try again.');
   }
  })();
  return()=>controller.abort();
 },[schoolId,year,refreshKey,demo]);
 if(demo)return <section className="panel"><div className="section-heading"><h2>Advanced academic intelligence</h2><p>Historical analytics are available with a connected school account.</p></div></section>;
 if(!data)return <section className="panel"><div className="section-heading" role={error?'alert':'status'}>{error||'Loading academic intelligence…'}</div></section>;
 const selectedPeriod=period||`term:${term}`;
 const labelFor=(id:string,fallback:string)=>{const room=refreshKey.classes.find(item=>item.id===id);return room?classLabel(room):fallback};
 const base=data.rows.filter(row=>section==='All sections'||row.section===section).map(row=>({...row,class_name:labelFor(row.class_id,row.class_name),name:row.kind==='class'?labelFor(row.class_id,row.name):row.name}));
 const selectedYear=base.filter(row=>row.year===data.year);
 const classChoices=new Map(selectedYear.map(row=>[row.class_id,row.class_name]));
 const selectedClass=classChoices.has(classId)?classId:'';
 const rows=selectedYear.filter(row=>(!selectedClass||row.class_id===selectedClass)&&row.period===selectedPeriod);
 const classRows=rows.filter(row=>row.kind==='class');
 const subjectRows=rows.filter(row=>row.kind==='subject');
 const mode=kind==='class'&&(!admin&&!base.some(row=>row.kind==='class'))?'subject':kind;
 const comparison=mode==='class'?classRows:subjectRows.filter(row=>!subjectName||row.name===subjectName);
 const ranked=groupSubjects(subjectRows);
 const summary=combineScores(comparison);
 const distributionCounts=distribution(comparison);
 const trendRows=selectedYear.filter(row=>row.kind===mode&&(!selectedClass||row.class_id===selectedClass)&&(mode==='class'||!subjectName||row.name===subjectName));
 const trends=periods.map(period=>({period,stats:combineScores(trendRows.filter(row=>row.period===period))}));
 const chosenClass=selectedYear.find(row=>row.class_id===selectedClass);
 const annualRows=base.filter(row=>row.period==='annual'&&row.kind===mode&&(!chosenClass||(row.class_name===chosenClass.class_name&&row.section===chosenClass.section))&&(!subjectName||mode==='class'||row.name===subjectName));
 const annual=data.years.map(year=>({year,stats:combineScores(annualRows.filter(row=>row.year===year))}));
 const declines=data.declines.map(row=>({...row,class_name:labelFor(row.class_id,row.class_name),name:row.kind==='class'?labelFor(row.class_id,row.name):row.name})).filter(row=>(section==='All sections'||row.section===section)&&(!selectedClass||row.class_id===selectedClass)&&row.kind===mode&&row.period===selectedPeriod&&(mode==='class'||!subjectName||row.name===subjectName));
 const subjectChoices=[...new Set(selectedYear.filter(row=>row.kind==='subject').map(row=>row.name))].sort();
 const headers=['Name','Class','Assessed','Passed','Failed','Pass %','Average','Lowest','Highest','<10','10–<12','12–<14','14–<16','16+'];
 function exportRows(rows:IntelligenceRow[]){return rows.map(row=>[row.name,row.class_name,row.assessed,row.passed,row.assessed-row.passed,fmt(passRate(row)),fmt(average(row)),fmt(row.lowest),fmt(row.highest),row.below10,row.from10,row.from12,row.from14,row.from16])}
 const sections:ExportSection[]=[
  {title:'Class comparison',headers,rows:exportRows(classRows)},
  {title:'Subject comparison',headers,rows:exportRows(subjectRows)},
  {title:'Subject ranking',headers:['Subject','Assessed','Pass %','Average'],rows:ranked.map(row=>[row.name,row.assessed,fmt(passRate(row)),fmt(average(row))])},
  {title:'Performance trends',headers:['Period','Assessed','Pass %','Average'],rows:trends.map(row=>[periodLabel(row.period),row.stats.assessed,fmt(passRate(row.stats)),fmt(average(row.stats))])},
  {title:'Annual performance',headers:['Year','Assessed','Passed','Failed','Pass %','Average'],rows:annual.map(row=>[row.year,row.stats.assessed,row.stats.passed,row.stats.assessed-row.stats.passed,fmt(passRate(row.stats)),fmt(average(row.stats))])},
  {title:'Declining performance',headers:['Student','Class','Area','Previous','Current','Change'],rows:declines.map(row=>[row.student_name,row.class_name,row.name,row.previous,row.current,fmt(row.current-row.previous)])},
 ];
 async function download(format:'xlsx'|'pdf'){
  setBusy(true);setError('');
  try{await exportStatistics(format,`Academic statistics ${data!.year} ${periodLabel(selectedPeriod)} ${section}`,sections)}catch(e){setError(String((e as {message?:string})?.message||e))}finally{setBusy(false)}
 }
 return <section className="intelligence-dashboard">
  <header className="intelligence-header"><div><h2>Academic performance</h2><p>Compare results across academic periods.</p></div><div className="intelligence-export"><button className="button secondary" disabled={busy} onClick={()=>void download('xlsx')}><Download size={15}/>Excel</button><button className="button primary" disabled={busy} onClick={()=>void download('pdf')}><Download size={15}/>PDF report</button></div></header>
  {error&&<p className="form-hint" role="alert">{error}</p>}
  <div className="intelligence-filters">
   <label>Academic year<select aria-label="Academic year" value={data.year} onChange={event=>{setYear(event.target.value);setClassId('');setSubjectName('')}}>{data.years.map(item=><option key={item}>{item}</option>)}</select></label>
   <label>Period<select aria-label="Performance period" value={selectedPeriod} onChange={event=>setPeriod(event.target.value)}>{periods.map(item=><option key={item} value={item}>{periodLabel(item)}</option>)}</select></label>
   <label>Analysis by<select aria-label="Statistics level" value={mode} onChange={event=>{setKind(event.target.value as 'class'|'subject');setSubjectName('')}}>{(admin||base.some(row=>row.kind==='class'))&&<option value="class">Classes</option>}<option value="subject">Subjects</option></select></label>
   <label>Class<select aria-label="Compare class" value={selectedClass} onChange={event=>setClassId(event.target.value)}><option value="">All classes</option>{[...classChoices].map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
   {mode==='subject'&&<label>Subject<select aria-label="Compare subject" value={subjectName} onChange={event=>setSubjectName(event.target.value)}><option value="">All subjects</option>{subjectChoices.map(name=><option key={name}>{name}</option>)}</select></label>}
  </div>
  <div className="intelligence-kpis">
   <article><span><Users size={17}/>Assessed {mode==='subject'?'results':'students'}</span><strong>{summary.assessed}</strong><small>{periodLabel(selectedPeriod)} · {data.year}</small></article>
   <article><span><CheckCircle2 size={17}/>Pass rate</span><strong className="intelligence-positive">{percentage(passRate(summary))}</strong><small>{summary.passed} passed</small></article>
   <article><span><TrendingDown size={17}/>Failure rate</span><strong className="intelligence-negative">{percentage(summary.assessed?100*(summary.assessed-summary.passed)/summary.assessed:null)}</strong><small>{summary.assessed-summary.passed} failed</small></article>
   <article><span><GraduationCap size={17}/>Average score</span><strong>{fmt(average(summary))}<em> /20</em></strong><small>Highest {fmt(summary.highest)} · Lowest {fmt(summary.lowest)}</small></article>
  </div>
  <div className="intelligence-grid">
   <div className="intelligence-card"><h3>{mode==='class'?'Class':'Subject'} comparison</h3><p>Pass and failure rates by assignment</p><div className="intelligence-legend"><span><i/>Passed</span><span><i/>Failed</span></div><div className="intelligence-chart-scroll">{comparison.map(row=><div className="intelligence-chart-row" key={row.id}><span>{row.name} {mode==='subject'&&<small>{row.class_name}</small>}</span><div className={`intelligence-stack ${row.assessed?'':'no-data'}`} role="img" aria-label={`${percentage(passRate(row))} passed`}><i style={{width:`${passRate(row)||0}%`}}/></div><b>{percentage(passRate(row))}</b></div>)}{!comparison.length&&<p className="intelligence-empty">No assessed results for this period.</p>}</div></div>
   <div className="intelligence-card"><h3>Score distribution</h3><p>Number of assessed results by score band</p><div className="intelligence-distribution">{['Below 10','10–<12','12–<14','14–<16','16–20'].map((label,index)=><div key={label}><b>{distributionCounts[index]}</b><div className="intelligence-column-track"><i style={{height:`${summary.assessed?distributionCounts[index]/summary.assessed*100:0}%`}}/></div><small>{label}</small></div>)}</div><div className="intelligence-thresholds">{[10,12,14,16].map((threshold,index)=><div key={threshold}><small>≥ {threshold}/20</small><strong>{percentage(summary.assessed?100*distributionCounts.slice(index+1).reduce((sum,count)=>sum+count,0)/summary.assessed:null)}</strong></div>)}</div></div>
   <div className="intelligence-card"><h3>Performance trends</h3><p>Average score out of 20 · {data.year}</p><div className="intelligence-chart-scroll">{trends.map(row=><div className="intelligence-chart-row" key={row.period}><span>{periodLabel(row.period)}</span><div className="intelligence-track"><i style={{width:`${(average(row.stats)||0)*5}%`}}/></div><b>{fmt(average(row.stats))}</b></div>)}</div></div>
   <div className="intelligence-card"><h3>Annual comparison</h3><p>Pass rate by academic year</p>{annual.map(row=><div className="intelligence-chart-row" key={row.year}><span>{row.year} <small>{row.stats.assessed} assessed</small></span><div className="intelligence-track"><i style={{width:`${passRate(row.stats)||0}%`}}/></div><b>{percentage(passRate(row.stats))}</b></div>)}{!annual.some(row=>row.stats.assessed>0)&&<p className="intelligence-empty">Annual results will appear after all three terms are complete.</p>}</div>
  </div>
  <section className="panel intelligence-table"><div className="section-heading"><div><h3>Subject performance ranking</h3><p>Ranked by pass rate, then average</p></div><BarChart3 size={20}/></div>
  <div className="table-scroll"><table><thead><tr><th>Rank</th><th>Subject</th><th>Assessed</th><th>Pass rate</th><th>Average /20</th></tr></thead><tbody>{ranked.map((row,index)=><tr key={row.name}><td>{index+1}</td><td><strong>{row.name}</strong>{index===0&&<small>Highest performing</small>}{index===ranked.length-1&&ranked.length>1&&<small>Lowest performing</small>}</td><td>{row.assessed}</td><td><span className="intelligence-rate">{percentage(passRate(row))}</span></td><td>{fmt(average(row))}</td></tr>)}</tbody></table>{!ranked.length&&<p className="intelligence-empty">No subject results for this selection.</p>}</div></section>
  <section className="panel intelligence-table"><div className="section-heading"><div><h3>Students needing attention</h3><p>Average dropped by at least 2 points from the previous comparable period.</p></div><span className="intelligence-alert-count">{declines.length}</span></div>
  <div className="table-scroll"><table><thead><tr><th>Student</th><th>Class</th><th>Area</th><th>Previous</th><th>Current</th><th>Change</th></tr></thead><tbody>{declines.map((row,index)=><tr key={index}><td><strong>{row.student_name}</strong></td><td>{row.class_name}</td><td>{row.name}</td><td>{fmt(row.previous)}</td><td>{fmt(row.current)}</td><td><span className="intelligence-negative">{fmt(row.current-row.previous)}</span></td></tr>)}</tbody></table>{!declines.length&&<p className="intelligence-empty">No qualifying declines or comparable results for this selection.</p>}</div></section>
  <p className="form-hint">Class and subject statistics use saved marks, including available term results. Missing marks and exemptions are excluded. Annual figures combine all three terms.</p>
 </section>
}
