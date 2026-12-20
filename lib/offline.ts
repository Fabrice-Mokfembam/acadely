import Dexie, {type Table} from 'dexie';
import type {Snapshot,Operation} from './model';
interface Cache {key:string;data:Snapshot;updated:string;}
export interface Pending {id:string;key:string;operation:Operation;created:string;error?:string;}
interface Draft {key:string;marks:Snapshot['marks'];base?:Snapshot['marks'];}
export function mergeMarkDraft(server:Snapshot['marks'],draft?:Draft):Snapshot['marks']{
 if(!draft)return server;
 const base=new Map(draft.base?.map(mark=>[mark.student_id,mark]));
 const local=new Map(draft.marks.map(mark=>[mark.student_id,mark]));
 const merged=new Map(server.map(mark=>[mark.student_id,mark]));
 for(const mark of draft.marks){
  const previous=base.get(mark.student_id),current=merged.get(mark.student_id);
  if(draft.base){if(!previous||previous.value!==mark.value||previous.status!==mark.status)merged.set(mark.student_id,mark);}
  else if(!current||mark.revision>=current.revision)merged.set(mark.student_id,mark);
 }
 if(draft.base)for(const previous of draft.base)if(!local.has(previous.student_id))merged.delete(previous.student_id);
 return [...merged.values()];
}
export function sameMarks(a:Snapshot['marks'],b:Snapshot['marks']){
 return a.length===b.length&&a.every(mark=>b.some(other=>mark.student_id===other.student_id&&mark.value===other.value&&mark.status===other.status&&mark.revision===other.revision));
}
class OfflineStore extends Dexie { snapshots!:Table<Cache,string>;queue!:Table<Pending,string>;drafts!:Table<Draft,string>;constructor(){super('school-reports-v1');this.version(1).stores({snapshots:'key',queue:'id,key',drafts:'key'});}}
export const offline=new OfflineStore();
export const cacheKey=(user:string,school:string)=>`${user}:${school}`;
export async function cacheSnapshot(key:string,data:Snapshot){await offline.snapshots.put({key,data,updated:new Date().toISOString()});}
export async function enqueue(key:string,operation:Operation){const id=String(operation.operation_id||crypto.randomUUID());await offline.queue.put({id,key,operation:{...operation,operation_id:id},created:new Date().toISOString()});}
