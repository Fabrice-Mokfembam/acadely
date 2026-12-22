'use client';
import {useCallback,useEffect,useState} from 'react';
import {Bell,Check} from 'lucide-react';
import {getSupabase} from '../lib/supabase';

type Notification={id:string;title:string;body:string;href:string;created_at:string;read_at:string|null};
export function useNotifications(schoolId:string,userId:string,demo:boolean){
 const [items,setItems]=useState<Notification[]>([]),[error,setError]=useState('');
 const refresh=useCallback(async()=>{
  if(demo||!schoolId||!userId)return;
  const client=getSupabase();if(!client)return;
  const {data,error}=await client.from('notifications').select('id,title,body,href,created_at,read_at').eq('school_id',schoolId).eq('user_id',userId).order('created_at',{ascending:false}).limit(100);
  if(error)setError(error.message);else{setItems(data||[]);setError('')}
 },[schoolId,userId,demo]);
 useEffect(()=>{setItems([]);void refresh();const timer=setInterval(()=>void refresh(),30000);return()=>clearInterval(timer)},[refresh]);
 async function read(id?:string){
  if(demo)return;
  const {error}=await getSupabase()!.rpc('mark_notifications_read',{p_school:schoolId,p_id:id||null});
  if(error)throw error;
  await refresh();
 }
 return {items,error,refresh,read,unread:items.filter(item=>!item.read_at).length};
}
export function NotificationCenter({inbox,demo,onOpen}:{
 inbox:ReturnType<typeof useNotifications>;demo:boolean;onOpen:(href:string)=>void;
}){
 const [error,setError]=useState(''),[working,setWorking]=useState(false);
 async function action(work:()=>Promise<unknown>){setWorking(true);setError('');try{await work()}catch(e){setError(String((e as {message?:string})?.message||e))}finally{setWorking(false)}}
 return <>
  <section className="panel"><div className="section-heading"><div><h2>Notifications</h2><p>{inbox.unread} unread · latest 100 notifications</p></div><button className="button secondary" disabled={working||!inbox.unread} onClick={()=>void action(()=>inbox.read())}><Check size={16}/>Mark all as read</button></div>
   {(error||inbox.error)&&<p className="form-hint" role="alert">{error||inbox.error}</p>}
   {inbox.items.length?inbox.items.map(item=><article className={`notification-item ${item.read_at?'':'unread'}`} key={item.id}><span className="notification-symbol"><Bell size={19}/></span><div><strong>{item.title}</strong><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString()}</small></div><button className="text-button" disabled={working} onClick={()=>void action(async()=>{await inbox.read(item.id);if(/^\/(?:submissions(?:\?|$)|$)/.test(item.href))onOpen(item.href)})}>View</button></article>):<p className="empty">{demo?'Notifications are available in connected school accounts.':'You have no notifications yet.'}</p>}
  </section>

 </>;
}
