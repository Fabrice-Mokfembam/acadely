export type Role = 'admin' | 'teacher';
export type Section = 'English' | 'French';
export type ReportTemplate = 'classic'|'photo'|'compact'|'modern'|'executive'|'evaluation'|'progress';
export type AssessmentStructure='standard'|'pre_evaluation';
export interface School { id:string; name:string; address:string; year:string; logo_data?:string|null; remark_ranges?:RemarkRange[]; report_class_master_name?:string|null; report_template?:ReportTemplate; report_email?:string; report_phone?:string; report_principal?:string; assessment_structure?:AssessmentStructure; }
export type EducationType = 'General'|'Technical'|'Commercial';
export interface ClassRoom { id:string; name:string; level:string; section:Section; education_type?:EducationType; specialization?:string; class_master_id?:string|null; }
export interface Student { id:string; class_id:string; code:string; name:string; dob:string; }
export interface Member { user_id:string; name:string; email:string; role:Role; phone_number?:string|null; whatsapp_number?:string|null;whatsapp_opt_in?:boolean;email_notifications?:boolean;active?:boolean; }
export interface Subject { id:string; class_id:string; name:string; coefficient:number; teacher_id:string; }
export interface Mark { id?:string; student_id:string; subject_id:string; sequence:number; value:number|null; status:'mark'|'absent'|'exempt'; revision:number; }
export interface Submission { subject_id:string; sequence:number; status:'submitted'|'returned'; note:string; submitted_by?:string|null; updated_at?:string; }
export interface Remark { student_id:string; term:number; teacher:string; principal:string; absences:number; lateness:number; conduct:string; promotion:string; }
export interface ResultRow { subject_id:string; name:string; teacher:string; coefficient:number; seq1:number|null; seq2:number|null; average:number|null; points:number; exempt:boolean; position?:number; pre1?:number|null;pre2?:number|null;rawSeq1?:number|null;rawSeq2?:number|null; }
export interface Result { student:Student; rows:ResultRow[]; average:number|null; seq1:number|null; seq2:number|null; totalPoints:number; totalCoef:number; position:number; size:number; remark:Remark; termAverages?:(number|null)[]; annualAverage?:number|null; annualPosition?:number; }
export interface Approval { class_id:string; term:number; approved_at:string; results:Result[]; }
export interface ClassProgress {
 class_id:string;
 class_master_id:string|null;
 class_master_name:string|null;
 approved_terms:number[];
 subjects:{id:string;name:string;teachers:{user_id?:string;name:string;email:string;phone_number?:string|null}[];submissions:Record<string,Submission['status']>}[];
}
export interface Snapshot { school:School; role:Role; user_id:string; classes:ClassRoom[]; students:Student[]; subjects:Subject[]; members:Member[]; marks:Mark[]; submissions:Submission[]; remarks:Remark[]; approvals:Approval[]; co_teachers?:{subject_id:string;user_id:string}[]; class_progress?:ClassProgress[]; approved_classes?:{class_id:string;term:number}[]; approval_locks?:{subject_id:string;sequence:number}[]; }

export function teachesSubject(snapshot:Snapshot, subject:Subject, userId:string) {
 return subject.teacher_id===userId || !!snapshot.co_teachers?.some(assignment=>assignment.subject_id===subject.id&&assignment.user_id===userId);
}
export function reportSubjectTeacher(snapshot:Snapshot,subject:Subject){
 const primary=snapshot.members.find(member=>member.user_id===subject.teacher_id&&member.role==='teacher');
 return primary?.name||snapshot.members.find(member=>member.role==='teacher'&&snapshot.co_teachers?.some(assignment=>assignment.subject_id===subject.id&&assignment.user_id===member.user_id))?.name||'';
}
export type Operation = {kind:string; [key:string]:unknown};
export const emptyRemark=(student_id:string,term:number):Remark=>({student_id,term,teacher:'',principal:'',absences:0,lateness:0,conduct:'Satisfactory',promotion:''});
export interface RemarkRange {min:number;en:string;fr:string}
export const defaultRanges:RemarkRange[]=[{min:16,en:'Very good',fr:'Très bien'},{min:14,en:'Good',fr:'Bien'},{min:12,en:'Fairly good',fr:'Assez bien'},{min:10,en:'Pass',fr:'Passable'},{min:0,en:'Needs improvement',fr:'Insuffisant'}];
export function appreciation(value:number, french=false,ranges:RemarkRange[]=defaultRanges){const selected=[...ranges].sort((a,b)=>b.min-a.min).find(r=>value>=r.min);if(selected)return french?selected.fr:selected.en;const en=value>=16?'Very good':value>=14?'Good':value>=12?'Fairly good':value>=10?'Pass':'Needs improvement'; const fr=value>=16?'Très bien':value>=14?'Bien':value>=12?'Assez bien':value>=10?'Passable':'Insuffisant';return french?fr:en;}
export function rank(values:number[],value:number){return 1+values.filter(v=>v>value+1e-9).length;}
export const assessmentTerm=(sequence:number)=>Math.ceil((sequence>6?sequence-6:sequence)/2);
export const assessmentLabel=(sequence:number,french=false)=>sequence>6?`${french?'Pré-évaluation':'Pre-evaluation'} ${sequence-6}`:`${french?'Séquence':'Sequence'} ${sequence}`;
export const assessmentPeriods=(school:School|undefined,term:number)=>school?.assessment_structure==='pre_evaluation'?[term*2+5,term*2-1,term*2+6,term*2]:[term*2-1,term*2];
export function classHasSavedMarks(snapshot:Snapshot,classId:string,term:number){
 const subjects=new Set(snapshot.subjects.filter(subject=>subject.class_id===classId).map(subject=>subject.id));
 const students=new Set(snapshot.students.filter(student=>student.class_id===classId).map(student=>student.id));
 const periods=assessmentPeriods(snapshot.school,term);
 return snapshot.marks.some(mark=>subjects.has(mark.subject_id)&&students.has(mark.student_id)&&periods.includes(mark.sequence)&&mark.status!=='exempt');
}
export function mean(values:(number|null|undefined)[]):number|null {
 const scores=values.filter((value):value is number=>value!=null);
 return scores.length?scores.reduce((sum,value)=>sum+value,0)/scores.length:null;
}
export function calculate(s:Snapshot,classId:string,term:number,sequenceOnly?:number):Result[]{
 const students=s.students.filter(x=>x.class_id===classId),subjects=s.subjects.filter(x=>x.class_id===classId),first=sequenceOnly||term*2-1,second=sequenceOnly||term*2;
 const marks=new Map(s.marks.map(mark=>[`${mark.student_id}:${mark.subject_id}:${mark.sequence}`,mark]));
 const raw=(mark:Mark|undefined)=>mark?.status==='absent'?0:mark?.status==='mark'?mark.value:null;
 const results:Result[]=students.map(student=>{
  const rows:ResultRow[]=subjects.map(sub=>{
   const find=(q:number)=>marks.get(`${student.id}:${sub.id}:${q}`);
   const a=find(first),b=find(second),pa=s.school.assessment_structure==='pre_evaluation'?find(first+6):undefined,pb=s.school.assessment_structure==='pre_evaluation'?find(second+6):undefined;
   const assessments=[a,b,pa,pb].filter(Boolean);
   const exempt=assessments.length>0&&assessments.every(mark=>mark?.status==='exempt');
   const av=mean([raw(a),raw(pa)]),bv=mean([raw(b),raw(pb)]),average=mean([av,bv]);
   const extra=s.school.assessment_structure==='pre_evaluation'?{pre1:raw(pa),pre2:raw(pb),rawSeq1:raw(a),rawSeq2:raw(b)}:{};
   return {subject_id:sub.id,name:sub.name,teacher:reportSubjectTeacher(s,sub),coefficient:sub.coefficient,seq1:av,seq2:bv,average,points:(average??0)*sub.coefficient,exempt,...extra};
  });
  const weighted=(key:'average'|'seq1'|'seq2')=>{const assessed=rows.filter(row=>row[key]!=null);const coef=assessed.reduce((sum,row)=>sum+row.coefficient,0);return coef?assessed.reduce((sum,row)=>sum+row[key]!*row.coefficient,0)/coef:null;};
  const totalCoef=rows.filter(row=>row.average!=null).reduce((sum,row)=>sum+row.coefficient,0),totalPoints=rows.reduce((sum,row)=>sum+row.points,0);
  return {student,rows,average:weighted('average'),seq1:weighted('seq1'),seq2:weighted('seq2'),totalPoints,totalCoef,position:0,size:students.length,remark:s.remarks.find(r=>r.student_id===student.id&&r.term===term)||emptyRemark(student.id,term)};
 });
 const scores=results.flatMap(r=>r.average==null?[]:[r.average]);
 for(const r of results){if(r.average!=null)r.position=rank(scores,r.average);for(const row of r.rows){if(row.average!=null)row.position=rank(results.flatMap(x=>{const value=x.rows.find(a=>a.subject_id===row.subject_id)?.average;return value==null?[]:[value]}),row.average);}}
 if(term===3&&!sequenceOnly){for(const r of results){const a=s.approvals.find(a=>a.class_id===classId&&a.term===1)?.results.find(x=>x.student.id===r.student.id),b=s.approvals.find(a=>a.class_id===classId&&a.term===2)?.results.find(x=>x.student.id===r.student.id);r.termAverages=[a?.average??null,b?.average??null,r.average];r.annualAverage=mean(r.termAverages);}const annual=results.flatMap(r=>r.annualAverage==null?[]:[r.annualAverage]);for(const r of results)if(r.annualAverage!=null)r.annualPosition=rank(annual,r.annualAverage);}
 return results.sort((a,b)=>a.student.name.localeCompare(b.student.name));
}
export function validateMark(value:unknown){if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>20)throw new Error('Marks must be between 0 and 20.');return value;}
