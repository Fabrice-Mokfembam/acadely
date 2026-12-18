import {combineScores,type ScoreStats} from './statistics.ts';
export type IntelligenceRow=ScoreStats & {kind:'class'|'subject';id:string;name:string;class_id:string;class_name:string;section:string;year:string;period:string;below10:number;from10:number;from12:number;from14:number;from16:number};
export type Decline={kind:'class'|'subject';id:string;name:string;class_id:string;class_name:string;section:string;student_name:string;period:string;previous:number;current:number};
export type IntelligenceData={active_year:string;year:string;years:string[];rows:IntelligenceRow[];declines:Decline[]};
export const periods=['sequence:1','sequence:2','term:1','sequence:3','sequence:4','term:2','sequence:5','sequence:6','term:3','annual'];
export const periodLabel=(period:string)=>period==='annual'?'Annual':period.replace('sequence:','Sequence ').replace('term:','Term ');
export const average=(row:ScoreStats)=>row.assessed?row.score_sum/row.assessed:null;
export const passRate=(row:ScoreStats)=>row.assessed?100*row.passed/row.assessed:null;
export const fmt=(value:number|null)=>value===null?'—':value.toFixed(2);
export const bands=['below10','from10','from12','from14','from16'] as const;
export function distribution(rows:IntelligenceRow[]){return bands.map(key=>rows.reduce((sum,row)=>sum+row[key],0))}
export function groupSubjects(rows:IntelligenceRow[]){
 const groups=new Map<string,IntelligenceRow[]>();
 for(const row of rows){const key=row.name.trim().toLowerCase();groups.set(key,[...(groups.get(key)||[]),row])}
 return [...groups.values()].map(group=>({name:group[0].name,...combineScores(group)})).sort((a,b)=>(passRate(b)??-1)-(passRate(a)??-1)||(average(b)??-1)-(average(a)??-1));
}
