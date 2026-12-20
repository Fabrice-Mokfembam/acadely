import {calculate, rank, type ClassRoom, type EducationType, type Result, type Snapshot} from './model.ts';

export type ResultProgramme='All programmes'|EducationType;
export const resultProgrammes:ResultProgramme[]=['All programmes','General','Commercial','Technical'];
export const resultLevelKey=(room:ClassRoom)=>JSON.stringify([room.section,room.level]);

export function resultGroupRooms(classes:ClassRoom[],levelKey:string,programme:ResultProgramme){
 return classes.filter(room=>resultLevelKey(room)===levelKey&&(programme==='All programmes'||(room.education_type||'General')===programme));
}

export function groupedResults(snapshot:Snapshot,rooms:ClassRoom[],term:number,sequenceOnly?:number):Result[]{
 const rows=rooms.flatMap(room=>{
  const approval=!sequenceOnly?snapshot.approvals.find(item=>item.class_id===room.id&&item.term===term):undefined;
  return approval?.results||calculate(snapshot,room.id,term,sequenceOnly);
 });
 const scores=rows.flatMap(result=>result.average==null?[]:[result.average]);
 const annual=rows.flatMap(result=>result.annualAverage==null?[]:[result.annualAverage]);
 return rows.map(result=>({...result,size:rows.length,position:result.average==null?0:rank(scores,result.average),annualPosition:result.annualAverage==null?undefined:rank(annual,result.annualAverage)})).sort((a,b)=>a.student.name.localeCompare(b.student.name));
}
